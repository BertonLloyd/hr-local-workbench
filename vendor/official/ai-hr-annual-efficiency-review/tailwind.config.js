/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#F8F6F1",
        ink: "#1E3A5F",
        signal: "#D94343",
        jade: "#1F8A5B",
        clay: "#D9822B",
        card: "#FFFCF7",
        line: "#E4DDD2",
        mute: "#5E6D7E",
      },
      boxShadow: {
        card: "0 1px 2px rgba(30, 58, 95, 0.06), 0 8px 24px rgba(30, 58, 95, 0.04)",
      },
    },
  },
  plugins: [],
};
