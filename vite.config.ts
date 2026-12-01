import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Ruta relativa para que el mismo build funcione en:
  // - https://dbaezh78.github.io/dBdelAlma/
  // - https://dba.laantillana.com/
  // - http://localhost:5174/
  base: './',
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    open: false,
  },
});
