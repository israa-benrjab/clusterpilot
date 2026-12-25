import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

const BACKEND_URL = "http://127.0.0.1:8000";

export default defineConfig({
  base: "/",
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/auth": { target: BACKEND_URL, changeOrigin: true },
      "/api": { target: BACKEND_URL, changeOrigin: true },
      "/ai": { target: BACKEND_URL, changeOrigin: true },
      "/plans": { target: BACKEND_URL, changeOrigin: true },
      "/audit": { target: BACKEND_URL, changeOrigin: true },
      "/healthz": { target: BACKEND_URL, changeOrigin: true },
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: false,
  },
});
