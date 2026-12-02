/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        ufes: {
          50: "#eef6ff",
          100: "#d9eaff",
          200: "#bcdbff",
          500: "#1d63b8",
          600: "#154c91",
          700: "#0f3a70",
          800: "#0b2a52",
          900: "#081f3d",
        },
      },
    },
  },
  plugins: [],
};
