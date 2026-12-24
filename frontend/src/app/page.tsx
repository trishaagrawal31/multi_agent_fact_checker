"use client";

import { FormEvent, useCallback, useState } from "react";
import { ExternalLink, LoaderCircle, ShieldCheck, X } from "lucide-react";
import DebateGraph from "@/components/DebateGraph";
import type {
  DebateState,
  DebateStreamEvent,
  EvidenceNode,
} from "@/types/debate";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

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

export default function HomePage() {
  const [claim, setClaim] = useState("");
  const [state, setState] = useState<DebateState | null>(null);
  const [selectedEvidence, setSelectedEvidence] = useState<EvidenceNode | null>(
    null,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runDebate = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const trimmedClaim = claim.trim();
      if (trimmedClaim.length < 8) {
        setError("Enter a claim with at least 8 characters.");
        return;
      }

      setLoading(true);
      setError(null);
      setState(emptyState(trimmedClaim));
      setSelectedEvidence(null);
      try {
        const response = await fetch(`${API_URL}/api/debate/stream`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ claim: trimmedClaim }),
        }).catch(() => {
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
        let receivedError: string | null = null;
        const consumeEvent = (block: string) => {
          const data = block
            .split(/\r?\n/)
            .filter((line) => line.startsWith("data:"))
            .map((line) => line.slice(5).trimStart())
            .join("\n");
          if (!data) return;
          const message = JSON.parse(data) as DebateStreamEvent;
          if (message.type === "error") {
            receivedError = message.error ?? "The debate stream failed.";
          } else if (message.state) {
            setState(message.state);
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
        if (receivedError) throw new Error(receivedError);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "The debate failed.");
      } finally {
        setLoading(false);
      }
    },
    [claim],
  );

  const closeDrawer = useCallback(() => setSelectedEvidence(null), []);

  return (
    <main className="min-h-screen bg-ink text-slate-100">
      <header className="border-b border-line bg-[#0d1424]">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-5 px-5 py-6 lg:flex-row lg:items-end lg:justify-between lg:px-8">
          <div>
            <div className="flex items-center gap-2 text-cyan-300">
              <ShieldCheck size={18} />
              <span className="text-[10px] font-bold uppercase tracking-[0.22em]">
                Live evidence · adversarial review
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Debate before you decide.
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-400">
              Independent agents search opposing sides, a local NLI model scores
              source relevance, and a judge weighs the evidence.
            </p>
          </div>

          <form
            onSubmit={runDebate}
            className="flex w-full max-w-3xl flex-col gap-2 sm:flex-row"
          >
            <label htmlFor="claim" className="sr-only">
              Claim to fact-check
            </label>
            <input
              id="claim"
              value={claim}
              onChange={(event) => setClaim(event.target.value)}
              placeholder="Enter a factual claim to investigate..."
              maxLength={2000}
              className="min-w-0 flex-1 rounded-xl border border-line bg-slate-950 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-400 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <LoaderCircle size={16} className="animate-spin" />
              ) : (
                <ShieldCheck size={16} />
              )}
              {loading ? "Debating..." : "Run Adversarial Debate"}
            </button>
          </form>
        </div>
        {error && (
          <div className="mx-auto max-w-[1600px] px-5 pb-4 text-sm text-rose-300 lg:px-8">
            {error}
          </div>
        )}
      </header>

      <section className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6 lg:px-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            {state
              ? `Pipeline · ${state.arguments.length} arguments · ${Object.keys(state.evidence_pool).length} verified sources`
              : "The debate graph will appear here"}
          </span>
          {loading && (
            <span className="animate-pulse text-cyan-300">
              Gathering live sources and scoring evidence locally...
            </span>
          )}
        </div>
        <div className="h-[calc(100vh-245px)] min-h-[500px]">
          <DebateGraph
            state={state}
            onEvidenceClick={setSelectedEvidence}
          />
        </div>
      </section>

      {selectedEvidence && (
        <div className="fixed inset-0 z-30">
          <button
            aria-label="Close evidence details"
            className="absolute inset-0 bg-black/60"
            onClick={closeDrawer}
          />
          <aside className="absolute right-0 top-0 h-full w-full max-w-xl overflow-y-auto border-l border-line bg-[#0e1728] p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-sm font-bold text-cyan-300">
                  {selectedEvidence.id}
                </p>
                <h2 className="mt-1 text-xl font-bold text-white">
                  Source evidence
                </h2>
              </div>
              <button
                onClick={closeDrawer}
                aria-label="Close drawer"
                className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mt-6 flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-slate-700/70 px-3 py-1 text-slate-200">
                {selectedEvidence.domain_tier}
              </span>
              <span className="rounded-full bg-slate-700/70 px-3 py-1 capitalize text-slate-200">
                {selectedEvidence.submitted_by}
              </span>
              <span className="rounded-full bg-cyan-400/10 px-3 py-1 uppercase text-cyan-200">
                {selectedEvidence.nli_label}
              </span>
            </div>

            <a
              href={selectedEvidence.url}
              target="_blank"
              rel="noreferrer"
              className="mt-5 flex items-center gap-2 break-all text-sm text-cyan-300 underline decoration-cyan-800 underline-offset-4 hover:text-cyan-200"
            >
              {selectedEvidence.url}
              <ExternalLink size={14} className="shrink-0" />
            </a>

            <section className="mt-7">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">
                Retrieved quote
              </h3>
              <blockquote className="mt-3 border-l-2 border-cyan-500 pl-4 text-sm leading-7 text-slate-200">
                {selectedEvidence.exact_quote}
              </blockquote>
            </section>

            <section className="mt-8">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">
                DeBERTa NLI probabilities
              </h3>
              <div className="mt-4 space-y-4">
                {Object.entries(selectedEvidence.nli_scores).map(([label, score]) => (
                  <div key={label}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="capitalize text-slate-300">{label}</span>
                      <span className="font-mono text-slate-400">
                        {(score * 100).toFixed(2)}%
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full ${
                          label === "entailment"
                            ? "bg-emerald-400"
                            : label === "contradiction"
                              ? "bg-rose-400"
                              : "bg-slate-400"
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, score * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-8">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">
                Cross-examination
              </h3>
              {selectedEvidence.critiques.length ? (
                <ul className="mt-3 space-y-2">
                  {selectedEvidence.critiques.map((critique, index) => (
                    <li
                      key={`${index}-${critique}`}
                      className="rounded-lg border border-amber-400/20 bg-amber-400/5 p-3 text-sm leading-6 text-amber-100"
                    >
                      {critique}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-slate-500">
                  No cross-examination critique has been attached yet.
                </p>
              )}
            </section>
          </aside>
        </div>
      )}
    </main>
  );
}
