"use client";

import * as React from "react";
import { CalendarClock, Percent, Ruler } from "lucide-react";

import { PersianNumberInput } from "@/components/ui/persian-number-input";
import { Label } from "@/components/ui/label";
import {
  calculateCommission,
  calculateInstallment,
  calculatePricePerMeter,
  VAT_RATE_PERCENT,
} from "@/lib/calculators";
import { formatNumber, formatPrice, toPersianDigits } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * «ابزارهای محاسبه» — the three calculators agents and buyers use
 * before every deal: the brokerage commission (with VAT), the price
 * per square metre, and the monthly instalment of a financed purchase.
 *
 * Everything is computed in the browser from the user's own numbers
 * (`src/lib/calculators.ts`), so no figure ever has to be trusted
 * from the server, and the defaults are editable rather than implied
 * by a hard-coded tariff.
 */

type TabKey = "commission" | "perMeter" | "installment";

const TABS: Array<{
  key: TabKey;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
}> = [
  {
    key: "commission",
    label: "کمیسیون",
    Icon: Percent,
    title: "محاسبه‌گر کمیسیون",
    subtitle: "کمیسیون + مالیات بر ارزش افزوده",
  },
  {
    key: "perMeter",
    label: "متر مربع",
    Icon: Ruler,
    title: "محاسبه‌گر قیمت هر متر",
    subtitle: "ارزش هر متر مربع از قیمت کل",
  },
  {
    key: "installment",
    label: "اقساط",
    Icon: CalendarClock,
    title: "محاسبه‌گر اقساط",
    subtitle: "قسط ماهانه با پیش‌پرداخت و نرخ سود",
  },
];

/** Dark-band field styling — the calculators live on the navy band. */
const FIELD =
  "h-12 rounded-xl border-white/15 bg-white/[0.06] px-4 text-base text-white placeholder:text-white/35 focus-visible:border-emerald-400/60 focus-visible:outline-2 focus-visible:outline-emerald-400/60";

const FIELD_LABEL = "text-xs font-medium text-white/70";

/** Result row inside the card. */
function ResultRow({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-xl border px-4 py-3",
        emphasis
          ? "border-emerald-400/30 bg-emerald-400/10"
          : "border-white/10 bg-white/[0.04]",
      )}
    >
      <span className="text-xs text-white/70">{label}</span>
      <span
        className={cn(
          "text-sm font-extrabold",
          emphasis ? "text-emerald-300" : "text-white",
        )}
      >
        {value}
      </span>
    </div>
  );
}

