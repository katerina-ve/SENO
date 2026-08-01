import "server-only";

import type { CompetitorPost } from "@/lib/db/schema";
import type { CompetitorAnalysisReport } from "@/shared/analysis";
import { CONTENT_FORMAT_LABELS } from "@/shared/constants";

/*
  Подготовка данных конкурентов для AI-запроса и разбор ответа.
  Объёмы ограничиваются осознанно (ARCHITECTURE.md, риск 4 — стоимость запросов):
  не более 40 публикаций на конкурента, подпись обрезается до 700 символов.
  Что отброшено — видно пользователю, тихих усечений нет.
*/

const MAX_POSTS_PER_COMPETITOR = 40;
const MAX_CAPTION_LENGTH = 700;

export type CompetitorInput = {
  id: string;
  name: string;
  username: string | null;
  description: string | null;
  category: string | null;
  posts: CompetitorPost[];
};

export type PreparedData = {
  /** Текст для слоя «данные задачи» в пайплайне */
  taskData: string;
  competitorIds: string[];
  postCount: number;
  /** Что не поместилось в запрос — показываем пользователю */
  truncationNotes: string[];
};

function formatMetrics(metrics: CompetitorPost["metrics"]): string {
  if (!metrics) return "метрик нет";
  const parts: string[] = [];
  if (metrics.likes != null) parts.push(`лайки ${metrics.likes}`);
  if (metrics.comments != null) parts.push(`комментарии ${metrics.comments}`);
  if (metrics.views != null) parts.push(`просмотры ${metrics.views}`);
  if (metrics.saves != null) parts.push(`сохранения ${metrics.saves}`);
  if (metrics.shares != null) parts.push(`репосты ${metrics.shares}`);
  return parts.length ? parts.join(", ") : "метрик нет";
}

export function prepareCompetitorData(
  competitors: CompetitorInput[]
): PreparedData {
  const truncationNotes: string[] = [];
  let postCount = 0;

  const blocks = competitors.map((competitor) => {
    const sorted = [...competitor.posts].sort((a, b) => {
      const dateA = a.publicationDate ?? "";
      const dateB = b.publicationDate ?? "";
      return dateB.localeCompare(dateA);
    });

    const used = sorted.slice(0, MAX_POSTS_PER_COMPETITOR);
    if (sorted.length > used.length) {
      truncationNotes.push(
        `${competitor.name}: в анализ вошли ${used.length} последних публикаций из ${sorted.length}.`
      );
    }
    postCount += used.length;

    const posts = used.length
      ? used
          .map((post, index) => {
            const caption = (post.caption ?? "").trim();
            const trimmed =
              caption.length > MAX_CAPTION_LENGTH
                ? caption.slice(0, MAX_CAPTION_LENGTH) + "… [текст сокращён]"
                : caption;
            return [
              `Публикация ${index + 1}:`,
              `  дата: ${post.publicationDate ?? "нет данных"}`,
              `  формат: ${post.format ? CONTENT_FORMAT_LABELS[post.format] : "нет данных"}`,
              `  тема: ${post.topic ?? "нет данных"}`,
              post.hook ? `  хук: ${post.hook}` : null,
              `  метрики: ${formatMetrics(post.metrics)}`,
              trimmed ? `  текст: ${trimmed}` : "  текст: нет данных",
            ]
              .filter(Boolean)
              .join("\n");
          })
          .join("\n\n")
      : "Публикаций не загружено — по этому конкуренту выводы делать нельзя.";

    return `### Конкурент
id: ${competitor.id}
Имя: ${competitor.name}
Аккаунт: ${competitor.username ? "@" + competitor.username : "нет данных"}
Категория: ${competitor.category ?? "нет данных"}
Описание: ${competitor.description ?? "нет данных"}
Публикаций передано: ${used.length}

${posts}`;
  });

  return {
    taskData: `## Данные конкурентов\n\n${blocks.join("\n\n")}`,
    competitorIds: competitors.map((c) => c.id),
    postCount,
    truncationNotes,
  };
}

/**
 * Приводит ответ модели к ожидаемой структуре: подставляет пустые массивы
 * вместо отсутствующих полей, отбрасывает карточки с чужими id, ограничивает
 * координаты карты. Так интерфейс не падает на неполном ответе.
 */
