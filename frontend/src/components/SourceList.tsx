import { AGENT, STANCE, stanceScore, TIER } from "@/lib/labels";
import type { EvidenceNode } from "@/types/debate";

interface SourceListProps {
  sources: EvidenceNode[];
  onOpen: (evidence: EvidenceNode) => void;
}

export default function SourceList({ sources, onOpen }: SourceListProps) {
  return (
    <ul className="divide-y divide-rule border-y border-rule">
      {sources.map((source) => {
        const stance = STANCE[source.nli_label];
        return (
          <li key={source.id}>
            <button
              type="button"
              onClick={() => onOpen(source)}
              className="grid w-full gap-x-6 gap-y-1 py-4 text-left hover:bg-raised sm:grid-cols-[4rem_minmax(0,1fr)_9.5rem] sm:px-3"
            >
              <span className="font-semibold">{source.id}</span>
              <span className="min-w-0">
                <span className="block break-words font-semibold">{source.domain}</span>
                <span className="mt-1 line-clamp-2 leading-relaxed text-muted">
                  {source.exact_quote}
                </span>
                <span className="mt-1 block text-sm text-muted">
                  {TIER[source.domain_tier]}, found by the{" "}
                  {AGENT[source.submitted_by].name.toLowerCase()}
                  {source.critiques.length > 0 && ", challenged"}
                </span>
              </span>
              <span className={`font-semibold sm:text-right ${stance.text}`}>
                {stance.name} {stanceScore(source)}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
