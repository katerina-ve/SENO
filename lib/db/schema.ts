import {
  pgTable,
  pgEnum,
  uuid,
  text,
  timestamp,
  integer,
  jsonb,
  date,
  boolean,
  index,
} from "drizzle-orm/pg-core";

import type { CompetitorAnalysisReport } from "@/shared/analysis";

/* Схема БД Vetiver Content OS — по разделу 16 ТЗ и ARCHITECTURE.md (раздел 3). */

export const userRoleEnum = pgEnum("user_role", ["admin", "smm", "maker"]);

export const contentStatusEnum = pgEnum("content_status", [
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
]);

export const contentFormatEnum = pgEnum("content_format", [
  "carousel",
  "reels",
  "stories",
  "post",
]);

export const competitorPostSourceEnum = pgEnum("competitor_post_source", [
  "manual",
  "csv",
  "screenshot",
]);

/** Категории документов базы знаний (раздел 9 ТЗ) */
export const knowledgeDocTypeEnum = pgEnum("knowledge_doc_type", [
  "company",
  "services",
  "pricing",
  "process",
  "contract",
  "presentation",
  "portfolio",
  "project",
  "review",
  "faq",
  "regulation",
  "tone_of_voice",
  "brandbook",
  "text_example",
  "forbidden_phrases",
  "founder",
  "other",
]);

/** Способ поступления документа */
export const knowledgeSourceKindEnum = pgEnum("knowledge_source_kind", [
  "file",
  "link",
  "manual",
]);

/** Статус обработки документа */
export const knowledgeDocStatusEnum = pgEnum("knowledge_doc_status", [
  "processing",
  "ready",
  "error",
]);

/** Статус AI-анализа конкурентов */
export const analysisStatusEnum = pgEnum("analysis_status", [
  "running",
  "ready",
  "error",
]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  role: userRoleEnum("role").notNull().default("smm"),
  passwordHash: text("password_hash").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("sessions_user_id_idx").on(t.userId)]
);

