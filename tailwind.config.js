/** @type {import('tailwindcss').Config} */
// 设计令牌全部以 CSS 变量(空格分隔的 RGB 通道)承载，使主题、暗/亮、无障碍可在 :root 一处切换。
const channel = (v) => `rgb(var(${v}) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        void: channel('--c-void'),
        abyss: channel('--c-abyss'),
        surface: channel('--c-surface'),
        raised: channel('--c-raised'),
        overlay: channel('--c-overlay'),
        line: channel('--c-line'),
        'line-soft': channel('--c-line-soft'),
        ink: channel('--c-ink'),
        mist: channel('--c-mist'),
        ghost: channel('--c-ghost'),
        faint: channel('--c-faint'),
        seam: channel('--c-seam'),
        'seam-soft': channel('--c-seam-soft'),
        ember: channel('--c-ember'),
        verdigris: channel('--c-verdigris'),
        bloom: channel('--c-bloom'),
        warn: channel('--c-warn'),
        danger: channel('--c-danger'),
        good: channel('--c-good'),
      },
      fontFamily: {
        serif: 'var(--font-serif)',
        sans: 'var(--font-sans)',
        mono: 'var(--font-mono)',
        display: 'var(--font-display)',
      },
      borderRadius: {
        xs: '4px',
        sm: '6px',
        DEFAULT: '10px',
        lg: '14px',
        xl: '20px',
        '2xl': '28px',
      },
      boxShadow: {
        seam: '0 0 0 1px rgb(var(--c-seam) / 0.25), 0 0 32px -8px rgb(var(--c-seam) / 0.35)',
        lift: '0 18px 48px -24px rgb(0 0 0 / 0.7)',
        inset: 'inset 0 1px 0 0 rgb(255 255 255 / 0.04)',
        glow: '0 0 24px -6px rgb(var(--c-seam) / 0.5)',
      },
      letterSpacing: {
        archive: '0.18em',
        wide2: '0.32em',
      },
      transitionTimingFunction: {
        archive: 'cubic-bezier(0.22, 1, 0.36, 1)',
        soft: 'cubic-bezier(0.4, 0, 0.2, 1)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'rise': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'breathe': {
          '0%, 100%': { opacity: '0.55', transform: 'scale(1)' },
          '50%': { opacity: '1', transform: 'scale(1.04)' },
        },
        'drift': {
          '0%': { transform: 'translateY(0) translateX(0)' },
          '50%': { transform: 'translateY(-10px) translateX(4px)' },
          '100%': { transform: 'translateY(0) translateX(0)' },
        },
        'ripple': {
          '0%': { transform: 'scale(0.6)', opacity: '0.7' },
          '100%': { transform: 'scale(2.4)', opacity: '0' },
        },
        'shimmer': {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        'spin-slow': {
          to: { transform: 'rotate(360deg)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.4s var(--ease-archive) both',
        'rise': 'rise 0.45s var(--ease-archive) both',
        'breathe': 'breathe 6s ease-in-out infinite',
        'drift': 'drift 12s ease-in-out infinite',
        'ripple': 'ripple 1.6s var(--ease-archive) forwards',
        'shimmer': 'shimmer 2.4s linear infinite',
        'spin-slow': 'spin-slow 18s linear infinite',
      },
    },
  },
  plugins: [],
}
