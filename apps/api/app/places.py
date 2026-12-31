"""The 64 districts of Bangladesh in their eight divisions. In the data a district is called `city`. Keep in step with apps/web/lib/places.ts."""
import json
from pathlib import Path

_ROWS = {
    "dhaka": ("Dhaka", "dhaka", 90.396, 23.782),
    "faridpur": ("Faridpur", "dhaka", 89.842, 23.604),
    "gazipur": ("Gazipur", "dhaka", 90.418, 24.0),
    "gopalganj": ("Gopalganj", "dhaka", 89.83, 23.005),
    "kishoreganj": ("Kishoreganj", "dhaka", 90.786, 24.434),
    "madaripur": ("Madaripur", "dhaka", 90.205, 23.168),
    "manikganj": ("Manikganj", "dhaka", 90.0, 23.87),
    "munshiganj": ("Munshiganj", "dhaka", 90.535, 23.548),
    "narayanganj": ("Narayanganj", "dhaka", 90.499, 23.624),
    "narsingdi": ("Narsingdi", "dhaka", 90.715, 23.92),
    "rajbari": ("Rajbari", "dhaka", 89.648, 23.754),
    "shariatpur": ("Shariatpur", "dhaka", 90.348, 23.213),
    "tangail": ("Tangail", "dhaka", 89.915, 24.251),
    "chattogram": ("Chattogram", "chattogram", 91.812, 22.341),
    "bandarban": ("Bandarban", "chattogram", 92.222, 22.197),
    "brahmanbaria": ("Brahmanbaria", "chattogram", 91.11, 23.969),
    "chandpur": ("Chandpur", "chattogram", 90.655, 23.226),
    "coxsbazar": ("Cox's Bazar", "chattogram", 91.982, 21.432),
    "cumilla": ("Cumilla", "chattogram", 91.181, 23.461),
    "feni": ("Feni", "chattogram", 91.397, 23.007),
    "khagrachhari": ("Khagrachhari", "chattogram", 91.989, 23.108),
    "lakshmipur": ("Lakshmipur", "chattogram", 90.828, 22.945),
    "noakhali": ("Noakhali", "chattogram", 91.1, 22.864),
    "rangamati": ("Rangamati", "chattogram", 92.181, 22.651),
    "sylhet": ("Sylhet", "sylhet", 91.872, 24.899),
    "habiganj": ("Habiganj", "sylhet", 91.412, 24.388),
    "moulvibazar": ("Moulvibazar", "sylhet", 91.763, 24.488),
    "sunamganj": ("Sunamganj", "sylhet", 91.399, 25.067),
    "rajshahi": ("Rajshahi", "rajshahi", 88.6, 24.374),
    "bogura": ("Bogura", "rajshahi", 89.373, 24.85),
    "chapainawabganj": ("Chapainawabganj", "rajshahi", 88.271, 24.595),
    "joypurhat": ("Joypurhat", "rajshahi", 89.023, 25.104),
    "naogaon": ("Naogaon", "rajshahi", 88.945, 24.807),
    "natore": ("Natore", "rajshahi", 88.987, 24.413),
    "pabna": ("Pabna", "rajshahi", 89.245, 24.007),
    "sirajganj": ("Sirajganj", "rajshahi", 89.706, 24.457),
    "khulna": ("Khulna", "khulna", 89.553, 22.82),
    "bagerhat": ("Bagerhat", "khulna", 89.794, 22.655),
    "chuadanga": ("Chuadanga", "khulna", 88.846, 23.644),
    "jashore": ("Jashore", "khulna", 89.209, 23.167),
    "jhenaidah": ("Jhenaidah", "khulna", 89.173, 23.545),
    "kushtia": ("Kushtia", "khulna", 89.13, 23.899),
    "magura": ("Magura", "khulna", 89.42, 23.488),
    "meherpur": ("Meherpur", "khulna", 88.637, 23.782),
    "narail": ("Narail", "khulna", 89.505, 23.175),
    "satkhira": ("Satkhira", "khulna", 89.075, 22.717),
    "barishal": ("Barishal", "barishal", 90.362, 22.702),
    "barguna": ("Barguna", "barishal", 90.118, 22.159),
    "bhola": ("Bhola", "barishal", 90.641, 22.689),
    "jhalokathi": ("Jhalokathi", "barishal", 90.199, 22.643),
    "patuakhali": ("Patuakhali", "barishal", 90.331, 22.359),
    "pirojpur": ("Pirojpur", "barishal", 89.969, 22.579),
    "rangpur": ("Rangpur", "rangpur", 89.251, 25.75),
    "dinajpur": ("Dinajpur", "rangpur", 88.635, 25.626),
    "gaibandha": ("Gaibandha", "rangpur", 89.548, 25.331),
    "kurigram": ("Kurigram", "rangpur", 89.643, 25.813),
    "lalmonirhat": ("Lalmonirhat", "rangpur", 89.446, 25.916),
    "nilphamari": ("Nilphamari", "rangpur", 88.853, 25.934),
    "panchagarh": ("Panchagarh", "rangpur", 88.556, 26.332),
    "thakurgaon": ("Thakurgaon", "rangpur", 88.463, 26.033),
    "mymensingh": ("Mymensingh", "mymensingh", 90.402, 24.754),
    "jamalpur": ("Jamalpur", "mymensingh", 89.944, 24.926),
    "netrokona": ("Netrokona", "mymensingh", 90.733, 24.885),
    "sherpur": ("Sherpur", "mymensingh", 90.015, 25.023),
}
CITIES: dict[str, dict] = {k: {"name": name, "division": division, "center": (lng, lat)} for k, (name, division, lng, lat) in _ROWS.items()}
DIVISIONS: dict[str, str] = {k: CITIES[k]["name"] for k in dict.fromkeys(c["division"] for c in CITIES.values())}
# The borders are simplified to about 300 m (geoBoundaries), so a line may stand 500 m outside.
_BORDERS: dict[str, list] = json.loads((Path(__file__).parent / "borders.json").read_text(encoding="utf8"))
_SLACK = 0.005


def areas(cities: list[str]) -> str:
    """Where somebody works, in few words: whole divisions first, then single districts."""
    if len(cities) == len(CITIES):
        return "All of Bangladesh"
    whole = [d for d in DIVISIONS if all(c in cities for c, v in CITIES.items() if v["division"] == d)]
    return ", ".join([f"{DIVISIONS[d]} Division" for d in whole] + [CITIES[c]["name"] for c in cities if CITIES[c]["division"] not in whole])


def _in_ring(ring: list, x: float, y: float) -> bool:
    hit = near = False
    for (ax, ay), (bx, by) in zip(ring, ring[1:]):
        if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax:
            hit = not hit
        long = (bx - ax) ** 2 + (by - ay) ** 2
        t = max(0, min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / long)) if long else 0
        near = near or (x - ax - t * (bx - ax)) ** 2 + (y - ay - t * (by - ay)) ** 2 < _SLACK ** 2
    return hit or near


def inside(line: list, city: str) -> bool:
    return all(any(_in_ring(ring, lng, lat) for ring in _BORDERS[city]) for lng, lat in line)
