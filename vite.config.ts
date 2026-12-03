import { cpSync, existsSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const rootDir = dirname(fileURLToPath(import.meta.url));

/**
 * Copia la carpeta aislada `modulo/` dentro de `dist/modulo/` al compilar producción,
 * manteniendo `modulo/` independiente y funcionando en local, GitHub Pages e IIS.
 */
function copyModuloPlugin() {
  return {
    name: 'copy-modulo-static',
    closeBundle() {
      const srcDir = resolve(rootDir, 'modulo');
      const destDir = resolve(rootDir, 'dist', 'modulo');
      if (existsSync(destDir)) {
        rmSync(destDir, { recursive: true, force: true });
      }
      if (existsSync(srcDir)) {
        cpSync(srcDir, destDir, {
          recursive: true,
          filter: (src) => !src.endsWith('.d.ts'),
        });
      }
    },
  };
}

export default defineConfig({
  // Ruta relativa para que el mismo build funcione en cualquier carpeta,
  // servidor local (cualquier puerto), GitHub Pages o hosting estático (IIS).
  base: './',
  plugins: [react(), tailwindcss(), copyModuloPlugin()],
  server: {
    open: false,
  },
});
