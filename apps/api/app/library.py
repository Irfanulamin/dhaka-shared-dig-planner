"""Search in the rules library: by meaning and by exact words, joined into one list."""
import re

from google import genai
from google.genai import types

from . import settings

MODEL, SIZE = "gemini-embedding-2", 768
_client = genai.Client(api_key=settings.GEMINI_KEY, http_options=types.HttpOptions(timeout=12_000)) if settings.GEMINI_KEY else None


def vectors(texts: list[str]) -> list[list[float]]:
    # Each text is its own Content. Plain strings in one list would come back as one mixed vector.
    answer = _client.models.embed_content(model=MODEL, contents=[types.Content(parts=[types.Part(text=t)]) for t in texts], config=types.EmbedContentConfig(output_dimensionality=SIZE))
    found = [e.values for e in answer.embeddings]
    if len(found) != len(texts) or any(len(v) != SIZE for v in found):
        raise RuntimeError("The number or size of the vectors does not fit")
    return found


def fill_vectors(db) -> int:
    """Makes the missing vectors. Pieces that have one are not asked again."""
    rows = db.execute("select p.id, d.title, p.heading, p.body from pieces p join documents d on d.id = p.document_id where p.embedding is null order by p.id").fetchall()
    if not rows or not _client:
        return 0
    # The title and the heading give each piece the context it needs to be found.
    for row, vector in zip(rows, vectors([f"title: {r['title']} | text: {r['heading']}. {r['body']}" for r in rows])):
        db.execute("update pieces set embedding = %s::vector where id = %s", (str(vector), row["id"]))
    return len(rows)


BY_MEANING = """select p.id, 1 - (p.embedding <=> %(v)s::vector) score from pieces p where p.embedding is not null order by p.embedding <=> %(v)s::vector limit 12"""
BY_WORDS = """select p.id, ts_rank(p.words, q) score from pieces p, websearch_to_tsquery('english', %(q)s) q where p.words @@ q order by score desc limit 12"""
ENOUGH = 0.70  # Below this the nearest piece is about something else. Measured with tests/eval_chat.py: answers start at 0.73, most other questions stop at 0.67.


def search(db, question: str, most: int = 5) -> list[dict]:
    """The best pieces, or none when nothing fits well enough."""
    meaning: list[dict] = []
    if _client:
        try:
            [vector] = vectors([f"task: search result | query: {question}"])
            meaning = db.execute(BY_MEANING, {"v": str(vector)}).fetchall()
        except Exception:  # noqa: BLE001 - without vectors the search by words still works
            meaning = []
    if meaning and meaning[0]["score"] < ENOUGH:
        return []
    asked = [w for w in re.findall(r"[a-zA-Z]{3,}|\d+", question)][:24]
    words = db.execute(BY_WORDS, {"q": " or ".join(asked)}).fetchall() if asked else []
    if meaning:
        near = {r["id"] for r in meaning if r["score"] >= ENOUGH - 0.05}
        words = [r for r in words if r["id"] in near]
        meaning = [r for r in meaning if r["id"] in near]
    points: dict[str, float] = {}
    for found in (meaning, words):
        for rank, row in enumerate(found):
            points[row["id"]] = points.get(row["id"], 0) + 1 / (60 + rank)
    best = sorted(points, key=lambda i: -points[i])[:most]
    rows = db.execute("select p.id, p.heading, p.body, d.title, d.publisher, d.url, d.published::text published, d.kind, d.is_simulated from pieces p join documents d on d.id = p.document_id where p.id = any(%s)", (best,)).fetchall()
    return sorted(rows, key=lambda r: best.index(r["id"]))
