"""One small pool of connections. On Vercel it goes through Supabase's transaction pooler."""
import os
from contextlib import contextmanager
from functools import lru_cache

from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from . import settings


def _url() -> str:
    if settings.DATABASE_URL and not settings.LOCAL:
        return settings.DATABASE_URL
    import pgserver  # Only on localhost, before the Supabase keys are there.

    return pgserver.get_server(settings.ROOT / os.getenv("LOCAL_DATA", ".data"), cleanup_mode=None).get_uri()


@lru_cache(maxsize=2)
def pool(name: str = "main") -> ConnectionPool:
    """Counting has its own few connections: an AI answer keeps one of the main ones while it waits, and must never wait for a second."""
    # The transaction pooler cannot keep prepared statements.
    return ConnectionPool(_url(), min_size=0, max_size=10 if name == "main" else 2, timeout=15, max_idle=60, open=True, check=ConnectionPool.check_connection,
                          kwargs={"row_factory": dict_row, "prepare_threshold": None})


@contextmanager
def tx(write: bool = False, name: str = "main"):
    with pool(name).connection() as db:
        # Our tables have their own schema, so another app in the same database never mixes with them.
        db.execute("set local search_path to oligoli, public, extensions")
        if write:
            # One writer at a time, so two answers in the same moment cannot both be the first.
            db.execute("select pg_advisory_xact_lock(1717)")
        yield db
