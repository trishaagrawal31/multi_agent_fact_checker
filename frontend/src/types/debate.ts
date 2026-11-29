export type AgentName = "prosecutor" | "defender";
export type EvidenceLabel = "entailment" | "contradiction" | "neutral";
export type DomainTier =
  | "Tier-1 Primary"
  | "Tier-2 Secondary/News"
  | "Tier-3 General";
export type VerdictRating =
  | "Supported"
  | "Refuted"
  | "Nuanced / Mixed"
  | "Unverifiable";

export interface EvidenceNode {
  id: string;
  submitted_by: AgentName;
  url: string;
  domain: string;
  domain_tier: DomainTier;
  exact_quote: string;
  nli_label: EvidenceLabel;
  nli_scores: Record<string, number>;
  critiques: string[];
}

export interface DebateArgument {
  agent: AgentName;
  round_num: number;
  thesis: string;
  supporting_evidence_ids: string[];
  target_evidence_id: string | null;
  fallacy_or_flaw: string | null;
}

export interface JudgeVerdict {
  overall_rating: VerdictRating;
  confidence_score: number;
  executive_summary: string;
  decisive_evidence_ids: string[];
  prosecutor_strengths_and_flaws: string;
  defender_strengths_and_flaws: string;
}

export interface DebateState {
  raw_claim: string;
  subclaims: string[];
  evidence_pool: Record<string, EvidenceNode>;
  arguments: DebateArgument[];
  round_num: number;
  max_rounds: number;
  verdict: JudgeVerdict | null;
}

export interface DebateStreamEvent {
  type: "update" | "error";
  node?: string;
  state?: DebateState;
  error?: string;
}
