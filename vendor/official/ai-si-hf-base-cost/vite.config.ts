import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type PluginOption } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig(({ mode }) => {
  const plugins: PluginOption[] = [react(), tailwindcss()];
  if (mode === "standalone") plugins.push(viteSingleFile());
  return {
    base: "./",
    plugins,
    server: {
      host: "0.0.0.0",
      port: 47231,
      strictPort: true,
    },
    preview: {
      host: "0.0.0.0",
      port: 47231,
      strictPort: true,
    },
    build: {
      outDir: mode === "standalone" ? "dist-standalone" : "dist",
      emptyOutDir: true,
    },
  };
});
