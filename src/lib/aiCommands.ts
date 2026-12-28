export const AI_TASKS = [
  { code: "T01", label: "Organiser le dossier Google Drive", area: "Préparation", target: "property" },
  { code: "T02", label: "Améliorer les photos", area: "Préparation", target: "property" },
  { code: "T03", label: "Sélectionner les photos (site : 15+ si disponibles)", area: "Préparation", target: "property" },
  { code: "T04", label: "Préparer le descriptif", area: "Préparation", target: "property" },
  { code: "T05", label: "Publier / mettre à jour le site", area: "Diffusion", target: "property" },
  { code: "T06", label: "Publier sur Facebook", area: "Diffusion", target: "property" },
  { code: "T07", label: "Publier sur Avito", area: "Diffusion", target: "property" },
  { code: "T08", label: "Publier sur Mubawab", area: "Diffusion", target: "property" },
  { code: "T09", label: "Mettre à jour le catalogue WhatsApp", area: "Diffusion", target: "property" },
  { code: "T10", label: "Vérifier les commentaires Facebook", area: "Prospection", target: "optional" },
  { code: "T11", label: "Chercher des clients directs", area: "Prospection", target: "optional" },
  { code: "T12", label: "Chercher des propriétaires directs", area: "Prospection", target: "optional" },
  { code: "T13", label: "Qualifier une demande client", area: "Suivi", target: "details" },
  { code: "T14", label: "Préparer le suivi client", area: "Suivi", target: "details" },
  { code: "T15", label: "Préparer contrat / reçu", area: "Suivi", target: "details" },
  { code: "T16", label: "Préparer un article SEO / GEO", area: "Site", target: "details" },
  { code: "T17", label: "Vérifier / corriger une fiche", area: "Site", target: "property" },
  { code: "T18", label: "Repérer les doublons ou données inutiles", area: "Site", target: "optional" },
  { code: "T19", label: "Analyser les statistiques", area: "Analyse", target: "optional" },
] as const;

export type AITaskCode = typeof AI_TASKS[number]["code"];
export type AICommandStatus = "queued" | "running" | "needs_attention" | "done" | "failed" | "cancelled";
export type AICommandMode = "prepare" | "execute";

export const AI_STATUS_LABELS: Record<AICommandStatus, string> = {
  queued: "En attente",
  running: "En cours",
  needs_attention: "À valider",
  done: "Terminé",
  failed: "Bloqué",
  cancelled: "Annulé",
};

export function validateCommand(taskCode: AITaskCode, propertyId: string, instructions: string) {
  const task = AI_TASKS.find((t) => t.code === taskCode);
  if (!task) return "Sélectionnez une tâche.";
  if (task.target === "property" && !propertyId && !instructions.trim()) return "Sélectionnez le bien ou indiquez sa référence / dossier Drive.";
  if (task.target === "details" && !instructions.trim()) return "Précisez la demande.";
  if (instructions.length > 4000) return "4000 caractères maximum.";
  return null;
}

export function canTransition(from: AICommandStatus, to: AICommandStatus) {
  return (from === "queued" && ["running", "cancelled"].includes(to))
    || (from === "running" && ["done", "needs_attention", "failed"].includes(to))
    || (from === "needs_attention" && to === "cancelled");
}
