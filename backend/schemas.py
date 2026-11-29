from typing import Annotated, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


EvidenceLabel = Literal["entailment", "contradiction", "neutral"]
DomainTier = Literal["Tier-1 Primary", "Tier-2 Secondary/News", "Tier-3 General"]
AgentName = Literal["prosecutor", "defender"]
VerdictRating = Literal["Supported", "Refuted", "Nuanced / Mixed", "Unverifiable"]
EvidenceId = Annotated[str, Field(pattern=r"^EV-\d+$")]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class EvidenceNode(StrictModel):
    id: EvidenceId
    submitted_by: AgentName
    url: str = Field(min_length=1)
    domain: str = Field(min_length=1)
    domain_tier: DomainTier
    exact_quote: str = Field(max_length=600)
    nli_label: EvidenceLabel
    nli_scores: Dict[str, float]
    critiques: List[str] = Field(default_factory=list)

    @field_validator("nli_scores")
    @classmethod
    def validate_nli_scores(cls, scores: Dict[str, float]) -> Dict[str, float]:
        labels = {"entailment", "contradiction", "neutral"}
        if set(scores) != labels:
            raise ValueError("NLI scores must contain entailment, contradiction, and neutral.")
        if any(not 0.0 <= score <= 1.0 for score in scores.values()):
            raise ValueError("NLI probabilities must be between 0 and 1.")
        return scores


class DebateArgument(StrictModel):
    agent: AgentName
    round_num: int = Field(ge=0)
    thesis: str
    supporting_evidence_ids: List[EvidenceId] = Field(default_factory=list)
    target_evidence_id: Optional[EvidenceId] = None
    fallacy_or_flaw: Optional[str] = None


class JudgeVerdict(StrictModel):
    overall_rating: VerdictRating
    confidence_score: float = Field(ge=0.0, le=1.0)
    executive_summary: str
    decisive_evidence_ids: List[EvidenceId] = Field(default_factory=list)
    prosecutor_strengths_and_flaws: str
    defender_strengths_and_flaws: str


class DebateState(StrictModel):
    raw_claim: str = Field(min_length=1)
    subclaims: List[str] = Field(default_factory=list)
    evidence_pool: Dict[str, EvidenceNode] = Field(default_factory=dict)
    arguments: List[DebateArgument] = Field(default_factory=list)
    round_num: int = Field(default=0, ge=0)
    max_rounds: int = Field(default=2, ge=1)
    verdict: Optional[JudgeVerdict] = None


class DebateRequest(StrictModel):
    claim: str = Field(min_length=8, max_length=2000)


class SubclaimSet(StrictModel):
    subclaims: List[str] = Field(min_length=1, max_length=3)


class SearchQueries(StrictModel):
    queries: List[str] = Field(min_length=1, max_length=2)
