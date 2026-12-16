import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:8787",
      "/share": "http://127.0.0.1:8787",
    },
  },
  resolve: {
    alias: { buffer: "buffer" },
  },
  define: { global: "globalThis" },
  optimizeDeps: {
    include: ["@stellar/stellar-sdk", "buffer"],
  },
});
