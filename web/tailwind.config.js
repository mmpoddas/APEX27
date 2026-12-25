/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#070A12',
          900: '#0B0F19',
          800: '#131A2A',
          700: '#1B2438',
          600: '#25314B',
        },
        maths: '#F59E0B',
        physics: '#38BDF8',
        chemistry: '#10B981',
        crimson: '#EF4444',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Sinhala"', 'system-ui', 'sans-serif'],
        sinhala: ['"Noto Sans Sinhala"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
