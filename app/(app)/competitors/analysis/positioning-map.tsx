import type { PositioningMap as PositioningMapData } from "@/shared/analysis";

/*
  Карта позиционирования (пункт 14 раздела 5.3 ТЗ).
  Спокойная схема без ярких цветов: конкуренты — серо-зелёные точки,
  Vetiver — заметная, но не кричащая отметка.
*/
export function PositioningMap({ map }: { map: PositioningMapData }) {
  if (map.points.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Модель не построила карту позиционирования — вероятно, данных было
        недостаточно.
      </p>
    );
  }

  /*
    Координаты -1…1 переводим в проценты, но не вплотную к краям:
    поле построения сжато до 12–88 %, иначе подписи точек налезают
    на подписи полюсов осей.
  */
  const toPercent = (value: number) => `${12 + ((value + 1) / 2) * 76}%`;

  return (
    <div className="space-y-3">
      <div className="relative aspect-square w-full max-w-xl overflow-hidden rounded-xl border bg-card/60 p-2">
        {/* Оси */}
        <div className="absolute inset-x-2 top-1/2 h-px bg-border" aria-hidden />
        <div className="absolute inset-y-2 left-1/2 w-px bg-border" aria-hidden />

        {/* Подписи полюсов */}
        <span className="absolute top-1/2 left-1 max-w-[4.5rem] -translate-y-1/2 bg-card/80 text-[0.65rem] text-muted-foreground">
          {map.xAxis.low}
        </span>
        <span className="absolute top-1/2 right-1 max-w-[4.5rem] -translate-y-1/2 bg-card/80 text-right text-[0.65rem] text-muted-foreground">
          {map.xAxis.high}
        </span>
        <span className="absolute top-2 left-1/2 -translate-x-1/2 text-[0.65rem] text-muted-foreground">
          {map.yAxis.high}
        </span>
        <span className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[0.65rem] text-muted-foreground">
          {map.yAxis.low}
        </span>

        {map.points.map((point, index) => (
          <div
            key={`${point.competitorId ?? "vetiver"}-${index}`}
            className="absolute flex -translate-x-1/2 translate-y-1/2 flex-col items-center gap-1"
            style={{ left: toPercent(point.x), bottom: toPercent(point.y) }}
          >
            <span
              className={
                point.isVetiver
                  ? "size-3 rounded-full bg-primary ring-4 ring-primary/20"
                  : "size-2.5 rounded-full bg-muted-foreground/60"
              }
              aria-hidden
            />
            <span
              className={
                point.isVetiver
                  ? "max-w-[7rem] text-center text-[0.7rem] font-medium text-foreground"
                  : "max-w-[7rem] text-center text-[0.7rem] text-muted-foreground"
              }
              title={point.note}
            >
              {point.name}
            </span>
          </div>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        Ось X: {map.xAxis.label || "не указана"} · Ось Y:{" "}
        {map.yAxis.label || "не указана"}
      </p>
    </div>
  );
}
