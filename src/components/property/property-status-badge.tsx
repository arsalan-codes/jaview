import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { PropertyStatus } from "@/generated/prisma/enums";
import { statusLabel, statusClass } from "@/config/catalog";

/**
 * Colored badge for property status.
 */
export function PropertyStatusBadge({
  status,
  className,
}: {
  status: PropertyStatus | string;
  className?: string;
}) {
  return (
    <Badge
      className={cn(
        statusClass(status as PropertyStatus),
        className,
      )}
    >
      {statusLabel(status as PropertyStatus)}
    </Badge>
  );
}
