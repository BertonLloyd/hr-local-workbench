import { defineConfig, type PluginOption } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig(({ mode }) => {
  const standalone = mode === "standalone";
  const plugins: PluginOption[] = [react()];
  if (standalone) {
    plugins.push(viteSingleFile({ useRecommendedBuildConfig: true, removeViteModuleLoader: true }));
  }
  return {
    base: "./",
    plugins,
    server: { host: "0.0.0.0", port: 47231, strictPort: true },
    preview: { host: "0.0.0.0", port: 47232, strictPort: true },
    build: {
      outDir: standalone ? "dist-standalone" : "dist",
      emptyOutDir: true,
      cssCodeSplit: false,
      assetsInlineLimit: 100000000,
      chunkSizeWarningLimit: 100000000,
    },
  };
});
