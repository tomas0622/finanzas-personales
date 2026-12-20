import type { Config } from "tailwindcss";

export default {
  darkMode: 'class',
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/data/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        obsidian: {
          950: "#060709",
          900: "#0E1017",
          850: "#141722",
          800: "#1E2232",
        },
        cyber: {
          mint: "#00F5A0",
          amber: "#FF9F1C",
          violet: "#8B5CF6",
          emerald: "#10B981",
          rose: "#FF4D6D",
        },
        bank: {
          nu: "#820AD1",
          bancolombia: "#FDDA24",
          davivienda: "#ED1C24",
          lulo: "#00F5A0",
        },
        porcelain: {
          50: "#FAFAFA",
          100: "#F8FAFC",
          200: "#F1F5F9",
          300: "#E2E8F0",
        }
      },
      fontFamily: {
        mono: ['var(--font-geist-mono)', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      boxShadow: {
        'glow-mint': '0 0 35px -5px rgba(0, 245, 160, 0.25)',
        'glow-nu': '0 0 35px -5px rgba(130, 10, 209, 0.3)',
        'glass-dark': '0 20px 50px rgba(0, 0, 0, 0.5)',
        'glass-light': '0 20px 40px -15px rgba(0, 0, 0, 0.05)',
      },
      animation: {
        'shimmer': 'shimmer 2.5s infinite linear',
        'pulse-subtle': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        shimmer: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        }
      }
    },
  },
  plugins: [],
} satisfies Config;
