"use client";

import { Handle, Position, type NodeProps } from "@xyflow/react";
import { AGENT, STANCE, stanceScore, TIER } from "@/lib/labels";
import type { EvidenceNode } from "@/types/debate";

export default function EvidenceNodeCard({
  data,
}: NodeProps & { data: EvidenceNode }) {
  const stance = STANCE[data.nli_label];
  return (
    <div
      className={`w-[250px] rounded-md border-2 bg-ground px-4 py-3 text-ink ${AGENT[data.submitted_by].border}`}
    >
      <Handle type="target" position={Position.Top} />
      <div className="flex justify-between gap-2 text-sm font-semibold">
        <span>{data.id}</span>
        <span className={stance.text}>
          {stance.name} {stanceScore(data)}
        </span>
      </div>
      <p className="mt-1 truncate" title={data.domain}>
        {data.domain}
      </p>
      <p className="text-sm text-muted">{TIER[data.domain_tier]}</p>
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}
