"use client";

import { useTransition } from "react";
import { Leaf, Sofa } from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { setActiveBrand } from "@/lib/brands/actions";

type BrandOption = {
  slug: string;
  name: string;
};

export function BrandSwitcher({
  brands,
  activeSlug,
}: {
  brands: BrandOption[];
  activeSlug: string | null;
}) {
  const [isPending, startTransition] = useTransition();

  if (brands.length === 0) return null;

  return (
    <Select
      value={activeSlug ?? undefined}
      onValueChange={(slug) => startTransition(() => setActiveBrand(slug))}
      disabled={isPending}
    >
      <SelectTrigger
        size="sm"
        className="w-full min-w-0 bg-card sm:w-[210px]"
        aria-label="Активный бренд"
      >
        <SelectValue placeholder="Выберите бренд" />
      </SelectTrigger>
      <SelectContent>
        {brands.map((brand) => (
          <SelectItem key={brand.slug} value={brand.slug}>
            {brand.slug === "landscape" ? (
              <Leaf className="size-4" aria-hidden />
            ) : (
              <Sofa className="size-4" aria-hidden />
            )}
            {brand.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
