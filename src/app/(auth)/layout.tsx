import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center p-4">
      <Link href="/" className="mb-6 text-5xl font-display font-medium italic text-primary dark:text-foreground">
        MarryMoLu
      </Link>
      <div className="w-full max-w-sm rounded-2xl bg-surface p-6 shadow-sm">{children}</div>
    </main>
  );
}
