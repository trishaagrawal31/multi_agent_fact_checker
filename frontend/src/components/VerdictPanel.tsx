import { percent, VERDICT_FIELD } from "@/lib/labels";
import type { EvidenceNode, JudgeVerdict } from "@/types/debate";
import CitedText from "./CitedText";

interface VerdictPanelProps {
  verdict: JudgeVerdict;
  pool: Record<string, EvidenceNode>;
  onOpen: (evidence: EvidenceNode) => void;
}

export default function VerdictPanel({ verdict, pool, onOpen }: VerdictPanelProps) {
  const decisive = verdict.decisive_evidence_ids
    .map((id) => pool[id])
    .filter((evidence) => evidence !== undefined);
  const notes = [
    ["On the prosecutor", verdict.prosecutor_strengths_and_flaws],
    ["On the defender", verdict.defender_strengths_and_flaws],
  ];

  return (
    <section aria-label="Verdict" className="overflow-hidden rounded-lg border border-rule">
      <div
        className={`on-field grid gap-6 p-6 text-white sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-10 ${VERDICT_FIELD[verdict.overall_rating]}`}
      >
        <div>
          <h2 className="text-4xl font-extrabold leading-tight sm:text-5xl">
            {verdict.overall_rating}
          </h2>
          <p className="mt-2 text-lg">{percent(verdict.confidence_score)} confidence</p>
        </div>
        <div>
          <p className="max-w-[68ch] text-lg leading-relaxed">
            <CitedText text={verdict.executive_summary} pool={pool} onOpen={onOpen} />
          </p>
          {decisive.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="font-semibold">Decided by</span>
              {decisive.map((evidence) => (
                <button
                  key={evidence.id}
                  type="button"
                  onClick={() => onOpen(evidence)}
                  className="min-h-11 max-w-full truncate rounded-md border border-white/60 px-3 hover:bg-white/15"
                >
                  {evidence.id} · {evidence.domain}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="grid gap-6 p-6 sm:p-8 md:grid-cols-2 md:gap-10">
        {notes.map(([title, text]) => (
          <div key={title}>
            <h3 className="font-bold">{title}</h3>
            <p className="mt-1 leading-relaxed text-muted">
              <CitedText text={text} pool={pool} onOpen={onOpen} />
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
