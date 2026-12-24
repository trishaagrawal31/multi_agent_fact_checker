import { AGENT } from "@/lib/labels";
import type { AgentName, DebateState, EvidenceNode } from "@/types/debate";
import CitedText from "./CitedText";

const SIDES: AgentName[] = ["prosecutor", "defender"];

interface TranscriptProps {
  state: DebateState;
  loading: boolean;
  onOpen: (evidence: EvidenceNode) => void;
}

export default function Transcript({ state, loading, onOpen }: TranscriptProps) {
  const pool = state.evidence_pool;
  const rounds = Array.from({ length: state.max_rounds }, (_, index) => index).filter(
    (round) => loading || state.arguments.some((item) => item.round_num === round),
  );

  return (
    <div className="space-y-10">
      {rounds.map((round) => (
        <section key={round}>
          <h3 className="text-xl font-bold">
            {round === 0 ? "Round 1: opening arguments" : `Round ${round + 1}: rebuttals`}
          </h3>
          <div className="mt-4 grid gap-8 md:grid-cols-2 md:gap-10">
            {SIDES.map((side, sideIndex) => {
              const position = round * SIDES.length + sideIndex;
              const argument = state.arguments.find(
                (item) => item.agent === side && item.round_num === round,
              );
              const target = argument?.target_evidence_id
                ? pool[argument.target_evidence_id]
                : undefined;
              const working =
                loading &&
                state.subclaims.length > 0 &&
                position === state.arguments.length;
              return (
                <article key={side} className={`border-t-2 pt-3 ${AGENT[side].border}`}>
                  <h4 className={`font-bold ${AGENT[side].text}`}>{AGENT[side].name}</h4>
                  {argument ? (
                    <>
                      <p className="mt-2 max-w-[65ch] leading-relaxed">
                        <CitedText text={argument.thesis} pool={pool} onOpen={onOpen} />
                      </p>
                      {target && argument.fallacy_or_flaw && (
                        <p className="mt-3 max-w-[65ch] rounded-md bg-raised p-4 leading-relaxed">
                          <strong>
                            Challenges <CitedText text={target.id} pool={pool} onOpen={onOpen} />:
                          </strong>{" "}
                          <CitedText
                            text={argument.fallacy_or_flaw}
                            pool={pool}
                            onOpen={onOpen}
                          />
                        </p>
                      )}
                      {argument.supporting_evidence_ids.length > 0 && (
                        <p className="mt-3 text-muted">
                          Cites{" "}
                          <CitedText
                            text={argument.supporting_evidence_ids.join(", ")}
                            pool={pool}
                            onOpen={onOpen}
                          />
                        </p>
                      )}
                    </>
                  ) : (
                    <p className={`mt-2 text-muted ${working ? "animate-pulse" : ""}`}>
                      {working
                        ? "Searching and writing…"
                        : loading
                          ? "Waiting"
                          : "No argument was made."}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
