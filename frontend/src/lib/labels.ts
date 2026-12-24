import type {
  AgentName,
  DomainTier,
  EvidenceLabel,
  EvidenceNode,
  VerdictRating,
} from "@/types/debate";

export const AGENT: Record<AgentName, { name: string; text: string; border: string }> = {
  prosecutor: { name: "Prosecutor", text: "text-against", border: "border-against" },
  defender: { name: "Defender", text: "text-for", border: "border-for" },
};

export const STANCE: Record<EvidenceLabel, { name: string; text: string; bar: string }> = {
  entailment: { name: "Supports", text: "text-for", bar: "bg-for" },
  contradiction: { name: "Contradicts", text: "text-against", bar: "bg-against" },
  neutral: { name: "Neutral", text: "text-muted", bar: "bg-muted" },
};

export const TIER: Record<DomainTier, string> = {
  "Tier-1 Primary": "Primary source",
  "Tier-2 Secondary/News": "News",
  "Tier-3 General": "General site",
};

export const VERDICT_FIELD: Record<VerdictRating, string> = {
  Supported: "bg-field-for",
  Refuted: "bg-field-against",
  "Nuanced / Mixed": "bg-field-mixed",
  Unverifiable: "bg-field-unknown",
};

export function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function stanceScore(evidence: EvidenceNode): string {
  return percent(evidence.nli_scores[evidence.nli_label] ?? 0);
}
