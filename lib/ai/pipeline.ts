import "server-only";

import { desc, eq } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { aiGenerationLog, contentItems, type Brand } from "@/lib/db/schema";
import { searchChunks } from "@/lib/knowledge/queries";
import { BASE_SYSTEM_PROMPT } from "./prompts/base-system";

/*
  Сборка AI-запроса из слоёв (раздел 17 ТЗ):
    1. Системные правила        5. Релевантные фрагменты базы знаний
    2. Описание бренда          6. Результаты анализа конкурентов
    3. Tone of voice            7. История публикаций
    4. Цель материала           8. Ограничения пользователя
                                9. Требуемый формат ответа

  Принцип: модели передаются только релевантные фрагменты базы знаний,
  а не вся база целиком.
*/

export type ContextLayers = {
  /** Слой 4: зачем создаётся материал */
  goal: string;
  /** Слой 5: поисковый запрос по базе знаний (берутся только совпадения) */
  knowledgeQuery?: string;
  knowledgeLimit?: number;
  /** Слой 6: краткие выводы предыдущего анализа конкурентов */
  competitorInsights?: string;
  /** Слой 7: сколько последних публикаций показать, чтобы не повторяться */
  historyLimit?: number;
  /** Слой 8: ограничения от пользователя («не используй слово …») */
  userConstraints?: string;
  /** Слой 9: описание требуемого формата ответа */
  responseFormat: string;
  /** Данные конкретной задачи (публикации конкурентов и т.п.) */
  taskData?: string;
};

const list = (values: string[] | null | undefined): string =>
  (values ?? []).length ? (values as string[]).map((v) => `- ${v}`).join("\n") : "—";

/** Слой 1: системные правила. */
export function buildSystemPrompt(extra?: string): string {
  return extra ? `${BASE_SYSTEM_PROMPT}\n\n${extra}` : BASE_SYSTEM_PROMPT;
}

/** Слои 2–3: бренд и tone of voice — из настроек, а не из выдумки модели. */
export function buildBrandLayer(brand: Brand): string {
  const tone = brand.toneOfVoice;
  const audience = brand.targetAudience;

  return `## Бренд

Название: ${brand.name}
Описание: ${brand.description ?? "[нужно уточнить]"}
Позиционирование: ${brand.positioning ?? "[нужно уточнить]"}

Услуги:
${list(brand.services)}

Целевая аудитория: ${audience?.description ?? "[нужно уточнить]"}
Потребности аудитории:
${list(audience?.needs)}
Страхи аудитории:
${list(audience?.fears)}

## Tone of voice

${tone?.voice ?? "[нужно уточнить]"}

Принципы текста:
${list(tone?.principles)}

Запрещённые формулировки (не использовать ни в каком виде):
${list(brand.forbiddenPhrases)}

Предпочтительные формулировки (использовать умеренно, не в каждом материале):
${list(brand.preferredPhrases)}

Визуальный стиль: ${brand.visualStyle?.description ?? "[нужно уточнить]"}`;
}

/** Слой 5: только релевантные фрагменты базы знаний. */
async function buildKnowledgeLayer(
  brandId: string,
  query: string,
  limit: number
): Promise<string> {
  const hits = await searchChunks(brandId, query, limit);
  if (!hits || hits.length === 0) {
    return `## База знаний Vetiver

По этой теме в базе знаний ничего не найдено. Не придумывай факты: там, где нужны данные Vetiver (проекты, цены, сроки, результаты), пиши [нужно уточнить].`;
  }

  // ts_headline возвращает разметку <mark> — для модели она не нужна
  const fragments = hits
    .map(
      (hit, index) =>
        `[${index + 1}] Документ «${hit.documentTitle}», фрагмент ${hit.chunkIndex + 1}:\n${hit.highlight.replace(/<\/?mark>/g, "")}`
    )
    .join("\n\n");

  return `## База знаний Vetiver (приоритетный источник фактов)

${fragments}

Используй эти фрагменты как источник фактов. Чего здесь нет — не придумывай, пиши [нужно уточнить].`;
}

/** Слой 7: последние публикации, чтобы не повторяться. */
async function buildHistoryLayer(
  brandId: string,
  limit: number
): Promise<string> {
  try {
    const db = getDb();
    const rows = await db
      .select({
        title: contentItems.title,
        format: contentItems.format,
        rubric: contentItems.rubric,
        publicationDate: contentItems.publicationDate,
      })
      .from(contentItems)
      .where(eq(contentItems.brandId, brandId))
      .orderBy(desc(contentItems.createdAt))
      .limit(limit);

    if (rows.length === 0) {
      return `## История публикаций

Опубликованных материалов пока нет — ограничений по повторам нет.`;
    }

    return `## История публикаций (не повторять темы дословно)

${rows
  .map(
    (row) =>
      `- ${row.title} · ${row.format}${row.rubric ? ` · ${row.rubric}` : ""}${
        row.publicationDate
          ? ` · ${row.publicationDate.toISOString().slice(0, 10)}`
          : ""
      }`
  )
  .join("\n")}`;
  } catch (error) {
    console.error("AI-пайплайн: не удалось загрузить историю публикаций:", error);
    return "## История публикаций\n\nДанные недоступны.";
  }
}

/** Собирает пользовательскую часть запроса из слоёв 4–9. */
export async function buildUserPrompt(
  brand: Brand,
  layers: ContextLayers
): Promise<string> {
  const parts: string[] = [];

  parts.push(`## Цель\n\n${layers.goal}`);
  parts.push(buildBrandLayer(brand));

  if (layers.knowledgeQuery) {
    parts.push(
      await buildKnowledgeLayer(
        brand.id,
        layers.knowledgeQuery,
        layers.knowledgeLimit ?? 12
      )
    );
  }

  if (layers.competitorInsights) {
    parts.push(`## Выводы предыдущего анализа конкурентов\n\n${layers.competitorInsights}`);
  }

  if (layers.historyLimit) {
    parts.push(await buildHistoryLayer(brand.id, layers.historyLimit));
  }

  if (layers.taskData) {
    parts.push(layers.taskData);
  }

  if (layers.userConstraints?.trim()) {
    parts.push(
      `## Ограничения пользователя (соблюдать строго)\n\n${layers.userConstraints.trim()}`
    );
  }

  parts.push(`## Формат ответа\n\n${layers.responseFormat}`);

  return parts.join("\n\n---\n\n");
}

/** Журнал AI-генераций (требование раздела 24 ТЗ). */
export async function logGeneration(input: {
  userId: string | null;
  purpose: string;
  model: string;
  inputSummary: string;
}) {
  try {
    const db = getDb();
    await db.insert(aiGenerationLog).values({
      userId: input.userId,
      purpose: input.purpose,
      model: input.model,
      inputSummary: input.inputSummary.slice(0, 2000),
    });
  } catch (error) {
    // Журнал не должен ломать основную операцию
    console.error("Не удалось записать генерацию в журнал:", error);
  }
}
