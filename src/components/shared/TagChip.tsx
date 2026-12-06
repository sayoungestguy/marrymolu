import type { TagColor } from "@/features/tasks/types";

export const TAG_CLASSES: Record<TagColor, string> = {
  rose: "bg-[#f4dbe4] text-[#6e2241]",
  sage: "bg-[#dbe8e1] text-[#234a3e]",
  gold: "bg-[#f1e6cf] text-[#634a1c]",
  lavender: "bg-[#e6e0f1] text-[#463a6b]",
  sky: "bg-[#d9e8f2] text-[#234a66]",
  peach: "bg-[#f8e0d2] text-[#6f3b1f]",
  mint: "bg-[#d6efe6] text-[#1f5646]",
  stone: "bg-[#e5e8e6] text-[#3d4744]",
};

export function TagChip({ name, color, children }: { name: string; color: TagColor; children?: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${TAG_CLASSES[color]}`}>
      {name}
      {children}
    </span>
  );
}
