/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: '#0A2342',
        aqua: '#00A896',
        sun: '#F4D35E',
        canvas: '#F4F7FA',
      },
    },
  },
  plugins: [],
}
