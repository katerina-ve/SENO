import "server-only";

import { randomUUID } from "crypto";

import { localStorageDriver } from "./local";
import { supabaseStorageDriver } from "./supabase";

/*
  Абстракция файлового хранилища (ARCHITECTURE.md, раздел 1).
  В разработке файлы лежат локально в ./storage, в продакшене — в Supabase Storage.
  Драйвер выбирается по переменным окружения, код приложения об этом не знает.
  Файлы никогда не отдаются напрямую: доступ только через /api/knowledge/file/[id]
  с проверкой прав (раздел 24 ТЗ).
*/

export type StorageDriver = {
  readonly name: string;
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
};

export function getStorage(): StorageDriver {
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return supabaseStorageDriver;
  }
  return localStorageDriver;
}

/** Безопасный ключ хранения: без пользовательского имени файла в пути. */
export function buildStorageKey(brandSlug: string, fileName: string): string {
  const ext = fileName.includes(".")
    ? "." + fileName.split(".").pop()!.toLowerCase().replace(/[^a-z0-9]/g, "")
    : "";
  return `knowledge/${brandSlug}/${randomUUID()}${ext}`;
}
