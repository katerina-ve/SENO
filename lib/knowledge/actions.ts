"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb } from "@/lib/db";
import { knowledgeChunks, knowledgeDocuments } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth/session";
import { getActiveBrand } from "@/lib/brands/queries";
import { buildStorageKey, getStorage } from "@/lib/storage";
import {
  UnsupportedFormatError,
  checkFileSize,
  parseFile,
} from "@/lib/parsing";
import { chunkText, normalizeText } from "@/lib/parsing/chunk";
import { KNOWLEDGE_DOC_TYPES } from "@/shared/constants";

export type KnowledgeFormState = {
  error?: string;
  warning?: string;
  success?: boolean;
};

const parseTags = (value: FormDataEntryValue | null): string[] =>
  String(value ?? "")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 20);

/** Документы базы знаний ведут администратор и SMM-специалист (раздел 14 ТЗ). */
async function requireEditor() {
  const user = await requireUser();
  if (user.role === "maker") {
    return {
      user: null,
      error:
        "Контент-мейкер может просматривать базу знаний, но не изменять её. Обратитесь к администратору.",
    };
  }
  return { user, error: null };
}

async function saveDocument(input: {
  brandId: string;
  userId: string;
  title: string;
  type: (typeof KNOWLEDGE_DOC_TYPES)[number];
  tags: string[];
  sourceKind: "file" | "link" | "manual";
  text: string;
  fileUrl?: string;
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
  sourceUrl?: string;
  warning?: string;
}) {
  const db = getDb();
  const normalized = normalizeText(input.text);
  const chunks = chunkText(normalized);

  const [document] = await db
    .insert(knowledgeDocuments)
    .values({
      brandId: input.brandId,
      title: input.title,
      type: input.type,
      sourceKind: input.sourceKind,
      fileUrl: input.fileUrl ?? null,
      fileName: input.fileName ?? null,
      mimeType: input.mimeType ?? null,
      fileSize: input.fileSize ?? null,
      sourceUrl: input.sourceUrl ?? null,
      parsedText: normalized || null,
      tags: input.tags,
      status: normalized ? "ready" : "error",
      errorMessage: normalized
        ? null
        : (input.warning ??
          "Текст не извлечён. Добавьте содержание вручную, чтобы документ попал в AI-контекст."),
      chunkCount: chunks.length,
      uploadedBy: input.userId,
    })
    .returning({ id: knowledgeDocuments.id });

  if (chunks.length > 0) {
    await db.insert(knowledgeChunks).values(
      chunks.map((chunk, index) => ({
        documentId: document.id,
        brandId: input.brandId,
        chunkText: chunk,
        chunkIndex: index,
      }))
    );
  }

  return { documentId: document.id, chunkCount: chunks.length };
}

/** Загрузка файла: сохранение в хранилище, парсинг, разбиение на фрагменты. */
export async function uploadDocument(
  _prev: KnowledgeFormState,
  formData: FormData
): Promise<KnowledgeFormState> {
  const { user, error: roleError } = await requireEditor();
  if (!user) return { error: roleError! };

  const brand = await getActiveBrand();
  if (!brand) {
    return { error: "Бренд не выбран или база данных недоступна." };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Выберите файл для загрузки." };
  }

  const typeInput = String(formData.get("type") ?? "other");
  const type = (
    KNOWLEDGE_DOC_TYPES as readonly string[]
  ).includes(typeInput)
    ? (typeInput as (typeof KNOWLEDGE_DOC_TYPES)[number])
    : "other";
  const title =
    String(formData.get("title") ?? "").trim() ||
    file.name.replace(/\.[^.]+$/, "");

  let storageKey: string | undefined;
  try {
    checkFileSize(file.size);
    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = await parseFile(buffer, file.name);

    storageKey = buildStorageKey(brand.slug, file.name);
    await getStorage().put(
      storageKey,
      buffer,
      file.type || "application/octet-stream"
    );

    await saveDocument({
      brandId: brand.id,
      userId: user.id,
      title,
      type,
      tags: parseTags(formData.get("tags")),
      sourceKind: "file",
      text: parsed.text,
      fileUrl: storageKey,
      fileName: file.name,
      mimeType: file.type || undefined,
      fileSize: file.size,
      warning: parsed.warning,
    });

    revalidatePath("/knowledge");
    return { success: true, warning: parsed.warning };
  } catch (error) {
    // Файл уже загружен, но запись не создана — убираем «сироту»
    if (storageKey) {
      await getStorage()
        .delete(storageKey)
        .catch(() => undefined);
    }
    console.error("База знаний: ошибка загрузки файла:", error);
    if (error instanceof UnsupportedFormatError) return { error: error.message };
    return {
      error:
        error instanceof Error
          ? error.message
          : "Не удалось обработать файл. Попробуйте ещё раз или добавьте текст вручную.",
    };
  }
}

