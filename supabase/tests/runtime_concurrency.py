"""Issue #3: actual PostgreSQL sessions, observed blockers, and opposite transfers."""
import argparse
import json
import sys
import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--service", default="relio_dev")
parser.add_argument("--driver-path", type=Path)
parser.add_argument("--log", type=Path, required=True)
parser.add_argument("--rounds", type=int, default=5)
args = parser.parse_args()
if args.driver_path:
    sys.path.insert(0, str(args.driver_path.resolve()))
import psycopg  # noqa: E402

PROJECT = "wppxliwjbrnrougrdmos"
USER = uuid.uuid4()
events = []


def log(case, **details):
    event = {"case": case, **details}
    events.append(event)
    args.log.parent.mkdir(parents=True, exist_ok=True)
    args.log.write_text(json.dumps({"project": PROJECT, "fixture_user": str(USER),
        "recorded_at": datetime.now(timezone.utc).isoformat(), "events": events}, indent=2, default=str), encoding="utf-8")
    print(json.dumps(event, default=str), flush=True)


def connect(name):
    c = psycopg.connect(service=args.service, sslmode="require", autocommit=True,
                        application_name="relio-issue3-" + name, connect_timeout=15)
    # Never allow this disposable-fixture runner to operate on a different project.
    if PROJECT not in c.info.host and PROJECT not in c.info.user:
        c.close()
        raise RuntimeError("Connection does not identify the authorized DEV project")
    return c


def begin(c):
    c.execute("begin")
    c.execute("set local role authenticated")
    c.execute("set local statement_timeout='15s'")
    c.execute("select set_config('request.jwt.claim.sub',%s,true), set_config('request.jwt.claims',%s,true)",
              (str(USER), json.dumps({"sub": str(USER), "role": "authenticated"})))


def transfer(c, tx, source, destination, deleted=False):
    c.execute("""insert into public.transactions
      (id,user_id,kind,amount_minor,source_account_id,destination_account_id,occurred_at,deleted_at)
      values (%s,%s,'transfer',100,%s,%s,now(),case when %s then now() else null end)""",
      (tx, USER, source, destination, deleted))


def delete_account(c, account):
    c.execute("update public.accounts set deleted_at=now(),revision=2 where id=%s", (account,))


def fixture_pair(admin):
    source, destination = uuid.uuid4(), uuid.uuid4()
    begin(admin)
    admin.execute("""insert into public.accounts(id,user_id,name,account_type)
      values (%s,%s,'Issue3 source','cash'),(%s,%s,'Issue3 destination','cash')""",
      (source, USER, destination, USER))
    admin.execute("commit")
    return source, destination


def account_case(admin, mode, end):
    source, destination = fixture_pair(admin)
    tx = uuid.uuid4()
    account = source if end == "source" else destination
    if mode == "restore":
        begin(admin)
        transfer(admin, tx, source, destination, deleted=True)
        admin.execute("commit")
    with connect("holder") as holder, connect("contender") as contender:
        begin(holder)
        if mode == "transaction-first":
            transfer(holder, tx, source, destination)
        else:
            delete_account(holder, account)
        start = threading.Event()

        def compete():
            begin(contender)
            start.set()
            began = time.monotonic()
            result = {"sqlstate": "00000", "message": "operation succeeded"}
            try:
                if mode == "transaction-first":
                    delete_account(contender, account)
                elif mode == "restore":
                    contender.execute("update public.transactions set deleted_at=null,revision=2 where id=%s", (tx,))
                else:
                    transfer(contender, tx, source, destination)
            except psycopg.Error as error:
                result = {"sqlstate": error.sqlstate, "message": error.diag.message_primary}
            finally:
                contender.execute("rollback")
            return {**result, "elapsed_seconds": time.monotonic() - began}

        observed = []
        with ThreadPoolExecutor(max_workers=1) as pool:
            future = pool.submit(compete)
            if not start.wait(5):
                holder.execute("rollback")
                raise RuntimeError("Contender did not start")
            deadline = time.monotonic() + 5
            while time.monotonic() < deadline and not future.done():
                blockers = admin.execute("select pg_blocking_pids(%s)", (contender.info.backend_pid,)).fetchone()[0]
                if holder.info.backend_pid in blockers:
                    observed = blockers
                    break
                time.sleep(0.05)
            holder.execute("commit")
            result = future.result(timeout=20)
        expected = "23514" if mode == "transaction-first" else "23503"
        passed = bool(observed) and result["sqlstate"] == expected
        log(f"ACC-004 {mode} {end}", passed=passed, source=source, destination=destination,
            transaction=tx, holder_pid=holder.info.backend_pid, contender_pid=contender.info.backend_pid,
            observed_blocking_pids=observed, expected_sqlstate=expected, **result)
        if not passed:
            raise RuntimeError("ACC-004 failed; evidence preserved")


