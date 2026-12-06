import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <h1 className="font-display text-3xl">Project not found</h1>
      <p className="mt-2 text-muted">It may have been deleted, or you don&rsquo;t have access.</p>
      <Link href="/projects" className="mt-6 inline-block text-primary">Back to your projects</Link>
    </div>
  );
}
