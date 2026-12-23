import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// En desarrollo, la API se conecta al backend Spring Boot.
// Así el navegador ve un solo origen, igual que en producción.
export default defineConfig({
  plugins: [react()],
  // face-api (IA) pesa ~1,3 MB pero se carga aparte, solo al abrir la cámara.
  build: { chunkSizeWarningLimit: 1500 },
  server: {
    proxy: {
      "/api": "http://localhost:8080",
      "/uploads": "http://localhost:8080",
    },
  },
});
