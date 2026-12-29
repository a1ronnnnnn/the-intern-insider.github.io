import { fileURLToPath } from "url";
import { dirname } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  serverExternalPackages: [
    "@electric-sql/pglite",
    "tesseract.js",
    "unpdf",
    "@napi-rs/canvas",
    "pg"
  ],
  turbopack: {
    root: __dirname
  }
};

export default nextConfig;
