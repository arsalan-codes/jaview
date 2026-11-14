import type { Metadata } from "next";

import { PageHero } from "@/components/layout/page-hero";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { listAgents } from "@/services/agent.service";
import { toPersianDigits, formatNumber } from "@/lib/format";
import { pageMetadata } from "@/lib/metadata";
import { Verified, Star } from "lucide-react";
import Link from "next/link";

export const metadata: Metadata = pageMetadata({
  path: "/agents",
  title: "مشاوران املاک",
  description:
    "فهرست مشاوران و دفاتر املاک جاویو با پروفایل، امتیاز و آگهی‌های فعال.",
});

/**
 * /agents — agent directory (spec §21).
 */
export default async function AgentsPage() {
  const agents = await listAgents(48);

  return (
    <div className="pb-16">
      <PageHero
        eyebrow="شبکه مشاوران"
        title="مشاوران املاک"
        subtitle={`${toPersianDigits(agents.length)} مشاور و دفتر املاک معتبر`}
      />

      <section className="mx-auto w-full max-w-7xl px-4 pt-10 sm:px-6 sm:pt-12 lg:px-8">
        {agents.length === 0 ? (
          <EmptyState
            title="هنوز مشاوری ثبت نشده است"
            description="به‌زودی مشاوران املاک اینجا فهرست می‌شوند."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {agents.map((agent) => (
              <Link
                key={agent.id}
                href={`/agents/${agent.id}`}
                className="group flex flex-col rounded-card border border-border-soft bg-surface p-4 shadow-card transition-shadow hover:shadow-pop"
              >
                <div className="flex items-center gap-3">
                  <Avatar
                    src={agent.avatar}
                    fallback={agent.name.slice(0, 1)}
                    className="size-14 text-lg"
                  />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 font-bold text-foreground">
                      {agent.name}
                      {agent.isVerified ? (
                        <Verified
                          className="size-4 shrink-0 text-secondary"
                          aria-label="تأییدشده"
                        />
                      ) : null}
                      {agent.isDemo ? (
                        <Badge
                          variant="warning"
                          className="px-2 py-0 text-[10px]"
                          title="حساب نمایشی — بخشی از دادهٔ نمونهٔ سایت"
                        >
                          نمایشی
                        </Badge>
                      ) : null}
                    </p>
                    {agent.officeName ? (
                      <p className="truncate text-xs text-muted">
                        {agent.officeName}
                      </p>
                    ) : null}
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
                      <Star
                        className="size-3 text-warning"
                        aria-hidden="true"
                      />
                      <span className="font-bold text-foreground">
                        {toPersianDigits(
                          agent.rating.toFixed(1).replace(".", "٫"),
                        )}
                      </span>
                      ({formatNumber(agent.reviewCount)} نظر)
                    </p>
                  </div>
                </div>

                {agent.bio ? (
                  <p className="mt-3 line-clamp-2 text-xs leading-6 text-muted">
                    {agent.bio}
                  </p>
                ) : null}

                <div className="mt-3 flex items-center justify-between border-t border-border-soft pt-3">
                  <div className="flex gap-2 text-[11px] text-muted">
                    <span>{formatNumber(agent.listingCount)} آگهی</span>
                    <span aria-hidden="true">•</span>
                    <span>{formatNumber(agent.totalSales)} معامله</span>
                  </div>
                  {agent.isVerified ? (
                    <Badge variant="secondary">تأییدشده</Badge>
                  ) : null}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:px-8">
        <div className="flex flex-col gap-6 rounded-2xl border border-border-soft bg-surface p-6 shadow-card sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <h2 className="font-display text-title font-black text-balance text-foreground">
              خودتان مشاور املاک هستید؟
            </h2>
            <p className="mt-1.5 text-sm text-muted">
              با ثبت‌نام رایگان، آگهی‌های خود را منتشر کنید.
            </p>
          </div>
          <Link
            href="/dashboard/properties/new"
            className="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-accent-600 px-6 text-sm font-medium text-white shadow-md transition-colors hover:bg-accent-700"
          >
            شروع ثبت آگهی
          </Link>
        </div>
      </section>
    </div>
  );
}
