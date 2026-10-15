"use client";

import * as React from "react";

import { Filter } from "lucide-react";

import { FilterSidebar } from "@/components/search/filter-sidebar";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";

/** Mobile filter drawer — client component (URL state via FilterSidebar). */
export function MobileFilterDrawer({ paramsKey }: { paramsKey: string }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Sheet
      side="right"
      title="فیلترها"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant="outline" size="sm" className="lg:hidden">
          <Filter className="size-4" aria-hidden="true" />
          فیلترها
        </Button>
      }
    >
      <div className="mt-2 overflow-y-auto">
        <FilterSidebar key={paramsKey} resultCount={null} />
      </div>
    </Sheet>
  );
}
