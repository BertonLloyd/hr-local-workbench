import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig(({ mode }) => {
  const standalone = mode === "standalone";
  return {
    base: "./",
    plugins: [
      react(),
      standalone ? viteSingleFile({ useRecommendedBuildConfig: true, removeViteModuleLoader: true }) : null,
    ].filter(Boolean),
    server: { host: "0.0.0.0", port: 4179, strictPort: true },
    preview: { host: "0.0.0.0", port: 4180, strictPort: true },
    build: {
      outDir: standalone ? "dist-standalone" : "dist",
      emptyOutDir: true,
      cssCodeSplit: false,
      assetsInlineLimit: 100000000,
      chunkSizeWarningLimit: 100000000,
    },
  };
});
