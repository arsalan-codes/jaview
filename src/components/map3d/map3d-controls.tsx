"use client";

import {
  Building2,
  Compass,
  LocateFixed,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
} from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Map control system (spec §14).
 *
 * Presentational only — every button reports through a callback, so the
 * same controls can be reused by any host component. Keyboards work
 * out of the box (native buttons) and every action has an accessible
 * name; stateful toggles expose `aria-pressed`.
 */

export type Map3DControlsProps = {
  is3D: boolean;
  buildingsVisible: boolean;
  buildingsAvailable: boolean;
  terrainAvailable: boolean;
  terrainActive: boolean;
  isFullscreen: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onLocate: () => void;
  onResetBearing: () => void;
  onResetView: () => void;
  onToggle3D: () => void;
  onToggleBuildings: () => void;
  onToggleTerrain: () => void;
  onToggleFullscreen: () => void;
  className?: string;
};

function ControlButton({
  label,
  onClick,
  active,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      className={cn(
        "flex size-11 shrink-0 items-center justify-center rounded-xl transition-colors",
        "text-white/85 hover:bg-white/15 hover:text-white",
        active && "bg-accent-600 text-white hover:bg-accent-700",
        disabled && "cursor-not-allowed opacity-40 hover:bg-transparent",
      )}
    >
      {children}
    </button>
  );
}

export function Map3DControls({
  is3D,
  buildingsVisible,
  buildingsAvailable,
  terrainAvailable,
  terrainActive,
  isFullscreen,
  onZoomIn,
  onZoomOut,
  onLocate,
  onResetBearing,
  onResetView,
  onToggle3D,
  onToggleBuildings,
  onToggleTerrain,
  onToggleFullscreen,
  className,
}: Map3DControlsProps) {
  return (
    <div
      dir="ltr"
      className={cn(
        "glass-dark pointer-events-auto flex flex-row gap-1 rounded-2xl p-1.5 lg:flex-col",
        className,
      )}
      role="toolbar"
      aria-label="کنترل‌های نقشه"
      aria-orientation="vertical"
    >
      <ControlButton label="بزرگ‌نمایی" onClick={onZoomIn}>
        <Plus className="size-4.5" aria-hidden="true" />
      </ControlButton>
      <ControlButton label="کوچک‌نمایی" onClick={onZoomOut}>
        <Minus className="size-4.5" aria-hidden="true" />
      </ControlButton>
      <ControlButton label="بازگرداندن چرخش به شمال" onClick={onResetBearing}>
        <Compass className="size-4.5" aria-hidden="true" />
      </ControlButton>
      <ControlButton label="موقعیت من" onClick={onLocate}>
        <LocateFixed className="size-4.5" aria-hidden="true" />
      </ControlButton>
      <ControlButton label="نمای اولیه" onClick={onResetView}>
        <RotateCcw className="size-4.5" aria-hidden="true" />
      </ControlButton>
      <div
        className="mx-0.5 hidden w-px self-stretch bg-white/10 lg:my-0.5 lg:block lg:h-px lg:w-auto"
        aria-hidden="true"
      />
      <ControlButton
        label={is3D ? "نمای دوبعدی" : "نمای سه‌بعدی"}
        onClick={onToggle3D}
        active={is3D}
      >
        <span className="text-[11px] font-extrabold">
          {is3D ? "3D" : "2D"}
        </span>
      </ControlButton>
      <ControlButton
        label={
          buildingsVisible ? "پنهان‌کردن ساختمان‌ها" : "نمایش ساختمان‌ها"
        }
        onClick={onToggleBuildings}
        active={buildingsVisible}
        disabled={!buildingsAvailable}
      >
        <Building2 className="size-4.5" aria-hidden="true" />
      </ControlButton>
      {terrainAvailable ? (
        <ControlButton
          label="نمایش ناهمواری زمین"
          onClick={onToggleTerrain}
          active={terrainActive}
        >
          <span className="text-[11px] font-extrabold">⛰</span>
        </ControlButton>
      ) : null}
      <ControlButton
        label={isFullscreen ? "خروج از تمام‌صفحه" : "تمام‌صفحه"}
        onClick={onToggleFullscreen}
      >
        {isFullscreen ? (
          <Minimize2 className="size-4.5" aria-hidden="true" />
        ) : (
          <Maximize2 className="size-4.5" aria-hidden="true" />
        )}
      </ControlButton>
    </div>
  );
}
