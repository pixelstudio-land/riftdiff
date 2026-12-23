/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        void: '#08090C',
        surface: '#111318',
        elevated: '#181B22',
        gold: {
          DEFAULT: '#D4A94E',
          soft: '#E5C170',
          muted: '#8C6E2E',
        },
        edge: {
          DEFAULT: '#10B981',
          soft: '#34D399',
        },
        danger: {
          DEFAULT: '#F43F5E',
          soft: '#FB7185',
        },
      },
      fontFamily: {
        display: ['"Barlow Condensed"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
