import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig(({ mode }) => {
  const standalone = mode === "standalone";
  return {
    base: "./",
    plugins: [react(), ...(standalone ? [viteSingleFile()] : [])],
    build: {
      outDir: standalone ? "dist-standalone" : "dist",
      emptyOutDir: true,
      cssCodeSplit: !standalone,
      assetsInlineLimit: 100000000,
    },
  };
});
