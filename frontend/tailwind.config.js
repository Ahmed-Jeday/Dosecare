/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        dm: ['"DM Sans"', 'system-ui', 'sans-serif'],
        inter: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        'brand-green': '#4ade80',
        'brand-green-hover': '#3bcc71',
        'brand-dark': '#0f392a',
        'brand-forest': '#1a3c2a',
        surface: '#ECEDEC',
        panel: '#FEFDF9',
        ink: '#0a0a0a',
      },
    },
  },
  plugins: [],
};
