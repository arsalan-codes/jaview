import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-6xl font-extrabold text-primary-200" aria-hidden="true">
        ۴۰۴
      </p>
      <h1 className="text-xl font-extrabold text-foreground">
        صفحه مورد نظر پیدا نشد
      </h1>
      <p className="max-w-md text-sm leading-7 text-muted">
        ممکن است آگهی حذف شده باشد یا آدرس را اشتباه وارد کرده باشید.
      </p>
      <Link
        href="/"
        className="rounded-lg bg-accent-600 px-6 py-2.5 text-sm font-medium text-white"
      >
        بازگشت به صفحه اصلی
      </Link>
    </main>
  );
}
