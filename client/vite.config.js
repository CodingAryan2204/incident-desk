import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    // The browser calls /api on the Vite server, which forwards it to Express.
    proxy: { '/api': 'http://localhost:5000' },
  },
});
