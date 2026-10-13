import { MessageCircle, Phone, Star, Verified } from "lucide-react";
import Link from "next/link";

import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toPersianDigits } from "@/lib/format";
import type { PropertyDetailDto } from "@/lib/dto";

/**
 * Contact agent card (spec §11).
 *
 * Buttons degrade gracefully: phone opens tel:, message opens
 * the conversation, WhatsApp opens wa.me — and each is hidden
 * when the agent has not provided the required contact info.
 */

export function ContactAgentCard({
  property,
}: {
  property: PropertyDetailDto;
}) {
  const agent = property.agent;

  if (!agent) {
    return (
      <div className="rounded-card border border-border-soft bg-surface p-4 shadow-card">
        <p className="text-sm text-muted">
          مشاوری برای این آگهی ثبت نشده است.
        </p>
      </div>
    );
  }

  const phoneHref = agent.phone ? `tel:${agent.phone.replace(/\s/g, "")}` : null;
  const whatsappHref = agent.phone
    ? `https://wa.me/98${agent.phone.replace(/^0/, "")}`
    : null;

  return (
    <div className="rounded-card border border-border-soft bg-surface p-4 shadow-card">
      <div className="flex items-center gap-3">
        <Avatar
          src={agent.avatar}
          fallback={agent.name.slice(0, 1)}
          className="size-12 text-lg"
        />
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-bold text-foreground">
            {agent.name}
            {agent.isVerified ? (
              <Verified className="size-4 text-secondary" aria-label="تأییدشده" />
            ) : null}
          </p>
          {agent.officeName ? (
            <p className="truncate text-xs text-muted">{agent.officeName}</p>
          ) : null}
          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
            <Star className="size-3 text-warning" aria-hidden="true" />
            <span className="font-bold text-foreground">
              {toPersianDigits(agent.rating.toFixed(1).replace(".", "٫"))}
            </span>
            ({toPersianDigits(agent.reviewCount)} نظر)
          </p>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2 text-center">
        <div className="rounded-lg bg-primary-container px-2 py-2">
          <dt className="text-[10px] text-muted">تعداد آگهی‌ها</dt>
          <dd className="text-sm font-bold text-foreground">
            {toPersianDigits(agent.listingCount)}
          </dd>
        </div>
        <div className="rounded-lg bg-primary-container px-2 py-2">
          <dt className="text-[10px] text-muted">معاملات انجام‌شده</dt>
          <dd className="text-sm font-bold text-foreground">
            {toPersianDigits(agent.totalSales)}
          </dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-col gap-2">
        {phoneHref ? (
          <Button asChild className="w-full bg-primary-700 hover:bg-primary-800">
            <a href={phoneHref} dir="ltr">
              <Phone className="size-4" aria-hidden="true" />
              تماس با مشاور
            </a>
          </Button>
        ) : (
          <Button className="w-full" disabled>
            <Phone className="size-4" aria-hidden="true" />
            شماره تماس دردسترس نیست
          </Button>
        )}

        <div className="flex gap-2">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="flex-1"
            disabled={!agent.phone}
          >
            <Link href={`/dashboard/messages?agent=${agent.userId}`}>
              <MessageCircle className="size-4" aria-hidden="true" />
              پیام
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="flex-1"
            disabled={!whatsappHref}
          >
            <a
              href={whatsappHref ?? "#"}
              target="_blank"
              rel="noreferrer"
              aria-label={whatsappHref ? "واتس‌اپ" : "واتس‌اپ در دسترس نیست"}
            >
              واتس‌اپ
            </a>
          </Button>
        </div>

        {agent.phone ? (
          <p className="text-center text-xs text-muted" dir="ltr">
            {toPersianDigits(agent.phone)}
          </p>
        ) : null}
      </div>

      {agent.bio ? (
        <p className="mt-4 line-clamp-3 text-xs leading-6 text-muted">
          {agent.bio}
        </p>
      ) : null}

      <Badge variant="secondary" className="mt-3">
        <Link href={`/agents/${agent.id}`} className="text-on-secondary-container font-bold">
          مشاهده پروفایل مشاور
        </Link>
      </Badge>
    </div>
  );
}
