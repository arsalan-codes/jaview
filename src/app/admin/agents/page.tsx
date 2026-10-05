import type { Metadata } from "next";
import { redirect } from "next/navigation";

/**
 * /admin/agents — agents are users with role AGENT;
 * reuse the users table filtered by role.
 */
export default async function AdminAgentsPage() {
  redirect("/admin/users?role=AGENT");
}

export const metadata: Metadata = {
  title: "مدیریت مشاوران",
};
