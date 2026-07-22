import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 3000,
    open: true
  },
  build: {
    // Emit source maps so breakpoints in app.js map correctly while debugging
    // the bundled output served by the Node server.
    sourcemap: true
  }
});
