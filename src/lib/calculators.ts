/**
 * Real-estate calculators — pure arithmetic, no UI concerns.
 *
 * Every function takes plain numbers and returns numbers (or `null`
 * when the inputs cannot produce a meaningful result), so the same
 * logic can be unit-tested and reused by the UI. The rates used by
 * the UI are passed in explicitly: Iranian tariffs change, and a
 * calculator that hard-codes one silently lies after the next decree.
 */

/** VAT rate applied to the brokerage commission (currently ۱۰٪). */
export const VAT_RATE_PERCENT = 10;

/**
 * Brokerage commission on a sale price, plus the VAT charged on that
 * commission and the amount actually payable.
 */
export function calculateCommission(input: {
  price: number;
  /** Commission percentage of the price (e.g. 1 = one percent). */
  percent: number;
  vatPercent?: number;
}): { commission: number; vat: number; total: number } {
  const { price, percent, vatPercent = VAT_RATE_PERCENT } = input;
  if (!Number.isFinite(price) || !Number.isFinite(percent)) {
    return { commission: 0, vat: 0, total: 0 };
  }
  const commission = (Math.max(price, 0) * Math.max(percent, 0)) / 100;
  const vat = (commission * Math.max(vatPercent, 0)) / 100;
  return { commission, vat, total: commission + vat };
}

/** Price per square metre — `null` when the area is missing or zero. */
export function calculatePricePerMeter(input: {
  price: number;
  area: number;
}): number | null {
  const { price, area } = input;
  if (!Number.isFinite(price) || !Number.isFinite(area)) return null;
  if (area <= 0) return null;
  return Math.max(price, 0) / area;
}

/**
 * Equal monthly instalments for a financed amount — the standard
 * annuity formula. `downPayment` is deducted from the price, the rest
 * is amortised over `months` at the annual rate.
 */
export function calculateInstallment(input: {
  amount: number;
  downPayment?: number;
  months: number;
  /** Annual interest rate in percent (e.g. 24 = ۲۴٪). */
  annualRatePercent?: number;
}): {
  monthly: number;
  financed: number;
  totalPaid: number;
  totalInterest: number;
} | null {
  const { amount, downPayment = 0, months, annualRatePercent = 0 } = input;
  if (!Number.isFinite(amount) || !Number.isFinite(months)) return null;
  if (amount <= 0 || months <= 0) return null;

  const financed = Math.max(amount - Math.max(downPayment, 0), 0);
  if (financed === 0) {
    return { monthly: 0, financed: 0, totalPaid: amount, totalInterest: 0 };
  }

  const rate = Math.max(annualRatePercent, 0) / 100 / 12;
  const monthly =
    rate === 0
      ? financed / months
      : (financed * rate * Math.pow(1 + rate, months)) /
        (Math.pow(1 + rate, months) - 1);

  const totalPaid = Math.max(downPayment, 0) + monthly * months;
  return {
    monthly,
    financed,
    totalPaid,
    totalInterest: totalPaid - amount,
  };
}
