import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ground: "var(--ground)",
        raised: "var(--raised)",
        ink: "var(--ink)",
        muted: "var(--muted)",
        rule: "var(--rule)",
        against: "var(--against)",
        for: "var(--for)",
        "field-against": "var(--field-against)",
        "field-for": "var(--field-for)",
        "field-mixed": "var(--field-mixed)",
        "field-unknown": "var(--field-unknown)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "Arial", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
