import Link from "next/link";
import {
  CalendarDays,
  CheckCircle2,
  Lightbulb,
  LineChart,
  PenLine,
  Target,
  TriangleAlert,
} from "lucide-react";
import { and, eq, sql } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { contentItems } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth/session";
import { getActiveBrand } from "@/lib/brands/queries";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/vetiver/page-header";

type DashboardData = {
  todayCount: number;
  reviewCount: number;
  ideaCount: number;
  scheduledCount: number;
};

async function loadDashboard(brandId: string): Promise<DashboardData | null> {
  try {
    const db = getDb();
    const [row] = await db
      .select({
        todayCount: sql<number>`count(*) filter (where ${contentItems.publicationDate}::date = current_date)`,
        reviewCount: sql<number>`count(*) filter (where ${contentItems.status} = 'review')`,
        ideaCount: sql<number>`count(*) filter (where ${contentItems.status} = 'idea')`,
        scheduledCount: sql<number>`count(*) filter (where ${contentItems.status} = 'scheduled')`,
      })
      .from(contentItems)
      .where(and(eq(contentItems.brandId, brandId)));
    return {
      todayCount: Number(row?.todayCount ?? 0),
      reviewCount: Number(row?.reviewCount ?? 0),
      ideaCount: Number(row?.ideaCount ?? 0),
      scheduledCount: Number(row?.scheduledCount ?? 0),
    };
  } catch (error) {
    console.error("Dashboard: не удалось загрузить данные:", error);
    return null;
  }
}

export default async function DashboardPage() {
  const user = await requireUser();
  const brand = await getActiveBrand();
  const data = brand ? await loadDashboard(brand.id) : null;

  return (
    <>
      <PageHeader
        title={`Здравствуйте, ${user.name.split(" ")[0]}`}
        description={
          brand
            ? `Активный бренд: ${brand.name}. Здесь собирается контент на сегодня, дедлайны и задачи на согласование.`
            : "Здесь собирается контент на сегодня, дедлайны и задачи на согласование."
        }
        actions={
          <Button asChild>
            <Link href="/create">
              <PenLine />
              Создать контент
            </Link>
          </Button>
        }
      />

      {!brand ? (
        <Card className="border-warning/40 bg-warning/5">
          <CardContent className="flex items-start gap-3">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warning" />
            <div className="space-y-1 text-sm">
              <p className="font-medium">База данных недоступна или пуста</p>
              <p className="text-muted-foreground">
                Проверьте, что PostgreSQL запущен и DATABASE_URL настроен в
                .env, затем выполните <code>npm run db:migrate</code> и{" "}
                <code>npm run db:seed</code>. Инструкция — в README.md.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={<CalendarDays className="size-4" />}
          title="Контент на сегодня"
          value={data?.todayCount}
          empty="На сегодня публикаций не запланировано"
        />
        <StatCard
          icon={<CheckCircle2 className="size-4" />}
          title="На согласовании"
          value={data?.reviewCount}
          empty="Задач на согласование нет"
        />
        <StatCard
          icon={<Lightbulb className="size-4" />}
          title="Новые идеи"
          value={data?.ideaCount}
          empty="Идей пока нет"
        />
        <StatCard
          icon={<CalendarDays className="size-4" />}
          title="Запланировано"
          value={data?.scheduledCount}
          empty="Запланированных публикаций нет"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="size-4 text-muted-foreground" />
              Активная контент-цель
            </CardTitle>
            <CardDescription>
              Цель задаётся в контент-стратегии и определяет приоритеты плана.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Стратегия ещё не создана. Раздел «Стратегия» станет доступен на
              этапе 4 — после базы знаний и анализа конкурентов.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <LineChart className="size-4 text-muted-foreground" />
              Краткая аналитика
            </CardTitle>
            <CardDescription>
              Сохранения, репосты, переходы и заявки — не только лайки.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Данных пока нет. Внесение статистики появится на этапе 7
              «Аналитика».
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function StatCard({
  icon,
  title,
  value,
  empty,
}: {
  icon: React.ReactNode;
  title: string;
  value: number | undefined;
  empty: string;
}) {
  return (
    <Card className="gap-3 py-5">
      <CardHeader className="gap-0.5">
        <CardDescription className="flex items-center gap-2 text-xs">
          {icon}
          {title}
        </CardDescription>
        <CardTitle className="text-3xl font-semibold tabular-nums">
          {value ?? "—"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-xs text-muted-foreground">
          {value === undefined ? "Нет подключения к базе данных" : value === 0 ? empty : " "}
        </p>
      </CardContent>
    </Card>
  );
}
