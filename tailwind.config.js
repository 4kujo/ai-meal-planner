/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: {
          50: '#FCFBF8',
          100: '#F8F6F0',
          200: '#F1EDE3',
          300: '#E7E1D2',
        },
        ink: {
          900: '#16211A',
          800: '#1E2C24',
          700: '#2A3B31',
          600: '#3D5145',
          500: '#5A6E62',
          400: '#7C8F83',
          300: '#A9B8AE',
        },
        brand: {
          50: '#EEF7F1',
          100: '#D8EEDF',
          200: '#B3DCC3',
          300: '#83C49E',
          400: '#4FA875',
          500: '#2E8B57',
          600: '#1F7045',
          700: '#1A5A39',
          800: '#17482F',
          900: '#123B27',
        },
        accent: {
          400: '#F2B84B',
          500: '#E8A22E',
          600: '#D98E14',
        },
      },
      fontFamily: {
        sans: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Fraunces', 'Georgia', 'serif'],
      },
      borderRadius: {
        '4xl': '2rem',
      },
      boxShadow: {
        soft: '0 1px 2px rgba(22,33,26,0.05), 0 10px 30px -12px rgba(22,33,26,0.14)',
        lift: '0 2px 4px rgba(22,33,26,0.06), 0 18px 44px -16px rgba(22,33,26,0.22)',
        glow: '0 0 0 4px rgba(46,139,87,0.14)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-600px 0' },
          '100%': { backgroundPosition: '600px 0' },
        },
        'pop-in': {
          '0%': { opacity: '0', transform: 'scale(0.94)' },
          '70%': { transform: 'scale(1.02)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.5s cubic-bezier(0.22, 1, 0.36, 1) both',
        'fade-in': 'fade-in 0.4s ease both',
        'pop-in': 'pop-in 0.35s cubic-bezier(0.22, 1, 0.36, 1) both',
        float: 'float 6s ease-in-out infinite',
        shimmer: 'shimmer 1.6s linear infinite',
      },
    },
  },
  plugins: [],
};
