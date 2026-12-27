import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CopySharedSheet } from "@/components/CopySharedSheet";
import { getSafeRedirect } from "@/lib/auth/redirect";
import { redactShareToken } from "@/lib/redact-share-token";
import { copySharedSheet, saveSheet } from "@/lib/sheets.functions";

const TOKEN = "graphs-" + "ab".repeat(24);
const VERSION = "2026-12-08T12:00:00+00:00";

interface Row {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  draft_content: { problemIds: string[] };
  updated_at: string;
  published_at: string | null;
}

const state = vi.hoisted(() => ({
  rows: [] as unknown[],
  snapshot: null as unknown,
  failure: null as { code: string } | null,
  user: null as { id: string } | null,
}));

vi.mock("@/lib/auth/auth.middleware", () => ({ authMiddleware: {} }));
vi.mock("@/lib/auth/auth.functions", () => ({ getCurrentUser: async () => state.user }));
vi.mock("@tanstack/react-start/server", () => ({ setResponseHeader: vi.fn() }));
vi.mock("@tanstack/react-start", () => {
  const rows = () => state.rows as Record<string, unknown>[];
  const supabase = {
    rpc: async (name: string, args: { p_token: string }) => ({
      data:
        name === "read_shared_sheet" && args.p_token === "graphs-" + "ab".repeat(24)
          ? state.snapshot
          : null,
      error: null,
    }),
    from: () => ({
      insert: async (row: Record<string, unknown>) => {
        if (state.failure) return { error: state.failure };
        if (rows().some(({ id }) => id === row.id)) return { error: { code: "23505" } };
        rows().push({ ...row, updated_at: "2026-12-08T12:00:00+00:00", published_at: null });
        return { error: null };
      },
      update: (draft: object) => {
        const filters: [string, unknown][] = [];
        const query = {
          eq: (key: string, value: unknown) => (filters.push([key, value]), query),
          select: () => query,
          maybeSingle: async () => {
            const row = rows().find((entry) => filters.every(([k, v]) => entry[k] === v));
            return { data: row ? Object.assign(row, draft) : null, error: null };
          },
        };
        return query;
      },
    }),
  };
  return {
    createServerFn: () => {
      let parse = (input: unknown) => input;
      const builder = {
        middleware: () => builder,
        validator: (schema: { parse: typeof parse }) => (
          (parse = (input) => schema.parse(input)),
          builder
        ),
        handler: (handler: (args: unknown) => unknown) => async (input?: { data: unknown }) =>
          handler({ data: parse(input?.data), context: { user: state.user, supabase } }),
      };
      return builder;
    },
  };
});

const rows = () => state.rows as Row[];
const button = () => screen.getByRole("button", { name: "Copy to My Sheets" });

beforeEach(() => {
  state.rows = [];
  state.failure = null;
  state.user = { id: "00000000-0000-4000-8000-000000000201" };
  state.snapshot = {
    title: "Graphs",
    description: "Week one",
    problemIds: ["gfg-dfs", "gfg-bfs"],
  };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("copy a shared sheet", () => {
  it("saves a private draft in the shared order and links to it", async () => {
    render(<CopySharedSheet token={TOKEN} />);
    fireEvent.click(button());
    const link = await screen.findByRole("link", { name: "Open My Sheets" });
    expect(link.getAttribute("href")).toBe("/sheets");
    expect(rows()).toMatchObject([
      {
        owner_id: state.user!.id,
        title: "Graphs",
        description: "Week one",
        draft_content: { problemIds: ["gfg-dfs", "gfg-bfs"] },
        published_at: null,
      },
    ]);
  });

  it("creates one copy per viewer when requests repeat", async () => {
    const results = await Promise.all([
      copySharedSheet({ data: TOKEN }),
      copySharedSheet({ data: TOKEN }),
    ]);
    expect(results.map(({ status }) => status).sort()).toEqual(["copied", "exists"]);
    expect(rows()).toHaveLength(1);

    render(<CopySharedSheet token={TOKEN} />);
    fireEvent.click(button());
    await screen.findByText(/already have a copy/);

    state.user = { id: "00000000-0000-4000-8000-000000000202" };
    expect((await copySharedSheet({ data: TOKEN })).status).toBe("copied");
    expect(rows()).toHaveLength(2);
  });

  it("reports an expired or revoked link without creating a sheet", async () => {
    state.snapshot = null;
    render(<CopySharedSheet token={TOKEN} />);
    fireEvent.click(button());
    await screen.findByText(/no longer available/);
    expect(screen.queryByRole("link")).toBeNull();
    expect(rows()).toHaveLength(0);
  });

  it("leaves out problems that left the catalog and says so", async () => {
    state.snapshot = { title: "Graphs", description: "", problemIds: ["gone", "gfg-bfs"] };
    render(<CopySharedSheet token={TOKEN} />);
    fireEvent.click(button());
    await screen.findByText(/without 1 problem that is/);
    expect(rows()[0].draft_content.problemIds).toEqual(["gfg-bfs"]);
  });

  it("can be retried after a failure", async () => {
    state.failure = { code: "08006" };
    render(<CopySharedSheet token={TOKEN} />);
    fireEvent.click(button());
    expect((await screen.findByRole("alert")).textContent).toContain("Try again");
    state.failure = null;
    fireEvent.click(button());
    await screen.findByText(/Saved a private copy/);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("sends guests to sign in and back to the same sheet", async () => {
    state.user = null;
    const assign = vi.fn();
    vi.stubGlobal("location", { assign });
    render(<CopySharedSheet token={TOKEN} />);
    await act(async () => fireEvent.click(button()));
    const target = new URL(assign.mock.calls[0][0], "https://studio.example");
    expect(target.pathname).toBe("/login");
    expect(getSafeRedirect(target.searchParams.get("next"))).toBe(`/s/${TOKEN}`);
    expect(rows()).toHaveLength(0);
  });

  it("produces a draft the normal editor can save after the source changes", async () => {
    await copySharedSheet({ data: TOKEN });
    state.snapshot = { title: "Changed", description: "", problemIds: ["gfg-insertion-sort"] };
    expect(rows()[0].title).toBe("Graphs");
    const saved = await saveSheet({
      data: {
        id: rows()[0].id,
        updatedAt: VERSION,
        title: "Mine",
        description: "",
        problemIds: ["gfg-bfs"],
      },
    });
    expect(saved).toMatchObject({ title: "Mine", problemIds: ["gfg-bfs"], publishedAt: null });
  });

  it("keeps share links out of analytics URLs", () => {
    const next = encodeURIComponent(`/s/${TOKEN}`);
    expect(redactShareToken({ url: `https://x.test/login?next=${next}&error=a` }).url).toBe(
      "https://x.test/login?next=%2Fs%2Fredacted&error=a",
    );
    expect(redactShareToken({ url: `https://x.test/login?next=/s/${TOKEN}` }).url).not.toContain(
      TOKEN,
    );
    expect(redactShareToken({ url: "https://x.test/topics/graphs" }).url).toBe(
      "https://x.test/topics/graphs",
    );
  });
});
