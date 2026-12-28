import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { Database } from "@/integrations/supabase/types";
import { canTransition, type AICommandStatus } from "@/lib/aiCommands";

export type AICommand = Database["public"]["Tables"]["ai_commands"]["Row"];
type AICommandInsert = Database["public"]["Tables"]["ai_commands"]["Insert"];
const KEY = ["admin-ai-commands"] as const;

export function useAICommands() {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => {
      const { data, error } = await supabase.from("ai_commands").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    refetchInterval: 15000,
    retry: false,
  });
}

export function useSubmitAICommand() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (row: AICommandInsert) => {
      const { data, error } = await supabase.from("ai_commands").insert(row).select().single();
      if (error) {
        // A network interruption or retry after insertion must not create another command.
        if (row.id) {
          const existing = await supabase.from("ai_commands").select("*").eq("id", row.id).maybeSingle();
          if (existing.data) return existing.data;
        }
        throw error;
      }
      return data;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
  });
}

export function useUpdateAICommand() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, from, status, result }: { id: string; from: AICommandStatus; status: AICommandStatus; result: string }) => {
      if (!canTransition(from, status)) throw new Error("Transition de commande non autorisée.");
      // Compare-and-set is atomic: only one worker can claim a queued command.
      const { data, error } = await supabase.from("ai_commands").update({ status, result })
        .eq("id", id).eq("status", from).select("id").maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Le statut a déjà été modifié. Actualisez la liste.");
      return data;
    },
    onSettled: () => client.invalidateQueries({ queryKey: KEY }),
  });
}
