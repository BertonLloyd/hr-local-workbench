import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig(({ mode }) => {
  const standalone = mode === "standalone";
  return {
    base: "./",
    plugins: [react(), tailwindcss(), ...(standalone ? [viteSingleFile()] : [])],
    server: {
      host: "127.0.0.1",
      port: 52741,
      strictPort: true,
    },
    build: {
      outDir: standalone ? "dist-standalone" : "dist",
      target: "es2020",
      chunkSizeWarningLimit: 6000,
      assetsInlineLimit: standalone ? 100000000 : 4096,
    },
  };
});
