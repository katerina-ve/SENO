"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";

import type { Brand } from "@/lib/db/schema";
import { updateBrand, type BrandFormState } from "@/lib/brands/actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const initialState: BrandFormState = {};

const joinLines = (values: string[] | null | undefined) =>
  (values ?? []).join("\n");

export function BrandSettingsForm({
  brand,
  readOnly,
}: {
  brand: Brand;
  readOnly: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    updateBrand,
    initialState
  );

  useEffect(() => {
    if (state.success) toast.success("Настройки бренда сохранены");
    if (state.error) toast.error(state.error);
  }, [state]);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="id" value={brand.id} />

      <Card>
        <CardHeader>
          <CardTitle>Бренд</CardTitle>
          <CardDescription>
            Название, описание и позиционирование — основа каждого AI-запроса.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field label="Название" htmlFor={`name-${brand.slug}`}>
            <Input
              id={`name-${brand.slug}`}
              name="name"
              defaultValue={brand.name}
              disabled={readOnly}
              required
            />
          </Field>
          <Field label="Описание" htmlFor={`description-${brand.slug}`}>
            <Textarea
              id={`description-${brand.slug}`}
              name="description"
              rows={3}
              defaultValue={brand.description ?? ""}
              disabled={readOnly}
            />
          </Field>
          <Field
            label="Позиционирование"
            htmlFor={`positioning-${brand.slug}`}
            hint="Как бренд должен и не должен восприниматься."
          >
            <Textarea
              id={`positioning-${brand.slug}`}
              name="positioning"
              rows={3}
              defaultValue={brand.positioning ?? ""}
              disabled={readOnly}
            />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tone of voice</CardTitle>
          <CardDescription>
            Как бренд говорит, принципы текста, запрещённые и предпочтительные
            формулировки. Списки — по одному пункту на строку.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field label="Голос бренда" htmlFor={`voice-${brand.slug}`}>
            <Textarea
              id={`voice-${brand.slug}`}
              name="voice"
              rows={3}
              defaultValue={brand.toneOfVoice?.voice ?? ""}
              disabled={readOnly}
            />
          </Field>
          <Field label="Принципы текста" htmlFor={`principles-${brand.slug}`}>
            <Textarea
              id={`principles-${brand.slug}`}
              name="principles"
              rows={5}
              defaultValue={joinLines(brand.toneOfVoice?.principles)}
              disabled={readOnly}
            />
          </Field>
          <div className="grid gap-4 lg:grid-cols-2">
            <Field
              label="Запрещённые формулировки"
              htmlFor={`forbidden-${brand.slug}`}
            >
              <Textarea
                id={`forbidden-${brand.slug}`}
                name="forbiddenPhrases"
                rows={7}
                defaultValue={joinLines(brand.forbiddenPhrases)}
                disabled={readOnly}
              />
            </Field>
            <Field
              label="Предпочтительные формулировки"
              htmlFor={`preferred-${brand.slug}`}
            >
              <Textarea
                id={`preferred-${brand.slug}`}
                name="preferredPhrases"
                rows={7}
                defaultValue={joinLines(brand.preferredPhrases)}
                disabled={readOnly}
              />
            </Field>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Целевая аудитория</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field
            label="Описание аудитории"
            htmlFor={`audience-${brand.slug}`}
          >
            <Textarea
              id={`audience-${brand.slug}`}
              name="audienceDescription"
              rows={3}
              defaultValue={brand.targetAudience?.description ?? ""}
              disabled={readOnly}
            />
          </Field>
          <div className="grid gap-4 lg:grid-cols-2">
            <Field label="Потребности" htmlFor={`needs-${brand.slug}`}>
              <Textarea
                id={`needs-${brand.slug}`}
                name="audienceNeeds"
                rows={6}
                defaultValue={joinLines(brand.targetAudience?.needs)}
                disabled={readOnly}
              />
            </Field>
            <Field label="Страхи" htmlFor={`fears-${brand.slug}`}>
              <Textarea
                id={`fears-${brand.slug}`}
                name="audienceFears"
                rows={6}
                defaultValue={joinLines(brand.targetAudience?.fears)}
                disabled={readOnly}
              />
            </Field>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Услуги и визуальный стиль</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field
            label="Услуги"
            htmlFor={`services-${brand.slug}`}
            hint="По одной услуге на строку."
          >
            <Textarea
              id={`services-${brand.slug}`}
              name="services"
              rows={8}
              defaultValue={joinLines(brand.services)}
              disabled={readOnly}
            />
          </Field>
          <Field
            label="Визуальный стиль"
            htmlFor={`visual-${brand.slug}`}
          >
            <Textarea
              id={`visual-${brand.slug}`}
              name="visualStyle"
              rows={3}
              defaultValue={brand.visualStyle?.description ?? ""}
              disabled={readOnly}
            />
          </Field>
        </CardContent>
      </Card>

      {!readOnly ? (
        <div className="flex justify-end">
          <Button type="submit" disabled={pending}>
            {pending ? "Сохраняем…" : "Сохранить настройки"}
          </Button>
        </div>
      ) : null}
    </form>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
