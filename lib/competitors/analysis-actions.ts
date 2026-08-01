"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb } from "@/lib/db";
import { competitorAnalyses, competitorPosts, competitors } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth/session";
import { getActiveBrand } from "@/lib/brands/queries";
import {
  AiNotConfiguredError,
  AiResponseError,
  getProvider,
} from "@/lib/ai/provider";
import { buildSystemPrompt, buildUserPrompt, logGeneration } from "@/lib/ai/pipeline";
import {
  COMPETITOR_ANALYSIS_FORMAT,
  COMPETITOR_ANALYSIS_SYSTEM,
} from "@/lib/ai/prompts/competitor-analysis";
import type { CompetitorAnalysisReport } from "@/shared/analysis";
import {
  buildDemoReport,
  normalizeReport,
  prepareCompetitorData,
} from "./analysis";

export type AnalysisState = {
  error?: string;
  success?: boolean;
  analysisId?: string;
  warnings?: string[];
};

async function requireEditor() {
  const user = await requireUser();
  if (user.role === "maker") {
    return {
      user: null,
      error: "Запускать анализ могут администратор и SMM-специалист.",
    };
  }
  return { user, error: null };
}

/**
 * Запуск AI-анализа конкурентов (сценарий Б, разделы 5.2–5.3 ТЗ).
 * Выполняется одним запросом к модели: так дешевле и быстрее, чем по конкуренту
 * отдельно. Объёмы ограничены в prepareCompetitorData.
 */
export async function runAnalysis(
  _prev: AnalysisState,
  formData: FormData
): Promise<AnalysisState> {
  const { user, error: roleError } = await requireEditor();
  if (!user) return { error: roleError! };

  const brand = await getActiveBrand();
  if (!brand) return { error: "Бренд не выбран или база данных недоступна." };

  const userConstraints = String(formData.get("constraints") ?? "").trim();

  let analysisId: string | undefined;

  try {
    const db = getDb();

    const competitorRows = await db
      .select()
      .from(competitors)
      .where(eq(competitors.brandId, brand.id));

    if (competitorRows.length === 0) {
      return {
        error:
          "Сначала добавьте конкурентов и загрузите их публикации — анализировать пока нечего.",
      };
    }

    const postRows = await db
      .select()
      .from(competitorPosts)
      .innerJoin(competitors, eq(competitorPosts.competitorId, competitors.id))
      .where(eq(competitors.brandId, brand.id));

    if (postRows.length === 0) {
      return {
        error:
          "У конкурентов нет ни одной публикации. Загрузите данные вручную или импортом CSV — без них анализ невозможен.",
      };
    }

    const prepared = prepareCompetitorData(
      competitorRows.map((competitor) => ({
        id: competitor.id,
        name: competitor.name,
        username: competitor.username,
        description: competitor.description,
        category: competitor.category,
        posts: postRows
          .filter((row) => row.competitor_posts.competitorId === competitor.id)
          .map((row) => row.competitor_posts),
      }))
    );

    const provider = await getProvider();

    // Запись создаётся до вызова модели: если процесс упадёт, запуск не потеряется
    const [created] = await db
      .insert(competitorAnalyses)
      .values({
        brandId: brand.id,
        status: "running",
        provider: provider.name,
        model: provider.model,
        competitorIds: prepared.competitorIds,
        competitorCount: competitorRows.length,
        postCount: prepared.postCount,
        isDemo: provider.isDemo,
        createdBy: user.id,
      })
      .returning({ id: competitorAnalyses.id });
    analysisId = created.id;

    const systemPrompt = buildSystemPrompt(COMPETITOR_ANALYSIS_SYSTEM);
    const userPrompt = await buildUserPrompt(brand, {
      goal: `Проанализировать ${competitorRows.length} конкурентов Vetiver и подготовить отчёт по разделам 5.2–5.3 технического задания: карточки, сильные и слабые стороны, топ публикаций, успешные хуки, повторяющиеся темы, пробелы, возможности, идеи для адаптации, антирекомендации, сравнительная таблица, карта позиционирования и рекомендованная контент-ниша.`,
      knowledgeQuery: `${brand.name} услуги позиционирование аудитория`,
      knowledgeLimit: 8,
      taskData: prepared.taskData,
      userConstraints: userConstraints || undefined,
      responseFormat: COMPETITOR_ANALYSIS_FORMAT,
    });

    const result = await provider.generateJson<CompetitorAnalysisReport>({
      purpose: "competitor-analysis",
      systemPrompt,
      userPrompt,
      // Запас: у актуальных моделей лимит покрывает и размышления, и текст
      maxTokens: 32000,
      demoData: () =>
        buildDemoReport(
          competitorRows.map((c) => ({ id: c.id, name: c.name }))
        ),
    });

    const report = normalizeReport(
      result.data,
      competitorRows.map((c) => ({ id: c.id, name: c.name }))
    );

    await db
      .update(competitorAnalyses)
      .set({
        status: "ready",
        report,
        model: result.model,
        dataSufficiency: report.dataSufficiency.verdict,
        updatedAt: new Date(),
      })
      .where(eq(competitorAnalyses.id, created.id));

    // Отметка о дате последнего анализа в карточках конкурентов
    await db
      .update(competitors)
      .set({ lastAnalysisDate: new Date() })
      .where(eq(competitors.brandId, brand.id));

    await logGeneration({
      userId: user.id,
      purpose: "competitor-analysis",
      model: `${result.provider}/${result.model}`,
      inputSummary: `Бренд ${brand.name}; конкурентов ${competitorRows.length}; публикаций ${prepared.postCount}; токены вход/выход: ${result.usage?.inputTokens ?? "—"}/${result.usage?.outputTokens ?? "—"}`,
    });

    revalidatePath("/competitors/analysis");
    revalidatePath("/competitors");

    return {
      success: true,
      analysisId: created.id,
      warnings: prepared.truncationNotes,
    };
  } catch (error) {
    console.error("Конкуренты: ошибка анализа:", error);

    const message =
      error instanceof AiNotConfiguredError || error instanceof AiResponseError
        ? error.message
        : "Не удалось выполнить анализ. Проверьте подключение и настройки AI-провайдера, затем попробуйте ещё раз.";

    if (analysisId) {
      try {
        const db = getDb();
        await db
          .update(competitorAnalyses)
          .set({ status: "error", errorMessage: message, updatedAt: new Date() })
          .where(eq(competitorAnalyses.id, analysisId));
      } catch (updateError) {
        console.error("Не удалось записать ошибку анализа:", updateError);
      }
      revalidatePath("/competitors/analysis");
    }

    return { error: message };
  }
}

