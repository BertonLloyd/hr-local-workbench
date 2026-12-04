/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#F8F6F1",
        ink: "#1E3A5F",
        crimson: "#D94343",
        emerald: "#1F8A5B",
        amber: "#D9822B",
      },
      boxShadow: {
        card: "0 1px 2px rgba(30, 58, 95, 0.06), 0 10px 28px rgba(30, 58, 95, 0.05)",
      },
    },
  },
  plugins: [],
};
