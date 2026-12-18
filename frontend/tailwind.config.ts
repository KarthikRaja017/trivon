import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Design System Light Mode Tokens
        background: "#F0F4FF",       // Soft blue-white
        primary: {
          DEFAULT: "#4F7CFF",      // Brand soft blue
          hover: "#3B66E0",
        },
        accent: {
          DEFAULT: "#FF8C42",       // Warm orange CTA
          hover: "#E67E3A",
        },
        success: "#34C759",
        warning: "#FFB800",
        danger: "#FF3B30",
        error: "#FF3B30",
        border: "#E5E7EB",
        inputBg: "#F8F9FC",
        hoverBg: "#F3F5FF",
        textPrimary: "#1A1D23",
        textSecondary: "#6B7280",
        textMuted: "#9CA3AF",
        
        // Shadcn UI tokens compatibility (overwritten to light theme)
        card: {
          DEFAULT: "#FFFFFF",
          foreground: "#1A1D23",
        },
        popover: {
          DEFAULT: "#FFFFFF",
          foreground: "#1A1D23",
        },
        muted: {
          DEFAULT: "#F3F4F6",
          foreground: "#6B7280",
        },
      },
      borderRadius: {
        card: "20px",
        xl: "12px",
        full: "9999px",
      },
      fontFamily: {
        sans: ["var(--font-plus-jakarta)", "sans-serif"],
      },
      boxShadow: {
        card: "0 4px 24px rgba(0, 0, 0, 0.08)",
        input: "0 0 0 3px rgba(79, 124, 255, 0.1)",
      },
    },
  },
  plugins: [],
};

export default config;
