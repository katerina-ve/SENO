import "server-only";

import {
  AiNotConfiguredError,
  parseJsonResponse,
  type AiProvider,
  type GenerateJsonInput,
  type GenerateJsonResult,
} from "../provider";

/** Модель по умолчанию; переопределяется переменной ANTHROPIC_MODEL. */
const DEFAULT_MODEL = "claude-sonnet-4-5";
const DEFAULT_BASE_URL = "https://api.anthropic.com";
const API_VERSION = "2023-06-01";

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
          max_tokens: input.maxTokens ?? 8000,
          temperature: input.temperature ?? 0.4,
          system: input.systemPrompt,
          messages: [
            { role: "user", content: input.userPrompt },
            // Префилл: модель сразу продолжает JSON, без вводных фраз
            { role: "assistant", content: "{" },
          ],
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
        usage?: { input_tokens?: number; output_tokens?: number };
      };

      const text = payload.content
        .filter((block) => block.type === "text")
        .map((block) => block.text ?? "")
        .join("");

      return {
        data: parseJsonResponse<T>("{" + text),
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
