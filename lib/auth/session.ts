import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes } from "crypto";
import { eq } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { sessions, users, type User } from "@/lib/db/schema";
import { SESSION_COOKIE, type UserRole } from "@/shared/constants";

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 дней

export async function createSession(userId: string) {
  const db = getDb();
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(sessions).values({ id: token, userId, expiresAt });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    try {
      const db = getDb();
      await db.delete(sessions).where(eq(sessions.id, token));
    } catch {
      // БД недоступна — всё равно удаляем cookie
    }
  }
  cookieStore.delete(SESSION_COOKIE);
}

/** Текущий пользователь по cookie сессии; null, если не авторизован. */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    const db = getDb();
    const rows = await db
      .select({ user: users, session: sessions })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(eq(sessions.id, token))
      .limit(1);

    const row = rows[0];
    if (!row) return null;
    if (row.session.expiresAt < new Date()) {
      await db.delete(sessions).where(eq(sessions.id, token));
      return null;
    }
    if (!row.user.isActive) return null;
    return row.user;
  } catch (error) {
    console.error("Не удалось проверить сессию:", error);
    return null;
  }
});

/** Требует авторизацию; при отсутствии — редирект на /login. */
export async function requireUser(roles?: UserRole[]): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (roles && !roles.includes(user.role)) redirect("/");
  return user;
}
