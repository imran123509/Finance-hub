/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Dark theme base
        slate: {
          950: '#0f172a',
          900: '#0f1419',
          850: '#1a202c',
          800: '#1e293b',
          700: '#334155',
          600: '#475569',
        },
        // Trading colors
        profit: '#10b981',
        loss: '#ef4444',
        neutral: '#6b7280',
        chart: {
          up: '#10b981',
          down: '#ef4444',
          neutral: '#64748b',
        },
      },
      backgroundColor: {
        primary: 'rgb(15, 17, 25)',
        secondary: 'rgb(30, 41, 59)',
        tertiary: 'rgb(51, 65, 85)',
      },
      textColor: {
        primary: 'rgb(241, 245, 249)',
        secondary: 'rgb(203, 213, 225)',
        tertiary: 'rgb(148, 163, 184)',
      },
      borderColor: {
        primary: 'rgb(71, 85, 105)',
        secondary: 'rgb(51, 65, 85)',
      },
      animation: {
        pulse: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        shimmer: 'shimmer 2s infinite',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-1000px 0' },
          '100%': { backgroundPosition: '1000px 0' },
        },
      },
      boxShadow: {
        card: '0 4px 6px -1px rgba(0, 0, 0, 0.3)',
        'card-hover': '0 10px 15px -3px rgba(0, 0, 0, 0.4)',
        inner: 'inset 0 2px 4px 0 rgba(0, 0, 0, 0.3)',
      },
    },
  },
  plugins: [],
};