/** Сохранение отредактированных выводов (шаг 6 сценария 1 раздела 20 ТЗ). */
export async function saveEditedReport(
  _prev: AnalysisState,
  formData: FormData
): Promise<AnalysisState> {
  const { user, error: roleError } = await requireEditor();
  if (!user) return { error: roleError! };

  const brand = await getActiveBrand();
  if (!brand) return { error: "Бренд не выбран или база данных недоступна." };

  const id = String(formData.get("analysisId") ?? "");
  if (!z.string().uuid().safeParse(id).success) {
    return { error: "Отчёт не найден." };
  }

  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(competitorAnalyses)
      .where(
        and(
          eq(competitorAnalyses.id, id),
          eq(competitorAnalyses.brandId, brand.id)
        )
      )
      .limit(1);
    const analysis = rows[0];
    if (!analysis) return { error: "Отчёт не найден." };

    const base: CompetitorAnalysisReport | null =
      analysis.editedReport ?? analysis.report;
    if (!base) return { error: "В отчёте нет данных для редактирования." };

    const lines = (value: FormDataEntryValue | null): string[] =>
      String(value ?? "")
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);

    const edited: CompetitorAnalysisReport = {
      ...base,
      dataSufficiency: {
        verdict: String(formData.get("verdict") ?? base.dataSufficiency.verdict),
        missing: base.dataSufficiency.missing,
      },
      contentGaps: lines(formData.get("contentGaps")),
      opportunities: lines(formData.get("opportunities")),
      antiRecommendations: lines(formData.get("antiRecommendations")),
      recommendedNiche: {
        ...base.recommendedNiche,
        statement: String(
          formData.get("nicheStatement") ?? base.recommendedNiche.statement
        ),
        reasoning: String(
          formData.get("nicheReasoning") ?? base.recommendedNiche.reasoning
        ),
      },
    };

    await db
      .update(competitorAnalyses)
      .set({ editedReport: edited, updatedAt: new Date() })
      .where(eq(competitorAnalyses.id, id));
  } catch (error) {
    console.error("Конкуренты: не удалось сохранить правки отчёта:", error);
    return { error: "Не удалось сохранить правки: база данных недоступна." };
  }

  revalidatePath("/competitors/analysis");
  return { success: true };
}

/**
 * Подтверждение выводов. Подтверждённый отчёт станет источником для стратегии
 * (этап 4) — до подтверждения выводы считаются черновыми.
 */
export async function confirmAnalysis(id: string): Promise<AnalysisState> {
  const { user, error: roleError } = await requireEditor();
  if (!user) return { error: roleError! };

  const brand = await getActiveBrand();
  if (!brand) return { error: "Бренд не выбран или база данных недоступна." };

  try {
    const db = getDb();
    const result = await db
      .update(competitorAnalyses)
      .set({ confirmedAt: new Date(), confirmedBy: user.id })
      .where(
        and(
          eq(competitorAnalyses.id, id),
          eq(competitorAnalyses.brandId, brand.id),
          eq(competitorAnalyses.status, "ready")
        )
      )
      .returning({ id: competitorAnalyses.id });
    if (result.length === 0) {
      return { error: "Отчёт не найден или ещё не готов." };
    }
  } catch (error) {
    console.error("Конкуренты: не удалось подтвердить отчёт:", error);
    return { error: "Не удалось подтвердить выводы: база данных недоступна." };
  }

  revalidatePath("/competitors/analysis");
  return { success: true };
}
