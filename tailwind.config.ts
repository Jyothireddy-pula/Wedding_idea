import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ivory: "#FAF8F5",
        maroon: {
          DEFAULT: "#7A1C24",
          dark: "#561117",
          light: "#9B2933",
        },
        gold: {
          DEFAULT: "#D4AF37",
          light: "#FBF4DE",
          dark: "#9F7F1B",
        },
        charcoal: "#1E1E1E",
      },
      fontFamily: {
        serif: ["Georgia", "Cambria", "Times New Roman", "serif"],
      },
      boxShadow: {
        card: "0 12px 32px -8px rgba(122, 28, 36, 0.12), 0 4px 12px -4px rgba(30, 30, 30, 0.06)",
      },
    },
  },
  plugins: [],
};

export default config;
