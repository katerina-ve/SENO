import "server-only";

import { mkdir, readFile, writeFile, unlink } from "fs/promises";
import path from "path";

import type { StorageDriver } from "./index";

const ROOT = path.resolve(process.cwd(), "storage");

/** Ключ не должен выходить за пределы каталога storage. */
function resolveKey(key: string): string {
  const target = path.resolve(ROOT, key);
  if (target !== ROOT && !target.startsWith(ROOT + path.sep)) {
    throw new Error("Недопустимый путь файла");
  }
  return target;
}

export const localStorageDriver: StorageDriver = {
  name: "local",

  async put(key, data) {
    const target = resolveKey(key);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, data);
  },

  async get(key) {
    return readFile(resolveKey(key));
  },

  async delete(key) {
    try {
      await unlink(resolveKey(key));
    } catch (error) {
      // Файла уже нет — не считаем ошибкой
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  },
};
