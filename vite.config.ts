/// <reference types="node" />

import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { orbitPwa } from "./scripts/orbit-pwa.mjs";

export default defineConfig(({ mode }) => {
  const pages = mode === "pages";
  const lan = mode === "lan";
  const proxy = {
    "^/api(?:/|$)": "http://localhost:3000",
    "^/minio(?:/|$)": {
      target: "http://localhost:9000",
      changeOrigin: true,
      rewrite: (path: string) => path.replace(/^\/minio/, ""),
    },
  };
  const lanOptions = lan
    ? {
        host: "0.0.0.0",
        strictPort: true,
        https: {
          cert: readFileSync(new URL("./.certs/cert.pem", import.meta.url)),
          key: readFileSync(new URL("./.certs/key.pem", import.meta.url)),
        },
      }
    : {};

  return {
    base: pages ? "/orbit-calculator-frontend/" : "/",
    plugins: [react(), orbitPwa()],
    server: { proxy, ...lanOptions },
    preview: { proxy: pages ? {} : proxy, ...lanOptions },
  };
});
