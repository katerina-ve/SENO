import "server-only";

import {
  AiNotConfiguredError,
  type AiProvider,
  type GenerateJsonInput,
  type GenerateJsonResult,
} from "../provider";

/*
  Демонстрационный провайдер: включается только явным AI_PROVIDER=demo.
  Не обращается к моделям и ничего не придумывает про Vetiver — возвращает
  заглушку, которую передал вызывающий код, а интерфейс помечает результат
  как демонстрационный (правила 13–14 раздела 27 ТЗ).
*/
export const demoProvider: AiProvider = {
  name: "demo",
  model: "demo",
  isDemo: true,

  async generateJson<T>(
    input: GenerateJsonInput
  ): Promise<GenerateJsonResult<T>> {
    if (!input.demoData) {
      throw new AiNotConfiguredError(
        "Для этой операции нет демонстрационных данных. Укажите ANTHROPIC_API_KEY, чтобы получить настоящий результат."
      );
    }
    return {
      data: input.demoData() as T,
      model: "demo",
      provider: "demo",
      isDemo: true,
    };
  },
};
