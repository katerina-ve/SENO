/*
  Начальное наполнение БД:
  - администратор (email/пароль из переменных окружения);
  - два бренда: Vetiver Landscape и Vetiver Interior — данные только из
    docs/TZ.md и docs/BRAND_CONTEXT.md, недостающее помечено [нужно уточнить];
  - базовый системный промт (раздел 18 ТЗ) в prompt_templates.

  Запуск: npm run db:seed
*/

import "dotenv/config";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";

import { users, brands, promptTemplates } from "../lib/db/schema";
import { BASE_SYSTEM_PROMPT } from "../lib/ai/prompts/base-system";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL не задан. Скопируйте .env.example в .env.");
    process.exit(1);
  }
  const client = postgres(url, { max: 1, prepare: false });
  const db = drizzle(client);

  // --- Администратор ---
  const adminEmail = (
    process.env.SEED_ADMIN_EMAIL ?? "admin@vetiver.local"
  ).toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "vetiver-admin";
  const adminName = process.env.SEED_ADMIN_NAME ?? "Администратор";

  const existingAdmin = await db
    .select()
    .from(users)
    .where(eq(users.email, adminEmail))
    .limit(1);

  if (existingAdmin.length === 0) {
    await db.insert(users).values({
      email: adminEmail,
      name: adminName,
      role: "admin",
      passwordHash: await bcrypt.hash(adminPassword, 12),
    });
    console.log(`Создан администратор: ${adminEmail}`);
    if (!process.env.SEED_ADMIN_PASSWORD) {
      console.log(
        "Пароль по умолчанию: vetiver-admin — обязательно смените его или задайте SEED_ADMIN_PASSWORD."
      );
    }
  } else {
    console.log(`Администратор ${adminEmail} уже существует — пропускаю.`);
  }

  // --- Бренды ---
  const toneOfVoice = {
    voice:
      "Спокойный, уверенный, профессиональный, эстетичный, понятный, уважительный. Тёплый, но без фамильярности; экспертный, но без высокомерия.",
    principles: [
      "Один абзац — одна мысль",
      "Короткие и средние предложения",
      "Минимум вводных слов",
      "Отделять факты от профессионального мнения",
      "Не придумывать проекты, отзывы, цифры и результаты",
      "При нехватке информации — пометка [нужно уточнить]",
      "Цены и сроки — только из базы компании",
    ],
  };

  const forbiddenPhrases = [
    "агрессивные продажи",
    "кликбейт, не соответствующий содержанию",
    "канцелярит",
    "шаблонные AI-обороты",
    "«уникальный» без доказательств",
    "«эксклюзивный» без доказательств",
    "«роскошный» без доказательств",
    "«премиальный» без доказательств",
    "«дорогой» как противопоставление",
    "«мы команда профессионалов»",
    "неподтверждённые цифры и факты",
    "обещания гарантированного результата без исходных данных",
  ];

  const landscape = {
    slug: "landscape",
    name: "Vetiver Landscape",
    description:
      "Студия ландшафтного дизайна, проектирования и реализации частных садов в Санкт-Петербурге и Ленинградской области. Сегменты: комфорт+, бизнес, премиум.",
    positioning:
      "Профессиональная студия и стратегический партнёр владельца участка. Главная идея: «Дом не заканчивается стенами» — сад как продолжение дома, интерьера и жизни семьи. Не бригада озеленителей, не питомник, не копия Pinterest.",
    toneOfVoice,
    forbiddenPhrases,
    preferredPhrases: [
      "Сады для жизни, а не для картинки",
      "Сад — это не про растения. Это про то, как вы живёте",
      "Дом не заканчивается стенами",
      "Мы проектируем не посадки, а сценарии жизни",
      "Сад, в котором хочется остаться",
      "Красивый участок начинается с системы",
      "Природа, продуманная для жизни",
    ],
    visualStyle: {
      description:
        "Современный минимализм, натуральная цветовая гамма, реалистичные растения, естественные материалы, климат Санкт-Петербурга. Без визуальной искусственности.",
    },
    targetAudience: {
      description:
        "Владельцы частных домов и участков от 8–10 соток; семейные пары 30–60 лет; доход средний, выше среднего и высокий; ценят архитектуру, эстетику, качество и натуральные материалы.",
      needs: [
        "Создать красивый и функциональный участок",
        "Избежать дорогостоящих ошибок",
        "Понять бюджет реализации",
        "Связать дом, интерьер и сад в одну систему",
        "Получить предсказуемый результат",
        "Учитывать сложный северо-западный климат",
      ],
      fears: [
        "Потратить деньги и получить хаотичный участок",
        "Посадить растения, которые не приживутся",
        "Ошибиться с дренажом, освещением или дорожками",
        "Получить нереализуемую визуализацию",
        "Не уложиться в бюджет",
        "Получить сад со слишком сложным уходом",
      ],
    },
    services: [
      "Анализ участка",
      "Разработка концепции сада",
      "Ландшафтное проектирование",
      "Генеральный план участка",
      "Функциональное зонирование",
      "Дендроплан",
      "Посадочный план",
      "Подбор растений",
      "Проектирование дорожек и площадок",
      "Проектирование освещения",
      "Проектирование системы полива",
      "Подбор материалов",
      "Создание 3D-визуализаций",
      "Составление смет",
      "Авторское сопровождение",
      "Комплектация проекта",
      "Реализация участка под ключ",
      "Последующий уход за садом",
    ],
  };

  const interior = {
    slug: "interior",
    name: "Vetiver Interior",
    description:
      "Студия дизайна интерьера: проектирование интерьеров квартир и частных домов в Санкт-Петербурге и пригородах. Общая философия с Vetiver Landscape, отдельный tone of voice и контент-план.",
    positioning:
      "Профессиональная студия дизайна интерьера премиального сегмента. Связка направлений: дом как продолжение сада, сад как продолжение интерьера. [нужно уточнить: детальное позиционирование]",
    toneOfVoice,
    forbiddenPhrases,
    preferredPhrases: ["Дом не заканчивается стенами"],
    visualStyle: {
      description:
        "Профессиональный, элегантный тон; минималистичный визуальный стиль. [нужно уточнить: детали визуального кода]",
    },
    targetAudience: {
      description:
        "[нужно уточнить: целевая аудитория Vetiver Interior — предположительно близка к аудитории Landscape]",
      needs: [],
      fears: [],
    },
    services: [
      "Проектирование интерьеров квартир",
      "Проектирование интерьеров частных домов",
      "[нужно уточнить: полный список услуг и цены]",
    ],
  };

  for (const brand of [landscape, interior]) {
    const existing = await db
      .select()
      .from(brands)
      .where(eq(brands.slug, brand.slug))
      .limit(1);
    if (existing.length === 0) {
      await db.insert(brands).values(brand);
      console.log(`Создан бренд: ${brand.name}`);
    } else {
      console.log(`Бренд ${brand.name} уже существует — пропускаю.`);
    }
  }

  // --- Базовый системный промт (раздел 18 ТЗ) ---
  const existingPrompt = await db
    .select()
    .from(promptTemplates)
    .where(eq(promptTemplates.name, "base-system"))
    .limit(1);
  if (existingPrompt.length === 0) {
    await db.insert(promptTemplates).values({
      name: "base-system",
      purpose: "Базовый системный промт AI-агента (раздел 18 ТЗ)",
      model: "claude",
      systemPrompt: BASE_SYSTEM_PROMPT,
      version: 1,
    });
    console.log("Создан базовый системный промт (v1).");
  } else {
    console.log("Базовый системный промт уже существует — пропускаю.");
  }

  await client.end();
  console.log("Готово.");
}

main().catch((error) => {
  console.error("Ошибка при наполнении БД:", error);
  process.exit(1);
});
