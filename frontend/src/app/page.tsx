"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ClaimForm from "@/components/ClaimForm";
import DebateGraph from "@/components/DebateGraph";
import Intro from "@/components/Intro";
import Progress from "@/components/Progress";
import SourceDialog from "@/components/SourceDialog";
import SourceList from "@/components/SourceList";
import Transcript from "@/components/Transcript";
import VerdictPanel from "@/components/VerdictPanel";
import type { DebateState, DebateStreamEvent, EvidenceNode } from "@/types/debate";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const VIEWS = ["Debate", "Graph"] as const;

function emptyState(claim: string): DebateState {
  return {
    raw_claim: claim,
    subclaims: [],
    evidence_pool: {},
    arguments: [],
    round_num: 0,
    max_rounds: 2,
    verdict: null,
  };
}

async function streamDebate(
  claim: string,
  signal: AbortSignal,
  onState: (state: DebateState) => void,
): Promise<void> {
  const response = await fetch(`${API_URL}/api/debate/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ claim }),
    signal,
  }).catch((caught) => {
    if (signal.aborted) throw caught;
    throw new Error(
      `Can't reach the backend at ${API_URL}. Make sure it is running, then try again.`,
    );
  });
  if (!response.ok) {
    throw new Error(`The debate request failed (${response.status}).`);
  }
  if (!response.body) throw new Error("The server did not open an event stream.");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finished = false;
  const consumeEvent = (block: string) => {
    const data = block
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart())
      .join("\n");
    if (!data) return;
    const message = JSON.parse(data) as DebateStreamEvent;
    if (message.type === "error") {
      throw new Error(message.error || "The debate stopped unexpectedly.");
    }
    if (message.state) {
      finished = message.state.verdict !== null;
      onState(message.state);
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const blocks = buffer.split(/\r?\n\r?\n/);
    buffer = blocks.pop() ?? "";
    blocks.forEach(consumeEvent);
    if (done) break;
  }
  if (buffer.trim()) consumeEvent(buffer);
  if (!finished) throw new Error("The connection closed before the judge reached a verdict.");
}

export default function HomePage() {
  const [claim, setClaim] = useState("");
  const [state, setState] = useState<DebateState | null>(null);
  const [source, setSource] = useState<EvidenceNode | null>(null);
  const [view, setView] = useState<(typeof VIEWS)[number]>("Debate");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  const run = useCallback(async (value: string) => {
    const trimmed = value.trim();
    if (trimmed.length < 8) {
      setError("Enter a claim with at least 8 characters.");
      return;
    }
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setClaim(trimmed);
    setLoading(true);
    setError(null);
    setSource(null);
    setState(emptyState(trimmed));
    try {
      await streamDebate(trimmed, controller.signal, (next) => {
        if (!controller.signal.aborted) setState(next);
      });
    } catch (caught) {
      if (!controller.signal.aborted) {
        setError(caught instanceof Error ? caught.message : "The debate failed.");
      }
    } finally {
      if (request.current === controller) setLoading(false);
    }
  }, []);

  const reset = () => {
    request.current?.abort();
    request.current = null;
    setLoading(false);
    setError(null);
    setSource(null);
    setState(null);
    setClaim("");
    setView("Debate");
  };
  const closeSource = useCallback(() => setSource(null), []);
  const form = (
    <ClaimForm
      claim={claim}
      loading={loading}
      onChange={setClaim}
      onSubmit={run}
      onStop={() => request.current?.abort()}
    />
  );
  const alert = error && (
    <p role="alert" className="mt-4 rounded-md bg-field-against p-4 text-white">
      {error}
    </p>
  );
  const sources = state ? Object.values(state.evidence_pool) : [];

  if (!state) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-8 sm:py-16">
        <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">
          Check a claim from both sides
        </h1>
        <p className="mb-8 mt-3 max-w-[60ch] text-lg leading-relaxed text-muted">
          Two AI agents search the web and argue for and against it. A third gives the
          verdict, and you can open every source.
        </p>
        {form}
        {alert}
        <Intro onPick={run} />
      </main>
    );
  }

  return (
    <>
      <header className="border-b border-rule">
        <div className="mx-auto flex max-w-6xl flex-col gap-x-8 gap-y-2 px-4 py-4 sm:px-8 md:flex-row md:items-center">
          <button
            type="button"
            onClick={reset}
            className="min-h-11 shrink-0 self-start text-lg font-extrabold hover:underline md:self-auto"
          >
            Fact-Checker
          </button>
          {form}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-8">
        <h1 className="max-w-[32ch] break-words text-3xl font-extrabold leading-tight sm:text-4xl">
          {state.raw_claim}
        </h1>
        {state.subclaims.length > 0 && (
          <div className="mt-4 text-muted">
            <h2 className="font-semibold">Checked as</h2>
            <ul className="ml-5 list-disc leading-relaxed">
              {state.subclaims.map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
          </div>
        )}
        {alert}

        <div className="mt-8">
          {state.verdict ? (
            <VerdictPanel
              verdict={state.verdict}
              pool={state.evidence_pool}
              onOpen={setSource}
            />
          ) : loading ? (
            <Progress state={state} />
          ) : (
            !error && <p className="rounded-lg bg-raised p-6">Stopped before a verdict.</p>
          )}
        </div>

        <div className="mt-10 flex gap-6 border-b border-rule" role="group" aria-label="View">
          {VIEWS.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={view === name}
              onClick={() => setView(name)}
              className={`-mb-px min-h-11 border-b-2 text-lg font-bold ${
                view === name
                  ? "border-ink"
                  : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {name}
            </button>
          ))}
        </div>

        <div className="mt-8">
          {view === "Graph" ? (
            <DebateGraph state={state} onEvidenceClick={setSource} />
          ) : (
            <>
              <Transcript state={state} loading={loading} onOpen={setSource} />
              {sources.length > 0 && (
                <section className="mt-14">
                  <h2 className="mb-4 text-xl font-bold">
                    {sources.length} {sources.length === 1 ? "source" : "sources"}
                  </h2>
                  <SourceList sources={sources} onOpen={setSource} />
                </section>
              )}
            </>
          )}
        </div>
      </main>
      {source && <SourceDialog source={source} onClose={closeSource} />}
    </>
  );
}
