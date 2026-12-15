from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
SPEC = ROOT / "docs" / "openapi.yaml"
OUTPUT = ROOT / "docs" / "qa-endpoint-matrix.md"

# Statuses below reflect only endpoint-level flows explicitly recorded in the
# prior live QA report. OpenAPI parity and unit tests are not runtime endpoint tests.
LIVE_PASS = {
    ("post", "/auth/register"), ("post", "/auth/login"), ("post", "/auth/refresh"),
    ("post", "/auth/logout"), ("get", "/auth/profile"), ("patch", "/auth/profile"),
    ("get", "/auth/admin/users"),
    ("patch", "/auth/admin/users/{id}/role"), ("patch", "/auth/admin/users/{id}/status"),
    ("get", "/complaints/categories"), ("post", "/complaints"),
    ("get", "/complaints/mine"), ("get", "/complaints"),
    ("get", "/complaints/track/{tracking_code}"), ("get", "/complaints/{id}"),
    ("get", "/complaints/{id}/history"), ("patch", "/complaints/{id}/additional-data"),
    ("patch", "/complaints/{id}/status"), ("patch", "/complaints/{id}/assignment"),
    ("get", "/complaints/statistics"),
    ("get", "/lost-found/items"), ("post", "/lost-found/items"),
    ("get", "/lost-found/items/track/{tracking_code}"), ("get", "/lost-found/items/{id}"),
    ("get", "/lost-found/items/{id}/history"), ("post", "/lost-found/items/{id}/claims"),
    ("get", "/lost-found/claims"), ("patch", "/lost-found/claims/{id}/decision"),
    ("post", "/lost-found/claims/{id}/handover"), ("patch", "/lost-found/items/{id}/status"),
    ("get", "/directory/units"), ("post", "/directory/units"),
    ("get", "/directory/facilities"), ("post", "/directory/facilities"),
    ("get", "/notifications"), ("patch", "/notifications/{id}/read"),
}
LIVE_PARTIAL = {
    ("post", "/complaints/{id}/attachments"),
}


def render():
    spec = yaml.safe_load(SPEC.read_text(encoding="utf-8"))
    lines = [
        "# Endpoint QA Matrix",
        "",
        "This matrix covers every non-internal operation in `docs/openapi.yaml`. Statuses marked PASS/PARTIAL are from the documented prior live QA baseline (11 Dec 2026); they are not new runtime checks in this pass. Docker Desktop's Linux engine is unavailable in the current session, so no current endpoint request could be executed. OpenAPI parity is not treated as a runtime pass.",
        "",
        "`NOT TESTED` rows still require valid, invalid, unauthenticated, wrong-role, not-found, and owner-isolation scenarios as applicable. For protected paths, the expected unauthenticated/invalid-token result is 401 and wrong-role result is 403; for public paths, no token is allowed. Validation and missing-resource expectations follow the listed OpenAPI responses and service validation rules.",
        "",
        "| Method | Path | Purpose | Allowed role | Expected valid result | Negative scenarios to verify | Actual result / evidence | Status |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for path, path_item in spec["paths"].items():
        for method, operation in path_item.items():
            if method.lower() not in {"get", "post", "put", "patch", "delete"}:
                continue
            key = (method.lower(), path)
            roles = ", ".join(operation.get("x-allowed-roles", ["See security policy"]))
            successes = [code for code in operation.get("responses", {}) if str(code).startswith("2")]
            expected = ", ".join(f"HTTP {code}" for code in successes) or "2xx per contract"
            public = "PUB" in roles.split(", ")
            negatives = "invalid input, duplicate, missing resource where applicable"
            if not public:
                negatives += "; missing/invalid token 401; unauthorized role 403; owner isolation where applicable"
            if key in LIVE_PASS:
                actual = "Representative live workflow recorded in `docs/qa-report.md`; not all edge cases exercised."
                status = "PASS"
            elif key in LIVE_PARTIAL:
                actual = "Storage unit validation passed; authenticated route persistence/download and owner isolation were not exercised."
                status = "PARTIAL"
            else:
                actual = "Not exercised in recorded live tests; current Docker engine unavailable."
                status = "NOT TESTED"
            cells = [method.upper(), path, operation.get("summary", "").replace("|", "\\|"), roles, expected, negatives, actual, status]
            lines.append("| " + " | ".join(cell.replace("\n", " ") for cell in cells) + " |")
    lines.extend([
        "",
        "## Current-pass limits",
        "",
        "- Current Compose/API runtime checks: BLOCKED because the Docker CLI cannot connect to `dockerDesktopLinuxEngine` (named pipe unavailable).",
        "- Authenticated upload through Gateway to persistent volume and metadata/readback: NOT TESTED in this pass.",
        "- Browser role flows and desktop/tablet/mobile visual checks: BLOCKED; no permitted browser automation is available in this session.",
        "- Runtime test for the new ADM unit-association endpoint: NOT TESTED in this pass.",
        "- Run `python scripts/generate-qa-endpoint-matrix.py` after updating `docs/openapi.yaml` and the explicit QA evidence map in this script.",
        "",
    ])
    OUTPUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"Generated endpoint QA matrix ({sum(1 for path in spec['paths'].values() for method in path if method.lower() in {'get', 'post', 'put', 'patch', 'delete'})} operations)")


if __name__ == "__main__":
    render()
