import type { Metadata } from "next";
import { TriangleAlert } from "lucide-react";
import { asc } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { users, type User } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth/session";
import { getBrands } from "@/lib/brands/queries";
import { PageHeader } from "@/components/vetiver/page-header";
import { Card, CardContent } from "@/components/ui/card";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { BrandSettingsForm } from "./brand-settings-form";
import { UsersPanel } from "./users-panel";

export const metadata: Metadata = { title: "Настройки" };

async function loadUsers(): Promise<User[] | null> {
  try {
    const db = getDb();
    return await db.select().from(users).orderBy(asc(users.createdAt));
  } catch (error) {
    console.error("Настройки: не удалось загрузить пользователей:", error);
    return null;
  }
}

export default async function SettingsPage() {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const brands = await getBrands();
  const allUsers = isAdmin ? await loadUsers() : null;

  return (
    <>
      <PageHeader
        title="Настройки"
        description="Позиционирование, tone of voice, формулировки и аудитория каждого бренда — эти данные подставляются в каждый AI-запрос. Управление пользователями доступно администратору."
      />

      {!isAdmin ? (
        <Card className="border-warning/40 bg-warning/5">
          <CardContent className="flex items-start gap-3">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warning" />
            <p className="text-sm text-muted-foreground">
              Ваша роль позволяет просматривать настройки, но изменять их может
              только администратор.
            </p>
          </CardContent>
        </Card>
      ) : null}

      {brands.length === 0 ? (
        <Card className="border-warning/40 bg-warning/5">
          <CardContent className="flex items-start gap-3">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warning" />
            <div className="space-y-1 text-sm">
              <p className="font-medium">Бренды не найдены</p>
              <p className="text-muted-foreground">
                База данных недоступна или не наполнена. Выполните{" "}
                <code>npm run db:migrate</code> и <code>npm run db:seed</code> —
                появятся Vetiver Landscape и Vetiver Interior.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Tabs defaultValue={brands[0].slug}>
          <TabsList>
            {brands.map((brand) => (
              <TabsTrigger key={brand.slug} value={brand.slug}>
                {brand.name}
              </TabsTrigger>
            ))}
            {isAdmin ? (
              <TabsTrigger value="users">Пользователи</TabsTrigger>
            ) : null}
          </TabsList>

          {brands.map((brand) => (
            <TabsContent key={brand.slug} value={brand.slug} className="mt-4">
              <BrandSettingsForm brand={brand} readOnly={!isAdmin} />
            </TabsContent>
          ))}

          {isAdmin ? (
            <TabsContent value="users" className="mt-4">
              <UsersPanel users={allUsers} currentUserId={user.id} />
            </TabsContent>
          ) : null}
        </Tabs>
      )}
    </>
  );
}
