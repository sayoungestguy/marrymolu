import { describe, expect, it } from "vitest";
import { filterTasks, groupByMonth, taskMonths, taskStats } from "../../src/features/tasks/grouping";
import { toTaskDTO, type TaskDTO } from "../../src/features/tasks/types";
import { toInviteDTO, toMemberDTO, toProjectDTO } from "../../src/features/projects/types";
import { assertNoInternalIds } from "../../src/lib/dto";

const t = (over: Partial<TaskDTO>): TaskDTO => ({
  externalId: crypto.randomUUID(), title: "t", notes: null, dueDate: null, status: "todo",
  sheetRowRef: null, assignee: null, tags: [], ...over,
});

describe("groupByMonth", () => {
  it("orders months chronologically with undated last", () => {
    const groups = groupByMonth([t({ dueDate: "2027-03-02" }), t({}), t({ dueDate: "2027-01-15" }), t({ dueDate: "2027-03-01" })]);
    expect(groups.map((g) => g.key)).toEqual(["2027-01", "2027-03", "no-date"]);
    expect(groups[1].tasks.map((x) => x.dueDate)).toEqual(["2027-03-01", "2027-03-02"]);
    expect(groups[2].label).toBe("No date");
  });
});

describe("taskStats", () => {
  it("counts overdue and this month (open only)", () => {
    const s = taskStats([
      t({ dueDate: "2026-11-01" }), t({ dueDate: "2026-12-20" }),
      t({ dueDate: "2026-12-01", status: "done" }), t({}),
    ], "2026-12-06");
    expect(s).toEqual({ total: 4, done: 1, remaining: 3, overdue: 1, thisMonth: 1 });
  });
});

describe("filterTasks", () => {
  it("filters by tag, open status and unassigned", () => {
    const tag = { externalId: "tag-1", name: "Vendors", color: "rose" as const };
    const tasks = [t({ tags: [tag] }), t({ status: "done", tags: [tag] }), t({ assignee: { externalId: "u1", name: "A" } })];
    expect(filterTasks(tasks, { tag: "tag-1", status: "open" })).toHaveLength(1);
    expect(filterTasks(tasks, { assignee: "none" })).toHaveLength(2);
  });
  it("searches text and filters by month", () => {
    const tag = { externalId: "tag-1", name: "Vendors", color: "rose" as const };
    const tasks = [
      t({ title: "Book photographer", dueDate: "2027-01-10" }),
      t({ title: "Florist", notes: "Ask about peonies", dueDate: "2027-02-01" }),
      t({ title: "Cake", tags: [tag], dueDate: "2026-12-01" }),
      t({ title: "Cake (done)", dueDate: "2026-12-01", status: "done" }),
      t({ title: "Undated" }),
    ];
    expect(filterTasks(tasks, { q: "PHOTO" }).map((x) => x.title)).toEqual(["Book photographer"]);
    expect(filterTasks(tasks, { q: "peonies" })).toHaveLength(1);
    expect(filterTasks(tasks, { q: "vendors" })).toHaveLength(1);
    expect(filterTasks(tasks, { month: "2027-02" }).map((x) => x.title)).toEqual(["Florist"]);
    expect(filterTasks(tasks, { month: "none" })).toHaveLength(1);
    expect(filterTasks(tasks, { month: "overdue" }, "2026-12-15").map((x) => x.title)).toEqual(["Cake"]);
    expect(filterTasks(tasks, { month: "bogus" })).toHaveLength(0);
    expect(taskMonths(tasks).map((m) => m.key)).toEqual(["2026-12", "2027-01", "2027-02"]);
  });
});

describe("DTO mappers never leak internal ids", () => {
  it("task", () => {
    const dto = toTaskDTO({
      id: 7, project_id: 1, assignee_id: 3, external_id: "x", title: "a", status: "todo",
      assignee: { id: 3, external_id: "p", username: "u", display_name: null },
      todo_task_tags: [{ task_id: 7, tag_id: 2, todo_tags: { id: 2, external_id: "g", name: "n", color: "sage" } }],
    });
    assertNoInternalIds(dto);
    assertNoInternalIds(dto.assignee!);
    dto.tags.forEach(assertNoInternalIds);
  });
  it("project, member, invite", () => {
    assertNoInternalIds(toProjectDTO({ id: 1, external_id: "x", name: "n" }));
    assertNoInternalIds(toMemberDTO({ id: 1, project_id: 1, user_id: 2, external_id: "m", role: "editor", core_profiles: { id: 2, external_id: "p", username: "u", email: "e" } }));
    assertNoInternalIds(toInviteDTO({ id: 1, project_id: 1, external_id: "i", email: "e", role: "viewer", token: "t", expires_at: "x" }));
  });
});

describe("navigation groups", () => {
  it("finds the page and its group", async () => {
    const { GROUPS, groupOf, pageOf } = await import("../../src/components/layout/nav");
    expect(GROUPS).toHaveLength(5);
    expect(pageOf("/p/abc/seating/print", "/p/abc")).toBe("seating");
    expect(groupOf("budget")?.key).toBe("planning");
    expect(groupOf("seating")?.pages.map((p) => p.href)).toEqual(["guests", "seating"]);
    expect(groupOf("nope")).toBeUndefined();
    expect(new Set(GROUPS.flatMap((g) => g.pages.map((p) => p.href))).size).toBe(8);
  });
});
