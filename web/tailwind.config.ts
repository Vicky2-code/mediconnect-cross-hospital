import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: "#003969",
          deep: "#002B50",
          ink: "#001B33",
        },
        blue: {
          DEFAULT: "#005EB8",
          dark: "#004A93",
          pale: "#E6F0FA",
          tint: "#F4F8FC",
        },
        grey: {
          DEFAULT: "#58595B",
          light: "#626568",
          line: "#D8E2EC",
          paper: "#F7F9FB",
        },
        red: "#B02727",
        amber: "#8A5A00",
        green: "#1D6B45",
      },
      fontFamily: {
        sans: ["Manrope", "Segoe UI", "system-ui", "sans-serif"],
      },
      borderRadius: {
        DEFAULT: "3px",
        sm: "2px",
        md: "3px",
        lg: "3px",
      },
      boxShadow: {
        lift: "0 18px 48px -28px rgba(0, 57, 105, 0.45)",
        panel: "0 1px 0 0 rgba(0, 57, 105, 0.06)",
      },
      transitionTimingFunction: {
        out: "cubic-bezier(0.16, 1, 0.3, 1)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-up": "fade-up 380ms cubic-bezier(0.16, 1, 0.3, 1) both",
      },
    },
  },
  plugins: [],
} satisfies Config;
