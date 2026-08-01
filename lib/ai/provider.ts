import "server-only";

/*
  Единый интерфейс AI-провайдера (раздел 15 ТЗ, ARCHITECTURE.md раздел 5).
  Приложение обращается только к этому слою — модель можно заменить, не переписывая
  генераторы. Ключи читаются исключительно из переменных окружения сервера.

  Выбор провайдера: переменная AI_PROVIDER (anthropic | openai | demo),
  иначе — по наличию ключа. demo включается только явно и помечает результаты
  как демонстрационные (правило 14 раздела 27 ТЗ).
*/

export type AiProviderName = "anthropic" | "openai" | "demo";

export type GenerateJsonInput = {
  /** Назначение генерации — попадает в журнал (раздел 24 ТЗ) */
  purpose: string;
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  temperature?: number;
  /**
   * Структура-заглушка для провайдера demo. Настоящие провайдеры её игнорируют.
   * Позволяет посмотреть интерфейс без ключа; результат помечается как
   * демонстрационный (правило 14 раздела 27 ТЗ).
   */
  demoData?: () => unknown;
};

export type GenerateJsonResult<T> = {
  data: T;
  model: string;
  provider: AiProviderName;
  isDemo: boolean;
  /** Приблизительные затраты для журнала */
  usage?: { inputTokens?: number; outputTokens?: number };
};

export interface AiProvider {
  readonly name: AiProviderName;
  readonly model: string;
  readonly isDemo: boolean;
  generateJson<T>(input: GenerateJsonInput): Promise<GenerateJsonResult<T>>;
}

/** Ошибка настройки — показывается пользователю как понятная подсказка. */
export class AiNotConfiguredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiNotConfiguredError";
  }
}

/** Модель вернула ответ, который не удалось разобрать как JSON нужной формы. */
export class AiResponseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiResponseError";
  }
}

export function resolveProviderName(): AiProviderName | null {
  const explicit = process.env.AI_PROVIDER?.trim().toLowerCase();
  if (explicit === "anthropic" || explicit === "openai" || explicit === "demo") {
    return explicit;
  }
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.OPENAI_API_KEY) return "openai";
  return null;
}

/** Настроен ли AI — интерфейс использует это, чтобы не показывать нерабочие кнопки. */
export function isAiConfigured(): boolean {
  const name = resolveProviderName();
  if (name === "demo") return true;
  if (name === "anthropic") return Boolean(process.env.ANTHROPIC_API_KEY);
  if (name === "openai") return Boolean(process.env.OPENAI_API_KEY);
  return false;
}

export async function getProvider(): Promise<AiProvider> {
  const name = resolveProviderName();

  if (name === "demo") {
    const { demoProvider } = await import("./providers/demo");
    return demoProvider;
  }
  if (name === "anthropic") {
    const { createAnthropicProvider } = await import("./providers/anthropic");
    return createAnthropicProvider();
  }
  if (name === "openai") {
    const { createOpenAiProvider } = await import("./providers/openai");
    return createOpenAiProvider();
  }

  throw new AiNotConfiguredError(
    "AI-провайдер не настроен. Добавьте ANTHROPIC_API_KEY (или OPENAI_API_KEY) в .env и перезапустите приложение. Для знакомства с интерфейсом можно временно указать AI_PROVIDER=demo — результаты будут помечены как демонстрационные."
  );
}

/**
 * Извлекает JSON из ответа модели: снимает markdown-обёртку ```json,
 * при необходимости берёт первый сбалансированный объект.
 */
export function parseJsonResponse<T>(raw: string): T {
  const text = raw.trim();

  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = (fenced ? fenced[1] : text).trim();

  try {
    return JSON.parse(candidate) as T;
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1)) as T;
      } catch {
        /* пробрасываем ошибку ниже */
      }
    }
    throw new AiResponseError(
      "Модель вернула ответ в неожиданном формате. Попробуйте запустить анализ ещё раз."
    );
  }
}
