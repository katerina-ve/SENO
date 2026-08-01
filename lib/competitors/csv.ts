import "server-only";

import type { ContentFormat } from "@/shared/constants";

/*
  Импорт публикаций конкурентов из CSV/XLSX (раздел 5.1 ТЗ).
  Instagram запрещает парсинг, поэтому массовый ввод данных — самое узкое место
  по трудозатратам пользователя (ARCHITECTURE.md, риск 1). Импорт должен прощать
  разные написания заголовков и разделителей.
*/

export type ImportedPost = {
  url: string | null;
  publicationDate: string | null;
  format: ContentFormat | null;
  topic: string | null;
  hook: string | null;
  caption: string | null;
  metrics: {
    likes?: number;
    comments?: number;
    views?: number;
    saves?: number;
    shares?: number;
  };
};

export type ImportResult = {
  posts: ImportedPost[];
  /** Замечания по строкам, которые импортированы частично */
  warnings: string[];
  /** Заголовки, которые не удалось сопоставить */
  unknownColumns: string[];
};

/** Синонимы заголовков: русские и английские написания. */
const COLUMN_ALIASES: Record<string, string[]> = {
  url: ["url", "ссылка", "link", "ссылка на публикацию", "адрес"],
  publicationDate: ["дата", "date", "дата публикации", "published", "опубликовано"],
  format: ["формат", "format", "тип", "type"],
  topic: ["тема", "topic", "заголовок", "title", "название"],
  hook: ["хук", "hook", "первая фраза", "зацепка"],
  caption: ["текст", "caption", "подпись", "описание", "text", "содержание"],
  likes: ["лайки", "likes", "нравится"],
  comments: ["комментарии", "comments", "коммент"],
  views: ["просмотры", "views", "показы", "охват", "reach"],
  saves: ["сохранения", "saves", "сохранено"],
  shares: ["репосты", "shares", "поделились", "пересылки"],
};

const FORMAT_ALIASES: Record<string, ContentFormat> = {
  карусель: "carousel",
  carousel: "carousel",
  reels: "reels",
  рилс: "reels",
  рилз: "reels",
  видео: "reels",
  video: "reels",
  stories: "stories",
  сторис: "stories",
  история: "stories",
  пост: "post",
  post: "post",
  фото: "post",
  photo: "post",
};

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/[«»"']/g, "").replace(/\s+/g, " ");
}

function matchColumn(header: string): string | null {
  const normalized = normalizeHeader(header);
  for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
    if (aliases.includes(normalized)) return field;
  }
  return null;
}

export function parseFormat(value: string | null | undefined): ContentFormat | null {
  if (!value) return null;
  const normalized = value.trim().toLowerCase();
  return FORMAT_ALIASES[normalized] ?? null;
}

/** Числа вида «1 234», «1.2k», «3,5 тыс.» приводятся к числу. */
export function parseNumber(value: string | null | undefined): number | undefined {
  if (value == null) return undefined;
  const raw = String(value).trim().toLowerCase();
  if (!raw) return undefined;

  const cleaned = raw.replace(/\s| /g, "").replace(",", ".");
  const multiplier = /(k|тыс\.?)$/.test(cleaned)
    ? 1000
    : /(m|млн\.?)$/.test(cleaned)
      ? 1_000_000
      : 1;
  const numeric = parseFloat(cleaned.replace(/(k|тыс\.?|m|млн\.?)$/, ""));
  if (Number.isNaN(numeric)) return undefined;
  return Math.round(numeric * multiplier);
}

