import os
import sys
from collections.abc import Generator
from pathlib import Path

import psycopg
import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy.engine import URL, make_url
from sqlmodel import Session

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_DIR.parent
ENV_FILE = REPO_ROOT / ".env"
TEST_DATABASE_NAME = "blog_test"


def _read_env_file(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.exists():
        return values
    for raw_line in path.read_text().splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


def _resolve_base_url() -> URL:
    database_url = os.environ.get("DATABASE_URL") or _read_env_file(ENV_FILE).get(
        "DATABASE_URL"
    )
    if not database_url:
        raise RuntimeError(
            "DATABASE_URL is not set; copy .env.example to .env or export DATABASE_URL."
        )
    return make_url(database_url)


def _psycopg_dsn(url: URL) -> str:
    return url.set(drivername="postgresql").render_as_string(hide_password=False)


_BASE_URL = _resolve_base_url()
_adjusted_database = _BASE_URL.database
assert _adjusted_database is not None
assert TEST_DATABASE_NAME.endswith("_test")
TEST_DATABASE_URL = _BASE_URL.set(database=TEST_DATABASE_NAME)
ADMIN_DATABASE_URL = _BASE_URL.set(database="postgres")

# Environment variables override .env in pydantic-settings, so set this before
# any app module imports app.core.config.
os.environ["DATABASE_URL"] = TEST_DATABASE_URL.render_as_string(hide_password=False)
os.environ["AUTO_BACKUP_ENABLED"] = "false"

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


@pytest.fixture(scope="session")
def test_database() -> Generator[None]:
    admin_dsn = _psycopg_dsn(ADMIN_DATABASE_URL)
    with psycopg.connect(admin_dsn, autocommit=True) as connection:
        connection.execute(
            f'DROP DATABASE IF EXISTS "{TEST_DATABASE_NAME}" WITH (FORCE)'
        )
        connection.execute(f'CREATE DATABASE "{TEST_DATABASE_NAME}"')

    try:
        alembic_config = Config(str(BACKEND_DIR / "alembic.ini"))
        alembic_config.set_main_option(
            "script_location", str(BACKEND_DIR / "app" / "alembic")
        )
        alembic_config.set_main_option("prepend_sys_path", str(BACKEND_DIR))
        command.upgrade(alembic_config, "head")
        yield
    finally:
        with psycopg.connect(admin_dsn, autocommit=True) as connection:
            connection.execute(
                f'DROP DATABASE IF EXISTS "{TEST_DATABASE_NAME}" WITH (FORCE)'
            )


@pytest.fixture
def db_session(test_database: None) -> Generator[Session]:
    from app.core.db import engine

    with engine.connect() as connection:
        transaction = connection.begin()
        session = Session(bind=connection, join_transaction_mode="create_savepoint")
        try:
            yield session
        finally:
            session.close()
            transaction.rollback()


@pytest.fixture
def client(db_session: Session) -> Generator[TestClient]:
    from app.api.deps import get_db
    from app.main import app

    def override_get_db() -> Generator[Session]:
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
