import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const extraAllowedHosts = (process.env.VITE_ALLOWED_HOSTS || '')
  .split(',')
  .map(h => h.trim())
  .filter(Boolean);

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    allowedHosts: ['.trycloudflare.com', 'localhost', '127.0.0.1', ...extraAllowedHosts],
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        xfwd: true
      },
      '/demo-assets': 'http://127.0.0.1:3001',
      '/media': 'http://127.0.0.1:3001'
    }
  }
});
