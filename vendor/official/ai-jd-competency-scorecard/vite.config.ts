import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [react(), tailwindcss(), mode === "standalone" ? viteSingleFile() : null].filter(Boolean),
  server: {
    host: "0.0.0.0",
    port: 8736,
    strictPort: true,
  },
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 4000,
  },
}));
