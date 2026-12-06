import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Em desenvolvimento, /api vai para o servidor de video local (servidor/, porta 8787).
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    proxy: { "/api": process.env.SERVIDOR || "http://localhost:8787" },
  },
});
