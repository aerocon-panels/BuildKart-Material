import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');

  if (mode === 'production') {
    const apiBaseUrl = (env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
    if (apiBaseUrl !== '/api') {
      throw new Error('Production builds must use the same-origin /api endpoint.');
    }
    if (!env.VITE_WHATSAPP_NUMBER?.trim()) {
      throw new Error('Set VITE_WHATSAPP_NUMBER before creating a production build.');
    }
  }

  return {
    plugins: [react()],
  };
});
