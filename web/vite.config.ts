import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5227,
    // The .NET API (src/Dart27.Api, http profile). Same-origin in dev and prod, so no CORS.
    proxy: {
      '/api': { target: 'http://localhost:5327', changeOrigin: false },
    },
  },
});
