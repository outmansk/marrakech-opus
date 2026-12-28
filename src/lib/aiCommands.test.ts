import { describe, expect, it } from "vitest";
import { AI_TASKS, validateCommand, canTransition } from "./aiCommands";

describe("Commandes IA", () => {
  it("répertorie exactement les 19 tâches métier sans scripts vidéo", () => {
    expect(AI_TASKS).toHaveLength(19);
    expect(new Set(AI_TASKS.map(t => t.code)).size).toBe(19);
    expect(AI_TASKS.some(t => /vidéo|reels|YouTube/i.test(t.label))).toBe(false);
  });
  it("demande une référence ou des détails pour la publication", () => {
    expect(validateCommand("T07", "", "")).toBeTruthy();
    expect(validateCommand("T07", "bien-123", "")).toBeNull();
    expect(validateCommand("T07", "", "Dossier Drive villa Tazinsky")).toBeNull();
    expect(validateCommand("T10", "", "")).toBeNull();
    expect(validateCommand("T15", "", "")).toBeTruthy();
  });
  it("ne relance jamais une commande déjà traitée", () => {
    expect(canTransition("queued", "running")).toBe(true);
    expect(canTransition("running", "running")).toBe(false);
    expect(canTransition("queued", "done")).toBe(false);
    expect(canTransition("done", "running")).toBe(false);
    expect(canTransition("failed", "queued")).toBe(false);
    expect(canTransition("running", "needs_attention")).toBe(true);
  });
});
