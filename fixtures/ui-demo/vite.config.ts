import { defineConfig } from 'vite';

export default defineConfig({
  // Tamagui reads process.env at module load. A browser has no process, so plain Vite needs this.
  define: { 'process.env': {} },
});
