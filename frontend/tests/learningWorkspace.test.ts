import { afterEach, describe, expect, it, vi } from "vitest";
import { parseRoute, routeHash } from "../src/app/navigation";
import { readHistory, recordVisit, toggleSaved, writeHistory } from "../src/app/learningStorage";

afterEach(() => vi.unstubAllGlobals());

describe("workspace navigation", () => {
  it("round trips every page and module route", () => {
    for (const page of ["landing", "dashboard", "modules", "saved", "progress", "about", "guide", "hologram-setup", "status"] as const) {
      expect(parseRoute(routeHash({ page }))).toEqual({ page });
    }
    const route = { page: "module", moduleId: "pendulum" } as const;
    expect(parseRoute(routeHash(route))).toEqual(route);
    const setup = { page: "hologram-setup", moduleId: "pendulum" } as const;
    expect(parseRoute(routeHash(setup))).toEqual(setup);
  });

  it("opens the introduction at the root and the dashboard directly", () => {
    expect(parseRoute("")).toEqual({ page: "landing" });
    expect(parseRoute("#/")).toEqual({ page: "landing" });
    expect(routeHash({ page: "dashboard" })).toBe("#/dashboard");
    expect(parseRoute("#/dashboard")).toEqual({ page: "dashboard" });
  });

  it("falls back to the dashboard for unknown routes", () => {
    expect(parseRoute("#/missing")).toEqual({ page: "dashboard" });
  });
});

describe("learning history", () => {
  it("saves modules and keeps recent visits unique and ordered", () => {
    const initial = { saved: [], recent: [] };
    const saved = toggleSaved(initial, "pendulum");
    expect(saved.saved).toEqual(["pendulum"]);
    expect(toggleSaved(saved, "pendulum").saved).toEqual([]);
    const visited = recordVisit(recordVisit(recordVisit(saved, "pendulum"), "waves"), "pendulum");
    expect(visited.recent).toEqual(["pendulum", "waves"]);
  });

  it("persists history and tolerates unavailable storage", () => {
    let value: string | null = null;
    vi.stubGlobal("localStorage", {
      getItem: () => value,
      setItem: (_key: string, next: string) => { value = next; },
    });
    const history = { saved: ["pendulum"], recent: ["pendulum"] };
    writeHistory(history);
    expect(readHistory()).toEqual(history);
    vi.stubGlobal("localStorage", {
      getItem: () => { throw new Error("unavailable"); },
      setItem: () => { throw new Error("unavailable"); },
    });
    expect(readHistory()).toEqual({ saved: [], recent: [] });
    expect(() => writeHistory(history)).not.toThrow();
  });
});
