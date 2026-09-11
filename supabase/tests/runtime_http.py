"""Real HTTP probes for Issue #3. Credentials stay in an operator-only temp file."""
import argparse
import json
import os
import secrets
import sys
import urllib.error
import urllib.request
import uuid
from datetime import datetime, timezone
from pathlib import Path

PROJECT = "wppxliwjbrnrougrdmos"
URL = f"https://{PROJECT}.supabase.co"
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("phase", choices=["signup", "data-api", "anon"])
parser.add_argument("--state", type=Path, required=True)
parser.add_argument("--log", type=Path, required=True)
parser.add_argument("--email-domain", default="example.invalid")
parser.add_argument("--email-a", help="Operator-authorized controlled signup address for A")
parser.add_argument("--email-b", help="Operator-authorized controlled signup address for B")
args = parser.parse_args()
if bool(args.email_a) != bool(args.email_b):
    parser.error("Provide both controlled email addresses together")
key = os.environ["RELIO_DEV_PUBLISHABLE_KEY"]
events = []
state = json.loads(args.state.read_text()) if args.state.exists() else {"project": PROJECT, "users": {}}
if state["project"] != PROJECT:
    raise SystemExit("Refusing state for a different project")


def record(case, passed, **details):
    event = {"case": case, "passed": passed, **details}
    events.append(event)
    print(json.dumps(event))


def request(method, path, payload=None, token=None):
    headers = {"apikey": key, "Content-Type": "application/json", "Prefer": "return=representation"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(URL + path, method=method, headers=headers,
                                 data=None if payload is None else json.dumps(payload).encode())
    try:
        with urllib.request.urlopen(req, timeout=30) as response:
            status, raw = response.status, response.read()
    except urllib.error.HTTPError as error:
        status, raw = error.code, error.read()
    return status, json.loads(raw) if raw else None


def save():
    # Never commit state: it contains passwords and real sessions.
    args.state.parent.mkdir(parents=True, exist_ok=True)
    args.state.write_text(json.dumps(state), encoding="utf-8")
    args.log.parent.mkdir(parents=True, exist_ok=True)
    args.log.write_text(json.dumps({"project": PROJECT, "recorded_at": datetime.now(timezone.utc).isoformat(),
                                    "phase": args.phase, "events": events}, indent=2), encoding="utf-8")


def signup():
    for label in ["A", "B"]:
        if label in state["users"]:
            raise RuntimeError("Existing signup state; preserve evidence and do not blindly repeat signup")
        email = (args.email_a if label == "A" else args.email_b) or f"relio-issue3-{label.lower()}-{uuid.uuid4().hex[:12]}@{args.email_domain}"
        user = {"email": email,
                "password": secrets.token_urlsafe(32), "full_name": f"RELIO HTTP test {label}"}
        status, body = request("POST", "/auth/v1/signup", {
            "email": user["email"], "password": user["password"], "data": {"full_name": user["full_name"]}})
        response_user = (body.get("user") or body) if isinstance(body, dict) else {}
        user["id"] = response_user.get("id")
        user["access_token"] = body.get("access_token") if isinstance(body, dict) else None
        user["refresh_token"] = body.get("refresh_token") if isinstance(body, dict) else None
        state["users"][label] = user
        passed = status in (200, 201) and bool(user["id"])
        record(f"Auth HTTP signup {label}", passed, http_status=status, user_id=user["id"],
               session_issued=bool(user["access_token"]),
               error=None if passed else {k: str(body.get(k)).replace(email, "[test-email]") for k in ["code", "error_code", "msg", "message"]})
        if not passed:
            return


def data_api():
    if set(state["users"]) != {"A", "B"} or not all(u.get("access_token") for u in state["users"].values()):
        record("Data API prerequisite", False, reason="Two real Auth-issued sessions required; no JWT is fabricated")
        return
    for label, user in state["users"].items():
        token = user["access_token"]
        status, rows = request("GET", "/rest/v1/profiles?select=user_id,full_name", token=token)
        record(f"Auth HTTP profile {label}", status == 200 and rows == [{"user_id": user["id"], "full_name": user["full_name"]}], http_status=status)
        user["account_id"] = str(uuid.uuid4())
        status, rows = request("POST", "/rest/v1/accounts", {"id": user["account_id"], "user_id": user["id"], "name": f"HTTP {label}", "account_type": "cash"}, token)
        record(f"Data API create own account {label}", status == 201 and len(rows) == 1, http_status=status)
        if status != 201:
            return
        user["transaction_id"] = str(uuid.uuid4())
        status, rows = request("POST", "/rest/v1/transactions", {
            "id": user["transaction_id"], "user_id": user["id"], "kind": "expense", "amount_minor": 1,
            "source_account_id": user["account_id"], "category_id": "10000000-0000-4000-8000-000000000001",
            "occurred_at": datetime.now(timezone.utc).isoformat()}, token)
        record(f"Data API create own transaction {label}", status == 201 and len(rows) == 1, http_status=status)
        if status != 201:
            return
    for label, other_label in [("A", "B"), ("B", "A")]:
        user, other = state["users"][label], state["users"][other_label]
        token = user["access_token"]
        for table, field in [("accounts", "account_id"), ("transactions", "transaction_id")]:
            path = f"/rest/v1/{table}?id=eq.{other[field]}"
            status, rows = request("GET", path, token=token)
            record(f"JWT RLS {label} cannot select {other_label} {table}", status == 200 and rows == [], http_status=status)
            status, rows = request("PATCH", path, {"revision": 2}, token)
            record(f"JWT RLS {label} cannot update {other_label} {table}", status in (200, 204) and rows in ([], None), http_status=status)
            status, body = request("DELETE", f"/rest/v1/{table}?id=eq.{user[field]}", token=token)
            record(f"Authenticated hard DELETE {table} {label}", status == 403 and body.get("code") == "42501", http_status=status, sqlstate=body.get("code"))
        status, body = request("POST", "/rest/v1/transactions", {
            "id": str(uuid.uuid4()), "user_id": user["id"], "kind": "expense", "amount_minor": 1,
            "source_account_id": other["account_id"], "category_id": "10000000-0000-4000-8000-000000000001",
            "occurred_at": datetime.now(timezone.utc).isoformat()}, token)
        record(f"JWT RLS {label} foreign account insert", status >= 400 and body.get("code") == "23503", http_status=status, sqlstate=body.get("code"))
        for table in ["profiles", "categories", "budgets", "recurring_templates", "savings_goals", "goal_contributions", "notifications"]:
            status, body = request("DELETE", f"/rest/v1/{table}?user_id=eq.{user['id']}", token=token)
            record(f"Authenticated hard DELETE {table} {label}", status == 403 and body.get("code") == "42501", http_status=status, sqlstate=body.get("code"))
    anonymous()


def anonymous():
    for table in ["profiles", "accounts", "transactions", "budgets", "recurring_templates", "savings_goals", "goal_contributions", "notifications"]:
        status, body = request("GET", f"/rest/v1/{table}?select=*")
        record(f"Anonymous Data API {table}", status in (401, 403) and body.get("code") == "42501", http_status=status, sqlstate=body.get("code"))


try:
    {"signup": signup, "data-api": data_api, "anon": anonymous}[args.phase]()
except Exception as error:
    # Do not print request headers, credential-bearing state, or raw Auth bodies.
    record("Operator HTTP exception", False, exception_type=type(error).__name__)
finally:
    save()
sys.exit(0 if events and all(e["passed"] for e in events) else 1)
