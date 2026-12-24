# Adversarial Debate Fact-Checker

[![CI](https://github.com/trishaagrawal31/multi_agent_fact_checker/actions/workflows/ci.yml/badge.svg)](https://github.com/trishaagrawal31/multi_agent_fact_checker/actions/workflows/ci.yml)

A multi-agent fact-checker that argues both sides of a claim before reaching a verdict. A prosecutor and a defender search the web for evidence, a local language-inference model scores each source against the claim, and a judge weighs the result. The debate appears live, with every source one click away.

![Result page for the claim that the Great Wall of China is visible from space: Refuted, with 97% confidence](docs/screenshot.png)

> [!IMPORTANT]
> Use this as decision support, not as an authority. Search snippets can be incomplete or out of date, and model scores are estimates. Open the linked sources before relying on a verdict.

## Features

- **Two-sided debate:** two rounds, with cross-examination of the opponent's sources in the second.
- **Traceable evidence:** agents must cite registered evidence IDs. References to evidence that does not exist are rejected.
- **Independent scoring:** a DeBERTa model running on your CPU labels each source as supporting, contradicting or neutral.
- **Live results:** each step appears as it finishes, as a side-by-side debate or an interactive graph.
- **Command line:** start the app, check a claim or run the tests with one command.

## How it works

```mermaid
flowchart TD
    A[Claim] --> B[Split into 1 to 3 subclaims]
    B --> C[Prosecutor: search, score, argue]
    C --> D[Defender: search, score, argue]
    D -->|Round 2| C
    D -->|After round 2| E[Judge: verdict and confidence]
```

The backend is a [LangGraph](https://github.com/langchain-ai/langgraph) state machine behind a FastAPI endpoint. It streams the debate state to a Next.js frontend, which shows it as a transcript and, using React Flow, as a graph.

| Role | Model or service |
| --- | --- |
| Claim splitting and prosecutor | `openai/gpt-oss-20b` on Groq |
| Defender | `qwen/qwen3.8-27b` on Groq |
| Judge | `openai/gpt-oss-120b` on Groq |
| Evidence scoring | `MoritzLaurer/DeBERTa-v3-base-mnli-fever-anli`, run locally |
| Web search | [`ddgs`](https://pypi.org/project/ddgs/), no API key needed |

## Getting started

You need:

- Python 3.12
- Node.js 20.9 or later
- A [Groq API key](https://console.groq.com/keys)

### 1. Clone the repository

```bash
git clone https://github.com/trishaagrawal31/multi_agent_fact_checker.git
cd multi_agent_fact_checker
```

### 2. Install

**Windows (PowerShell)**

```powershell
py -3.12 -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
Copy-Item backend\.env.example backend\.env
npm ci --prefix frontend
```

**macOS and Linux**

```bash
python3.12 -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements.txt
cp backend/.env.example backend/.env
npm ci --prefix frontend
```

### 3. Add your API key

Open `backend/.env` and replace the placeholder with your Groq key. Git ignores this file.

### 4. Start the app

```powershell
.\factcheck start
```

On macOS and Linux, use `python3 cli.py start`. The site opens at <http://localhost:3000>. The first start also downloads the scoring model, so it takes longer.

## Usage

Run these from the project root. On macOS and Linux, replace `.\factcheck` with `python3 cli.py`.

| Command | What it does |
| --- | --- |
| `.\factcheck start` | Starts both servers and opens the site. Press Ctrl+C to stop. |
| `.\factcheck start --no-browser` | Starts both servers without opening the site. |
| `.\factcheck check "The Earth is flat."` | Checks one claim in the terminal. |
| `.\factcheck test` | Runs the backend tests and the frontend type check. |

On the site, select any source or evidence ID to see its quote, link, scores and any challenges raised against it.

Specific, checkable statements work best. Opinions have no factual answer to find.

## API

`POST /api/debate/stream` takes a claim of 8 to 2,000 characters:

```json
{ "claim": "The Great Wall of China is visible from space." }
```

It responds with server-sent events. Each `data:` line is one of:

| `type` | Contents |
| --- | --- |
| `update` | `node`, the step that finished, and `state`, the full debate so far |
| `error` | `error`, a message explaining why the debate stopped |

`GET /api/health` reports whether the server is up. While the backend is running, interactive documentation is at <http://127.0.0.1:8000/docs>.

## Project structure

```text
cli.py                    Command line tool
factcheck.cmd             Windows launcher for cli.py
backend/
  main.py                 FastAPI app and event stream
  graph.py                Agents, prompts and debate flow
  verification_gate.py    Web search and evidence scoring
  schemas.py              Data models
  tests/                  Unit tests
frontend/src/
  app/                    Page, layout and styles
  components/             Verdict, debate, sources and graph
  lib/                    Shared labels and colours
  types/                  Shared types
```

## Limitations

- Agents see search snippets of up to 600 characters, not full pages.
- Source tiers are based only on the domain name, not on the content.
- Free search engines sometimes return nothing. Searches are retried, then skipped.
- Groq's free tier limits requests and tokens. A debate makes at least 10 model calls.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `factcheck` is not recognized | Run it from the project root, and include the `.\` |
| Port 8000 or 3000 is already in use | Stop the other server, usually with Ctrl+C in its terminal |
| The site can't reach the backend | Check that the backend is running, then try again |
| `GROQ_API_KEY is required` | Add your key to `backend/.env` and restart |
| The scoring model fails to load | Recreate `backend/.venv` with Python 3.12, then reinstall the requirements |

## License

Released under the [MIT License](LICENSE).
