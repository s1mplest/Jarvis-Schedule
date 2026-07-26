/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'jarvis': {
          'bg': '#0A0E17',
          'bg-secondary': '#111827',
          'bg-tertiary': '#1E293B',
          'primary': '#3B82F6',
          'primary-dark': '#1D4ED8',
          'primary-light': '#60A5FA',
          'accent': '#06B6D4',
          'accent-light': '#22D3EE',
          'text': '#F1F5F9',
          'text-secondary': '#94A3B8',
          'text-tertiary': '#64748B',
          'text-muted': '#475569',
          'border': '#1E293B',
          'border-light': '#334155',
          'success': '#10B981',
          'warning': '#F59E0B',
          'danger': '#EF4444',
        },
      },
      fontFamily: {
        sans: ['"SF Pro Text"', '"PingFang SC"', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
      borderRadius: {
        'card': '12px',
      },
      boxShadow: {
        'jarvis-glow': '0 0 20px rgba(59, 130, 246, 0.3)',
        'card-glow': '0 0 15px rgba(59, 130, 246, 0.08)',
      },
      backgroundImage: {
        'jarvis-gradient': 'linear-gradient(135deg, #3B82F6, #06B6D4)',
      },
    },
  },
  plugins: [],
}