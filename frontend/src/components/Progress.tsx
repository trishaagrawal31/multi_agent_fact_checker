import type { DebateState } from "@/types/debate";

function stages(state: DebateState): string[] {
  const rounds = Array.from({ length: state.max_rounds }, (_, index) => index + 1);
  return [
    "Breaking the claim into parts",
    ...rounds.flatMap((round) => [
      `Round ${round}: the prosecutor is searching for evidence against it`,
      `Round ${round}: the defender is searching for evidence for it`,
    ]),
    "The judge is weighing both sides",
  ];
}

export default function Progress({ state }: { state: DebateState }) {
  const all = stages(state);
  const current = Math.min(
    state.subclaims.length === 0 ? 0 : state.arguments.length + 1,
    all.length - 1,
  );
  return (
    <div className="rounded-lg bg-raised p-6">
      <p role="status" className="text-lg font-semibold">
        {all[current]}
      </p>
      <p className="mt-1 text-muted">
        Step {current + 1} of {all.length}. A full debate usually takes about a minute.
      </p>
      <div aria-hidden className="mt-4 flex gap-1.5">
        {all.map((stage, index) => (
          <span
            key={stage}
            className={`h-2 flex-1 rounded-sm ${
              index < current
                ? "bg-ink"
                : index === current
                  ? "animate-pulse bg-muted"
                  : "bg-rule"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
