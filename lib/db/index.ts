import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schema";

/*
  Клиент БД создаётся лениво: подключение происходит при первом запросе,
  а не при импорте модуля — сборка проходит без доступной базы.
*/

declare global {
  var __vetiverDb: ReturnType<typeof createDb> | undefined;
}

function createDb() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "Переменная окружения DATABASE_URL не задана. Скопируйте .env.example в .env и укажите строку подключения PostgreSQL."
    );
  }
  const client = postgres(url, {
    max: 10,
    // Supabase pooler (pgbouncer) не поддерживает prepared statements
    prepare: false,
  });
  return drizzle(client, { schema });
}

export function getDb() {
  if (!globalThis.__vetiverDb) {
    globalThis.__vetiverDb = createDb();
  }
  return globalThis.__vetiverDb;
}

export { schema };
