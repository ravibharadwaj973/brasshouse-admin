const configuredUrl = process.env.BACKEND_URL?.trim();
let backend;

if (configuredUrl) {
  const url = new URL(configuredUrl);
  if (
    (url.protocol !== "https:" && url.protocol !== "http:") ||
    url.username || url.password || url.pathname !== "/" || url.search || url.hash
  ) {
    throw new Error("BACKEND_URL must be the backend origin without an /api path.");
  }
  backend = url.origin;
}

export const config = {
  rewrites: backend ? ["/api/admin/:path*", "/api/categories", "/api/product-photos/:path*"].map((source) => ({
    source,
    destination: backend + source,
  })) : [],
};