export const brands = pgTable("brands", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  positioning: text("positioning"),
  toneOfVoice: jsonb("tone_of_voice").$type<{
    principles?: string[];
    voice?: string;
    textRules?: string[];
  }>(),
  forbiddenPhrases: jsonb("forbidden_phrases").$type<string[]>(),
  preferredPhrases: jsonb("preferred_phrases").$type<string[]>(),
  visualStyle: jsonb("visual_style").$type<{
    description?: string;
    colors?: string[];
    references?: string[];
  }>(),
  targetAudience: jsonb("target_audience").$type<{
    description?: string;
    needs?: string[];
    fears?: string[];
  }>(),
  services: jsonb("services").$type<string[]>(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const competitors = pgTable(
  "competitors",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id")
      .notNull()
      .references(() => brands.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    username: text("username"),
    url: text("url"),
    description: text("description"),
    category: text("category"),
    notes: text("notes"),
    lastAnalysisDate: timestamp("last_analysis_date", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("competitors_brand_id_idx").on(t.brandId)]
);

export const competitorPosts = pgTable(
  "competitor_posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    competitorId: uuid("competitor_id")
      .notNull()
      .references(() => competitors.id, { onDelete: "cascade" }),
    url: text("url"),
    publicationDate: date("publication_date"),
    format: contentFormatEnum("format"),
    topic: text("topic"),
    hook: text("hook"),
    caption: text("caption"),
    metrics: jsonb("metrics").$type<{
      likes?: number;
      comments?: number;
      views?: number;
      saves?: number;
      shares?: number;
    }>(),
    media: jsonb("media").$type<{ files?: string[] }>(),
    analysis: jsonb("analysis").$type<Record<string, unknown>>(),
    sourceType: competitorPostSourceEnum("source_type")
      .notNull()
      .default("manual"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("competitor_posts_competitor_id_idx").on(t.competitorId)]
);

/*
  Отчёты AI-анализа конкурентов (разделы 5.2–5.3 ТЗ).
  Отчёт версионируется: каждый запуск — новая запись, прошлые сохраняются.
  Пользователь может отредактировать выводы и подтвердить их — только
  подтверждённый отчёт попадает в стратегию (сценарий Б, ARCHITECTURE.md).
*/
export const competitorAnalyses = pgTable(
  "competitor_analyses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id")
      .notNull()
      .references(() => brands.id, { onDelete: "cascade" }),
    status: analysisStatusEnum("status").notNull().default("running"),
    model: text("model"),
    provider: text("provider"),
    /** Отчёт от модели по разделу 5.3 ТЗ */
    report: jsonb("report").$type<CompetitorAnalysisReport>(),
    /** Версия отчёта после правок пользователя */
    editedReport: jsonb("edited_report").$type<CompetitorAnalysisReport>(),
    /** Какие конкуренты и сколько публикаций вошли в анализ */
    competitorIds: jsonb("competitor_ids").$type<string[]>(),
    competitorCount: integer("competitor_count").notNull().default(0),
    postCount: integer("post_count").notNull().default(0),
    /** Отметка модели о достаточности данных */
    dataSufficiency: text("data_sufficiency"),
    errorMessage: text("error_message"),
    /** Результаты, помеченные как демонстрационные (провайдер demo) */
    isDemo: boolean("is_demo").notNull().default(false),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    confirmedBy: uuid("confirmed_by").references(() => users.id, {
      onDelete: "set null",
    }),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("competitor_analyses_brand_id_idx").on(t.brandId)]
);

export const contentStrategies = pgTable(
  "content_strategies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id")
      .notNull()
      .references(() => brands.id, { onDelete: "cascade" }),
    period: text("period"),
    goals: jsonb("goals").$type<string[]>(),
    pillars: jsonb("pillars").$type<Record<string, unknown>[]>(),
    funnel: jsonb("funnel").$type<Record<string, unknown>>(),
    recommendations: jsonb("recommendations").$type<Record<string, unknown>>(),
    version: integer("version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("content_strategies_brand_id_idx").on(t.brandId)]
);

export const contentItems = pgTable(
  "content_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id")
      .notNull()
      .references(() => brands.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    format: contentFormatEnum("format").notNull(),
    platform: text("platform").notNull().default("instagram"),
    rubric: text("rubric"),
    funnelStage: text("funnel_stage"),
    goal: text("goal"),
    hook: text("hook"),
    body: text("body"),
    scenario: jsonb("scenario").$type<Record<string, unknown>>(),
    slides: jsonb("slides").$type<Record<string, unknown>[]>(),
    prompts: jsonb("prompts").$type<Record<string, unknown>>(),
    cta: text("cta"),
    publicationDate: timestamp("publication_date", { withTimezone: true }),
    status: contentStatusEnum("status").notNull().default("idea"),
    ownerId: uuid("owner_id").references(() => users.id, {
      onDelete: "set null",
    }),
    sourceReferences: jsonb("source_references").$type<
      { mark: string; note?: string }[]
    >(),
    versionHistory: jsonb("version_history").$type<
      { version: number; date: string; summary: string }[]
    >(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("content_items_brand_id_idx").on(t.brandId),
    index("content_items_status_idx").on(t.status),
  ]
);

export const mediaAssets = pgTable(
  "media_assets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id")
      .notNull()
      .references(() => brands.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    fileUrl: text("file_url").notNull(),
    project: text("project"),
    description: text("description"),
    tags: jsonb("tags").$type<string[]>(),
    rights: text("rights"),
    usageStatus: text("usage_status"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("media_assets_brand_id_idx").on(t.brandId)]
);

export const analyticsRecords = pgTable(
  "analytics_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    contentItemId: uuid("content_item_id")
      .notNull()
      .references(() => contentItems.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    reach: integer("reach"),
    views: integer("views"),
    likes: integer("likes"),
    comments: integer("comments"),
    saves: integer("saves"),
    shares: integer("shares"),
    profileVisits: integer("profile_visits"),
    followers: integer("followers"),
    leads: integer("leads"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("analytics_records_content_item_id_idx").on(t.contentItemId)]
);

export const knowledgeDocuments = pgTable(
  "knowledge_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id")
      .notNull()
      .references(() => brands.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    /** Категория документа: services, pricing, process, portfolio, … (раздел 9 ТЗ) */
    type: knowledgeDocTypeEnum("type").notNull().default("other"),
    /** Способ поступления: файл, ссылка или ручной ввод */
    sourceKind: knowledgeSourceKindEnum("source_kind").notNull().default("file"),
    /** Ключ в хранилище (lib/storage), не публичный URL */
    fileUrl: text("file_url"),
    fileName: text("file_name"),
    mimeType: text("mime_type"),
    fileSize: integer("file_size"),
    sourceUrl: text("source_url"),
    parsedText: text("parsed_text"),
    tags: jsonb("tags").$type<string[]>(),
    status: knowledgeDocStatusEnum("status").notNull().default("processing"),
    /** Текст ошибки, если парсинг не удался */
    errorMessage: text("error_message"),
    chunkCount: integer("chunk_count").notNull().default(0),
    uploadedBy: uuid("uploaded_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("knowledge_documents_brand_id_idx").on(t.brandId),
    index("knowledge_documents_status_idx").on(t.status),
  ]
);

export const knowledgeChunks = pgTable(
  "knowledge_chunks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => knowledgeDocuments.id, { onDelete: "cascade" }),
    /* Денормализованный brand_id — поиск по бренду без join */
    brandId: uuid("brand_id")
      .notNull()
      .references(() => brands.id, { onDelete: "cascade" }),
    chunkText: text("chunk_text").notNull(),
    chunkIndex: integer("chunk_index").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("knowledge_chunks_document_id_idx").on(t.documentId),
    index("knowledge_chunks_brand_id_idx").on(t.brandId),
  ]
);

export const promptTemplates = pgTable("prompt_templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  purpose: text("purpose").notNull(),
  model: text("model").notNull(),
  systemPrompt: text("system_prompt").notNull(),
  userPromptTemplate: text("user_prompt_template"),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const aiGenerationLog = pgTable(
  "ai_generation_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    purpose: text("purpose").notNull(),
    model: text("model").notNull(),
    inputSummary: text("input_summary"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("ai_generation_log_user_id_idx").on(t.userId)]
);

export type User = typeof users.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type Brand = typeof brands.$inferSelect;
export type Competitor = typeof competitors.$inferSelect;
export type CompetitorPost = typeof competitorPosts.$inferSelect;
export type ContentStrategy = typeof contentStrategies.$inferSelect;
export type ContentItem = typeof contentItems.$inferSelect;
export type MediaAsset = typeof mediaAssets.$inferSelect;
export type AnalyticsRecord = typeof analyticsRecords.$inferSelect;
export type KnowledgeDocument = typeof knowledgeDocuments.$inferSelect;
export type KnowledgeChunk = typeof knowledgeChunks.$inferSelect;
export type PromptTemplate = typeof promptTemplates.$inferSelect;
