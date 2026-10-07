import { getSessionUser } from "@/lib/auth";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

/**
 * Public site shell — header + footer around all public pages.
 */
export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();

  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader user={user} />
      {/* The header is fixed (it floats over the homepage hero), so reserve
          its 4rem height here; the home hero cancels it with -mt-16. */}
      <main className="flex-1 pt-16">{children}</main>
      <SiteFooter />
    </div>
  );
}
