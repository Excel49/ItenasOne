"""Apply or roll back versioned SQL migrations using the Postgres container's psql."""

from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DB_SCHEMA = {
    "auth-user": ("auth_schema", "auth_migrator"),
    "complaint-ticket": ("complaint_schema", "complaint_migrator"),
    "lost-found": ("lost_found_schema", "lost_found_migrator"),
    "directory-notification": (
        "directory_notification_schema",
        "directory_migrator",
    ),
}
VERSION_RE = re.compile(r"^[0-9]{3}_[a-z0-9_]+$")


def read_env() -> dict[str, str]:
    """Read the simple KEY=VALUE subset used by this project's .env file."""
    values: dict[str, str] = {}
    env_file = ROOT / ".env"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            values[key.strip()] = value.strip().strip("\"'")
    values.update(os.environ)
    return values


def psql(user: str, *args: str, capture: bool = False) -> str:
    command = [
        "docker",
        "compose",
        "exec",
        "-T",
        "postgres",
        "psql",
        "-X",
        "-v",
        "ON_ERROR_STOP=1",
        "-U",
        user,
        "-d",
        read_env().get("POSTGRES_DB", "itenas_one"),
        *args,
    ]
    result = subprocess.run(
        command,
        cwd=ROOT,
        check=True,
        text=True,
        capture_output=capture,
    )
    return result.stdout.strip() if capture else ""


def applied_versions(schema: str, owner: str) -> set[str]:
    rows = psql(
        owner,
        "-Atqc",
        f"SELECT version FROM {schema}.schema_migrations ORDER BY version",
        capture=True,
    )
    return set(rows.splitlines()) if rows else set()


def run_up(service: str, schema: str, owner: str, migration: Path) -> None:
    version = migration.name.removesuffix(".up.sql")
    if not VERSION_RE.fullmatch(version):
        raise ValueError(f"Invalid migration filename: {migration.name}")
    container_path = f"/migrations/{service}/migrations/{migration.name}"
    print(f"Applying {service}/{migration.name}", flush=True)
    psql(
        owner,
        "-c",
        "BEGIN",
        "-f",
        container_path,
        "-c",
        f"INSERT INTO {schema}.schema_migrations(version) VALUES ('{version}')",
        "-c",
        "COMMIT",
    )


def apply(service_names: list[str]) -> None:
    for service in service_names:
        schema, owner = DB_SCHEMA[service]
        migration_dir = ROOT / "services" / service / "migrations"
        applied = applied_versions(schema, owner)
        migrations = sorted(migration_dir.glob("*.up.sql"))
        for migration in migrations:
            version = migration.name.removesuffix(".up.sql")
            if version not in applied:
                run_up(service, schema, owner, migration)
        if not migrations:
            print(f"No migrations found for {service}")


def rollback(service: str) -> None:
    schema, owner = DB_SCHEMA[service]
    applied = applied_versions(schema, owner)
    if not applied:
        print(f"No applied migrations for {service}")
        return
    version = sorted(applied)[-1]
    down = ROOT / "services" / service / "migrations" / f"{version}.down.sql"
    if not down.is_file():
        raise FileNotFoundError(f"Rollback file is missing: {down}")
    container_path = f"/migrations/{service}/migrations/{down.name}"
    print(f"Rolling back {service}/{down.name}", flush=True)
    psql(
        owner,
        "-c",
        "BEGIN",
        "-f",
        container_path,
        "-c",
        f"DELETE FROM {schema}.schema_migrations WHERE version = '{version}'",
        "-c",
        "COMMIT",
    )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    subparsers = parser.add_subparsers(dest="command", required=True)
    apply_parser = subparsers.add_parser("apply", help="Apply all pending service migrations")
    apply_parser.add_argument(
        "--service", choices=[*DB_SCHEMA, "all"], default="all"
    )
    rollback_parser = subparsers.add_parser(
        "rollback", help="Roll back the most recent migration for one service"
    )
    rollback_parser.add_argument("service", choices=list(DB_SCHEMA))
    args = parser.parse_args()
    try:
        if args.command == "apply":
            services = list(DB_SCHEMA) if args.service == "all" else [args.service]
            apply(services)
        else:
            rollback(args.service)
    except (OSError, subprocess.CalledProcessError, ValueError) as error:
        print(f"Migration failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

