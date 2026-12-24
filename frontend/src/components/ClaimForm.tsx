import type { FormEvent } from "react";

interface ClaimFormProps {
  claim: string;
  loading: boolean;
  onChange: (claim: string) => void;
  onSubmit: (claim: string) => void;
  onStop: () => void;
}

export default function ClaimForm({
  claim,
  loading,
  onChange,
  onSubmit,
  onStop,
}: ClaimFormProps) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit(claim);
  };
  const button = "min-h-12 shrink-0 rounded-md px-6 font-semibold";

  return (
    <form onSubmit={submit} className="flex w-full flex-col gap-3 sm:flex-row">
      <label htmlFor="claim" className="sr-only">
        Claim to check
      </label>
      <input
        id="claim"
        value={claim}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Type a claim, such as “Coffee stunts your growth”"
        maxLength={2000}
        autoComplete="off"
        className="min-h-12 w-full min-w-0 flex-1 rounded-md border border-muted bg-ground px-4 text-base text-ink placeholder:text-muted"
      />
      {/* Separate keys: reusing the clicked Stop button as the submit button
          would submit the form and start the debate again. */}
      {loading ? (
        <button
          key="stop"
          type="button"
          onClick={onStop}
          className={`${button} border border-ink hover:bg-raised`}
        >
          Stop
        </button>
      ) : (
        <button
          key="submit"
          type="submit"
          className={`${button} bg-ink text-ground hover:opacity-85`}
        >
          Check claim
        </button>
      )}
    </form>
  );
}
