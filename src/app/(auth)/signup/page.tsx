import Link from "next/link";
import { GoogleButton } from "@/features/auth/components/GoogleButton";
import { SignupForm } from "@/features/auth/components/SignupForm";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl">Create your account</h1>
      <GoogleButton next={next} />
      <div className="flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-black/10" />or<span className="h-px flex-1 bg-black/10" /></div>
      <SignupForm next={next} />
      <p className="text-center text-sm">
        Already have an account?{" "}
        <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-medium text-primary">Log in</Link>
      </p>
    </div>
  );
}
