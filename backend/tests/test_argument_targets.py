import unittest
from unittest.mock import patch

from pydantic import ValidationError

from graph import DEFENDER_MODEL, _argument_schema, _chat, _target_candidates
from schemas import EvidenceNode


def evidence(evidence_id: str, submitted_by: str) -> EvidenceNode:
    return EvidenceNode(
        id=evidence_id,
        submitted_by=submitted_by,
        url=f"https://{evidence_id.lower()}.example.org/source",
        domain="example.org",
        domain_tier="Tier-3 General",
        exact_quote="A source snippet.",
        nli_label="neutral",
        nli_scores={
            "entailment": 0.1,
            "contradiction": 0.1,
            "neutral": 0.8,
        },
    )


class ArgumentTargetTests(unittest.TestCase):
    def setUp(self) -> None:
        self.pool = {
            "EV-1": evidence("EV-1", "prosecutor"),
            "EV-2": evidence("EV-2", "defender"),
        }

    def test_round_zero_disallows_cross_examination_targets(self) -> None:
        self.assertEqual(_target_candidates(self.pool, "defender", 0), [])

    def test_later_round_only_allows_opponent_sources(self) -> None:
        candidates = _target_candidates(self.pool, "defender", 1)
        self.assertEqual([item.id for item in candidates], ["EV-1"])

    def test_argument_schema_rejects_non_opponent_target(self) -> None:
        schema = _argument_schema("defender", 1, ["EV-1"])

        self.assertEqual(
            schema(
                agent="defender",
                round_num=1,
                thesis="The opponent's source is weak.",
                target_evidence_id="EV-1",
            ).target_evidence_id,
            "EV-1",
        )
        with self.assertRaises(ValidationError):
            schema(
                agent="defender",
                round_num=1,
                thesis="Targeted my own source.",
                target_evidence_id="EV-2",
            )

    def test_argument_schema_requires_null_target_before_cross_examination(self) -> None:
        schema = _argument_schema("defender", 0, [])
        with self.assertRaises(ValidationError):
            schema(
                agent="defender",
                round_num=0,
                thesis="No target is eligible yet.",
                target_evidence_id="EV-1",
            )

    def test_defender_model_output_is_capped_below_groq_rate_limit(self) -> None:
        _chat.cache_clear()
        self.addCleanup(_chat.cache_clear)
        with patch.dict("os.environ", {"GROQ_API_KEY": "test-key"}):
            defender = _chat(DEFENDER_MODEL, 0.2)
        self.assertEqual(defender.max_tokens, 800)


if __name__ == "__main__":
    unittest.main()
