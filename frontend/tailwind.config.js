/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: '#FBFBFA',
        surface: '#FFFFFF',
        border: '#EAEAEA',
        subtle: '#F4F4F3',
        ink: {
          DEFAULT: '#111111',
          secondary: '#666666',
          tertiary: '#999999',
        },
        accent: {
          DEFAULT: '#14532D',
          hover: '#0F3F22',
          soft: '#EDF3EC',
          text: '#1E4D2B',
          border: '#D4E7D4',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Poppins"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
}
