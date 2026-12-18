"""Sync an existing database (Supabase Postgres or SQLite) to the models.

Adds any missing tables/columns/indexes/foreign keys and drops the legacy
``users.plain_password`` column. Idempotent — safe to run repeatedly; the
second run reports "already in sync". No data is deleted or rewritten.

Usage (Windows PowerShell, from backend\\):
    .venv\\Scripts\\Activate.ps1
    python sync_schema.py            # uses DATABASE_URL from backend\\.env
    python sync_schema.py --dry-run  # print what would change, apply nothing

Alternative without running Python against the DB: paste
migrations\\manual\\2026-12-18-sync-schema.sql into the Supabase SQL Editor.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

BASE_DIR = os.path.dirname(os.path.abspath(__file__))


def database_url():
    env_path = os.path.join(BASE_DIR, ".env")
    try:
        from dotenv import load_dotenv
        load_dotenv(env_path)
    except ImportError:
        if os.path.exists(env_path):
            with open(env_path, encoding="utf-8") as fh:
                for line in fh:
                    line = line.strip()
                    if line and not line.startswith("#") and "=" in line:
                        key, _, value = line.partition("=")
                        os.environ.setdefault(key.strip(),
                                              value.strip().strip('"').strip("'"))
    url = os.getenv("DATABASE_URL", "").strip()
    if url.startswith("postgres://"):  # SQLAlchemy 2 needs postgresql://
        url = "postgresql://" + url[len("postgres://"):]
    return url


def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    dry_run = "--dry-run" in argv
    url = database_url()
    if not url:
        print("ERROR: DATABASE_URL is not set.")
        print("Copy .env.example to .env and set DATABASE_URL to your")
        print("Supabase Postgres connection string, then re-run:")
        print("    python sync_schema.py")
        return 2

    from sqlalchemy import create_engine
    from app.schema_sync import load_all_models, sync_engine

    # Never print the URL itself — it contains the database password.
    scheme = url.split("://", 1)[0]
    print(f"Syncing schema ({scheme}){' [dry-run]' if dry_run else ''} ...")
    engine = create_engine(url)
    try:
        report = sync_engine(engine, load_all_models(), dry_run=dry_run)
    finally:
        engine.dispose()

    for change in report["changes"]:
        print(f"  + {change}")
    for skipped in report["skipped"]:
        print(f"  ! skipped {skipped}")
    for error in report["errors"]:
        print(f"  x {error}")
    if not report["changes"] and not report["errors"]:
        print("  Already in sync — nothing to do.")
    elif report["errors"]:
        print(f"Done with {len(report['errors'])} error(s) — see above. "
              "Fix the cause and re-run; the sync is idempotent.")
        return 1
    else:
        print(f"Done: {len(report['changes'])} change(s) applied. "
              "Restart the backend and the missing-column errors are gone.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
