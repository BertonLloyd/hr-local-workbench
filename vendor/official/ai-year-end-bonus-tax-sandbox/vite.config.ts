import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { defineConfig } from 'vitest/config'

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    tailwindcss(),
    ...(mode === 'standalone'
      ? [viteSingleFile({ outputFileName: '年终奖个税避坑沙盘.html' })]
      : []),
  ],
  base: mode === 'standalone' ? './' : '/',
  publicDir: mode === 'standalone' ? false : 'public',
  server: {
    host: '127.0.0.1',
    port: 42731,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 42731,
    strictPort: true,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
}))
