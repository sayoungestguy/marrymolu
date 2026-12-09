import { SubmitButton } from "@/components/shared/SubmitButton";
import { HelpTip } from "@/components/shared/HelpTip";
import { CopyButton } from "@/components/shared/CopyButton";
import { changeMemberRole, deleteProject, removeMember, revokeInvite, updateProject } from "@/features/projects/actions";
import { InviteForm } from "@/features/projects/components/InviteForm";
import { ProjectForm } from "@/features/projects/components/ProjectForm";
import { getCurrentUser, getProjectContext } from "@/features/projects/context";
import { listInvites, listMembers } from "@/features/projects/queries";
import { SheetLinkForm } from "@/features/sheets/components/SheetLinkForm";
import { buildSheetLink } from "@/features/sheets/link";
import { getSheetLink } from "@/features/sheets/queries";
import { formatDate } from "@/lib/dates";
import { getSiteUrl } from "@/lib/site";
import { ui } from "@/lib/ui";

export default async function SettingsPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const ctx = await getProjectContext(projectId);
  const { profile } = await getCurrentUser();
  const [members, invites, sheet, site] = await Promise.all([
    listMembers(ctx.id),
    ctx.isOwner ? listInvites(ctx.id) : Promise.resolve([]),
    getSheetLink(ctx.id),
    getSiteUrl(),
  ]);

  return (
    <div className="space-y-6">
      <h1 className={ui.h1}>Settings</h1>

      <section className={ui.card}>
        <h2 className="mb-4 font-display text-xl">Wedding details</h2>
        {ctx.canEdit ? (
          <ProjectForm action={updateProject.bind(null, projectId)} project={ctx.project} submitLabel="Save details" />
        ) : (
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div><dt className="text-muted">Couple</dt><dd>{ctx.project.coupleNames || "–"}</dd></div>
            <div><dt className="text-muted">Date</dt><dd>{formatDate(ctx.project.weddingDate) || "–"}</dd></div>
            <div><dt className="text-muted">Venue</dt><dd>{ctx.project.venue || "–"}</dd></div>
          </dl>
        )}
      </section>

      <section className={ui.card}>
        <h2 className="mb-1 font-display text-xl">Google Sheets timeline</h2>
        <p className="mb-4 text-sm text-muted">Link your timeline sheet, then give each task a row number to jump straight to it.</p>
        <SheetLinkForm
          projectExternalId={projectId}
          url={sheet ? buildSheetLink(sheet.spreadsheetId, sheet.gid) : ""}
          tabName={sheet?.tabName ?? "Timeline"}
          canEdit={ctx.canEdit}
        />
        {sheet && (
          <a href={buildSheetLink(sheet.spreadsheetId, sheet.gid)} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm text-accent">
            Open sheet →
          </a>
        )}
      </section>

      <section className={ui.card}>
        <h2 className="mb-4 flex items-center gap-1 font-display text-xl">People<HelpTip topic="invite" /></h2>
        <ul className="divide-y divide-line">
          {members.map((m) => {
            const isSelf = m.profileExternalId === profile.external_id;
            return (
              <li key={m.externalId} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{m.displayName || m.username}{isSelf && <span className="ml-1 text-sm text-muted">(you)</span>}</p>
                  <p className="truncate text-sm text-muted">@{m.username} · {m.email}</p>
                </div>
                {ctx.isOwner && !isSelf ? (
                  <>
                    <form action={changeMemberRole.bind(null, projectId, m.externalId)} className="flex gap-2">
                      <select name="role" defaultValue={m.role} aria-label={`Role for ${m.username}`} className={`${ui.input} w-auto`}>
                        <option value="owner">Owner</option>
                        <option value="editor">Editor</option>
                        <option value="viewer">Viewer</option>
                      </select>
                      <SubmitButton className={ui.btnGhost} pendingLabel="Saving…">Save</SubmitButton>
                    </form>
                    <form action={removeMember.bind(null, projectId, m.externalId)}>
                      <SubmitButton className={ui.btnDanger} pendingLabel="Removing…">Remove</SubmitButton>
                    </form>
                  </>
                ) : (
                  <span className="rounded-full bg-foreground/5 px-3 py-1 text-sm capitalize">{m.role}</span>
                )}
              </li>
            );
          })}
        </ul>

        {ctx.isOwner && (
          <div className="mt-6 space-y-4 border-t border-line pt-6">
            <h3 className="font-medium">Invite someone</h3>
            <InviteForm projectExternalId={projectId} />
            {invites.length > 0 && (
              <ul className="divide-y divide-line">
                {invites.map((i) => (
                  <li key={i.externalId} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                    <span className="min-w-0 flex-1 truncate">{i.email} · <span className="capitalize">{i.role}</span> · expires {formatDate(i.expiresAt.slice(0, 10))}</span>
                    <CopyButton value={`${site}/invite/${i.token}`} />
                    <form action={revokeInvite.bind(null, projectId, i.externalId)}>
                      <SubmitButton className={ui.btnDanger} pendingLabel="Revoking…">Revoke</SubmitButton>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {ctx.isOwner && (
        <section className={`${ui.card} border border-danger/20`}>
          <h2 className="mb-1 font-display text-xl text-danger">Delete project</h2>
          <p className="mb-4 text-sm text-muted">Permanently deletes this project and everything in it for every member.</p>
          <form action={deleteProject.bind(null, projectId)} className="space-y-3">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" required className="h-5 w-5 accent-danger" /> I understand this can&rsquo;t be undone
            </label>
            <SubmitButton className={`${ui.btnDanger} border border-danger/30`} pendingLabel="Deleting…">Delete project</SubmitButton>
          </form>
        </section>
      )}
    </div>
  );
}