def opposite_case(admin, round_number):
    source, destination = fixture_pair(admin)
    ready = threading.Barrier(2)
    release = threading.Event()
    inserted = [threading.Event(), threading.Event()]

    def worker(index, src, dst):
        with connect(f"opposite-{index}") as connection:
            begin(connection)
            ready.wait(timeout=10)
            started = time.monotonic()
            result = {"sqlstate": "00000", "message": "insert succeeded"}
            try:
                transfer(connection, uuid.uuid4(), src, dst)
            except psycopg.Error as error:
                result = {"sqlstate": error.sqlstate, "message": error.diag.message_primary}
            finally:
                inserted[index].set()
            release.wait(timeout=20)
            connection.execute("commit" if result["sqlstate"] == "00000" else "rollback")
            return {**result, "pid": connection.info.backend_pid, "elapsed_seconds": time.monotonic() - started}

    with ThreadPoolExecutor(max_workers=2) as pool:
        first = pool.submit(worker, 0, source, destination)
        second = pool.submit(worker, 1, destination, source)
        try:
            first_inserted = inserted[0].wait(10)
            second_inserted = inserted[1].wait(10)
            overlap = first_inserted and second_inserted
        finally:
            release.set()
        results = [first.result(timeout=25), second.result(timeout=25)]
    # 40P01 is an observed DB deadlock, never reclassified as a 23514 revision error.
    deadlocks = sum(r["sqlstate"] == "40P01" for r in results)
    wealth = admin.execute("select sum(balance_minor) from public.account_balances where account_id in (%s,%s)",
                           (source, destination)).fetchone()[0]
    passed = overlap and all(r["sqlstate"] in ("00000", "40P01") for r in results) and wealth == 0
    log(f"Opposite transfers round {round_number}", passed=passed, both_attempts_before_commit=overlap,
        deadlocks_40P01=deadlocks, total_wealth=wealth, results=results)
    if not passed:
        raise RuntimeError("Opposite-transfer probe failed; evidence preserved")


exit_code = 1
try:
    with connect("operator") as admin:
        version = admin.execute("select version(),current_user").fetchone()
        log("Operator connection", version=version[0], role=version[1])
        admin.execute("insert into auth.users(id,raw_user_meta_data) values (%s,%s::jsonb)",
                      (USER, json.dumps({"full_name": "RELIO direct concurrency fixture"})))
        try:
            for mode in ["transaction-first", "account-first", "restore"]:
                for end in ["source", "destination"]:
                    account_case(admin, mode, end)
            for round_number in range(1, args.rounds + 1):
                opposite_case(admin, round_number)
            exit_code = 0
        finally:
            admin.execute("rollback")
            # Operator cleanup is restricted to this run's generated disposable Auth UUID.
            deleted = admin.execute("delete from auth.users where id=%s", (USER,)).rowcount
            log("Disposable fixture cleanup", deleted_auth_rows=deleted)
except Exception as error:
    log("Operator failure", exception_type=type(error).__name__, sqlstate=getattr(error, "sqlstate", None))
log("Process result", exit_code=exit_code)
sys.exit(exit_code)
