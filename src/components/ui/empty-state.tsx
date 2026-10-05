import { SearchX } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function EmptyState({
  className,
  icon: Icon = SearchX,
  title = "موردی پیدا نشد",
  description = "لطفاً عبارت یا فیلتر مورد نظر خود را تغییر دهید.",
  action,
  ...props
}: React.ComponentProps<"div"> & {
  icon?: React.ComponentType<{ className?: string }>;
  title?: string;
  description?: string;
  action?: { href: string; label: string };
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-card border border-dashed border-border-soft bg-surface/50 p-8 text-center",
        className,
      )}
      {...props}
    >
      <Icon className="size-10 text-muted/50" aria-hidden="true" />
      <div>
        <p className="text-sm font-bold text-foreground">{title}</p>
        <p className="mt-1 text-xs text-muted">{description}</p>
      </div>
      {action ? (
        <Button asChild variant="outline" size="sm">
          <Link href={action.href}>{action.label}</Link>
        </Button>
      ) : null}
    </div>
  );
}

export { EmptyState };
