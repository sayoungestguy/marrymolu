import Link from "next/link";
import { GoogleButton } from "@/features/auth/components/GoogleButton";
import { LoginForm } from "@/features/auth/components/LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl">Welcome back</h1>
      {error && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">Sign-in failed. Please try again.</p>}
      <GoogleButton next={next} />
      <div className="flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-black/10" />or<span className="h-px flex-1 bg-black/10" /></div>
      <LoginForm next={next} />
      <p className="text-center text-sm">
        New here?{" "}
        <Link href={`/signup${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-medium text-primary">Create an account</Link>
      </p>
    </div>
  );
}
