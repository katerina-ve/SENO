import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { knowledgeDocuments } from "@/lib/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
import { getActiveBrand } from "@/lib/brands/queries";
import { getStorage } from "@/lib/storage";

/*
  Файлы базы знаний недоступны публично (раздел 24 ТЗ): отдаём их только
  авторизованному пользователю и только в пределах активного бренда.
*/
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
  }

  const brand = await getActiveBrand();
  if (!brand) {
    return NextResponse.json({ error: "Бренд не выбран" }, { status: 400 });
  }

  const { id } = await params;

  try {
    const db = getDb();
    const rows = await db
      .select({
        fileUrl: knowledgeDocuments.fileUrl,
        fileName: knowledgeDocuments.fileName,
        mimeType: knowledgeDocuments.mimeType,
      })
      .from(knowledgeDocuments)
      .where(
        and(
          eq(knowledgeDocuments.id, id),
          eq(knowledgeDocuments.brandId, brand.id)
        )
      )
      .limit(1);

    const document = rows[0];
    if (!document?.fileUrl) {
      return NextResponse.json({ error: "Файл не найден" }, { status: 404 });
    }

    const data = await getStorage().get(document.fileUrl);
    const fileName = document.fileName ?? "document";

    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": document.mimeType || "application/octet-stream",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("База знаний: не удалось отдать файл:", error);
    return NextResponse.json(
      { error: "Не удалось получить файл" },
      { status: 500 }
    );
  }
}