export function normalizeReport(
  raw: unknown,
  knownCompetitors: { id: string; name: string }[]
): CompetitorAnalysisReport {
  const source = (raw ?? {}) as Partial<CompetitorAnalysisReport>;
  const knownIds = new Set(knownCompetitors.map((c) => c.id));
  const nameById = new Map(knownCompetitors.map((c) => [c.id, c.name]));

  const strings = (value: unknown): string[] =>
    Array.isArray(value)
      ? value.map((item) => String(item)).filter((item) => item.trim())
      : [];

  const clamp = (value: unknown): number => {
    const numeric = typeof value === "number" ? value : Number(value);
    if (Number.isNaN(numeric)) return 0;
    return Math.max(-1, Math.min(1, numeric));
  };

  const cards = (Array.isArray(source.cards) ? source.cards : [])
    .filter((card) => card && knownIds.has(String(card.competitorId)))
    .map((card) => ({
      competitorId: String(card.competitorId),
      name: nameById.get(String(card.competitorId)) ?? String(card.name ?? ""),
      summary: String(card.summary ?? ""),
      positioning: String(card.positioning ?? ""),
      strengths: strings(card.strengths),
      weaknesses: strings(card.weaknesses),
      rubrics: strings(card.rubrics),
      topPosts: (Array.isArray(card.topPosts) ? card.topPosts : []).map(
        (post) => ({
          topic: String(post?.topic ?? ""),
          format: String(post?.format ?? ""),
          metric: String(post?.metric ?? ""),
          reason: String(post?.reason ?? ""),
        })
      ),
      hooks: strings(card.hooks),
      strongFormats: strings(card.strongFormats),
      dataNote: String(card.dataNote ?? ""),
    }));

  const comparison = (Array.isArray(source.comparison) ? source.comparison : [])
    .filter((row) => row && knownIds.has(String(row.competitorId)))
    .map((row) => ({
      competitorId: String(row.competitorId),
      name: nameById.get(String(row.competitorId)) ?? String(row.name ?? ""),
      positioning: String(row.positioning ?? ""),
      mainFormats: String(row.mainFormats ?? ""),
      frequency: String(row.frequency ?? ""),
      strength: String(row.strength ?? ""),
      weakness: String(row.weakness ?? ""),
    }));

  const map = source.positioningMap;
  const points = (Array.isArray(map?.points) ? map.points : [])
    .filter(
      (point) =>
        point &&
        (point.isVetiver ||
          point.competitorId == null ||
          knownIds.has(String(point.competitorId)))
    )
    .map((point) => ({
      competitorId: point.competitorId ? String(point.competitorId) : null,
      name: String(point.name ?? ""),
      x: clamp(point.x),
      y: clamp(point.y),
      isVetiver: Boolean(point.isVetiver),
      note: point.note ? String(point.note) : undefined,
    }));

  return {
    dataSufficiency: {
      verdict: String(source.dataSufficiency?.verdict ?? ""),
      missing: strings(source.dataSufficiency?.missing),
    },
    cards,
    recurringTopics: strings(source.recurringTopics),
    contentGaps: strings(source.contentGaps),
    opportunities: strings(source.opportunities),
    adaptableIdeas: (Array.isArray(source.adaptableIdeas)
      ? source.adaptableIdeas
      : []
    ).map((item) => ({
      idea: String(item?.idea ?? ""),
      howToAdapt: String(item?.howToAdapt ?? ""),
    })),
    antiRecommendations: strings(source.antiRecommendations),
    comparison,
    positioningMap: {
      xAxis: {
        label: String(map?.xAxis?.label ?? ""),
        low: String(map?.xAxis?.low ?? ""),
        high: String(map?.xAxis?.high ?? ""),
      },
      yAxis: {
        label: String(map?.yAxis?.label ?? ""),
        low: String(map?.yAxis?.low ?? ""),
        high: String(map?.yAxis?.high ?? ""),
      },
      points,
    },
    recommendedNiche: {
      statement: String(source.recommendedNiche?.statement ?? ""),
      reasoning: String(source.recommendedNiche?.reasoning ?? ""),
      basedOn: strings(source.recommendedNiche?.basedOn),
    },
  };
}

/**
 * Демонстрационный отчёт для провайдера demo: структура настоящая, содержание —
 * явные заглушки. Никаких выдуманных фактов о Vetiver и конкурентах
 * (правила 13–14 раздела 27 ТЗ).
 */
export function buildDemoReport(
  competitors: { id: string; name: string }[]
): CompetitorAnalysisReport {
  const placeholder = "[демонстрационные данные, не результат анализа]";

  return {
    dataSufficiency: {
      verdict:
        "Демонстрационный режим: анализ не выполнялся. Чтобы получить настоящий отчёт, укажите ANTHROPIC_API_KEY в .env.",
      missing: ["Реальный ответ модели — нужен ключ AI-провайдера"],
    },
    cards: competitors.map((competitor) => ({
      competitorId: competitor.id,
      name: competitor.name,
      summary: placeholder,
      positioning: placeholder,
      strengths: [placeholder],
      weaknesses: [placeholder],
      rubrics: [placeholder],
      topPosts: [],
      hooks: [placeholder],
      strongFormats: [placeholder],
      dataNote: "Демонстрационный режим — выводы не основаны на данных.",
    })),
    recurringTopics: [placeholder],
    contentGaps: [placeholder],
    opportunities: [placeholder],
    adaptableIdeas: [{ idea: placeholder, howToAdapt: placeholder }],
    antiRecommendations: [placeholder],
    comparison: competitors.map((competitor) => ({
      competitorId: competitor.id,
      name: competitor.name,
      positioning: placeholder,
      mainFormats: placeholder,
      frequency: placeholder,
      strength: placeholder,
      weakness: placeholder,
    })),
    positioningMap: {
      xAxis: {
        label: "Ось X (демо)",
        low: "полюс слева",
        high: "полюс справа",
      },
      yAxis: {
        label: "Ось Y (демо)",
        low: "полюс снизу",
        high: "полюс сверху",
      },
      points: [
        ...competitors.map((competitor, index) => ({
          competitorId: competitor.id,
          name: competitor.name,
          x: Math.cos((index / Math.max(competitors.length, 1)) * Math.PI * 2) * 0.6,
          y: Math.sin((index / Math.max(competitors.length, 1)) * Math.PI * 2) * 0.6,
          isVetiver: false,
          note: placeholder,
        })),
        {
          competitorId: null,
          name: "Vetiver",
          x: 0,
          y: 0,
          isVetiver: true,
          note: placeholder,
        },
      ],
    },
    recommendedNiche: {
      statement: placeholder,
      reasoning: placeholder,
      basedOn: ["Демонстрационный режим"],
    },
  };
}
