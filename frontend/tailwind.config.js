/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "var(--cp-bg-main)",
        secondary: "var(--cp-bg-secondary)",
        sidebar: "var(--cp-bg-sidebar)",
        surface: "var(--cp-bg-elevated)",
        panel: "var(--cp-bg-panel)",
        elevated: "var(--cp-bg-card-hover)",
        border: "var(--cp-border)",
        "border-strong": "var(--cp-border-strong)",
        k8s: {
          DEFAULT: "#326CE5",
          electric: "#237BFF",
          bright: "#168BFF",
          cyan: "#31C5FF",
        },
        violet: {
          brand: "#8B5CF6",
          soft: "#A855F7",
        },
        status: {
          success: "#22C55E",
          warning: "#F59E0B",
          error: "#EF4444",
          info: "#38BDF8",
        },
        ink: {
          primary: "#F8FAFC",
          secondary: "#A9B7D0",
          muted: "#71819E",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
        mono: [
          "JetBrains Mono",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "monospace",
        ],
      },
      boxShadow: {
        "cp-card": "0 8px 32px -12px rgba(2, 8, 23, 0.75), inset 0 1px 0 0 rgba(120, 174, 255, 0.08)",
        "cp-glow": "0 0 28px -6px rgba(50, 108, 229, 0.45)",
        "cp-glow-sm": "0 0 18px -4px rgba(35, 123, 255, 0.45)",
        "cp-active": "0 8px 24px -8px rgba(35, 123, 255, 0.55)",
      },
    },
  },
  plugins: [],
};
