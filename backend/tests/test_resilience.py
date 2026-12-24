import unittest
from unittest.mock import MagicMock, patch

from ddgs.exceptions import DDGSException

import verification_gate
from graph import MAX_MODEL_ATTEMPTS, _clean_prose, _invoke_validated
from schemas import EvidenceNode


def nasa_pool() -> dict[str, EvidenceNode]:
    return {
        "EV-1": EvidenceNode(
            id="EV-1",
            submitted_by="prosecutor",
            url="https://www.nasa.gov/wall",
            domain="nasa.gov",
            domain_tier="Tier-1 Primary",
            exact_quote="A source snippet.",
            nli_label="neutral",
            nli_scores={"entailment": 0.1, "contradiction": 0.1, "neutral": 0.8},
        )
    }


class CleanProseTests(unittest.TestCase):
    def test_known_domains_and_links_become_evidence_ids(self) -> None:
        for text in ("nasa.gov", "www.nasa.gov", "https://www.nasa.gov/wall"):
            self.assertEqual(
                _clean_prose(f"According to {text}, no.", nasa_pool()),
                "According to EV-1, no.",
            )

    def test_unknown_links_are_removed(self) -> None:
        self.assertEqual(
            _clean_prose("See https://made-up.com/x.", nasa_pool()),
            "See [link removed].",
        )

    def test_typographic_hyphens_in_ids_are_normalized(self) -> None:
        self.assertEqual(
            _clean_prose("See EV\u20111 and EV\u20139.", nasa_pool()),
            "See EV-1 and EV-9.",
        )

    def test_missing_space_between_sentences_is_not_a_link(self) -> None:
        self.assertEqual(
            _clean_prose("It is false.The wall is narrow.", nasa_pool()),
            "It is false. The wall is narrow.",
        )


class InvokeValidatedTests(unittest.TestCase):
    def test_rejected_reply_is_retried_with_the_reason(self) -> None:
        model = MagicMock()
        model.invoke.side_effect = [ValueError("bad id"), "good"]
        result = _invoke_validated(model, [("human", "hi")], lambda reply: reply)
        self.assertEqual(result, "good")
        self.assertIn("bad id", model.invoke.call_args.args[0][-1][1])

    def test_gives_up_after_the_attempt_limit(self) -> None:
        model = MagicMock()
        model.invoke.side_effect = ValueError("bad id")
        with self.assertRaises(ValueError):
            _invoke_validated(model, [("human", "hi")], lambda reply: reply)
        self.assertEqual(model.invoke.call_count, MAX_MODEL_ATTEMPTS)


class SearchTests(unittest.TestCase):
    def test_search_failure_is_retried(self) -> None:
        with patch.object(verification_gate, "DDGS") as ddgs:
            ddgs.return_value.text.side_effect = [DDGSException("none"), [{"href": "x"}]]
            self.assertEqual(verification_gate._search("q"), [{"href": "x"}])

    def test_empty_search_keeps_the_existing_evidence(self) -> None:
        with patch.object(verification_gate, "DDGS") as ddgs:
            ddgs.return_value.text.side_effect = DDGSException("none")
            pool = nasa_pool()
            self.assertEqual(
                verification_gate.gather_and_verify_evidence(
                    ["q"], ["claim"], pool, "defender"
                ),
                pool,
            )

    def test_each_source_gets_its_strongest_claim_score(self) -> None:
        def score(pairs):
            table = {
                ("a", "c1"): ("neutral", 0.1), ("a", "c2"): ("entailment", 0.9),
                ("b", "c1"): ("contradiction", 0.8), ("b", "c2"): ("neutral", 0.2),
            }
            results = []
            for pair in pairs:
                label, strength = table[pair]
                scores = {"entailment": 0.0, "contradiction": 0.0, "neutral": 0.0}
                scores["entailment" if label == "neutral" else label] = strength
                results.append((label, scores))
            return results

        found = {
            "q1": [{"href": "https://a.org/1", "body": "a"}],
            "q2": [
                {"href": "https://a.org/1/", "body": "a"},
                {"href": "https://b.org/2", "body": "b"},
            ],
        }
        with (
            patch.object(verification_gate, "_search", side_effect=found.get),
            patch.object(verification_gate, "_nli_results", side_effect=score),
        ):
            pool = verification_gate.gather_and_verify_evidence(
                ["q1", "q2"], ["c1", "c2"], nasa_pool(), "defender"
            )
        self.assertEqual(list(pool), ["EV-1", "EV-2", "EV-3"])
        self.assertEqual((pool["EV-2"].domain, pool["EV-2"].nli_label), ("a.org", "entailment"))
        self.assertEqual((pool["EV-3"].domain, pool["EV-3"].nli_label), ("b.org", "contradiction"))


if __name__ == "__main__":
    unittest.main()
