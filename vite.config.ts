import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// base: './' membuat build kompatibel untuk GitHub Pages (username.github.io/repo/)
// maupun custom domain (nntoys.id)
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
});
