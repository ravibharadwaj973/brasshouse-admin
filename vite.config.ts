import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const backend = loadEnv(mode, process.cwd(), "BACKEND_URL").BACKEND_URL || "http://127.0.0.1:4000";
  const proxy = { "/api/admin": backend, "/api/product-photos": backend, "/api/categories": backend };
  return { server: { proxy }, preview: { proxy } };
});
