"""Regenerate the idempotent Postgres schema-sync SQL from the models.

Usage (Windows PowerShell, from backend\\):
    .venv\\Scripts\\Activate.ps1
    python generate_sync_sql.py

Writes migrations/manual/2026-12-18-sync-schema.sql. Run this whenever a
model gains a table/column, then apply the SQL (Supabase SQL Editor paste)
or run sync_schema.py against the live database.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.schema_sync import generate_postgres_sql, load_all_models  # noqa: E402

OUTPUT = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                      "migrations", "manual", "2026-12-18-sync-schema.sql")


def main():
    metadata = load_all_models()
    sql = generate_postgres_sql(metadata)
    os.makedirs(os.path.dirname(OUTPUT), exist_ok=True)
    with open(OUTPUT, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(sql)
    columns = sum(len(t.columns) for t in metadata.tables.values())
    print(f"Wrote {OUTPUT}")
    print(f"  {len(metadata.tables)} tables, {columns} columns covered")
    return 0


if __name__ == "__main__":
    sys.exit(main())
