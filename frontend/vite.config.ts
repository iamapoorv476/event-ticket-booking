import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const backendProxy = { "/api": "http://localhost:4000" };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy: backendProxy },
  preview: { port: 4173, proxy: backendProxy },
});