import type { Config } from "tailwindcss";

const config: Config = {
  content: {
    files: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  },
  theme: {
    extend: {
      colors: {
        "Zeva-error": "#878de8",
      },
      fontFamily: {
        sans: ["Geist", "Inter", "sans-serif"],
        geist: ["Geist", "Inter", "sans-serif"],
        plex: ["BinancePlex", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
