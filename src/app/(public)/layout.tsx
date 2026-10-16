import { getSessionUser } from "@/lib/auth";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { InstallPrompt } from "@/components/providers/install-prompt";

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
      {/* The header is fixed, so reserve its 4rem height here; plain
          pages start below it. Full-bleed band heroes (home, services)
          pull themselves up with `-mt-16` instead, so their background
          runs to the viewport edge behind the floating pill. */}
      <main id="main" className="flex-1 pt-16" tabIndex={-1}>{children}</main>
      <SiteFooter />
      <InstallPrompt />
    </div>
  );
}
