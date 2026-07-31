import type { Metadata } from "next";
import { Clapperboard, GalleryHorizontalEnd, MessageCircle, PenLine } from "lucide-react";

import { requireUser } from "@/lib/auth/session";
import { PageHeader } from "@/components/vetiver/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = { title: "Создание контента" };

const GENERATORS = [
  {
    icon: GalleryHorizontalEnd,
    title: "Карусель",
    description:
      "3 концепции, 5 вариантов обложки, структура 5–10 слайдов, промты для визуалов, подпись, CTA и Stories-анонс.",
  },
  {
    icon: Clapperboard,
    title: "Reels",
    description:
      "Хук первых секунд, покадровый сценарий с таймингом, shot list, указания по съёмке и монтажу, обложка и промты.",
  },
  {
    icon: MessageCircle,
    title: "Stories",
    description:
      "Цепочки из 3–10 Stories: вступление, развитие, вовлечение, экспертный блок и CTA.",
  },
  {
    icon: PenLine,
    title: "Пост",
    description:
      "Текст в 4 тонах: основной, короткий, экспертный и эмоциональный — выбирайте подходящий.",
  },
];

export default async function CreatePage() {
  await requireUser();
  return (
    <>
      <PageHeader
        title="Создание контента"
        description="Пошаговый флоу: тема → концепции → готовый материал с текстами, промтами и CTA. Каждый материал получает отметку источника."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {GENERATORS.map((generator) => (
          <Card key={generator.title} className="gap-3">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <generator.icon className="size-4 text-muted-foreground" />
                {generator.title}
              </CardTitle>
              <CardDescription>{generator.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <Badge variant="secondary">Появится на этапе 5 «Генераторы»</Badge>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
