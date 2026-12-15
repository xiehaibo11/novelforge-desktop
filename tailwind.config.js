module.exports = {
  content: ['./index.html', './src/renderer/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'rgb(var(--nf-canvas) / <alpha-value>)',
        surface: 'rgb(var(--nf-surface) / <alpha-value>)',
        panel: 'rgb(var(--nf-panel) / <alpha-value>)',
        border: 'rgb(var(--nf-border) / <alpha-value>)',
        accent: 'rgb(var(--nf-accent) / <alpha-value>)',
        cyber: 'rgb(var(--nf-cyber) / <alpha-value>)',
        slate: {
          50: '#f8fafc',
          100: 'rgb(var(--nf-ink-100) / <alpha-value>)',
          200: 'rgb(var(--nf-ink-200) / <alpha-value>)',
          300: 'rgb(var(--nf-ink-300) / <alpha-value>)',
          400: 'rgb(var(--nf-ink-400) / <alpha-value>)',
          500: 'rgb(var(--nf-ink-500) / <alpha-value>)',
          600: 'rgb(var(--nf-ink-600) / <alpha-value>)',
          700: '#334155',
          800: '#1e293b',
          900: '#0f172a',
          950: '#020617',
        },
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei"',
          'sans-serif',
        ],
        mono: ['"JetBrains Mono"', '"SF Mono"', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};
