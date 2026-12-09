import { SubmitButton } from "@/components/shared/SubmitButton";
import { acceptInvite } from "@/features/projects/actions";
import { ui } from "@/lib/ui";

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className={`${ui.card} w-full max-w-sm space-y-4 text-center`}>
        <h1 className="font-display text-3xl text-accent">You&rsquo;re invited 💌</h1>
        <p className={ui.muted}>Join this wedding project on MarryMoLu.</p>
        <form action={acceptInvite.bind(null, token)}>
          <SubmitButton className={`${ui.btn} w-full`} pendingLabel="Joining…">Accept invite</SubmitButton>
        </form>
      </div>
    </main>
  );
}
