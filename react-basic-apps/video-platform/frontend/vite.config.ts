import { defineConfig } from 'vite';

// Load ESM-only plugin dynamically to avoid CJS/ESM interop errors during build
export default (async () => {
  const { default: react } = await import('@vitejs/plugin-react');

  return defineConfig({
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        '/api': { target: 'http://localhost:4000', changeOrigin: true }
      }
    }
  });
})();
