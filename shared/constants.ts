/** Роли пользователей (раздел 14 ТЗ) */
export const USER_ROLES = ["admin", "smm", "maker"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  admin: "Администратор",
  smm: "SMM-специалист",
  maker: "Контент-мейкер",
};

/** Статусы контента (раздел 10.1 ТЗ) */
export const CONTENT_STATUSES = [
  "idea",
  "draft",
  "review",
  "needs_materials",
  "approved",
  "production",
  "ready",
  "scheduled",
  "published",
  "archived",
] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export const CONTENT_STATUS_LABELS: Record<ContentStatus, string> = {
  idea: "Идея",
  draft: "Черновик",
  review: "На проверке",
  needs_materials: "Нужны материалы",
  approved: "Согласовано",
  production: "В производстве",
  ready: "Готово",
  scheduled: "Запланировано",
  published: "Опубликовано",
  archived: "Архив",
};

/** Форматы контента */
export const CONTENT_FORMATS = ["carousel", "reels", "stories", "post"] as const;
export type ContentFormat = (typeof CONTENT_FORMATS)[number];

export const CONTENT_FORMAT_LABELS: Record<ContentFormat, string> = {
  carousel: "Карусель",
  reels: "Reels",
  stories: "Stories",
  post: "Пост",
};

/** Источники данных о публикациях конкурентов */
export const COMPETITOR_POST_SOURCES = ["manual", "csv", "screenshot"] as const;
export type CompetitorPostSource = (typeof COMPETITOR_POST_SOURCES)[number];

/** Отметки источника AI-материала (раздел 9 ТЗ) */
export const SOURCE_MARKS = [
  "vetiver_base",
  "competitor_analysis",
  "ai_hypothesis",
  "needs_confirmation",
] as const;
export type SourceMark = (typeof SOURCE_MARKS)[number];

export const SOURCE_MARK_LABELS: Record<SourceMark, string> = {
  vetiver_base: "Основано на базе Vetiver",
  competitor_analysis: "Основано на анализе конкурентов",
  ai_hypothesis: "AI-гипотеза",
  needs_confirmation: "Требуется подтверждение",
};

/** Слаги брендов */
export const BRAND_SLUGS = ["landscape", "interior"] as const;
export type BrandSlug = (typeof BRAND_SLUGS)[number];

export const ACTIVE_BRAND_COOKIE = "vetiver_active_brand";
export const SESSION_COOKIE = "vetiver_session";
