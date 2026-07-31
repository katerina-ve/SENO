import "server-only";

import type { StorageDriver } from "./index";

/*
  Драйвер Supabase Storage через REST API — без дополнительной зависимости.
  Используется автоматически, когда заданы SUPABASE_URL и SUPABASE_SERVICE_ROLE_KEY.
  Bucket должен быть приватным: файлы отдаются только через наш route handler.
*/

const BUCKET = process.env.SUPABASE_STORAGE_BUCKET ?? "vetiver";

function config() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Supabase Storage не настроен: задайте SUPABASE_URL и SUPABASE_SERVICE_ROLE_KEY."
    );
  }
  return { base: `${url.replace(/\/$/, "")}/storage/v1`, key };
}

export const supabaseStorageDriver: StorageDriver = {
  name: "supabase",

  async put(key, data, contentType) {
    const { base, key: token } = config();
    const response = await fetch(
      `${base}/object/${BUCKET}/${encodeURI(key)}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": contentType,
          "x-upsert": "true",
        },
        body: new Uint8Array(data),
      }
    );
    if (!response.ok) {
      throw new Error(
        `Supabase Storage: не удалось загрузить файл (${response.status})`
      );
    }
  },

  async get(key) {
    const { base, key: token } = config();
    const response = await fetch(`${base}/object/${BUCKET}/${encodeURI(key)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      throw new Error(
        `Supabase Storage: не удалось получить файл (${response.status})`
      );
    }
    return Buffer.from(await response.arrayBuffer());
  },

  async delete(key) {
    const { base, key: token } = config();
    const response = await fetch(`${base}/object/${BUCKET}/${encodeURI(key)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok && response.status !== 404) {
      throw new Error(
        `Supabase Storage: не удалось удалить файл (${response.status})`
      );
    }
  },
};
