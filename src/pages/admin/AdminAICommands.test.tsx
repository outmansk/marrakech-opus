import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import AdminAICommands from "./AdminAICommands";
import type { AICommand } from "@/hooks/useAICommands";

const mock = vi.hoisted(() => ({
  submit: vi.fn(),
  update: vi.fn(),
  commands: [] as AICommand[],
}));
vi.mock("@/hooks/useBiens", () => ({ useProperties: () => ({ data: [{ id: "property-1", titre: "Villa Tazinsky", reference: "DP-26-TAZIN", quartier: "Route de Tameslouht" }] }) }));
vi.mock("@/hooks/useAICommands", () => ({
  useAICommands: () => ({ data: mock.commands, isLoading: false, isError: false, refetch: vi.fn(), dataUpdatedAt: 1 }),
  useSubmitAICommand: () => ({ mutate: mock.submit, isPending: false }),
  useUpdateAICommand: () => ({ mutate: mock.update, isPending: false }),
}));

const queued: AICommand = {
  id: "11111111-1111-4111-8111-111111111111", created_by: "owner", task_code: "T07",
  property_id: "property-1", property_label: "DP-26-TAZIN · Villa Tazinsky",
  mode: "execute", instructions: "30 000 DH", status: "queued", result: "",
  created_at: "2026-12-28T18:50:00Z", updated_at: "2026-12-28T18:50:00Z", started_at: null, completed_at: null,
};

describe("Onglet Commandes IA", () => {
  it("soumet une demande structurée et choisit explicitement le mode", async () => {
    mock.commands = [];
    mock.submit.mockClear();
    render(<AdminAICommands />);
    fireEvent.change(screen.getByLabelText("Tâche"), { target: { value: "T07" } });
    fireEvent.click(screen.getByRole("button", { name: "Lancer la commande" }));
    expect(screen.getByRole("alert").textContent).toMatch(/bien/);
    expect(mock.submit).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Bien"), { target: { value: "property-1" } });
    fireEvent.click(screen.getByRole("radio", { name: /Exécuter/ }));
    fireEvent.change(screen.getByLabelText("Instructions complémentaires"), { target: { value: "30 000 DH, 2 mois caution" } });
    fireEvent.click(screen.getByRole("button", { name: "Lancer la commande" }));
    await waitFor(() => expect(mock.submit).toHaveBeenCalledTimes(1));
    expect(mock.submit.mock.calls[0][0]).toMatchObject({ task_code: "T07", property_id: "property-1", mode: "execute", instructions: "30 000 DH, 2 mois caution" });
  });
  it("prend en charge la commande exacte sans refaire les terminées", () => {
    mock.commands = [queued, { ...queued, id: "22222222-2222-4222-8222-222222222222", status: "done", result: "Publié et vérifié" }];
    mock.update.mockClear();
    render(<AdminAICommands />);
    const active = screen.getByRole("article", { name: `Commande ${queued.id}` });
    fireEvent.click(within(active).getByRole("button", { name: "Prendre en charge" }));
    expect(mock.update.mock.calls[0][0]).toMatchObject({ id: queued.id, from: "queued", status: "running" });
    const done = screen.getByRole("article", { name: "Commande 22222222-2222-4222-8222-222222222222" });
    expect(within(done).queryByRole("button", { name: "Prendre en charge" })).toBeNull();
    expect(within(done).getByText("Publié et vérifié")).toBeTruthy();
  });
});
