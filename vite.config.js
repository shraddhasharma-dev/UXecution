import { defineConfig } from "vite";

// Relative base keeps the static build portable across Vercel, Netlify and
// GitHub Pages project sites (https://user.github.io/repo/).
export default defineConfig({
  base: "./",
  build: {
    target: "es2020",
    sourcemap: false,
  },
  server: {
    port: 5173,
    host: true,
  },
  preview: {
    port: 4173,
  },
});
