"use client";

import { MercatorCoordinate } from "maplibre-gl";
import * as React from "react";
import { ArrowUp, Check, Compass, RotateCcw, Box, Maximize2, Minimize2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PersianNumberInput } from "@/components/ui/persian-number-input";
import { DEFAULT_CITY_ZOOM, DEFAULT_MAP_CENTER } from "@/config/map";
import {
  MapManager,
  defaultAllowedModelHosts,
  type Model3DConfig,
} from "@/lib/map3d";
import {
  DEFAULT_PLACEMENT,
  effectiveCoordinate,
  resolveAnchor,
  toModelBoundingBox,
  type AnchorType,
  type FrontAxis,
  type Placement,
  type UnitCorrection,
} from "@/lib/map3d/placement";
import { toPersianDigits } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ModelAsset } from "@/components/dashboard/model-upload";

/**
 * «تنظیم روی نقشه» — the placement editor.
 *
 * Every field maps 1:1 onto the placement contract, and the same object
 * is what `computePlacementMatrix` renders and what the API persists, so
 * what the uploader sees here is exactly what a visitor will get.
 *
 * The preview drives `MapManager.setModelPlacement`, which swaps the
 * wrapper matrix of the already-loaded model — moving a slider repaints
 * instantly instead of re-downloading the GLB. Calls are serialised
 * because the very first one still has to load the file.
 *
 * Without WebGL (or before a file/location exists) the controls stay
 * usable; only the preview is withheld.
 */

type Props = {
  asset: ModelAsset | null;
  latitude: number | null;
  longitude: number | null;
  value: Placement;
  onChange: (next: Placement) => void;
  confirmed: boolean;
  onConfirm: () => void;
};

const ANCHOR_OPTIONS: Array<{ value: AnchorType; label: string }> = [
  { value: "bbox-center", label: "مرکز جعبه" },
  { value: "origin", label: "مبدأ مدل" },
  { value: "manual", label: "دستی" },
];

const UNIT_OPTIONS: Array<{ value: UnitCorrection; label: string }> = [
  { value: "meter", label: "متر" },
  { value: "centimeter", label: "سانتی‌متر" },
  { value: "millimeter", label: "میلی‌متر" },
];

const FRONT_OPTIONS: Array<{ value: FrontAxis; label: string }> = [
  { value: "auto", label: "خودکار" },
  { value: "north", label: "شمال" },
  { value: "south", label: "جنوب" },
  { value: "east", label: "شرق" },
  { value: "west", label: "غرب" },
];

function short(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return "—";
  return toPersianDigits(value.toFixed(digits).replace(".", "٫"));
}

