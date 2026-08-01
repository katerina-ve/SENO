import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth/session";
import {
  CSV_TEMPLATE_EXAMPLE,
  CSV_TEMPLATE_HEADER,
} from "@/lib/competitors/template";

/** Шаблон CSV для массового ввода публикаций конкурентов. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
  }

  // BOM — чтобы Excel открыл кириллицу в UTF-8 без искажений
  const body = `﻿${CSV_TEMPLATE_HEADER}\n${CSV_TEMPLATE_EXAMPLE}\n`;

  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition":
        "attachment; filename*=UTF-8''vetiver-publikacii-shablon.csv",
      "Cache-Control": "no-store",
    },
  });
}