const manualSchema = z.object({
  title: z.string().trim().min(1, "Укажите название"),
  content: z.string().trim().min(1, "Добавьте текст документа"),
});

/** Ручной ввод текста. */
export async function createManualDocument(
  _prev: KnowledgeFormState,
  formData: FormData
): Promise<KnowledgeFormState> {
  const { user, error: roleError } = await requireEditor();
  if (!user) return { error: roleError! };

  const brand = await getActiveBrand();
  if (!brand) return { error: "Бренд не выбран или база данных недоступна." };

  const parsed = manualSchema.safeParse({
    title: formData.get("title"),
    content: formData.get("content"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Проверьте поля формы" };
  }

  const typeInput = String(formData.get("type") ?? "other");
  const type = (KNOWLEDGE_DOC_TYPES as readonly string[]).includes(typeInput)
    ? (typeInput as (typeof KNOWLEDGE_DOC_TYPES)[number])
    : "other";

  try {
    await saveDocument({
      brandId: brand.id,
      userId: user.id,
      title: parsed.data.title,
      type,
      tags: parseTags(formData.get("tags")),
      sourceKind: "manual",
      text: parsed.data.content,
    });
  } catch (error) {
    console.error("База знаний: ошибка сохранения текста:", error);
    return { error: "Не удалось сохранить документ: база данных недоступна." };
  }

  revalidatePath("/knowledge");
  return { success: true };
}

const linkSchema = z.object({
  title: z.string().trim().min(1, "Укажите название"),
  url: z.string().trim().url("Введите корректную ссылку (https://…)"),
  content: z.string().trim(),
});

/**
 * Ссылка на внешний источник. Содержимое страницы не скачивается автоматически:
 * ТЗ (раздел 5.1) запрещает парсинг закрытых площадок, поэтому текст
 * добавляется вручную, а ссылка сохраняется как источник.
 */
export async function createLinkDocument(
  _prev: KnowledgeFormState,
  formData: FormData
): Promise<KnowledgeFormState> {
  const { user, error: roleError } = await requireEditor();
  if (!user) return { error: roleError! };

  const brand = await getActiveBrand();
  if (!brand) return { error: "Бренд не выбран или база данных недоступна." };

  const parsed = linkSchema.safeParse({
    title: formData.get("title"),
    url: formData.get("url"),
    content: formData.get("content"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Проверьте поля формы" };
  }

  const typeInput = String(formData.get("type") ?? "other");
  const type = (KNOWLEDGE_DOC_TYPES as readonly string[]).includes(typeInput)
    ? (typeInput as (typeof KNOWLEDGE_DOC_TYPES)[number])
    : "other";

  try {
    await saveDocument({
      brandId: brand.id,
      userId: user.id,
      title: parsed.data.title,
      type,
      tags: parseTags(formData.get("tags")),
      sourceKind: "link",
      sourceUrl: parsed.data.url,
      text: parsed.data.content,
      warning:
        "Ссылка сохранена без текста. Добавьте краткое содержание, чтобы источник попал в AI-контекст.",
    });
  } catch (error) {
    console.error("База знаний: ошибка сохранения ссылки:", error);
    return { error: "Не удалось сохранить ссылку: база данных недоступна." };
  }

  revalidatePath("/knowledge");
  return {
    success: true,
    warning: parsed.data.content
      ? undefined
      : "Ссылка сохранена без текста — для AI-контекста добавьте краткое содержание.",
  };
}

const updateSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1, "Укажите название"),
  content: z.string(),
});

/** Редактирование документа: название, тип, теги, текст (с переиндексацией). */
export async function updateDocument(
  _prev: KnowledgeFormState,
  formData: FormData
): Promise<KnowledgeFormState> {
  const { user, error: roleError } = await requireEditor();
  if (!user) return { error: roleError! };

  const brand = await getActiveBrand();
  if (!brand) return { error: "Бренд не выбран или база данных недоступна." };

  const parsed = updateSchema.safeParse({
    id: formData.get("id"),
    title: formData.get("title"),
    content: formData.get("content"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Проверьте поля формы" };
  }

  const typeInput = String(formData.get("type") ?? "other");
  const type = (KNOWLEDGE_DOC_TYPES as readonly string[]).includes(typeInput)
    ? (typeInput as (typeof KNOWLEDGE_DOC_TYPES)[number])
    : "other";

  try {
    const db = getDb();
    const existing = await db
      .select({ id: knowledgeDocuments.id })
      .from(knowledgeDocuments)
      .where(
        and(
          eq(knowledgeDocuments.id, parsed.data.id),
          eq(knowledgeDocuments.brandId, brand.id)
        )
      )
      .limit(1);
    if (existing.length === 0) {
      return { error: "Документ не найден." };
    }

    const normalized = normalizeText(parsed.data.content);
    const chunks = chunkText(normalized);

    await db
      .update(knowledgeDocuments)
      .set({
        title: parsed.data.title,
        type,
        tags: parseTags(formData.get("tags")),
        parsedText: normalized || null,
        status: normalized ? "ready" : "error",
        errorMessage: normalized
          ? null
          : "Текст пуст — документ не попадёт в AI-контекст.",
        chunkCount: chunks.length,
        updatedAt: new Date(),
      })
      .where(eq(knowledgeDocuments.id, parsed.data.id));

    // Переиндексация: старые фрагменты заменяются целиком
    await db
      .delete(knowledgeChunks)
      .where(eq(knowledgeChunks.documentId, parsed.data.id));
    if (chunks.length > 0) {
      await db.insert(knowledgeChunks).values(
        chunks.map((chunk, index) => ({
          documentId: parsed.data.id,
          brandId: brand.id,
          chunkText: chunk,
          chunkIndex: index,
        }))
      );
    }
  } catch (error) {
    console.error("База знаний: ошибка обновления документа:", error);
    return { error: "Не удалось сохранить изменения: база данных недоступна." };
  }

  revalidatePath("/knowledge");
  revalidatePath(`/knowledge/${parsed.data.id}`);
  return { success: true };
}

/** Удаление документа вместе с файлом и фрагментами (раздел 24 ТЗ). */
export async function deleteDocument(id: string): Promise<KnowledgeFormState> {
  const { user, error: roleError } = await requireEditor();
  if (!user) return { error: roleError! };

  const brand = await getActiveBrand();
  if (!brand) return { error: "Бренд не выбран или база данных недоступна." };

  try {
    const db = getDb();
    const rows = await db
      .select({ fileUrl: knowledgeDocuments.fileUrl })
      .from(knowledgeDocuments)
      .where(
        and(
          eq(knowledgeDocuments.id, id),
          eq(knowledgeDocuments.brandId, brand.id)
        )
      )
      .limit(1);
    if (rows.length === 0) return { error: "Документ не найден." };

    await db.delete(knowledgeDocuments).where(eq(knowledgeDocuments.id, id));

    if (rows[0].fileUrl) {
      await getStorage()
        .delete(rows[0].fileUrl)
        .catch((error) =>
          console.error("Не удалось удалить файл из хранилища:", error)
        );
    }
  } catch (error) {
    console.error("База знаний: ошибка удаления документа:", error);
    return { error: "Не удалось удалить документ: база данных недоступна." };
  }

  revalidatePath("/knowledge");
  return { success: true };
}
