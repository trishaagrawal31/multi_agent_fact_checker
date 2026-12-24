const EXAMPLES = [
  "The Great Wall of China is visible from space with the naked eye.",
  "Humans only use 10% of their brains.",
  "Lightning never strikes the same place twice.",
];

/** First screen: how the debate works, and claims to try. */
export default function Intro({ onPick }: { onPick: (claim: string) => void }) {
  return (
    <>
      <div className="mt-6">
        <h2 className="text-sm font-semibold text-muted">Or try one of these</h2>
        <ul className="mt-1 flex flex-col items-start">
          {EXAMPLES.map((example) => (
            <li key={example}>
              <button
                type="button"
                onClick={() => onPick(example)}
                className="min-h-11 text-left underline decoration-rule decoration-2 underline-offset-4 hover:decoration-ink"
              >
                {example}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <section aria-label="How it works" className="mt-10 overflow-hidden rounded-lg text-white">
        <div className="grid sm:grid-cols-2">
          <div className="bg-field-against p-6 sm:p-10">
            <h2 className="text-3xl font-extrabold">Prosecutor</h2>
            <p className="mt-3 max-w-[38ch] text-lg leading-relaxed">
              Searches the web for evidence against the claim, then argues that it
              is wrong.
            </p>
          </div>
          <div className="bg-field-for p-6 sm:p-10">
            <h2 className="text-3xl font-extrabold">Defender</h2>
            <p className="mt-3 max-w-[38ch] text-lg leading-relaxed">
              Searches for evidence that supports the claim, then answers the
              prosecutor.
            </p>
          </div>
        </div>
        <div className="bg-field-unknown p-6 sm:px-10 sm:py-8">
          <h2 className="text-3xl font-extrabold">Judge</h2>
          <p className="mt-3 max-w-[70ch] text-lg leading-relaxed">
            After two rounds, weighs both sides and gives a verdict with the sources
            that decided it.
          </p>
        </div>
      </section>
    </>
  );
}
