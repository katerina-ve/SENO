"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { getDb } from "@/lib/db";
import { brands } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth/session";
import { ACTIVE_BRAND_COOKIE } from "@/shared/constants";

/** Переключение активного бренда (доступно всем ролям). */
export async function setActiveBrand(slug: string) {
  await requireUser();
  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_BRAND_COOKIE, slug, {
    path: "/",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });
  revalidatePath("/", "layout");
}

export type BrandFormState = {
  error?: string;
  success?: boolean;
};

const linesToArray = (value: FormDataEntryValue | null): string[] =>
  String(value ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

const brandSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1, "Укажите название бренда"),
  description: z.string().trim(),
  positioning: z.string().trim(),
  voice: z.string().trim(),
});

/** Обновление настроек бренда — только администратор (раздел 14 ТЗ). */
export async function updateBrand(
  _prev: BrandFormState,
  formData: FormData
): Promise<BrandFormState> {
  const user = await requireUser();
  if (user.role !== "admin") {
    return { error: "Настройки бренда может менять только администратор." };
  }

  const parsed = brandSchema.safeParse({
    id: formData.get("id"),
    name: formData.get("name"),
    description: formData.get("description"),
    positioning: formData.get("positioning"),
    voice: formData.get("voice"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Проверьте поля формы" };
  }

  try {
    const db = getDb();
    await db
      .update(brands)
      .set({
        name: parsed.data.name,
        description: parsed.data.description || null,
        positioning: parsed.data.positioning || null,
        toneOfVoice: {
          voice: parsed.data.voice,
          principles: linesToArray(formData.get("principles")),
        },
        forbiddenPhrases: linesToArray(formData.get("forbiddenPhrases")),
        preferredPhrases: linesToArray(formData.get("preferredPhrases")),
        targetAudience: {
          description: String(formData.get("audienceDescription") ?? "").trim(),
          needs: linesToArray(formData.get("audienceNeeds")),
          fears: linesToArray(formData.get("audienceFears")),
        },
        visualStyle: {
          description: String(formData.get("visualStyle") ?? "").trim(),
        },
        services: linesToArray(formData.get("services")),
        updatedAt: new Date(),
      })
      .where(eq(brands.id, parsed.data.id));
  } catch (error) {
    console.error("Не удалось сохранить бренд:", error);
    return {
      error:
        "Не удалось сохранить: база данных недоступна. Проверьте подключение и повторите.",
    };
  }

  revalidatePath("/settings");
  revalidatePath("/", "layout");
  return { success: true };
}
