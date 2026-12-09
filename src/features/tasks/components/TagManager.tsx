"use client";

import { X } from "lucide-react";
import { useActionState, useTransition } from "react";
import { createTag, deleteTag } from "../actions";
import { TAG_COLORS, type TagDTO } from "../types";
import { TagChip } from "@/components/shared/TagChip";
import { FormMessage } from "@/features/auth/components/FormMessage";
import { ui } from "@/lib/ui";
import { SubmitButton } from "@/components/shared/SubmitButton";

export function TagManager({ projectExternalId, tags }: { projectExternalId: string; tags: TagDTO[] }) {
  const [state, action] = useActionState(createTag.bind(null, projectExternalId), undefined);
  const [, start] = useTransition();
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {tags.length === 0 && <p className={ui.muted}>No tags yet. Try Vendors, Attire, Family…</p>}
        {tags.map((t) => (
          <TagChip key={t.externalId} name={t.name} color={t.color}>
            <button
              aria-label={`Delete tag ${t.name}`}
              onClick={() => confirm(`Delete tag "${t.name}"? It will be removed from all tasks.`) && start(() => deleteTag(projectExternalId, t.externalId))}
              className="-mr-1 rounded-full p-0.5 hover:bg-line"
            >
              <X className="h-3 w-3" />
            </button>
          </TagChip>
        ))}
      </div>
      <form action={action} className="flex flex-wrap gap-2">
        <input name="name" required maxLength={30} placeholder="New tag" aria-label="Tag name" className={`${ui.input} max-w-48 flex-1`} />
        <select name="color" aria-label="Tag colour" className={`${ui.input} w-auto`}>
          {TAG_COLORS.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <SubmitButton className={ui.btnGhost}>Add tag</SubmitButton>
      </form>
      <FormMessage state={state} />
    </div>
  );
}
