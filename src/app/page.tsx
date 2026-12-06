import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-dvh flex flex-col items-center justify-center gap-6 p-6 text-center">
      <h1 className="text-6xl font-display font-medium italic text-primary dark:text-foreground">MarryMoLu</h1>
      <p className="max-w-md text-muted">
        Plan your wedding together: tasks, seating, volunteers and photoshoots, on any device.
      </p>
      <Link href="/login" className="rounded-2xl bg-primary px-6 py-3 text-primary-foreground shadow-sm">
        Get started
      </Link>
    </main>
  );
}
