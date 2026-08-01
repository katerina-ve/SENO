"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb } from "@/lib/db";
import { competitorPosts, competitors } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth/session";
import { getActiveBrand } from "@/lib/brands/queries";
import { CONTENT_FORMATS } from "@/shared/constants";
import { parseImportFile, parseNumber } from "./csv";

export type CompetitorFormState = {
  error?: string;
  warning?: string;
  success?: boolean;
  /** Сколько публикаций импортировано — для сообщения пользователю */
  importedCount?: number;
  warnings?: string[];
};

/**
 * Конкурентов ведут администратор и SMM-специалист (раздел 14 ТЗ).
 * Контент-мейкер видит данные, но не меняет их.
 */
async function requireEditor() {
  const user = await requireUser();
  if (user.role === "maker") {
    return {
      user: null,
      error:
        "Контент-мейкер может просматривать конкурентов, но не изменять данные.",
    };
  }
  return { user, error: null };
}

const competitorSchema = z.object({
  name: z.string().trim().min(1, "Укажите название конкурента"),
  username: z.string().trim().optional(),
  url: z
    .string()
    .trim()
    .refine((v) => !v || /^https?:\/\//.test(v), "Ссылка должна начинаться с https://")
    .optional(),
  description: z.string().trim().optional(),
  category: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

/** Имя аккаунта нормализуется: из ссылки или @username получаем чистый логин. */
function normalizeUsername(input: string | undefined, url: string | undefined) {
  const fromInput = input?.trim().replace(/^@/, "");
  if (fromInput) return fromInput;
  const match = url?.match(/instagram\.com\/([A-Za-z0-9._]+)/);
  return match?.[1] ?? null;
}

export async function createCompetitor(
  _prev: CompetitorFormState,
  formData: FormData
): Promise<CompetitorFormState> {
  const { user, error: roleError } = await requireEditor();
  if (!user) return { error: roleError! };

  const brand = await getActiveBrand();
  if (!brand) return { error: "Бренд не выбран или база данных недоступна." };

  const parsed = competitorSchema.safeParse({
    name: formData.get("name"),
    username: formData.get("username") ?? undefined,
    url: formData.get("url") ?? undefined,
    description: formData.get("description") ?? undefined,
    category: formData.get("category") ?? undefined,
    notes: formData.get("notes") ?? undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Проверьте поля формы" };
  }

  try {
    const db = getDb();
    await db.insert(competitors).values({
      brandId: brand.id,
      name: parsed.data.name,
      username: normalizeUsername(parsed.data.username, parsed.data.url),
      url: parsed.data.url || null,
      description: parsed.data.description || null,
      category: parsed.data.category || null,
      notes: parsed.data.notes || null,
    });
  } catch (error) {
    console.error("Конкуренты: не удалось создать карточку:", error);
    return { error: "Не удалось сохранить конкурента: база данных недоступна." };
  }

  revalidatePath("/competitors");
  return { success: true };
}

export async function updateCompetitor(
  _prev: CompetitorFormState,
  formData: FormData
): Promise<CompetitorFormState> {
  const { user, error: roleError } = await requireEditor();
  if (!user) return { error: roleError! };

  const brand = await getActiveBrand();
  if (!brand) return { error: "Бренд не выбран или база данных недоступна." };

  const id = String(formData.get("id") ?? "");
  if (!z.string().uuid().safeParse(id).success) {
    return { error: "Конкурент не найден." };
  }

  const parsed = competitorSchema.safeParse({
    name: formData.get("name"),
    username: formData.get("username") ?? undefined,
    url: formData.get("url") ?? undefined,
    description: formData.get("description") ?? undefined,
    category: formData.get("category") ?? undefined,
    notes: formData.get("notes") ?? undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Проверьте поля формы" };
  }

  try {
    const db = getDb();
    const result = await db
      .update(competitors)
      .set({
        name: parsed.data.name,
        username: normalizeUsername(parsed.data.username, parsed.data.url),
        url: parsed.data.url || null,
        description: parsed.data.description || null,
        category: parsed.data.category || null,
        notes: parsed.data.notes || null,
      })
      .where(and(eq(competitors.id, id), eq(competitors.brandId, brand.id)))
      .returning({ id: competitors.id });
    if (result.length === 0) return { error: "Конкурент не найден." };
  } catch (error) {
    console.error("Конкуренты: не удалось обновить карточку:", error);
    return { error: "Не удалось сохранить изменения: база данных недоступна." };
  }

  revalidatePath("/competitors");
  revalidatePath(`/competitors/${id}`);
  return { success: true };
}

export async function deleteCompetitor(
  id: string
): Promise<CompetitorFormState> {
  const { user, error: roleError } = await requireEditor();
  if (!user) return { error: roleError! };

  const brand = await getActiveBrand();
  if (!brand) return { error: "Бренд не выбран или база данных недоступна." };

  try {
    const db = getDb();
    const result = await db
      .delete(competitors)
      .where(and(eq(competitors.id, id), eq(competitors.brandId, brand.id)))
      .returning({ id: competitors.id });
    if (result.length === 0) return { error: "Конкурент не найден." };
  } catch (error) {
    console.error("Конкуренты: не удалось удалить карточку:", error);
    return { error: "Не удалось удалить конкурента: база данных недоступна." };
  }

  revalidatePath("/competitors");
  return { success: true };
}

/** Проверяет, что конкурент принадлежит активному бренду. */
async function assertCompetitorAccess(competitorId: string, brandId: string) {
  const db = getDb();
  const rows = await db
    .select({ id: competitors.id })
    .from(competitors)
    .where(
      and(eq(competitors.id, competitorId), eq(competitors.brandId, brandId))
    )
    .limit(1);
  return rows.length > 0;
}

const postSchema = z.object({
  competitorId: z.string().uuid(),
  topic: z.string().trim().optional(),
  caption: z.string().trim().optional(),
});

export async function createPost(
  _prev: CompetitorFormState,
  formData: FormData
): Promise<CompetitorFormState> {
  const { user, error: roleError } = await requireEditor();
  if (!user) return { error: roleError! };

  const brand = await getActiveBrand();
  if (!brand) return { error: "Бренд не выбран или база данных недоступна." };

  const parsed = postSchema.safeParse({
    competitorId: formData.get("competitorId"),
    topic: formData.get("topic") ?? undefined,
    caption: formData.get("caption") ?? undefined,
  });
  if (!parsed.success) return { error: "Проверьте поля формы." };

  if (!parsed.data.topic && !parsed.data.caption) {
    return { error: "Заполните хотя бы тему или текст публикации." };
  }

  const formatValue = String(formData.get("format") ?? "");
  const format = (CONTENT_FORMATS as readonly string[]).includes(formatValue)
    ? (formatValue as (typeof CONTENT_FORMATS)[number])
    : null;

  const dateValue = String(formData.get("publicationDate") ?? "").trim();

  try {
    const db = getDb();
    if (!(await assertCompetitorAccess(parsed.data.competitorId, brand.id))) {
      return { error: "Конкурент не найден." };
    }

    const metrics = Object.fromEntries(
      (["likes", "comments", "views", "saves", "shares"] as const)
        .map((key) => [key, parseNumber(String(formData.get(key) ?? ""))])
        .filter(([, value]) => value !== undefined)
    );

    await db.insert(competitorPosts).values({
      competitorId: parsed.data.competitorId,
      url: String(formData.get("url") ?? "").trim() || null,
      publicationDate: dateValue || null,
      format,
      topic: parsed.data.topic || null,
      hook: String(formData.get("hook") ?? "").trim() || null,
      caption: parsed.data.caption || null,
      metrics,
      sourceType: "manual",
    });
  } catch (error) {
    console.error("Конкуренты: не удалось сохранить публикацию:", error);
    return { error: "Не удалось сохранить публикацию: база данных недоступна." };
  }

  revalidatePath(`/competitors/${parsed.data.competitorId}`);
  revalidatePath("/competitors");
  return { success: true };
}

export async function deletePost(
  postId: string,
  competitorId: string
): Promise<CompetitorFormState> {
  const { user, error: roleError } = await requireEditor();
  if (!user) return { error: roleError! };

  const brand = await getActiveBrand();
  if (!brand) return { error: "Бренд не выбран или база данных недоступна." };

  try {
    const db = getDb();
    if (!(await assertCompetitorAccess(competitorId, brand.id))) {
      return { error: "Публикация не найдена." };
    }
    await db
      .delete(competitorPosts)
      .where(
        and(
          eq(competitorPosts.id, postId),
          eq(competitorPosts.competitorId, competitorId)
        )
      );
  } catch (error) {
    console.error("Конкуренты: не удалось удалить публикацию:", error);
    return { error: "Не удалось удалить публикацию: база данных недоступна." };
  }

  revalidatePath(`/competitors/${competitorId}`);
  return { success: true };
}

/** Массовый импорт публикаций из CSV/XLSX. */
export async function importPosts(
  _prev: CompetitorFormState,
  formData: FormData
): Promise<CompetitorFormState> {
  const { user, error: roleError } = await requireEditor();
  if (!user) return { error: roleError! };

  const brand = await getActiveBrand();
  if (!brand) return { error: "Бренд не выбран или база данных недоступна." };

  const competitorId = String(formData.get("competitorId") ?? "");
  if (!z.string().uuid().safeParse(competitorId).success) {
    return { error: "Конкурент не найден." };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Выберите файл CSV или XLSX." };
  }
  if (file.size > 10 * 1024 * 1024) {
    return { error: "Файл больше 10 МБ. Разделите его на части." };
  }

  try {
    const db = getDb();
    if (!(await assertCompetitorAccess(competitorId, brand.id))) {
      return { error: "Конкурент не найден." };
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await parseImportFile(buffer, file.name);

    if (result.posts.length === 0) {
      return {
        error:
          result.warnings[0] ??
          "В файле не найдено публикаций. Проверьте заголовки колонок — шаблон можно скачать на этой странице.",
        warnings: result.warnings,
      };
    }

    const sourceType = /\.(xlsx|xls)$/i.test(file.name) ? "csv" : "csv";
    await db.insert(competitorPosts).values(
      result.posts.map((post) => ({
        competitorId,
        url: post.url,
        publicationDate: post.publicationDate,
        format: post.format,
        topic: post.topic,
        hook: post.hook,
        caption: post.caption,
        metrics: post.metrics,
        sourceType: sourceType as "csv",
      }))
    );

    revalidatePath(`/competitors/${competitorId}`);
    revalidatePath("/competitors");

    const warnings = [...result.warnings];
    if (result.unknownColumns.length > 0) {
      warnings.push(
        `Колонки не распознаны и пропущены: ${result.unknownColumns.join(", ")}.`
      );
    }

    return {
      success: true,
      importedCount: result.posts.length,
      warnings: warnings.slice(0, 8),
    };
  } catch (error) {
    console.error("Конкуренты: ошибка импорта:", error);
    return {
      error:
        "Не удалось импортировать файл. Проверьте формат — поддерживаются CSV и XLSX.",
    };
  }
}
