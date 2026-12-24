"""Command line for the fact-checker: start the app, check a claim, run tests."""

import argparse
import logging
import os
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request
import warnings
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BACKEND = ROOT / "backend"
FRONTEND = ROOT / "frontend"
VENV_PYTHON = BACKEND / ".venv" / (
    "Scripts/python.exe" if os.name == "nt" else "bin/python"
)
NEXT = FRONTEND / "node_modules" / "next" / "dist" / "bin" / "next"
TSC = FRONTEND / "node_modules" / "typescript" / "bin" / "tsc"
API_URL = "http://127.0.0.1:8000"
SITE_URL = "http://localhost:3000"
START_TIMEOUT_SECONDS = 180


def fail(message: str) -> None:
    sys.exit(f"Error: {message}")


def require_backend() -> None:
    if not VENV_PYTHON.exists():
        fail("backend/.venv is missing. Follow 'Run locally' in README.md first.")


def require_frontend() -> str:
    node = shutil.which("node")
    if not node:
        fail("Node.js is not installed or not on PATH.")
    if not NEXT.exists():
        fail("Frontend packages are missing. Run: cd frontend, then npm ci")
    return node


def page(url: str, timeout: float = 3) -> str | None:
    """Return the page text, or None if nothing is listening at the address."""
    try:
        with urllib.request.urlopen(url, timeout=timeout) as response:
            return response.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as exc:
        return f"HTTP {exc.code}"
    except TimeoutError:
        return "no answer in time"
    except urllib.error.URLError as exc:
        return "no answer in time" if isinstance(exc.reason, TimeoutError) else None
    except OSError:
        return None


def already_running(name: str, url: str, marker: str) -> bool:
    text = page(url, timeout=20)
    if text is None:
        return False
    if marker not in text:
        fail(f"Something else is using the {name} address ({url}). Stop it first.")
    print(f"{name} is already running.")
    return True


def stop(process: subprocess.Popen) -> None:
    if process.poll() is not None:
        return
    if os.name == "nt":
        # Both servers start child processes, which must stop with them.
        subprocess.run(
            ["taskkill", "/PID", str(process.pid), "/T", "/F"],
            capture_output=True,
            check=False,
        )
    else:
        process.terminate()
    process.wait(timeout=15)


def start(args: argparse.Namespace) -> int:
    require_backend()
    node = require_frontend()
    health = f"{API_URL}/api/health"
    site_marker = "Check a claim from both sides"
    services = [
        (
            "Backend",
            health,
            '"status":"ok"',
            [str(VENV_PYTHON), "-m", "uvicorn", "main:app"]
            + ["--host", "127.0.0.1", "--port", "8000"],
            BACKEND,
        ),
        (
            "Frontend",
            SITE_URL,
            site_marker,
            [node, str(NEXT), "dev", "--port", "3000"],
            FRONTEND,
        ),
    ]
    env = {**os.environ, "NEXT_PUBLIC_API_URL": API_URL}
    to_start = [s for s in services if not already_running(s[0], s[1], s[2])]
    processes: list[tuple[str, subprocess.Popen]] = []

    def check_alive() -> None:
        for name, process in processes:
            if process.poll() is not None:
                fail(f"{name} stopped unexpectedly. See its output above.")

    try:
        for name, _, _, command, folder in to_start:
            print(f"Starting {name.lower()}...", flush=True)
            processes.append((name, subprocess.Popen(command, cwd=folder, env=env)))

        deadline = time.monotonic() + START_TIMEOUT_SECONDS
        for name, url, marker, _, _ in to_start:
            while marker not in (page(url) or ""):
                check_alive()
                if time.monotonic() > deadline:
                    fail(f"{name} did not start in time. See its output above.")
                time.sleep(0.5)

        print(f"\nReady: {SITE_URL}", flush=True)
        if not args.no_browser:
            webbrowser.open(SITE_URL)
        if not processes:
            return 0
        print("Press Ctrl+C to stop.\n", flush=True)
        while True:
            check_alive()
            time.sleep(1)
    except KeyboardInterrupt:
        print("\nStopping...")
        return 0
    finally:
        for _, process in processes:
            stop(process)


