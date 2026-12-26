import Link from "next/link";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4">
      <div className="w-full max-w-md rounded-md border border-border bg-card p-8 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-navy dark:text-foreground">
          ScanMark
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Code 128 Barcode Attendance Monitoring System
        </p>
        <div className="mt-6">
          <Link
            href="/login"
            className="inline-flex h-9 items-center justify-center rounded-md bg-navy px-4 text-sm font-medium text-white transition-colors hover:bg-navy-800"
          >
            Sign In
          </Link>
        </div>
      </div>
    </main>
  );
}
