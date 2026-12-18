import type { Config } from "tailwindcss";

/**
 * Trivon design tokens — LIGHT theme only.
 * Saffron-orange primary; teal / violet / blue / green accents.
 * Legacy token names (background, textPrimary, hoverBg, inputBg, accent,
 * trivonNavy-*, trivonSaffron-*) are kept so existing pages inherit the
 * new palette without edits. trivonNavy shades are remapped to readable
 * slate tones on white (the old dark-navy surfaces are gone).
 */
const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#FFF9F3",
        surface: "#FFFFFF",
        primary: {
          50: "#FFF3E8", 100: "#FFE4CC", 200: "#FFC794", 300: "#FFA25C",
          400: "#FF8433", 500: "#FF6B00", 600: "#E85D00", 700: "#C24E00",
          DEFAULT: "#FF6B00", hover: "#E85D00", foreground: "#FFFFFF",
        },
        accent: {
          50: "#E6F7F7", 100: "#C7EEEE", 500: "#0E9594", 600: "#0B7C7B",
          DEFAULT: "#0E9594", hover: "#0B7C7B", foreground: "#FFFFFF",
        },
        violet2: { 50: "#F1EBFF", 100: "#E2D6FF", 500: "#7C4DFF", 600: "#6838E8" },
        blue2: { 50: "#E8F0FE", 100: "#D2E0FD", 500: "#2563EB", 600: "#1D4ED8" },
        green2: { 50: "#E6F7EC", 100: "#C9EED6", 500: "#16A34A", 600: "#15803D" },
        amber2: { 50: "#FFF6E0", 100: "#FFE9B3", 500: "#D97706", 600: "#B45309" },
        rose2: { 50: "#FFEDEF", 100: "#FFD6DC", 500: "#E11D48", 600: "#BE123C" },
        success: "#16A34A",
        warning: "#D97706",
        danger: "#DC2626",
        error: "#DC2626",
        border: "#F0E2D6",
        inputBg: "#FFFDFB",
        hoverBg: "#FFF3E8",
        textPrimary: "#1F2430",
        textSecondary: "#5B6472",
        textMuted: "#8A93A3",
        card: { DEFAULT: "#FFFFFF", foreground: "#1F2430" },
        popover: { DEFAULT: "#FFFFFF", foreground: "#1F2430" },
        muted: { DEFAULT: "#FBF1E8", foreground: "#5B6472" },
        trivonSaffron: {
          50: "#FFF3E8", 100: "#FFE4CC", 200: "#FFC794", 300: "#FFA25C",
          400: "#FF8433", 500: "#FF6B00", 600: "#E85D00", 700: "#C24E00",
        },
        trivonNavy: {
          50: "#F4F6FA", 100: "#E8ECF3", 200: "#CBD3E1", 300: "#8A93A3",
          400: "#5B6472", 500: "#3E4654", 600: "#2C333F", 700: "#232936",
          800: "#1F2430", 900: "#171B24",
        },
      },
      borderRadius: { card: "20px", xl: "14px", full: "9999px" },
      fontFamily: {
        sans: ["var(--font-public-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-outfit)", "var(--font-public-sans)", "sans-serif"],
        heading: ["var(--font-outfit)", "var(--font-public-sans)", "sans-serif"],
      },
      boxShadow: {
        card: "0 2px 10px rgba(194,78,0,0.06), 0 12px 32px rgba(31,36,48,0.06)",
        "card-hover": "0 6px 16px rgba(194,78,0,0.10), 0 20px 44px rgba(31,36,48,0.10)",
        input: "0 0 0 4px rgba(255,107,0,0.14)",
        primary: "0 8px 20px rgba(255,107,0,0.28)",
        accent: "0 8px 20px rgba(14,149,148,0.25)",
        success: "0 8px 20px rgba(22,163,74,0.22)",
        error: "0 8px 20px rgba(220,38,38,0.20)",
        pop: "0 16px 40px rgba(31,36,48,0.14)",
      },
      keyframes: {
        fadeIn: { from: { opacity: "0" }, to: { opacity: "1" } },
        slideUp: {
          from: { opacity: "0", transform: "translateY(14px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        scaleIn: {
          from: { opacity: "0", transform: "scale(.96)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
        popIn: {
          "0%": { opacity: "0", transform: "scale(.92) translateY(6px)" },
          "100%": { opacity: "1", transform: "scale(1) translateY(0)" },
        },
        shimmer: {
          from: { backgroundPosition: "-400px 0" },
          to: { backgroundPosition: "400px 0" },
        },
        floatY: {
          "0%,100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-8px)" },
        },
        toastIn: {
          from: { opacity: "0", transform: "translateX(24px)" },
          to: { opacity: "1", transform: "translateX(0)" },
        },
      },
      animation: {
        fadeIn: "fadeIn .35s ease both",
        slideUp: "slideUp .5s cubic-bezier(.22,1,.36,1) both",
        scaleIn: "scaleIn .25s cubic-bezier(.22,1,.36,1) both",
        popIn: "popIn .3s cubic-bezier(.22,1,.36,1) both",
        shimmer: "shimmer 1.6s linear infinite",
        floatY: "floatY 5s ease-in-out infinite",
        toastIn: "toastIn .3s cubic-bezier(.22,1,.36,1) both",
      },
      transitionDuration: { 250: "250ms" },
    },
  },
  plugins: [],
};

export default config;