/* ------------------------------------------------------------------ */
/* Controls                                                            */
/* ------------------------------------------------------------------ */

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
      {hint ? <p className="text-[11px] leading-4 text-muted">{hint}</p> : null}
    </div>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (next: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="flex flex-wrap gap-1.5"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "flex min-h-11 items-center rounded-md border px-4 text-sm font-bold transition-colors",
            value === option.value
              ? "border-accent-600 bg-accent-600 text-white"
              : "border-border-soft bg-surface text-muted hover:border-accent-600/50 hover:text-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Preview                                                             */
/* ------------------------------------------------------------------ */

function PlacementPreview({
  asset,
  latitude,
  longitude,
  placement,
}: {
  asset: ModelAsset;
  latitude: number | null;
  longitude: number | null;
  placement: Placement;
}) {
  const wrapperRef = React.useRef<HTMLDivElement>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const managerRef = React.useRef<MapManager | null>(null);
  const queueRef = React.useRef<Promise<void>>(Promise.resolve());
  const [supported] = React.useState(() => MapManager.isSupported());
  const [ready, setReady] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [is3d, setIs3d] = React.useState(false);
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  React.useEffect(() => {
    function onFullscreenChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  // Zoom control and rotate/pitch drag so the three-d treatment is
  // actually usable — a pitched view without rotation reads flat.
  React.useEffect(() => {
    const manager = managerRef.current;
    if (!manager) return;
    manager.set3DMode(is3d);
  }, [is3d]);

  async function toggleFullscreen() {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => undefined);
    } else {
      await wrapper.requestFullscreen().catch(() => undefined);
    }
  }

  React.useEffect(() => {
    if (!supported || !containerRef.current || managerRef.current) return;

    const hasPoint =
      typeof latitude === "number" &&
      typeof longitude === "number" &&
      Number.isFinite(latitude) &&
      Number.isFinite(longitude);

    const manager = new MapManager({
      container: containerRef.current,
      center: hasPoint
        ? [longitude as number, latitude as number]
        : [DEFAULT_MAP_CENTER.lng, DEFAULT_MAP_CENTER.lat],
      zoom: DEFAULT_CITY_ZOOM,
      allowedModelHosts: defaultAllowedModelHosts(),
      onEvent: (event) => {
        if (event.type === "ready") setReady(true);
        if (event.type === "error") setFailed(true);
      },
    });
    manager.init();
    managerRef.current = manager;

    return () => {
      manager.destroy();
      managerRef.current = null;
      setReady(false);
      setFailed(false);
    };
    // Mount-only; coordinate and transform changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supported]);

  // Follow the property when its pin moves.
  const pointKey = `${latitude ?? "n"},${longitude ?? "n"}`;
  React.useEffect(() => {
    const manager = managerRef.current;
    if (!manager || latitude === null || longitude === null) return;
    manager.flyToCoordinate([longitude, latitude], DEFAULT_CITY_ZOOM);
  }, [pointKey, latitude, longitude]);

  // Serialise model updates: the first call loads the file, the rest
  // are in-place matrix swaps.
  React.useEffect(() => {
    if (!ready) return;
    if (latitude === null || longitude === null) return;

    const config: Model3DConfig = {
      id: "placement-preview",
      modelUrl: asset.url,
      longitude,
      latitude,
      placement,
      boundingBox: toModelBoundingBox(asset.boundingBox),
    };
    queueRef.current = queueRef.current.then(() =>
      managerRef.current?.setModelPlacement(config),
    );
  }, [ready, asset, latitude, longitude, placement]);

  if (!supported || failed) {
    return (
      <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-border-soft bg-primary-container px-4 text-center text-xs text-muted">
        پیش‌نمایش سه‌بعدی در این مرورگر در دسترس نیست؛ تنظیمات را وارد کنید و
        پس از ثبت آگهی، نتیجه را در صفحه ملک ببینید.
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      className={cn(
        "relative w-full overflow-hidden border border-border-soft",
        isFullscreen
          ? "fixed inset-0 z-50 rounded-none bg-black"
          : "rounded-lg bg-primary-container",
      )}
    >
      <div
        ref={containerRef}
        dir="ltr"
        className={cn(
          "w-full bg-primary-container",
          isFullscreen ? "h-full" : "h-72 sm:h-80",
        )}
        aria-label="پیش‌نمایش جای‌گذاری مدل سه‌بعدی"
      />

      {/* ۳بعدی + تمام‌صفحه — دقیق‌کار کردن با مدل روی محوطه راحت شود */}
      <div className="absolute left-2 top-2 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => setIs3d((v) => !v)}
          aria-pressed={is3d}
          title={is3d ? "نمای دوبعدی" : "نمای سه‌بعدی"}
          className={cn(
            "flex items-center gap-1.5 rounded-md border px-3.5 py-2.5 text-sm font-bold shadow-card backdrop-blur transition-colors",
            is3d
              ? "border-accent-600 bg-accent-600 text-white"
              : "border-border-soft bg-surface/95 text-foreground hover:bg-surface",
          )}
        >
          <Box className="size-3.5" aria-hidden="true" />
          {is3d ? "نمای دوبعدی" : "نمای سه‌بعدی"}
        </button>
        <button
          type="button"
          onClick={toggleFullscreen}
          title={isFullscreen ? "خروج از تمام‌صفحه" : "تمام‌صفحه"}
          className="flex items-center gap-1.5 rounded-md border border-border-soft bg-surface/95 px-3.5 py-2.5 text-sm font-bold text-foreground shadow-card backdrop-blur transition-colors hover:bg-surface"
        >
          {isFullscreen ? (
            <Minimize2 className="size-3.5" aria-hidden="true" />
          ) : (
            <Maximize2 className="size-3.5" aria-hidden="true" />
          )}
          {isFullscreen ? "خروج از تمام‌صفحه" : "تمام‌صفحه"}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Editor                                                              */
/* ------------------------------------------------------------------ */

export function PlacementEditor({
  asset,
  latitude,
  longitude,
  value,
  onChange,
  confirmed,
  onConfirm,
}: Props) {
  const hasPoint =
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude);

  const boundingBox = toModelBoundingBox(asset?.boundingBox ?? null);

  /** Patch part of the transform — the form treats this as "changed". */
  function patch(next: Partial<Placement>) {
    onChange({ ...value, ...next, transformVersion: value.transformVersion });
  }

  const resolvedAnchor = resolveAnchor(value, boundingBox);

  // Effective position on the globe (east/north offsets applied).
  const effective = hasPoint
    ? (() => {
        const mercator = MercatorCoordinate.fromLngLat(
          [longitude as number, latitude as number],
          0,
        );
        return effectiveCoordinate(
          { x: mercator.x, y: mercator.y, z: 0 },
          mercator.meterInMercatorCoordinateUnits(),
          value,
        );
      })()
    : null;

  const dimensions = boundingBox
    ? {
        width: boundingBox.max[0] - boundingBox.min[0],
        height: boundingBox.max[1] - boundingBox.min[1],
        depth: boundingBox.max[2] - boundingBox.min[2],
      }
    : null;

  function reset() {
    onChange({
      ...DEFAULT_PLACEMENT,
      anchorPoint: [0, 0, 0],
      transformVersion: value.transformVersion,
    });
  }

  return (
    <div className="space-y-4">
      {/* ---------------------------------------------------------- */}
      {/* Preview                                                     */}
      {/* ---------------------------------------------------------- */}
      {asset && hasPoint ? (
        <PlacementPreview
          asset={asset}
          latitude={latitude}
          longitude={longitude}
          placement={value}
        />
      ) : (
        <div className="flex h-40 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border-soft bg-primary-container px-4 text-center">
          <Box className="size-6 text-muted" aria-hidden="true" />
          <p className="text-xs font-bold text-foreground">
            {!asset
              ? "ابتدا فایل مدل سه‌بعدی را در مرحله قبل بارگذاری کنید"
              : "ابتدا موقعیت ملک را روی نقشه مشخص کنید"}
          </p>
        </div>
      )}

      {/* ---------------------------------------------------------- */}
      {/* Anchor + units                                              */}
      {/* ---------------------------------------------------------- */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="نقطه اتصال (نقاط محکم)"
          hint="نقطه‌ای از مدل که روی مختصات ملک قرار می‌گیرد."
        >
          <Segmented
            value={value.anchorType}
            options={ANCHOR_OPTIONS}
            onChange={(anchorType) =>
              patch({ anchorType, ...(anchorType !== "manual" ? {} : {}) })
            }
            ariaLabel="نقطه اتصال"
          />
          <p className="text-[11px] text-muted">
            انتخاب فعلی:{" "}
            <span dir="ltr" className="tabular-nums">
              {short(resolvedAnchor[0])} / {short(resolvedAnchor[1])} /{" "}
              {short(resolvedAnchor[2])}
            </span>{" "}
            متر
            {value.anchorType === "bbox-center" && boundingBox ? (
              <> (مرکز جعبه در X/Z و کف مدل در Y)</>
            ) : null}
          </p>
          {value.anchorType === "manual" ? (
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {(["X", "Y", "Z"] as const).map((axis, index) => (
                <div key={axis} className="space-y-1">
                  <span className="block text-center text-[10px] text-muted">
                    {axis}
                  </span>
                  <PersianNumberInput
                    value={value.anchorPoint[index]}
                    onCommit={(next) => {
                      const anchorPoint = [...value.anchorPoint] as [
                        number,
                        number,
                        number,
                      ];
                      anchorPoint[index] = next ?? value.anchorPoint[index];
                      patch({ anchorPoint });
                    }}
                    aria-label={`مختصات ${axis} نقطه اتصال`}
                  />
                </div>
              ))}
            </div>
          ) : null}
        </Field>

        <Field
          label="اصلاح واحد فایل"
          hint="واحدی که مدل با آن ساخته شده؛ فقط یک بار اعمال می‌شود."
        >
          <Segmented
            value={value.unitCorrection}
            options={UNIT_OPTIONS}
            onChange={(unitCorrection) => patch({ unitCorrection })}
            ariaLabel="اصلاح واحد فایل"
          />
          {dimensions ? (
            <p className="text-[11px] text-muted">
              ابعاد مدل:{" "}
              <span dir="ltr">
                {short(dimensions.width, 2)} × {short(dimensions.depth, 2)} ×{" "}
                {short(dimensions.height, 2)}
              </span>{" "}
              متر
            </p>
          ) : null}
        </Field>
      </div>

      {/* ---------------------------------------------------------- */}
      {/* Scale + heading                                             */}
      {/* ---------------------------------------------------------- */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="مقیاس"
          hint="۱ یعنی همان‌اندازه‌ای که مدل ساخته شده است."
        >
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0.1}
              max={10}
              step={0.1}
              value={Math.min(Math.max(value.scale, 0.1), 10)}
              onChange={(event) => patch({ scale: Number(event.target.value) })}
              className="h-2 flex-1 cursor-pointer accent-accent-600"
              aria-label="مقیاس (نوار لغزنده)"
            />
            <div className="w-24 shrink-0">
              <PersianNumberInput
                value={value.scale}
                onCommit={(scale) =>
                  patch({ scale: Math.max(scale ?? value.scale, 0.001) })
                }
                min={0.001}
                max={1000}
                aria-label="مقیاس"
              />
            </div>
          </div>
        </Field>

        <Field
          label="جهت‌گیری (سردبور)"
          hint="۰ یعنی جلوی مدل به سمت شمال؛ با افزایش زاویه، ساعت‌گرد می‌چرخد."
        >
          <div className="flex items-center gap-3">
            {/* Compass: rotate(heading) is clockwise, matching the contract. */}
            <div
              dir="ltr"
              className="relative size-16 shrink-0 rounded-full border-2 border-border-soft bg-surface"
              aria-hidden="true"
            >
              <span className="absolute left-1/2 top-0.5 -translate-x-1/2 text-[9px] font-bold text-muted">
                ش
              </span>
              <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 text-[9px] text-muted">
                ج
              </span>
              <div
                className="absolute inset-0 flex items-center justify-center transition-transform duration-150"
                style={{ transform: `rotate(${value.headingDegrees}deg)` }}
              >
                <ArrowUp className="size-11 text-accent-600" />
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <input
                type="range"
                min={0}
                max={359}
                step={1}
                value={((value.headingDegrees % 360) + 360) % 360}
                onChange={(event) =>
                  patch({ headingDegrees: Number(event.target.value) })
                }
                className="h-2 w-full cursor-pointer accent-accent-600"
                aria-label="جهت‌گیری (نوار لغزنده)"
              />
              <div className="flex items-center gap-2">
                <div className="w-24">
                  <PersianNumberInput
                    value={value.headingDegrees}
                    onCommit={(headingDegrees) =>
                      patch({
                        headingDegrees:
                          headingDegrees ?? value.headingDegrees,
                      })
                    }
                    min={0}
                    max={359}
                    aria-label="جهت‌گیری به درجه"
                  />
                </div>
                <span className="text-xs text-muted">درجه</span>
                <div className="ms-auto flex gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label="چرخش ۱۵ درجه به چپ"
                    onClick={() =>
                      patch({
                        headingDegrees:
                          (((value.headingDegrees - 15) % 360) + 360) % 360,
                      })
                    }
                  >
                    −۱۵°
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label="چرخش ۱۵ درجه به راست"
                    onClick={() =>
                      patch({
                        headingDegrees:
                          (((value.headingDegrees + 15) % 360) + 360) % 360,
                      })
                    }
                  >
                    +۱۵°
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </Field>
      </div>

      {/* ---------------------------------------------------------- */}
      {/* Front axis + offsets                                        */}
      {/* ---------------------------------------------------------- */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="محور جلو"
          hint="کدام محور مدل «جلو» است پیش از اعمال جهت‌گیری."
        >
          <Segmented
            value={value.frontAxis}
            options={FRONT_OPTIONS}
            onChange={(frontAxis) => patch({ frontAxis })}
            ariaLabel="محور جلو"
          />
        </Field>

        <Field
          label="ارتفاع از زمین"
          hint="فاصله کف مدل تا سطح زمین، به متر."
        >
          <div className="flex items-center gap-2">
            <div className="w-28">
              <PersianNumberInput
                value={value.elevationOffset}
                onCommit={(elevationOffset) =>
                  patch({
                    elevationOffset: elevationOffset ?? value.elevationOffset,
                  })
                }
                min={-1000}
                max={1000}
                aria-label="ارتفاع از زمین به متر"
              />
            </div>
            <span className="text-xs text-muted">متر</span>
          </div>
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="آفست شرقی"
          hint="جابه‌جایی شرقی/غربی ثابت که با چرخش ملک نمی‌چرخد."
        >
          <div className="flex items-center gap-2">
            <div className="w-28">
              <PersianNumberInput
                value={value.eastOffset}
                onCommit={(eastOffset) =>
                  patch({ eastOffset: eastOffset ?? value.eastOffset })
                }
                min={-10000}
                max={10000}
                aria-label="آفست شرقی به متر"
              />
            </div>
            <span className="text-xs text-muted">متر</span>
          </div>
        </Field>

        <Field
          label="آفست شمالی"
          hint="جابه‌جایی شمالی/جنوبی ثابت که با چرخش ملک نمی‌چرخد."
        >
          <div className="flex items-center gap-2">
            <div className="w-28">
              <PersianNumberInput
                value={value.northOffset}
                onCommit={(northOffset) =>
                  patch({ northOffset: northOffset ?? value.northOffset })
                }
                min={-10000}
                max={10000}
                aria-label="آفست شمالی به متر"
              />
            </div>
            <span className="text-xs text-muted">متر</span>
          </div>
        </Field>
      </div>

      {/* ---------------------------------------------------------- */}
      {/* Effective position                                          */}
      {/* ---------------------------------------------------------- */}
      <div className="rounded-lg border border-border-soft bg-primary-container p-3">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-foreground">
          <Compass className="size-3.5 text-accent-600" aria-hidden="true" />
          موقعیت مؤثر مدل
        </div>
        {effective ? (
          <dl className="mt-1.5 grid gap-x-4 gap-y-1 text-[11px] sm:grid-cols-2">
            <div className="flex justify-between gap-2">
              <dt className="text-muted">عرض جغرافیایی</dt>
              <dd dir="ltr" className="tabular-nums font-bold">
                {short(effective.lat, 6)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">طول جغرافیایی</dt>
              <dd dir="ltr" className="tabular-nums font-bold">
                {short(effective.lng, 6)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">ارتفاع از سطح دریا (مدل)</dt>
              <dd dir="ltr" className="tabular-nums font-bold">
                {short(value.elevationOffset, 2)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">جا‌به‌جایی (شرق/شمال)</dt>
              <dd dir="ltr" className="tabular-nums font-bold">
                {short(value.eastOffset, 1)} / {short(value.northOffset, 1)}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="mt-1 text-[11px] text-muted">
            برای دیدن موقعیت مؤثر، ابتدا نقطه ملک را روی نقشه انتخاب کنید.
          </p>
        )}
      </div>

      {/* ---------------------------------------------------------- */}
      {/* Reset + confirm                                             */}
      {/* ---------------------------------------------------------- */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="outline" onClick={reset}>
          <RotateCcw className="size-4" aria-hidden="true" />
          بازنشانی تنظیمات
        </Button>

        <Button
          type="button"
          variant={confirmed ? "outline" : "tonal"}
          onClick={onConfirm}
          disabled={!asset || !hasPoint}
          className={cn(confirmed && "border-success text-success")}
        >
          <Check className="size-4" aria-hidden="true" />
          {confirmed ? "جای‌گذاری تأیید شد" : "تأیید جای‌گذاری"}
        </Button>
      </div>

      {confirmed ? (
        <p className="text-[11px] text-success">
          با ثبت آگهی، این جای‌گذاری ذخیره و تأیید می‌شود. هر تغییر بعدی،
          تأیید را باطل می‌کند و باید دوباره تأیید کنید.
        </p>
      ) : asset && hasPoint ? (
        <p className="text-[11px] text-muted">
          پس از راضی‌بودن از جای‌گذاری، «تأیید جای‌گذاری» را بزنید تا آگهی
          به‌عنوان سه‌بعدی آماده ثبت شود.
        </p>
      ) : null}
    </div>
  );
}
