import logging
from functools import lru_cache
from urllib.parse import urlsplit

from ddgs import DDGS
from ddgs.exceptions import DDGSException
from transformers import pipeline

from schemas import AgentName, EvidenceNode


logger = logging.getLogger(__name__)

SEARCH_ATTEMPTS = 3
NLI_MODEL = "MoritzLaurer/DeBERTa-v3-base-mnli-fever-anli"
PRIMARY_DOMAINS = {
    "gov",
    "edu",
    "int",
    "sec.gov",
    "nih.gov",
    "nature.com",
}
NEWS_DOMAINS = {
    "apnews.com",
    "bbc.com",
    "bbc.co.uk",
    "reuters.com",
    "npr.org",
    "pbs.org",
    "theguardian.com",
    "nytimes.com",
    "washingtonpost.com",
    "wsj.com",
    "bloomberg.com",
}
LABEL_ALIASES = {
    "entailment": "entailment",
    "contradiction": "contradiction",
    "neutral": "neutral",
}


@lru_cache(maxsize=1)
def _nli_pipeline():
    return pipeline(
        "text-classification",
        model=NLI_MODEL,
        top_k=None,
        device=-1,
    )


def _normalize_domain(url: str) -> str:
    hostname = (urlsplit(url).hostname or "").lower().rstrip(".")
    if hostname.startswith("www."):
        hostname = hostname[4:]
    return hostname


def classify_domain_tier(domain: str) -> str:
    domain = domain.lower().rstrip(".")
    if domain.startswith("www."):
        domain = domain[4:]
    if domain in PRIMARY_DOMAINS or any(
        domain.endswith(f".{suffix}") for suffix in PRIMARY_DOMAINS
    ):
        return "Tier-1 Primary"
    if domain in NEWS_DOMAINS or any(
        domain.endswith(f".{suffix}") for suffix in NEWS_DOMAINS
    ):
        return "Tier-2 Secondary/News"
    return "Tier-3 General"


def _nli_result(premise: str, hypothesis: str) -> tuple[str, dict[str, float]]:
    classifier = _nli_pipeline()
    raw_result = classifier({"text": premise, "text_pair": hypothesis})
    if raw_result and isinstance(raw_result[0], list):
        raw_result = raw_result[0]

    scores: dict[str, float] = {}
    id_to_label = getattr(classifier.model.config, "id2label", {}) or {}
    for item in raw_result:
        raw_label = str(item["label"]).strip().lower()
        label = LABEL_ALIASES.get(raw_label)
        if label is None and raw_label.startswith("label_"):
            index = int(raw_label.split("_", maxsplit=1)[1])
            mapped_label = str(id_to_label.get(index, id_to_label.get(str(index), "")))
            label = LABEL_ALIASES.get(mapped_label.strip().lower())
        if label is None:
            raise ValueError(f"Unrecognized NLI model label: {item['label']}")
        scores[label] = float(item["score"])

    required_labels = {"entailment", "contradiction", "neutral"}
    if set(scores) != required_labels:
        raise ValueError(f"NLI model returned an incomplete label set: {sorted(scores)}")
    return max(scores, key=scores.__getitem__), scores


def _search(query: str) -> list[dict]:
    """Search the web; a query that finds nothing must not end the debate."""
    for attempt in range(1, SEARCH_ATTEMPTS + 1):
        try:
            # Each call tries the search engines in a new random order.
            return DDGS().text(query, max_results=2)
        except DDGSException as exc:
            logger.warning("Search failed (attempt %d): %s", attempt, exc)
    return []


def gather_and_verify_evidence(
    queries: list[str],
    claims: list[str],
    evidence_pool: dict[str, EvidenceNode],
    submitted_by: AgentName,
) -> dict[str, EvidenceNode]:
    """Search the web, deduplicate URLs, and locally score each new source."""
    updated_pool = dict(evidence_pool)
    known_urls = {node.url.rstrip("/") for node in updated_pool.values()}

    for query in queries:
        for result in _search(query):
            url = str(result.get("href") or result.get("url") or "").strip()
            quote = str(result.get("body") or result.get("snippet") or "").strip()
            domain = _normalize_domain(url)
            normalized_url = url.rstrip("/")
            if not url or not quote or not domain or normalized_url in known_urls:
                continue
            quote = quote[:600]

            scored_claims = [_nli_result(quote, claim) for claim in claims]
            label, scores = max(
                scored_claims,
                key=lambda item: max(
                    item[1]["entailment"], item[1]["contradiction"]
                ),
            )
            next_id = max(
                (int(existing_id.removeprefix("EV-")) for existing_id in updated_pool),
                default=0,
            ) + 1
            evidence_id = f"EV-{next_id}"
            updated_pool[evidence_id] = EvidenceNode(
                id=evidence_id,
                submitted_by=submitted_by,
                url=url,
                domain=domain,
                domain_tier=classify_domain_tier(domain),
                exact_quote=quote,
                nli_label=label,
                nli_scores=scores,
            )
            known_urls.add(normalized_url)

    return updated_pool
