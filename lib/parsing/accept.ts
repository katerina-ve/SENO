/*
  Поддерживаемые форматы (раздел 9 ТЗ). Вынесено из lib/parsing/index.ts,
  который помечен server-only: значение нужно и клиентской форме загрузки.
*/

export const SUPPORTED_EXTENSIONS = [
  "pdf",
  "docx",
  "txt",
  "md",
  "markdown",
  "csv",
  "xlsx",
  "xls",
  "png",
  "jpg",
  "jpeg",
  "webp",
] as const;

export const ACCEPT_ATTRIBUTE = SUPPORTED_EXTENSIONS.map((ext) => `.${ext}`).join(
  ","
);

export const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 МБ
