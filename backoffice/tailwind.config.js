/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        emeraldBrand: {
          DEFAULT: '#0D6E52',
          dark: '#094F3B',
          light: '#E6F4EF',
        },
        amberAccent: '#D97706',
      },
    },
  },
  plugins: [],
};
