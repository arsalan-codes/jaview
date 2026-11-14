import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PropertyCard } from "@/components/property/property-card";
import { SectionHeading } from "@/components/layout/section-heading";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { MapView } from "@/components/property/map-view-lazy";
import { getAgentById, getAgentProperties } from "@/services/agent.service";
import { toPersianDigits, formatNumber } from "@/lib/format";
import { Verified, Star, MessageCircle, Phone, MapPin } from "lucide-react";

/**
 * /agents/[id] — agent profile (spec §22).
 */

type AgentPageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({
  params,
}: AgentPageProps): Promise<Metadata> {
  const { id } = await params;
  const agent = await getAgentById(id).catch(() => null);
  if (!agent) return { title: "مشاور پیدا نشد" };
  return {
    title: `${agent.name} — ${agent.officeName ?? "مشاور املاک"}`,
    description: agent.bio ?? undefined,
  };
}

export default async function AgentDetailPage({ params }: AgentPageProps) {
  const { id } = await params;

  let agent;
  try {
    agent = await getAgentById(id);
  } catch {
    notFound();
  }

  const properties = await getAgentProperties(id);

  const phoneHref = agent.phone
    ? `tel:${agent.phone.replace(/\s/g, "")}`
    : null;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8 lg:px-8">
      {/* Profile header */}
      <div className="rounded-2xl border border-border-soft bg-surface p-6 shadow-card">
        <div className="flex flex-wrap items-start gap-6">
          <Avatar
            src={agent.avatar}
            fallback={agent.name.slice(0, 1)}
            className="size-24 text-2xl"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-title font-black text-balance text-foreground">
                {agent.name}
              </h1>
              {agent.isVerified ? (
                <Badge variant="secondary" className="gap-1">
                  <Verified className="size-3.5" aria-hidden="true" />
                  مشاور تأیید شده
                </Badge>
              ) : null}
              {agent.isDemo ? (
                <Badge className="bg-warning-container text-on-warning-container">
                  حساب نمایشی
                </Badge>
              ) : null}
            </div>
            {agent.isDemo ? (
              <p className="mt-2 rounded-input border border-warning-container bg-warning-container/40 px-3 py-2 text-xs leading-6 text-on-warning-container">
                این پروفایل و آگهی‌های آن بخشی از دادهٔ نمایشی جاویو است و
                مربوط به دفتر املاک واقعی نیست.
              </p>
            ) : null}
            {agent.officeName ? (
              <p className="mt-1 text-sm text-muted">{agent.officeName}</p>
            ) : null}

            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-muted">
              <span className="flex items-center gap-1">
                <Star className="size-3.5 text-warning" aria-hidden="true" />
                <span className="font-bold text-foreground">
                  {agent.rating.toFixed(1)}
                </span>
                ({formatNumber(agent.reviewCount)} نظر)
              </span>
              <span>
                {formatNumber(agent.listingCount)} آگهی فعال
              </span>
              <span>
                {formatNumber(agent.totalSales)} معامله انجام‌شده
              </span>
            </div>

            {agent.bio ? (
              <p className="mt-4 max-w-2xl text-sm leading-7 text-foreground/90">
                {agent.bio}
              </p>
            ) : null}

            <div className="mt-4 flex flex-wrap gap-2">
              {phoneHref ? (
                <Button asChild variant="primary">
                  <a href={phoneHref} dir="ltr">
                    <Phone className="size-4" aria-hidden="true" />
                    {agent.phone}
                  </a>
                </Button>
              ) : null}
              <Button asChild variant="outline">
                <a href={`/dashboard/messages?agent=${agent.userId}`}>
                  <MessageCircle className="size-4" aria-hidden="true" />
                  ارسال پیام
                </a>
              </Button>
            </div>
          </div>

          <dl className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-primary-container px-4 py-3">
              <dt className="text-[10px] text-muted">آگهی‌ها</dt>
              <dd className="text-lg font-extrabold text-foreground">
                {toPersianDigits(agent.listingCount)}
              </dd>
            </div>
            <div className="rounded-lg bg-primary-container px-4 py-3">
              <dt className="text-[10px] text-muted">معاملات</dt>
              <dd className="text-lg font-extrabold text-foreground">
                {toPersianDigits(agent.totalSales)}
              </dd>
            </div>
            <div className="rounded-lg bg-primary-container px-4 py-3">
              <dt className="text-[10px] text-muted">امتیاز</dt>
              <dd className="text-lg font-extrabold text-foreground">
                {agent.rating.toFixed(1)}
              </dd>
            </div>
          </dl>
        </div>

        {agent.officeAddress ? (
          <div className="mt-6 border-t border-border-soft pt-4">
            <p className="mb-2 flex items-center gap-1 text-xs font-bold text-foreground">
              <MapPin className="size-4" aria-hidden="true" />
              آدرس دفتر
            </p>
            <p className="text-sm text-muted">{agent.officeAddress}</p>
            <MapView
              latitude={35.6892}
              longitude={51.389}
              title={agent.officeName ?? agent.name}
              className="mt-3 h-48"
            />
          </div>
        ) : null}
      </div>

      {/* Agent's listings */}
      <section className="mt-10">
        <SectionHeading
          title={`آگهی‌های ${agent.name}`}
          actionHref={`/properties?q=${encodeURIComponent(agent.name)}`}
          actionLabel="جست‌وجوی آگهی‌ها"
        />
        <div className="mt-6">
          {properties.length === 0 ? (
            <EmptyState
              title="آگهی‌ای برای این مشاور یافت نشد"
              description="این مشاور هنوز آگهی منتشر نکرده است."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {properties.map((property) => (
                <PropertyCard key={property.id} property={property} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
