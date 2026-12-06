import type { TagColor } from "@/features/tasks/types";

export const TAG_CLASSES: Record<TagColor, string> = {
  rose: "bg-[#f6dde0] text-[#7a3b43]",
  sage: "bg-[#dde8e0] text-[#3d5544]",
  gold: "bg-[#f3e7d0] text-[#6e5524]",
  lavender: "bg-[#e7e0f3] text-[#4f3f73]",
  sky: "bg-[#dbe9f5] text-[#2f5372]",
  peach: "bg-[#fbe2d3] text-[#7a4527]",
  mint: "bg-[#d8f0e8] text-[#2c5e4e]",
  stone: "bg-[#e7e3e0] text-[#4d4643]",
};

export function TagChip({ name, color, children }: { name: string; color: TagColor; children?: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${TAG_CLASSES[color]}`}>
      {name}
      {children}
    </span>
  );
}
