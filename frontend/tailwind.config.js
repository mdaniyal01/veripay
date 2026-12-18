export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: '#0B1F3A', 700: '#12305A', 600: '#1B3F73', 100: '#E3E9F2' },
        teal: { DEFAULT: '#087F8C', 600: '#066A75', 50: '#E6F4F5', 100: '#CDE9EC' },
        canvas: '#F4F7FA', ink: '#182230', muted: '#667085', line: '#E4E9F0',
        ok: '#0E8A5F', warn: '#B7791F', bad: '#C0392B'
      },
      fontFamily: { sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'] },
      boxShadow: { card: '0 1px 2px rgba(11,31,58,.05)' }
    }
  },
  plugins: []
}
