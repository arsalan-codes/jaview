import { site } from "@/config/site";
import Image from "next/image";

/**
 * Centered auth shell used by login / register / password recovery.
 */
export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-[calc(100vh-16rem)] items-center justify-center px-4 py-12">
      <section
        aria-labelledby="auth-title"
        className="w-full max-w-md rounded-card border border-border-soft bg-surface p-6 shadow-card sm:p-8"
      >
        <div className="mb-6 text-center">
          <Image
            src="/logo.png"
            alt={site.name}
            width={3513}
            height={1115}
            className="mx-auto mb-4 h-10 w-auto"
            draggable={false}
          />
          <h1 id="auth-title" className="text-xl font-extrabold text-foreground">{title}</h1>
          {subtitle ? (
            <p className="mt-1 text-sm text-muted">{subtitle}</p>
          ) : null}
          <p className="mt-2 text-xs text-muted/70">{site.name}</p>
        </div>
        {children}
      </section>
    </main>
  );
}