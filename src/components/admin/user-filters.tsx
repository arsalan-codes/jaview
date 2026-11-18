"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { ROLES, USER_STATUSES } from "@/config/catalog";

/** Client-side user filters that write to the URL. */
export function UserFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [search, setSearch] = React.useState(searchParams.get("search") ?? "");
  const [role, setRole] = React.useState(searchParams.get("role") ?? "");
  const [status, setStatus] = React.useState(searchParams.get("status") ?? "");

  function apply() {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (role) params.set("role", role);
    if (status) params.set("status", status);
    router.push(`/admin/users${params.toString() ? `?${params}` : ""}`);
  }

  return (
    <>
      <div className="min-w-48 flex-1">
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="جست‌وجو با نام، ایمیل یا موبایل..."
          aria-label="جست‌وجوی کاربران"
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              apply();
            }
          }}
        />
      </div>
      <Select
        aria-label="نقش کاربر"
        value={role}
        onValueChange={setRole}
        options={ROLES}
        placeholder="نقش: همه"
      />
      <Select
        aria-label="وضعیت کاربر"
        value={status}
        onValueChange={setStatus}
        options={USER_STATUSES}
        placeholder="وضعیت: همه"
      />
      <Button type="button" onClick={apply}>
        اعمال فیلتر
      </Button>
    </>
  );
}
