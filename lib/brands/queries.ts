import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { brands, type Brand } from "@/lib/db/schema";
import { ACTIVE_BRAND_COOKIE, BRAND_SLUGS } from "@/shared/constants";

/** Все бренды (Landscape первым); при недоступной БД — пустой список. */
export const getBrands = cache(async (): Promise<Brand[]> => {
  try {
    const db = getDb();
    const all = await db.select().from(brands);
    const order = (slug: string) => {
      const index = (BRAND_SLUGS as readonly string[]).indexOf(slug);
      return index === -1 ? BRAND_SLUGS.length : index;
    };
    return all.sort(
      (a, b) => order(a.slug) - order(b.slug) || a.slug.localeCompare(b.slug)
    );
  } catch (error) {
    console.error("Не удалось загрузить бренды:", error);
    return [];
  }
});

/** Активный бренд из cookie; по умолчанию — первый (Vetiver Landscape). */
export const getActiveBrand = cache(async (): Promise<Brand | null> => {
  const all = await getBrands();
  if (all.length === 0) return null;
  const cookieStore = await cookies();
  const slug = cookieStore.get(ACTIVE_BRAND_COOKIE)?.value;
  return (
    all.find((b) => b.slug === slug) ??
    all.find((b) => b.slug === "landscape") ??
    all[0]
  );
});
