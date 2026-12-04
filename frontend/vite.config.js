import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
  build: {
    // Bundle the SPA into the Spring Boot jar so one server hosts everything in production
    outDir: '../backend/src/main/resources/static',
    emptyOutDir: true,
  },
});
