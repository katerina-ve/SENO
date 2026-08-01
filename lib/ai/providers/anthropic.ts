import "server-only";

import {
  AiNotConfiguredError,
  parseJsonResponse,
  type AiProvider,
  type GenerateJsonInput,
  type GenerateJsonResult,
} from "../provider";

/*
  Адаптер Anthropic Claude.

  Особенности актуальных моделей (Opus 5 и семейство 4.6+), которые здесь учтены:
  — параметры temperature / top_p / top_k больше не принимаются (ошибка 400);
  — префилл ответа ассистента запрещён (ошибка 400), поэтому JSON просто
    просится в промте, а ответ разбирается устойчивым парсером;
  — расширенное мышление включено по умолчанию, а max_tokens ограничивает
    мышление и текст вместе — отсюда запас по лимиту.
*/

/** Модель по умолчанию; переопределяется переменной ANTHROPIC_MODEL. */
const DEFAULT_MODEL = "claude-opus-5";
const DEFAULT_BASE_URL = "https://api.anthropic.com";
const API_VERSION = "2023-06-01";
const DEFAULT_MAX_TOKENS = 32000;

const EFFORT_LEVELS = ["low", "medium", "high", "xhigh", "max"] as const;

export function createAnthropicProvider(): AiProvider {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new AiNotConfiguredError(
      "Не задан ANTHROPIC_API_KEY. Ключ создаётся в console.anthropic.com и указывается в .env на сервере."
    );
  }
  const model = process.env.ANTHROPIC_MODEL?.trim() || DEFAULT_MODEL;
  // Позволяет работать через корпоративный прокси или совместимый шлюз
  const baseUrl = (
    process.env.ANTHROPIC_BASE_URL?.trim() || DEFAULT_BASE_URL
  ).replace(/\/$/, "");
  const apiUrl = `${baseUrl}/v1/messages`;

  const effortValue = process.env.ANTHROPIC_EFFORT?.trim().toLowerCase();
  const effort = (EFFORT_LEVELS as readonly string[]).includes(effortValue ?? "")
    ? effortValue
    : undefined;

  return {
    name: "anthropic",
    model,
    isDemo: false,

    async generateJson<T>(
      input: GenerateJsonInput
    ): Promise<GenerateJsonResult<T>> {
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": API_VERSION,
        },
        body: JSON.stringify({
          model,
          max_tokens: input.maxTokens ?? DEFAULT_MAX_TOKENS,
          system: input.systemPrompt,
          messages: [{ role: "user", content: input.userPrompt }],
          ...(effort ? { output_config: { effort } } : {}),
        }),
      });

      if (!response.ok) {
        const details = await response.text().catch(() => "");
        throw new Error(
          `Anthropic API вернул ошибку ${response.status}. ${details.slice(0, 300)}`
        );
      }

      const payload = (await response.json()) as {
        content: { type: string; text?: string }[];
        model?: string;
        stop_reason?: string;
        usage?: { input_tokens?: number; output_tokens?: number };
      };

      // Модель может отказаться отвечать — это не ошибка HTTP, а состояние ответа
      if (payload.stop_reason === "refusal") {
        throw new Error(
          "Модель отклонила запрос по правилам безопасности. Проверьте содержание данных конкурентов и ограничений."
        );
      }
      if (payload.stop_reason === "max_tokens") {
        throw new Error(
          "Ответ модели не поместился в лимит токенов. Уменьшите число конкурентов в анализе или увеличьте лимит."
        );
      }

      // Блоки размышлений приходят отдельно — берём только текст ответа
      const text = payload.content
        .filter((block) => block.type === "text")
        .map((block) => block.text ?? "")
        .join("");

      return {
        data: parseJsonResponse<T>(text),
        model: payload.model ?? model,
        provider: "anthropic",
        isDemo: false,
        usage: {
          inputTokens: payload.usage?.input_tokens,
          outputTokens: payload.usage?.output_tokens,
        },
      };
    },
  };
}
