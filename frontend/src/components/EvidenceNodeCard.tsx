"use client";

import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { EvidenceNode as Evidence } from "@/types/debate";

export type EvidenceNodeData = Evidence;

const labelClass: Record<Evidence["nli_label"], string> = {
  entailment: "bg-emerald-500/15 text-emerald-300",
  contradiction: "bg-rose-500/15 text-rose-300",
  neutral: "bg-slate-500/20 text-slate-300",
};

const tierClass: Record<Evidence["domain_tier"], string> = {
  "Tier-1 Primary": "text-cyan-300",
  "Tier-2 Secondary/News": "text-amber-300",
  "Tier-3 General": "text-slate-400",
};

export default function EvidenceNodeCard({
  data,
}: NodeProps & { data: EvidenceNodeData }) {
  const score = data.nli_scores[data.nli_label] ?? 0;
  const agentBorder =
    data.submitted_by === "prosecutor"
      ? "border-rose-500/80"
      : "border-emerald-500/80";

  return (
    <div
      className={`w-[250px] rounded-xl border-2 ${agentBorder} bg-slate-900 px-4 py-3 shadow-xl`}
    >
      <Handle type="target" position={Position.Top} className="!bg-slate-400" />
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono text-sm font-bold text-white">{data.id}</span>
        <span
          className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase ${labelClass[data.nli_label]}`}
        >
          {data.nli_label} {Math.round(score * 100)}%
        </span>
      </div>
      <p className="mt-2 truncate text-xs text-slate-200" title={data.domain}>
        {data.domain}
      </p>
      <p className={`mt-1 text-[10px] font-semibold ${tierClass[data.domain_tier]}`}>
        {data.domain_tier}
      </p>
      <p className="mt-2 text-[10px] capitalize text-slate-500">
        {data.submitted_by}
      </p>
      <Handle type="source" position={Position.Bottom} className="!bg-slate-400" />
    </div>
  );
}
