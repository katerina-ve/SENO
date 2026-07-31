"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { z } from "zod";

import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { createSession, destroySession } from "./session";

export type AuthFormState = {
  error?: string;
};

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Введите корректный email"),
  password: z.string().min(1, "Введите пароль"),
});

export async function login(
  _prev: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Проверьте данные" };
  }

  let userId: string;
  try {
    const db = getDb();
    const found = await db
      .select()
      .from(users)
      .where(eq(users.email, parsed.data.email))
      .limit(1);
    const user = found[0];

    const passwordOk =
      user != null &&
      (await bcrypt.compare(parsed.data.password, user.passwordHash));

    if (!user || !passwordOk) {
      return { error: "Неверный email или пароль" };
    }
    if (!user.isActive) {
      return { error: "Учётная запись отключена. Обратитесь к администратору." };
    }
    userId = user.id;
  } catch (error) {
    console.error("Ошибка входа:", error);
    return {
      error:
        "Не удалось подключиться к базе данных. Проверьте, что база запущена и DATABASE_URL настроен.",
    };
  }

  await createSession(userId);
  redirect("/");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
