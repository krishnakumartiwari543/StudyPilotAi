/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        notion: {
          bg: '#FFFFFF',
          sidebar: '#FBFBFA',
          hover: '#EFEFED',
          border: '#E9E9E7',
          text: '#37352F',
          muted: '#787774',
          callout: '#F7F6F3',
          darkBg: '#191919',
          darkSidebar: '#202020',
          darkHover: '#2C2C2C',
          darkBorder: '#2F2F2F',
          darkText: '#E3E3E3',
          darkMuted: '#9B9A97',
          darkCallout: '#252525',
        }
      }
    },
  },
  plugins: [],
}
