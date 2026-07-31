# Vetiver Content OS

Веб-приложение с AI-агентом для системного ведения Instagram студий
**Vetiver Landscape** (ландшафтный дизайн, Санкт-Петербург) и **Vetiver Interior**
(дизайн интерьера). Анализ конкурентов, контент-стратегия, контент-планы,
генераторы каруселей / Reels / Stories / постов, база знаний, библиотека
со статусами и аналитика.

Документы проекта: `docs/TZ.md` (техническое задание), `ARCHITECTURE.md`
(архитектура MVP), `PROJECT_CONTEXT.md` (контекст), `TASKS.md` (план по этапам),
`AI_PROMPTS.md` (версии промтов).

## Стек

Next.js (App Router) · TypeScript · Tailwind CSS v4 · shadcn/ui ·
PostgreSQL + Drizzle ORM · сессионная авторизация с ролями
(администратор / SMM-специалист / контент-мейкер).

## Запуск локально

1. **Node.js 20+** и **PostgreSQL 14+** (локально или бесплатная база на
   [supabase.com](https://supabase.com)).

2. Установите зависимости:

   ```bash
   npm install
   ```

3. Настройте окружение:

   ```bash
   cp .env.example .env
   # укажите DATABASE_URL (и при желании SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD)
   ```

   Локальную базу можно создать так:

   ```bash
   createdb vetiver   # или: psql -c 'CREATE DATABASE vetiver'
   ```

4. Примените миграции и наполните базу:

   ```bash
   npm run db:migrate   # создаёт таблицы (lib/db/migrations)
   npm run db:seed      # администратор + бренды Landscape/Interior + базовый промт
   ```

   Если email/пароль администратора не заданы в `.env`, создаётся
   `admin@vetiver.local` с паролем `vetiver-admin` — **смените его сразу**.

5. Запустите приложение:

   ```bash
   npm run dev
   ```

   Откройте <http://localhost:3000>, войдите под администратором и проверьте
   раздел «Настройки» — там заполнены оба бренда.

## Команды

| Команда | Назначение |
|---|---|
| `npm run dev` | режим разработки |
| `npm run build` | продакшен-сборка |
| `npm run typecheck` | проверка типов TypeScript |
| `npm run lint` | ESLint |
| `npm run db:generate` | генерация миграции после изменения `lib/db/schema.ts` |
| `npm run db:migrate` | применение миграций |
| `npm run db:seed` | начальное наполнение (идемпотентно) |

## Переменные окружения

Полный список — в `.env.example`. Сейчас обязателен только `DATABASE_URL`;
ключи AI (`ANTHROPIC_API_KEY`) понадобятся с этапа «Конкуренты», Supabase
Storage — с этапа «База знаний». Секреты хранятся только на сервере.

## Деплой (Vercel + Supabase)

1. **Supabase**: создайте проект → Settings → Database → скопируйте строку
   подключения через пул (порт 6543). Выполните миграции и seed со своего
   компьютера, указав эту строку в `DATABASE_URL`:

   ```bash
   DATABASE_URL="postgres://…" npm run db:migrate
   DATABASE_URL="postgres://…" SEED_ADMIN_EMAIL=… SEED_ADMIN_PASSWORD=… npm run db:seed
   ```

2. **Vercel**: импортируйте репозиторий → в Environment Variables добавьте
   `DATABASE_URL` (и позже `ANTHROPIC_API_KEY`) → Deploy. Отдельной настройки
   сборки не требуется.

3. После первого входа смените пароль администратора и создайте команду в
   разделе «Настройки → Пользователи».

## Статус разработки

Этап 1 «Основа» завершён: проект, дизайн-система Vetiver, схема БД с
миграциями, авторизация с ролями, навигация по всем разделам с пустыми
состояниями, настройки двух брендов. Дальше — по `TASKS.md`: база знаний →
конкуренты → стратегия и план → генераторы → библиотека → аналитика → AI-чат.
