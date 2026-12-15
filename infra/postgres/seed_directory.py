"""Apply the idempotent campus directory seed to the running Postgres service."""
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
SEED = ROOT / "infra" / "postgres" / "seeds" / "directory-campus.sql"
COMMAND = [
    "docker", "compose", "exec", "-T", "postgres", "sh", "-c",
    'exec psql -X -v ON_ERROR_STOP=1 -U directory_migrator -d "$POSTGRES_DB"',
]


def main() -> int:
    try:
        result = subprocess.run(
            COMMAND,
            cwd=ROOT,
            input=SEED.read_text(encoding="utf-8"),
            text=True,
            encoding="utf-8",
            check=False,
        )
    except OSError as error:
        print(f"Directory seed could not run: {error}", file=sys.stderr)
        return 1
    if result.returncode:
        print(f"Directory seed failed with exit code {result.returncode}", file=sys.stderr)
    else:
        print("Campus directory seed applied (idempotent; existing non-demo entries preserved).")
    return result.returncode


if __name__ == "__main__":
    raise SystemExit(main())
