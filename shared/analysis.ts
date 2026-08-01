/*
  Структура отчёта AI-анализа конкурентов — раздел 5.3 ТЗ (15 обязательных пунктов).
  Один и тот же тип используется как контракт для модели (JSON-схема в промте),
  как тип колонки в БД и как тип пропсов интерфейса.
*/

/** Карточка одного конкурента (пункты 1–6 раздела 5.3) */
export type CompetitorCard = {
  /** id конкурента из БД — связывает выводы с записью */
  competitorId: string;
  name: string;
  /** Краткая карточка: позиционирование, аудитория, ключевое предложение */
  summary: string;
  positioning: string;
  strengths: string[];
  weaknesses: string[];
  /** Основные рубрики */
  rubrics: string[];
  /** Топ публикаций: почему сработали */
  topPosts: {
    /** Тема или заголовок публикации */
    topic: string;
    format: string;
    /** Метрика, по которой публикация выделяется */
    metric: string;
    /** Почему публикация могла сработать */
    reason: string;
  }[];
  /** Наиболее успешные хуки */
  hooks: string[];
  /** Форматы с высокой вовлечённостью */
  strongFormats: string[];
  /** Достаточно ли данных именно по этому конкуренту */
  dataNote: string;
};

/** Строка сравнительной таблицы (пункт 13) */
export type ComparisonRow = {
  competitorId: string;
  name: string;
  positioning: string;
  mainFormats: string;
  frequency: string;
  strength: string;
  weakness: string;
};

/**
 * Карта позиционирования (пункт 14): две оси и точки конкурентов.
 * Координаты от -1 до 1 — модель размещает конкурентов и саму Vetiver.
 */
export type PositioningMap = {
  xAxis: { label: string; low: string; high: string };
  yAxis: { label: string; low: string; high: string };
  points: {
    competitorId: string | null;
    name: string;
    x: number;
    y: number;
    /** true для точки самой студии Vetiver */
    isVetiver?: boolean;
    note?: string;
  }[];
};

export type CompetitorAnalysisReport = {
  /** Честная оценка достаточности данных — правило раздела 5.3 ТЗ */
  dataSufficiency: {
    /** «Недостаточно данных для уверенного вывода», если данных мало */
    verdict: string;
    /** Чего именно не хватает */
    missing: string[];
  };
  cards: CompetitorCard[];
  /** Повторяющиеся темы рынка (пункт 8) */
  recurringTopics: string[];
  /** Пробелы в контенте (пункт 9) */
  contentGaps: string[];
  /** Возможности для Vetiver (пункт 10) */
  opportunities: string[];
  /** Идеи, которые можно адаптировать без копирования (пункт 11) */
  adaptableIdeas: { idea: string; howToAdapt: string }[];
  /** Антирекомендации (пункт 12) */
  antiRecommendations: string[];
  comparison: ComparisonRow[];
  positioningMap: PositioningMap;
  /** Рекомендованная контент-ниша Vetiver (пункт 15) */
  recommendedNiche: {
    statement: string;
    reasoning: string;
    /** На каких данных основан вывод — требование раздела 5.3 */
    basedOn: string[];
  };
};

/** Пустой отчёт — для формы редактирования, когда модель что-то не заполнила */
export const EMPTY_REPORT: CompetitorAnalysisReport = {
  dataSufficiency: { verdict: "", missing: [] },
  cards: [],
  recurringTopics: [],
  contentGaps: [],
  opportunities: [],
  adaptableIdeas: [],
  antiRecommendations: [],
  comparison: [],
  positioningMap: {
    xAxis: { label: "", low: "", high: "" },
    yAxis: { label: "", low: "", high: "" },
    points: [],
  },
  recommendedNiche: { statement: "", reasoning: "", basedOn: [] },
};
