"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { z } from "zod";

import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth/session";
import { USER_ROLES } from "@/shared/constants";

export type UserFormState = {
  error?: string;
  success?: boolean;
};

const createUserSchema = z.object({
  name: z.string().trim().min(1, "Укажите имя"),
  email: z.string().trim().toLowerCase().email("Введите корректный email"),
  password: z.string().min(8, "Пароль — минимум 8 символов"),
  role: z.enum(USER_ROLES),
});

/** Создание пользователя — только администратор. */
export async function createUser(
  _prev: UserFormState,
  formData: FormData
): Promise<UserFormState> {
  const actor = await requireUser();
  if (actor.role !== "admin") {
    return { error: "Создавать пользователей может только администратор." };
  }

  const parsed = createUserSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    role: formData.get("role"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Проверьте поля формы" };
  }

  try {
    const db = getDb();
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, parsed.data.email))
      .limit(1);
    if (existing.length > 0) {
      return { error: "Пользователь с таким email уже существует." };
    }
    await db.insert(users).values({
      name: parsed.data.name,
      email: parsed.data.email,
      role: parsed.data.role,
      passwordHash: await bcrypt.hash(parsed.data.password, 12),
    });
  } catch (error) {
    console.error("Не удалось создать пользователя:", error);
    return { error: "Не удалось создать пользователя: база данных недоступна." };
  }

  revalidatePath("/settings");
  return { success: true };
}

/** Включение/отключение учётной записи — только администратор. */
export async function setUserActive(userId: string, isActive: boolean) {
  const actor = await requireUser();
  if (actor.role !== "admin") return;
  if (actor.id === userId) return; // нельзя отключить самого себя

  try {
    const db = getDb();
    await db.update(users).set({ isActive }).where(eq(users.id, userId));
  } catch (error) {
    console.error("Не удалось изменить статус пользователя:", error);
  }
  revalidatePath("/settings");
}
