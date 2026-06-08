/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/renderer/src/**/*.{ts,tsx,html}'],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        shell: {
          bg: 'var(--shell-bg)',
          secondary: 'var(--shell-bg-secondary)',
          border: 'var(--shell-border)',
          text: 'var(--shell-text)',
          muted: 'var(--shell-text-muted)',
          accent: 'var(--shell-accent)',
        }
      }
    }
  },
  plugins: []
}
