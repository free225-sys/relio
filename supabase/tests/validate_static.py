"""Parse RELIO SQL without a database. This never reports runtime test passes."""
import argparse
import re
import sys
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--parser-path", type=Path, help="Optional local pip --target directory")
args = parser.parse_args()
if args.parser_path:
    sys.path.insert(0, str(args.parser_path.resolve()))

from pglast import parse_plpgsql, parse_sql  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
MIGRATION = ROOT / "supabase/migrations/0001_initial_schema.sql"
HARNESS = ROOT / "supabase/tests/integrity_rls.sql"


def check(condition, message):
    if not condition:
        raise SystemExit("FAIL static: " + message)


for path in (MIGRATION, ROOT / "supabase/seed.sql", HARNESS):
    source = path.read_text(encoding="utf-8")
    # Only psql client directives are stripped; no SQL or function body is mocked.
    sql = "\n".join(line for line in source.splitlines() if not line.startswith("\\"))
    statements = parse_sql(sql)
    functions = parse_plpgsql(sql)
    print(f"PARSED {path.relative_to(ROOT)}: {len(statements)} SQL statements, "
          f"{len(functions)} PL/pgSQL functions/blocks")
    if path == HARNESS:
        queries = re.findall(r"\$q\$(.*?)\$q\$", source, re.S)
        for query in queries:
            parse_sql(query)
        print(f"PARSED {len(queries)} embedded harness commands")

migration = MIGRATION.read_text(encoding="utf-8")
harness = HARNESS.read_text(encoding="utf-8")
plan = (ROOT / "docs/RLS_TEST_PLAN.md").read_text(encoding="utf-8")
check(list((ROOT / "supabase/migrations").glob("*.sql")) == [MIGRATION],
      "only unapplied 0001 may exist for this patch")
check("-- Status: PRE-APPLY" in migration, "0001 must remain PRE-APPLY")
check("\\set ON_ERROR_STOP on" in harness and "\nrollback;" in harness,
      "harness must stop on errors and roll back")
check(not re.search(r"^\s*(commit|\\i|\\ir)\b", harness, re.M | re.I),
      "harness must not commit fixtures or include/apply migrations")
planned_ids = set(re.findall(r"\*\*([A-Z]+-\d{3}):?\*\*", plan))
harness_ids = set(re.findall(r"'([A-Z]+-\d{3})(?: |')", harness))
required_ids = {"BAL-005", "REV-005", "ACC-004", "ACC-002", "SAV-001",
                "REV-006", "RPC-001", "NOTIF-004", "APPLY-001"}
check(required_ids <= planned_ids, "all Issue #2 required IDs must be documented")
check(planned_ids <= harness_ids, "missing executable cases: " + str(planned_ids - harness_ids))
print(f"CHECKED {len(planned_ids)} documented test IDs have executable assertions")

# Audit the complete helper surface, including newly added trigger functions.
function_names = set(re.findall(r"create or replace function public\.(relio_\w+)\(", migration))
revoked_names = set(re.findall(
    r"revoke execute on function public\.(relio_\w+)\([^;]*?\) from public, anon, authenticated;",
    migration))
check(function_names == revoked_names, "every RELIO function must revoke all three client principals")
check("perform public.relio_assert_category(" not in migration,
      "revoked helper must not break invoker validators")
check(migration.count("security definer") == 1,
      "only existing Auth signup function may use SECURITY DEFINER")
check("'40001'" not in migration, "business conflicts must not use transient SQLSTATE")
# SQL format() requires %s/%I/%L, unlike PL/pgSQL RAISE's bare % syntax.
for template in re.findall(r"format\(\s*'([^']*)'", migration):
    check(not re.search(r"%(?![sIL%])", template), "invalid SQL format() placeholder")
print(f"CHECKED revocations for {len(function_names)} RELIO functions and format templates")
print("PASS static validation only. ALL database/RLS/Auth/APPLY cases: PENDING Supabase DEV.")
