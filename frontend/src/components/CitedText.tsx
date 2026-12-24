import type { EvidenceNode } from "@/types/debate";

interface CitedTextProps {
  text: string;
  pool: Record<string, EvidenceNode>;
  onOpen: (evidence: EvidenceNode) => void;
}

/** Prose in which every evidence ID opens its source. */
export default function CitedText({ text, pool, onOpen }: CitedTextProps) {
  // Neighbouring punctuation is kept with its ID so that no line breaks between them.
  return text.split(/([("]?\bEV-\d+\b[)",.;:]*)/).map((part, index) => {
    const id = part.match(/EV-\d+/)?.[0];
    const evidence = index % 2 === 1 && id ? pool[id] : undefined;
    if (!id || !evidence) return part;
    const [before, after] = part.split(id);
    return (
      <span key={index} className="whitespace-nowrap">
        {before}
        <button
          type="button"
          onClick={() => onOpen(evidence)}
          title={evidence.domain}
          className="font-semibold underline underline-offset-4 hover:decoration-2"
        >
          {id}
        </button>
        {after}
      </span>
    );
  });
}
