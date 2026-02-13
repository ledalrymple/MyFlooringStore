import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "path";
import { copyFileSync } from "fs";

function copyWebConfig() {
  return {
    name: "copy-web-config",
    closeBundle() {
      try {
        const src = resolve("web.config");
        const dest = resolve("dist/web.config");
        copyFileSync(src, dest);
        console.log("web.config copied to dist/");
      } catch (err) {
        console.warn("web.config not found:", err.message);
      }
    },
  };
}

export default defineConfig({
  root: ".",
  base: "/",
  plugins: [react(), copyWebConfig()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: resolve(__dirname, "index.html"),
    },
  },
  server: {
    port: 5180,
    open: true,
  },
});
