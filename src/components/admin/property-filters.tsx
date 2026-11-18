"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import {
  PROPERTY_STATUSES,
  PROPERTY_TYPES,
  TRANSACTION_TYPES,
} from "@/config/catalog";

/** Client-side property filters that write to the URL. */
export function PropertyFilters({
  defaults,
}: {
  defaults: {
    search: string;
    status: string;
    transactionType: string;
    propertyType: string;
  };
}) {
  const router = useRouter();
  const [search, setSearch] = React.useState(defaults.search);
  const [status, setStatus] = React.useState(defaults.status);
  const [transactionType, setTransactionType] = React.useState(
    defaults.transactionType,
  );
  const [propertyType, setPropertyType] = React.useState(defaults.propertyType);

  function apply() {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (status) params.set("status", status);
    if (transactionType) params.set("transactionType", transactionType);
    if (propertyType) params.set("propertyType", propertyType);
    router.push(`/admin/properties${params.toString() ? `?${params}` : ""}`);
  }

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-48 flex-1">
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="جست‌وجو با عنوان یا آدرس..."
          aria-label="جست‌وجوی آگهی‌ها"
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              apply();
            }
          }}
        />
      </div>
      <Select
        aria-label="وضعیت آگهی"
        value={status}
        onValueChange={setStatus}
        options={PROPERTY_STATUSES}
        placeholder="وضعیت: همه"
      />
      <Select
        aria-label="نوع معامله"
        value={transactionType}
        onValueChange={setTransactionType}
        options={TRANSACTION_TYPES}
        placeholder="نوع معامله: همه"
      />
      <Select
        aria-label="نوع ملک"
        value={propertyType}
        onValueChange={setPropertyType}
        options={PROPERTY_TYPES}
        placeholder="نوع ملک: همه"
      />
      <Button type="button" onClick={apply}>
        اعمال فیلتر
      </Button>
    </div>
  );
}
