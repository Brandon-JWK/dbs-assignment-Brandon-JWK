"""Run the SQL checkout scenarios against a fresh localhost database."""

from concurrent.futures import ThreadPoolExecutor
import argparse
import os
from pathlib import Path
import secrets
import socket
import subprocess
from tempfile import TemporaryDirectory


ROOT = Path(__file__).resolve().parents[1]
PG_BIN = Path(os.getenv("P04_PG_BIN", r"C:\Program Files\PostgreSQL\18\bin"))
USER = "checkout_fixture"


def checked(command, *args, **options):
    return subprocess.run(
        [str(command), *(str(argument) for argument in args)],
        check=True,
        timeout=50,
        text=True,
        **options,
    )


def verify_orders(psql):
    first = psql("-c", "CALL public.place_orders(1)")
    assert first == "1|1|1", first
    assert psql("-c", "SELECT stock_quantity::int FROM product ORDER BY id") == "3\n1\n1"
    assert psql("-c", "SELECT product_id, quantity FROM cart_item WHERE cart_id = 1") == "2|2"
    assert psql("-c", "SELECT product_id, quantity::int FROM sale_order_item") == "1|2"
    assert psql("-c", "CALL public.place_orders(1)") == "|0|1"
    print("PASS Mixed cart: two lamps ordered, two trays retained, retry adds no order")

    with ThreadPoolExecutor(max_workers=2) as pool:
        calls = [pool.submit(psql, "-c", f"CALL public.place_orders({member})") for member in (2, 3)]
        results = sorted(call.result().split("|")[1:] for call in calls)
    assert results == [["0", "1"], ["1", "0"]], results
    assert psql("-c", "SELECT stock_quantity::int FROM product WHERE id = 3") == "0"
    assert psql("-c", "SELECT SUM(quantity)::int FROM sale_order_item WHERE product_id = 3") == "1"
    assert psql("-c", "SELECT SUM(quantity) FROM cart_item WHERE product_id = 3") == "1"
    print("PASS Last unit: exactly one vase ordered and one retained across both carts")


def main():
    parser = argparse.ArgumentParser()
    checks = parser.add_mutually_exclusive_group()
    checks.add_argument("--http", action="store_true", help="Exercise checkout through the Express routes")
    checks.add_argument("--browser", action="store_true", help="Exercise checkout through Edge")
    parser.add_argument("--original", action="store_true", help="Capture the preserved checkout before the changes")
    options = parser.parse_args()
    if options.original and not options.browser:
        parser.error("--original requires --browser")

    with socket.socket() as reservation:
        reservation.bind(("127.0.0.1", 0))
        port = reservation.getsockname()[1]

    with TemporaryDirectory(prefix="checkout-review-") as temporary:
        scratch = Path(temporary)
        data = scratch / "cluster"
        password = secrets.token_urlsafe(32)
        password_file = scratch / "init-password"
        password_file.write_text(password + "\n", encoding="utf-8")
        checked(
            PG_BIN / "initdb.exe", "-D", data, "--auth=scram-sha-256",
            "--encoding=UTF8", "--locale=C", "--username", USER, "--pwfile", password_file,
            stdout=subprocess.DEVNULL,
        )
        password_file.unlink()

        env = {key: value for key, value in os.environ.items() if not key.upper().startswith("PG")}
        env["PGPASSWORD"] = password

        def psql(*args):
            return checked(
                PG_BIN / "psql.exe", "-X", "-w", "-qAt", "-v", "ON_ERROR_STOP=1",
                "-h", "127.0.0.1", "-p", port, "-U", USER, "-d", "postgres",
                *args, env=env, stdout=subprocess.PIPE,
            ).stdout.strip()

        try:
            checked(
                PG_BIN / "pg_ctl.exe", "start", "-D", data, "-w", "-l",
                scratch / "server.log", "-o", f"-h 127.0.0.1 -p {port}",
                stdout=subprocess.DEVNULL,
            )
            psql("-f", ROOT / "functions_and_stored_procedures.sql")
            psql("-f", ROOT / "docs" / "fixtures" / "checkout.sql")
            if options.http or options.browser:
                env.update(
                    DATABASE_URL=f"postgresql://{USER}:{password}@127.0.0.1:{port}/postgres",
                    JWT_SECRET_KEY=secrets.token_urlsafe(32),
                )
                if options.original:
                    env.update(
                        P04_APP_SOURCE=str(ROOT.parent / "original" / "source"),
                        NODE_PATH=str(ROOT / "node_modules"),
                    )
                script = "checkout-browser.cjs" if options.browser else "checkout-http.cjs"
                checked("node", ROOT / "scripts" / script, cwd=ROOT, env=env)
            else:
                verify_orders(psql)
        finally:
            if (data / "postmaster.pid").exists():
                checked(PG_BIN / "pg_ctl.exe", "stop", "-D", data, "-m", "fast", "-w",
                        stdout=subprocess.DEVNULL)


if __name__ == "__main__":
    main()
