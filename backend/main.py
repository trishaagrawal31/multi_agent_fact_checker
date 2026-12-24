import json
import logging
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from graph import app as debate_graph
from graph import initial_state
from schemas import DebateRequest, DebateState
from verification_gate import warm_up


logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    try:
        warm_up()
    except Exception:
        logger.exception("NLI model did not load; retrying on the first claim.")
    yield


app = FastAPI(title="Adversarial Debate Fact-Checker", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["POST", "GET"],
    allow_headers=["*"],
)


def _sse(payload: dict) -> str:
    return f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"


@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/debate/stream")
async def stream_debate(request: DebateRequest) -> StreamingResponse:
    async def events() -> AsyncIterator[str]:
        state = initial_state(request.claim)
        try:
            async for update in debate_graph.astream(state, stream_mode="updates"):
                for node_name, node_update in update.items():
                    state = {**state, **node_update}
                    validated = DebateState.model_validate(state)
                    yield _sse(
                        {
                            "type": "update",
                            "node": node_name,
                            "state": validated.model_dump(mode="json"),
                        }
                    )
        except Exception as exc:
            yield _sse({"type": "error", "error": str(exc)})

    return StreamingResponse(
        events(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
