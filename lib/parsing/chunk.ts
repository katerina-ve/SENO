/*
  Разбиение текста на фрагменты для поиска (раздел 17 ТЗ: модели передаются
  только релевантные фрагменты, а не вся база).

  Разбиваем по абзацам, склеивая их до целевого размера, — так фрагмент
  остаётся осмысленным. Слишком длинные абзацы режутся по предложениям.
*/

const TARGET_SIZE = 1200;
const MAX_SIZE = 2000;

export function normalizeText(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/ /g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .trim();
}

function splitLongParagraph(paragraph: string): string[] {
  const sentences = paragraph.match(/[^.!?…]+[.!?…]+|\S[^.!?…]*$/g) ?? [
    paragraph,
  ];
  const parts: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    const candidate = current ? `${current} ${sentence.trim()}` : sentence.trim();
    if (candidate.length > MAX_SIZE && current) {
      parts.push(current);
      current = sentence.trim();
    } else {
      current = candidate;
    }
    if (current.length >= TARGET_SIZE) {
      parts.push(current);
      current = "";
    }
  }
  if (current.trim()) parts.push(current.trim());

  // Предложение длиннее лимита — режем жёстко, чтобы не потерять текст
  return parts.flatMap((part) =>
    part.length <= MAX_SIZE
      ? [part]
      : (part.match(new RegExp(`.{1,${MAX_SIZE}}`, "gs")) ?? [part])
  );
}

export function chunkText(raw: string): string[] {
  const text = normalizeText(raw);
  if (!text) return [];

  const paragraphs = text.split(/\n{2,}/).flatMap((paragraph) => {
    const trimmed = paragraph.trim();
    if (!trimmed) return [];
    return trimmed.length > MAX_SIZE ? splitLongParagraph(trimmed) : [trimmed];
  });

  const chunks: string[] = [];
  let current = "";

  for (const paragraph of paragraphs) {
    const candidate = current ? `${current}\n\n${paragraph}` : paragraph;
    if (candidate.length > MAX_SIZE && current) {
      chunks.push(current);
      current = paragraph;
    } else {
      current = candidate;
      if (current.length >= TARGET_SIZE) {
        chunks.push(current);
        current = "";
      }
    }
  }
  if (current.trim()) chunks.push(current.trim());

  return chunks;
}