/** A labelled numeric field with an optional suffix glyph. */
function NumberField({
  id,
  label,
  value,
  onCommit,
  placeholder,
  suffix,
  max,
  step,
}: {
  id: string;
  label: string;
  value: number | null;
  onCommit: (value: number | null) => void;
  placeholder?: string;
  suffix?: string;
  max?: number;
  step?: number;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className={FIELD_LABEL}>
        {label}
      </Label>
      <div className="relative">
        <PersianNumberInput
          id={id}
          value={value}
          onCommit={onCommit}
          placeholder={placeholder}
          max={max}
          step={step}
          className={cn(FIELD, suffix && "pe-10")}
        />
        {suffix ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-sm text-white/45"
          >
            {suffix}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function Calculators({ className }: { className?: string }) {
  const [tab, setTab] = React.useState<TabKey>("commission");

  /* Commission */
  const [price, setPrice] = React.useState<number | null>(6_000_000_000);
  const [percent, setPercent] = React.useState<number | null>(1);

  /* Price per metre */
  const [meterPrice, setMeterPrice] = React.useState<number | null>(6_000_000_000);
  const [area, setArea] = React.useState<number | null>(95);

  /* Instalments */
  const [loanAmount, setLoanAmount] = React.useState<number | null>(10_000_000_000);
  const [downPayment, setDownPayment] = React.useState<number | null>(2_000_000_000);
  const [months, setMonths] = React.useState<number | null>(120);
  const [rate, setRate] = React.useState<number | null>(24);

  const active = TABS.find((item) => item.key === tab) ?? TABS[0];

  const commission = calculateCommission({
    price: price ?? 0,
    percent: percent ?? 0,
  });

  const perMeter = calculatePricePerMeter({
    price: meterPrice ?? 0,
    area: area ?? 0,
  });

  const installment = calculateInstallment({
    amount: loanAmount ?? 0,
    downPayment: downPayment ?? 0,
    months: months ?? 0,
    annualRatePercent: rate ?? 0,
  });

  return (
    <section className={cn("band relative overflow-hidden py-14 sm:py-20", className)}>
      {/* Soft accent glows — the same band language as the CTA/footer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 right-1/2 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-emerald-500/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 left-1/2 h-72 w-[38rem] -translate-x-1/2 rounded-full bg-teal-500/10 blur-3xl"
      />

      <div className="relative mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        {/* Heading */}
        <div className="text-center">
          <span className="eyebrow mb-4">ابزارها</span>
          <h2 className="font-display text-h2 font-black text-balance text-white">
            ابزارهای محاسبه
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-white/70">
            محاسبه‌گرهای کاربردی مشاوران املاک
          </p>
        </div>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="ابزارهای محاسبه"
          className="mt-8 flex flex-wrap items-center justify-center gap-2"
        >
          {TABS.map(({ key, label, Icon }) => {
            const selected = key === tab;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                id={`calc-tab-${key}`}
                aria-selected={selected}
                aria-controls={`calc-panel-${key}`}
                onClick={() => setTab(key)}
                className={cn(
                  "inline-flex h-11 items-center gap-2 rounded-full border px-5 text-sm font-bold transition-colors",
                  selected
                    ? "border-transparent bg-gradient-to-l from-emerald-500 to-teal-500 text-white shadow-pop"
                    : "border-white/15 bg-white/[0.04] text-white/75 hover:bg-white/10 hover:text-white",
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>

        {/* Calculator card */}
        <div
          role="tabpanel"
          id={`calc-panel-${tab}`}
          aria-labelledby={`calc-tab-${tab}`}
          className="mt-6 rounded-3xl border border-white/10 bg-white/[0.04] p-5 shadow-pop sm:p-8"
        >
          <div className="flex items-start gap-3">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-pop">
              <active.Icon className="size-6" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-extrabold text-white">{active.title}</h3>
              <p className="mt-0.5 text-xs text-white/65">{active.subtitle}</p>
            </div>
          </div>

          {tab === "commission" ? (
            <div className="mt-6 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <NumberField
                  id="calc-price"
                  label="قیمت ملک (تومان)"
                  value={price}
                  onCommit={setPrice}
                  placeholder="۶٬۰۰۰٬۰۰۰٬۰۰۰"
                />
                <NumberField
                  id="calc-percent"
                  label="درصد کمیسیون"
                  value={percent}
                  onCommit={setPercent}
                  placeholder="۱"
                  suffix="٪"
                  max={100}
                  step={0.5}
                />
              </div>
              <div className="space-y-2">
                <ResultRow
                  label="کمیسیون"
                  value={`${formatPrice(commission.commission)}`}
                />
                <ResultRow
                  label={`مالیات بر ارزش افزوده (${toPersianDigits(VAT_RATE_PERCENT)}٪)`}
                  value={`${formatPrice(commission.vat)}`}
                />
                <ResultRow
                  label="مبلغ نهایی قابل پرداخت"
                  value={`${formatPrice(commission.total)}`}
                  emphasis
                />
              </div>
              <p className="text-[11px] leading-6 text-white/50">
                نرخ مالیات بر ارزش افزوده ({toPersianDigits(VAT_RATE_PERCENT)}٪) بر
                مبنای قانون جاری است؛ تعرفهٔ کمیسیون هر سال توسط اتحادیهٔ مشاوران
                املاک اعلام می‌شود و در این ابزار قابل تغییر است.
              </p>
            </div>
          ) : null}

          {tab === "perMeter" ? (
            <div className="mt-6 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <NumberField
                  id="calc-meter-price"
                  label="قیمت کل ملک (تومان)"
                  value={meterPrice}
                  onCommit={setMeterPrice}
                  placeholder="۶٬۰۰۰٬۰۰۰٬۰۰۰"
                />
                <NumberField
                  id="calc-area"
                  label="متراژ (متر مربع)"
                  value={area}
                  onCommit={setArea}
                  placeholder="۹۵"
                />
              </div>
              <div className="space-y-2">
                <ResultRow
                  label="قیمت هر متر مربع"
                  value={
                    perMeter === null
                      ? "—"
                      : `${formatPrice(Math.round(perMeter))}`
                  }
                  emphasis
                />
                {perMeter !== null ? (
                  <p className="text-[11px] text-white/50">
                    برای {toPersianDigits(formatNumber(area ?? 0))} متر مربع
                  </p>
                ) : (
                  <p className="text-[11px] text-white/50">
                    برای محاسبه، متراژ ملک را وارد کنید.
                  </p>
                )}
              </div>
            </div>
          ) : null}

          {tab === "installment" ? (
            <div className="mt-6 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <NumberField
                  id="calc-loan-amount"
                  label="مبلغ کل (تومان)"
                  value={loanAmount}
                  onCommit={setLoanAmount}
                  placeholder="۱۰٬۰۰۰٬۰۰۰٬۰۰۰"
                />
                <NumberField
                  id="calc-down-payment"
                  label="پیش‌پرداخت (تومان)"
                  value={downPayment}
                  onCommit={setDownPayment}
                  placeholder="۲٬۰۰۰٬۰۰۰٬۰۰۰"
                />
                <NumberField
                  id="calc-months"
                  label="مدت بازپرداخت (ماه)"
                  value={months}
                  onCommit={setMonths}
                  placeholder="۱۲۰"
                  max={600}
                />
                <NumberField
                  id="calc-rate"
                  label="نرخ سود سالانه (٪)"
                  value={rate}
                  onCommit={setRate}
                  placeholder="۲۴"
                  max={100}
                  step={0.5}
                />
              </div>
              <div className="space-y-2">
                <ResultRow
                  label="قسط ماهانه"
                  value={
                    installment
                      ? `${formatPrice(Math.round(installment.monthly))}`
                      : "—"
                  }
                  emphasis
                />
                {installment ? (
                  <>
                    <ResultRow
                      label="مبلغ کل پرداختی"
                      value={`${formatPrice(Math.round(installment.totalPaid))}`}
                    />
                    <ResultRow
                      label="مبلغ سود بانکی"
                      value={`${formatPrice(Math.round(installment.totalInterest))}`}
                    />
                  </>
                ) : (
                  <p className="text-[11px] text-white/50">
                    مبلغ کل و مدت بازپرداخت را وارد کنید.
                  </p>
                )}
              </div>
              <p className="text-[11px] leading-6 text-white/50">
                محاسبه بر پایهٔ فرمول اقساط کاهشی-یکسان و بدون هزینه‌های اداری و
                بیمهٔ تسهیلات انجام می‌شود؛ مبلغ نهایی بانک ممکن است تفاوت جزئی
                داشته باشد.
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
