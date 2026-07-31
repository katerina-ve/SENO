import "server-only";

/*
  Парсинг документов базы знаний (раздел 9 ТЗ).
  Форматы: PDF, DOCX, TXT, Markdown, CSV, XLSX, изображения, ссылки, ручной ввод.
  Тяжёлые библиотеки импортируются динамически — они не попадают в бандл,
  пока файл соответствующего типа не загружен.
*/

export type ParseResult = {
  text: string;
  /** Предупреждение для пользователя, если текст извлечён частично */
  warning?: string;
};

export class UnsupportedFormatError extends Error {}

export { ACCEPT_ATTRIBUTE, MAX_FILE_SIZE, SUPPORTED_EXTENSIONS } from "./accept";

import { MAX_FILE_SIZE } from "./accept";

export function checkFileSize(size: number) {
  if (size > MAX_FILE_SIZE) {
    throw new Error(
      `Файл больше 25 МБ (${(size / 1024 / 1024).toFixed(1)} МБ). Разделите документ или загрузите текст вручную.`
    );
  }
}

export function extensionOf(fileName: string): string {
  return fileName.includes(".")
    ? fileName.split(".").pop()!.toLowerCase()
    : "";
}

export async function parseFile(
  buffer: Buffer,
  fileName: string
): Promise<ParseResult> {
  const ext = extensionOf(fileName);

  switch (ext) {
    case "txt":
    case "md":
    case "markdown":
      return { text: buffer.toString("utf8") };

    case "pdf":
      return parsePdf(buffer);

    case "docx":
      return parseDocx(buffer);

    case "csv":
      return parseCsv(buffer);

    case "xlsx":
    case "xls":
      return parseXlsx(buffer);

    case "png":
    case "jpg":
    case "jpeg":
    case "webp":
      // Распознавание текста со скриншотов — этап 3 (vision-модель, ARCHITECTURE.md, риск 3).
      return {
        text: "",
        warning:
          "Изображение сохранено, но текст из него пока не извлекается. Распознавание появится вместе с AI-анализом на этапе «Конкуренты»; до тех пор добавьте текст вручную.",
      };

    default:
      throw new UnsupportedFormatError(
        `Формат «${ext || "без расширения"}» не поддерживается. Доступны: PDF, DOCX, TXT, Markdown, CSV, XLSX, изображения.`
      );
  }
}

async function parsePdf(buffer: Buffer): Promise<ParseResult> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    // Шрифты не нужны — извлекаем только текстовый слой
    useSystemFonts: true,
  });
  const doc = await loadingTask.promise;

  const pages: string[] = [];
  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    const page = await doc.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (text) pages.push(text);
  }
  await loadingTask.destroy();

  const text = pages.join("\n\n");
  if (!text.trim()) {
    return {
      text: "",
      warning:
        "В PDF не найден текстовый слой — вероятно, это скан. Распознавание сканов появится позже; пока добавьте текст вручную.",
    };
  }
  return { text };
}

async function parseDocx(buffer: Buffer): Promise<ParseResult> {
  const mammoth = await import("mammoth");
  const result = await mammoth.extractRawText({ buffer });
  return {
    text: result.value,
    warning: result.messages.length
      ? "Часть оформления документа не распознана — проверьте текст."
      : undefined,
  };
}

async function parseCsv(buffer: Buffer): Promise<ParseResult> {
  const Papa = (await import("papaparse")).default;
  const parsed = Papa.parse<string[]>(buffer.toString("utf8"), {
    skipEmptyLines: true,
  });
  const text = parsed.data
    .map((row) => row.map((cell) => String(cell ?? "").trim()).join(" | "))
    .filter((line) => line.replace(/\|/g, "").trim().length > 0)
    .join("\n");
  return {
    text,
    warning: parsed.errors.length
      ? "Некоторые строки CSV не разобраны — проверьте результат."
      : undefined,
  };
}

async function parseXlsx(buffer: Buffer): Promise<ParseResult> {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);

  const parts: string[] = [];
  workbook.eachSheet((sheet) => {
    const lines: string[] = [];
    sheet.eachRow((row) => {
      const cells: string[] = [];
      row.eachCell({ includeEmpty: false }, (cell) => {
        const value = cell.value;
        if (value == null) return;
        if (typeof value === "object" && "richText" in value) {
          cells.push(value.richText.map((part) => part.text).join(""));
        } else if (typeof value === "object" && "text" in value) {
          cells.push(String(value.text));
        } else if (typeof value === "object" && "result" in value) {
          cells.push(String(value.result ?? ""));
        } else if (value instanceof Date) {
          cells.push(value.toISOString().slice(0, 10));
        } else {
          cells.push(String(value));
        }
      });
      const line = cells.map((c) => c.trim()).filter(Boolean).join(" | ");
      if (line) lines.push(line);
    });
    if (lines.length) {
      parts.push(`Лист «${sheet.name}»\n${lines.join("\n")}`);
    }
  });

  return { text: parts.join("\n\n") };
}
