import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  root: 'src/renderer',
  envDir: process.cwd(),
  plugins: [react(), tailwindcss()],
  server: { port: 4202, strictPort: true },
});