/** Даты: ISO, дд.мм.гггг, дд/мм/гггг. */
export function parseDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const raw = String(value).trim();
  if (!raw) return null;

  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  const dotted = raw.match(/^(\d{1,2})[./](\d{1,2})[./](\d{2,4})$/);
  if (dotted) {
    const [, d, m, y] = dotted;
    const year = y.length === 2 ? `20${y}` : y;
    return `${year}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }

  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

/** Разбор уже прочитанной таблицы: первая строка — заголовки. */
export function rowsToPosts(rows: string[][]): ImportResult {
  const warnings: string[] = [];
  const unknownColumns: string[] = [];
  const posts: ImportedPost[] = [];

  if (rows.length === 0) {
    return { posts, warnings: ["Файл пуст."], unknownColumns };
  }

  const header = rows[0];
  const mapping = header.map((cell) => {
    const field = matchColumn(cell);
    if (!field && cell.trim()) unknownColumns.push(cell.trim());
    return field;
  });

  if (!mapping.some(Boolean)) {
    return {
      posts,
      warnings: [
        "Не удалось распознать ни одного заголовка. Проверьте, что первая строка содержит названия колонок: дата, формат, тема, текст, лайки, комментарии, просмотры, сохранения, репосты, ссылка.",
      ],
      unknownColumns,
    };
  }

  for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex];
    if (row.every((cell) => !String(cell ?? "").trim())) continue;

    const values: Record<string, string> = {};
    mapping.forEach((field, columnIndex) => {
      if (field) values[field] = String(row[columnIndex] ?? "").trim();
    });

    const rawFormat = values.format ?? "";
    const format = parseFormat(rawFormat);
    if (rawFormat && !format) {
      warnings.push(
        `Строка ${rowIndex + 1}: формат «${rawFormat}» не распознан — публикация сохранена без формата.`
      );
    }

    const publicationDate = parseDate(values.publicationDate);
    if (values.publicationDate && !publicationDate) {
      warnings.push(
        `Строка ${rowIndex + 1}: дата «${values.publicationDate}» не распознана.`
      );
    }

    const metrics = {
      likes: parseNumber(values.likes),
      comments: parseNumber(values.comments),
      views: parseNumber(values.views),
      saves: parseNumber(values.saves),
      shares: parseNumber(values.shares),
    };

    const hasContent =
      values.topic || values.caption || values.url || publicationDate;
    if (!hasContent) {
      warnings.push(`Строка ${rowIndex + 1}: нет ни темы, ни текста, ни ссылки — пропущена.`);
      continue;
    }

    posts.push({
      url: values.url || null,
      publicationDate,
      format,
      topic: values.topic || null,
      hook: values.hook || null,
      caption: values.caption || null,
      metrics: Object.fromEntries(
        Object.entries(metrics).filter(([, v]) => v !== undefined)
      ),
    });
  }

  return { posts, warnings, unknownColumns };
}

/** Читает CSV или XLSX и возвращает публикации. */
export async function parseImportFile(
  buffer: Buffer,
  fileName: string
): Promise<ImportResult> {
  const ext = fileName.split(".").pop()?.toLowerCase();

  if (ext === "csv" || ext === "txt") {
    const Papa = (await import("papaparse")).default;
    const parsed = Papa.parse<string[]>(buffer.toString("utf8"), {
      skipEmptyLines: true,
    });
    return rowsToPosts(parsed.data);
  }

  if (ext === "xlsx" || ext === "xls") {
    const ExcelJS = (await import("exceljs")).default;
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
    const sheet = workbook.worksheets[0];
    if (!sheet) {
      return { posts: [], warnings: ["В файле нет листов."], unknownColumns: [] };
    }

    const rows: string[][] = [];
    sheet.eachRow((row) => {
      const cells: string[] = [];
      // includeEmpty сохраняет позиции колонок — иначе съедет сопоставление
      row.eachCell({ includeEmpty: true }, (cell) => {
        const value = cell.value;
        if (value == null) cells.push("");
        else if (value instanceof Date)
          cells.push(value.toISOString().slice(0, 10));
        else if (typeof value === "object" && "text" in value)
          cells.push(String(value.text));
        else if (typeof value === "object" && "result" in value)
          cells.push(String(value.result ?? ""));
        else if (typeof value === "object" && "richText" in value)
          cells.push(value.richText.map((part) => part.text).join(""));
        else cells.push(String(value));
      });
      rows.push(cells);
    });
    return rowsToPosts(rows);
  }

  return {
    posts: [],
    warnings: [
      `Формат «${ext ?? "неизвестный"}» не поддерживается для импорта. Загрузите CSV или XLSX.`,
    ],
    unknownColumns: [],
  };
}

/** Шаблон CSV для скачивания — чтобы пользователь заполнял правильные колонки. */
export { CSV_TEMPLATE_HEADER, CSV_TEMPLATE_EXAMPLE } from "./template";
