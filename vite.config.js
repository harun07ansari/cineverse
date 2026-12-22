import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import handler from "./api/catalog.js";
export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), "TMDB_"));
  const mount = (server) => {
    server.middlewares.use("/api/catalog", (req, res) => handler(req, res));
  };
  return {
    plugins: [
      react(),
      {
        name: "catalog",
        configureServer: mount,
        configurePreviewServer: mount,
      },
    ],
  };
});
