import { beforeEach, describe, expect, it, vi } from "vitest";

// The organizer check and the database are replaced with fakes, so this exercises the real saveSeason logic.
const upserts: Record<string, unknown>[] = [];
let isAdmin = true;

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/admin", () => ({
  requireAdminForAction: async () =>
    isAdmin
      ? {
          supabase: {
            from: () => ({
              select: async () => ({
                data: [
                  { number: 1, starts_on: "2026-06-07", ends_on: "2026-09-07" },
                  { number: 2, starts_on: "2026-11-01", ends_on: "2026-12-20" },
                ],
                error: null,
              }),
              upsert: async (row: Record<string, unknown>) => {
                upserts.push(row);
                return { error: null };
              },
            }),
          },
        }
      : null,
}));

import { saveSeason } from "./actions";

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.set(k, v);
  return data;
};
const season2 = { number: "2", startsOn: "2026-11-01", endsOn: "2026-12-20" };

beforeEach(() => {
  upserts.length = 0;
  isAdmin = true;
});

describe("saveSeason", () => {
  it("saves a season's dates", async () => {
    const result = await saveSeason({}, form(season2));
    expect(result.ok).toBeTruthy();
    expect(upserts).toEqual([{ number: 2, starts_on: "2026-11-01", ends_on: "2026-12-20" }]);
  });

  it("refuses anyone who isn't an organizer", async () => {
    isAdmin = false;
    const result = await saveSeason({}, form(season2));
    expect(result.errors?.[0]).toMatch(/organizers/);
    expect(upserts).toHaveLength(0);
  });

  it("refuses overlapping dates", async () => {
    const result = await saveSeason({}, form({ number: "3", startsOn: "2026-12-01", endsOn: "2027-01-01" }));
    expect(result.errors?.[0]).toMatch(/overlap/);
    expect(upserts).toHaveLength(0);
  });
});
