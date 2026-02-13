// vite.config.js
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "path";
import { copyFileSync } from "fs";

const SALES_DIST = resolve(
  __dirname,
  "../backend/apps/sales734floors/frontend/dist"
);

// Copy web.config into the build output so IIS rewrites keep working
function copyWebConfig() {
  return {
    name: "copy-web-config",
    closeBundle() {
      try {
        const src = resolve("web.config");
        const dest = resolve(SALES_DIST, "web.config");
        copyFileSync(src, dest);
        console.log("web.config copied to sales dist/");
      } catch (err) {
        console.warn("web.config not found:", err.message);
      }
    },
  };
}

export default defineConfig({
  root: ".",
  // Use absolute paths so deep links like /dashboard/profile load assets correctly
  base: "/",
  plugins: [react(), copyWebConfig()],
  build: {
    outDir: SALES_DIST,
    emptyOutDir: true,
    rollupOptions: {
      input: resolve(__dirname, "index.html"),
    },
  },
  server: {
    port: 5173,
    open: true,
  },
});
