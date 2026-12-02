import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Paquetes nativos / con WebAssembly que deben cargarse desde node_modules en el servidor
  serverExternalPackages: ["tesseract.js", "tesseract.js-core", "sharp", "pdfjs-dist", "@napi-rs/canvas"],
  // Archivos que el servicio OCR lee en tiempo de ejecución y Vercel debe incluir en la función
  outputFileTracingIncludes: {
    "/api/ocr": [
      "./ocr-data/**",
      "./node_modules/tesseract.js/src/worker-script/node/**",
      "./node_modules/tesseract.js-core/*.js",
      "./node_modules/tesseract.js-core/*.wasm",
      "./node_modules/pdfjs-dist/legacy/build/**",
      "./node_modules/pdfjs-dist/standard_fonts/**",
      "./node_modules/pdfjs-dist/cmaps/**",
    ],
  },
};

export default nextConfig;
