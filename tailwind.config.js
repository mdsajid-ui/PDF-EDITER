/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['Merriweather', 'Georgia', 'serif'],
        mono: ['JetBrains Mono', 'Courier New', 'monospace'],
      },
      colors: {
        brand: {
          50: '#eefaf3',
          100: '#d5f4e1',
          200: '#aee8c7',
          300: '#78d6a5',
          400: '#41bd80',
          500: '#1fa164',
          600: '#14824f',
          700: '#116741',
          800: '#105236',
          900: '#0e432d',
        },
      },
      boxShadow: {
        page: '0 6px 28px -4px rgba(15, 23, 42, 0.16), 0 2px 8px -2px rgba(15, 23, 42, 0.08)',
        toolbar: '0 2px 10px -2px rgba(15, 23, 42, 0.08)',
      },
    },
  },
  plugins: [],
};