def check(args: argparse.Namespace) -> int:
    claim = args.claim.strip()
    if not 8 <= len(claim) <= 2000:
        fail("The claim must be 8 to 2000 characters long.")

    print("Loading...", flush=True)
    # Keep library notices and search retries out of the debate transcript.
    # A filter is not enough: LangChain turns its own warnings back on.
    warnings.showwarning = lambda *_args, **_kwargs: None
    os.environ.setdefault("TRANSFORMERS_VERBOSITY", "error")
    logging.basicConfig(level=logging.ERROR)
    sys.path.insert(0, str(BACKEND))
    from graph import app, initial_state

    started = time.monotonic()
    state = initial_state(claim)
    print(f"\nClaim: {claim}", flush=True)
    try:
        for update in app.stream(state, stream_mode="updates"):
            for node, changes in update.items():
                known = set(state["evidence_pool"])
                state = {**state, **changes}
                print(f"\n[{time.monotonic() - started:.0f}s] ", end="")
                if node == "decompose_node":
                    print("Checking:")
                    for item in state["subclaims"]:
                        print(f"  - {item}")
                elif node in ("prosecutor_node", "defender_node"):
                    argument = state["arguments"][-1]
                    print(f"{argument.agent.title()}, round {argument.round_num + 1}")
                    print(f"  {argument.thesis}")
                    if argument.target_evidence_id and argument.fallacy_or_flaw:
                        print(
                            f"  Challenges {argument.target_evidence_id}: "
                            f"{argument.fallacy_or_flaw}"
                        )
                    for item in state["evidence_pool"].values():
                        if item.id not in known:
                            print(f"  + {item.id} {item.nli_label}: {item.url}")
                else:
                    verdict = state["verdict"]
                    print(
                        f"VERDICT: {verdict.overall_rating} "
                        f"({verdict.confidence_score:.0%} confidence)"
                    )
                    print(f"  {verdict.executive_summary}")
                    for evidence_id in verdict.decisive_evidence_ids:
                        print(f"  {evidence_id}: {state['evidence_pool'][evidence_id].url}")
                sys.stdout.flush()
    except KeyboardInterrupt:
        print("\nStopped.")
        return 130
    except Exception as exc:
        fail(str(exc))
    return 0


def test(_: argparse.Namespace) -> int:
    node = require_frontend()
    jobs = [
        (
            "Backend tests",
            [sys.executable, "-W", "ignore", "-m", "unittest", "discover", "-s", "tests"],
            BACKEND,
        ),
        ("Frontend type check", [node, str(TSC), "--noEmit"], FRONTEND),
    ]
    running = [
        (
            name,
            subprocess.Popen(
                command,
                cwd=folder,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                encoding="utf-8",
                errors="replace",
            ),
        )
        for name, command, folder in jobs
    ]
    failed = False
    for name, process in running:
        output, _ = process.communicate()
        print(f"{'PASS' if process.returncode == 0 else 'FAIL'}  {name}", flush=True)
        if process.returncode != 0:
            failed = True
            print(output)
    return int(failed)


def main() -> int:
    parser = argparse.ArgumentParser(prog="factcheck", description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)

    start_parser = commands.add_parser("start", help="start the website and open it")
    start_parser.add_argument(
        "--no-browser", action="store_true", help="do not open the browser"
    )
    start_parser.set_defaults(run=start)

    check_parser = commands.add_parser("check", help="check one claim in the terminal")
    check_parser.add_argument("claim", help="the claim, in quotes")
    check_parser.set_defaults(run=check)

    test_parser = commands.add_parser("test", help="run the tests (uses no Groq quota)")
    test_parser.set_defaults(run=test)

    args = parser.parse_args()
    if args.run is not start and Path(sys.prefix).resolve() != VENV_PYTHON.parents[1]:
        # The backend packages are installed only in its virtual environment.
        require_backend()
        return subprocess.call([str(VENV_PYTHON), str(Path(__file__)), *sys.argv[1:]])
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8", errors="replace")
    return args.run(args)


if __name__ == "__main__":
    sys.exit(main())
