module.exports = {
  // dark: 跟随应用主题（data-theme-mode），不跟系统
  darkMode: ['selector', '[data-theme-mode="dark"]'],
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
        success: 'rgb(var(--nf-success) / <alpha-value>)',
        warning: 'rgb(var(--nf-warning) / <alpha-value>)',
        danger: 'rgb(var(--nf-danger) / <alpha-value>)',
        // 彩色文字专用：已按明暗主题调好对比度，不支持透明度写法
        'accent-ink': 'var(--nf-accent-ink)',
        'cyber-ink': 'var(--nf-cyber-ink)',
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
