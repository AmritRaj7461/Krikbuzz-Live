import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const DEV_PROXY = {
  '/api': {
    target: 'http://localhost:4001',
    changeOrigin: true,
  },
  '/ws': {
    target: 'ws://localhost:4001',
    ws: true,
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: DEV_PROXY,
  },
  preview: {
    port: 4173,
    proxy: DEV_PROXY,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-motion': ['framer-motion'],
          'vendor-icons': ['lucide-react'],
        },
      },
    },
  },
});
