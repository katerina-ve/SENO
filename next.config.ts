import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /*
    Парсеры документов загружаются из node_modules во время выполнения, а не
    собираются в бандл: pdfjs-dist подгружает собственный worker по пути на
    диске, а exceljs и mammoth используют динамические require.
  */
  serverExternalPackages: ["pdfjs-dist", "exceljs", "mammoth"],
};

export default nextConfig;
