import "server-only";

import {
  AiNotConfiguredError,
  parseJsonResponse,
  type AiProvider,
  type GenerateJsonInput,
  type GenerateJsonResult,
} from "../provider";

const DEFAULT_MODEL = "gpt-4.1";
const DEFAULT_BASE_URL = "https://api.openai.com/v1";

export function createOpenAiProvider(): AiProvider {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new AiNotConfiguredError(
      "Не задан OPENAI_API_KEY. Укажите ключ в .env на сервере."
    );
  }
  const model = process.env.OPENAI_MODEL?.trim() || DEFAULT_MODEL;
  const baseUrl = (
    process.env.OPENAI_BASE_URL?.trim() || DEFAULT_BASE_URL
  ).replace(/\/$/, "");
  const apiUrl = `${baseUrl}/chat/completions`;

  return {
    name: "openai",
    model,
    isDemo: false,

    async generateJson<T>(
      input: GenerateJsonInput
    ): Promise<GenerateJsonResult<T>> {
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          // Низкая температура: задача — структурированный разбор, не творчество
          temperature: 0.3,
          max_tokens: input.maxTokens ?? 16000,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: input.systemPrompt },
            { role: "user", content: input.userPrompt },
          ],
        }),
      });

      if (!response.ok) {
        const details = await response.text().catch(() => "");
        throw new Error(
          `OpenAI API вернул ошибку ${response.status}. ${details.slice(0, 300)}`
        );
      }

      const payload = (await response.json()) as {
        choices: { message?: { content?: string } }[];
        model?: string;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };

      const text = payload.choices[0]?.message?.content ?? "";

      return {
        data: parseJsonResponse<T>(text),
        model: payload.model ?? model,
        provider: "openai",
        isDemo: false,
        usage: {
          inputTokens: payload.usage?.prompt_tokens,
          outputTokens: payload.usage?.completion_tokens,
        },
      };
    },
  };
}
