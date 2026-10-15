import { ArrowLeft, MessageCircle, Sparkles } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { TrustChips } from "@/components/marketing/trust-chips";

/**
 * Closing CTA — photograph under a deep navy wash with an accent glow,
 * mirroring the reference site's gradient closer but in the Jaview
 * identity. The photo is texture only; every line of copy sits on the
 * scrim so contrast never drops.
 */
export function FinalCta() {
  return (
    <section className="band relative overflow-hidden">
      <Image
        src="/uploads/photos/final-cta.webp"
        alt=""
        fill
        sizes="100vw"
        className="object-cover opacity-55"
        loading="lazy"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-primary-950/70 via-primary-900/55 to-primary-950/85"
      />

      {/* accent glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 right-1/2 h-72 w-[42rem] translate-x-1/2 rounded-full bg-accent-600/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -left-24 h-72 w-96 rounded-full bg-accent-500/10 blur-3xl"
      />

      <div className="relative z-10 mx-auto max-w-4xl px-4 py-16 text-center sm:px-6 sm:py-20 lg:px-8">
        <span className="eyebrow">همین حالا شروع کنید</span>

        <h2 className="mt-5 font-display text-2xl font-black leading-tight text-foreground sm:text-4xl">
          ملک خود را برای فروش یا اجارهٔ آن ثبت کنید
        </h2>

        <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-muted sm:text-base">
          ثبت آگهی رایگان است؛ پس از بازبینی، آگهی شما در معرض دید
          جست‌وجوگران ملک قرار می‌گیرد و تیم ما تا پایان معامله در کنار
          شماست.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/dashboard/properties/new"
            className="bg-accent-600 text-white shadow-md hover:bg-accent-700 hover:shadow-lg inline-flex h-12 items-center gap-2 rounded-full px-7 text-sm font-bold"
          >
            <Sparkles className="size-4" aria-hidden="true" />
            ثبت آگهی رایگان
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Link>
          <Link
            href="/agents"
            className="inline-flex h-12 items-center gap-2 rounded-full border border-white/25 px-7 text-sm font-semibold text-white transition-colors hover:border-white/45 hover:bg-white/10"
          >
            <MessageCircle className="size-4" aria-hidden="true" />
            گفت‌وگو با مشاوران
          </Link>
        </div>

        <TrustChips tone="on-dark" className="mt-9" />
      </div>
    </section>
  );
}
