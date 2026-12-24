"use client";

import { useEffect, useRef } from "react";
import { ExternalLink, X } from "lucide-react";
import { AGENT, percent, STANCE, TIER } from "@/lib/labels";
import type { EvidenceLabel, EvidenceNode } from "@/types/debate";

const LABELS: EvidenceLabel[] = ["entailment", "contradiction", "neutral"];

interface SourceDialogProps {
  source: EvidenceNode;
  onClose: () => void;
}

export default function SourceDialog({ source, onClose }: SourceDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="source-title"
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === dialog.current) onClose();
      }}
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-xl bg-ground p-0 text-ink"
    >
      <div className="min-h-full p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-muted">{source.id}</p>
            <h2 id="source-title" className="break-words text-2xl font-extrabold">
              {source.domain}
            </h2>
            <p className="mt-1 text-muted">
              {TIER[source.domain_tier]}, found by the{" "}
              {AGENT[source.submitted_by].name.toLowerCase()}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-raised"
          >
            <X size={22} />
          </button>
        </div>

        <blockquote className="mt-6 rounded-md bg-raised p-5 text-lg leading-relaxed">
          {source.exact_quote}
        </blockquote>
        <a
          href={source.url}
          target="_blank"
          rel="noreferrer"
          className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-md bg-ink px-5 font-semibold text-ground hover:opacity-85"
        >
          Open the source <ExternalLink size={16} aria-hidden />
        </a>
        <p className="mt-2 break-all text-sm text-muted">{source.url}</p>

        <h3 className="mt-8 text-lg font-bold">How it relates to the claim</h3>
        <p className="mt-1 text-muted">
          A language model&apos;s estimate, based only on the text above.
        </p>
        <dl className="mt-4 space-y-4">
          {LABELS.map((label) => {
            const score = source.nli_scores[label] ?? 0;
            return (
              <div key={label}>
                <div className="flex justify-between">
                  <dt>{STANCE[label].name}</dt>
                  <dd className="font-semibold tabular-nums">{percent(score)}</dd>
                </div>
                <div aria-hidden className="mt-1 h-2 overflow-hidden rounded-sm bg-rule">
                  <div
                    className={`h-full ${STANCE[label].bar}`}
                    style={{ width: `${score * 100}%` }}
                  />
                </div>
              </div>
            );
          })}
        </dl>

        <h3 className="mt-8 text-lg font-bold">Challenges</h3>
        {source.critiques.length > 0 ? (
          <ul className="mt-2 space-y-2">
            {source.critiques.map((critique, index) => (
              <li key={index} className="rounded-md bg-raised p-4 leading-relaxed">
                {critique}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-muted">Neither side has challenged this source.</p>
        )}
      </div>
    </dialog>
  );
}
