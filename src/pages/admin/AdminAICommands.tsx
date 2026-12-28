import { useRef, useState } from "react";
import { Bot, Clock3, RefreshCw, Send, CheckCircle2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, EmptyState, ErrorState, SelectField } from "@/components/admin/ui";
import { btn, field } from "@/components/admin/styles";
import { useProperties } from "@/hooks/useBiens";
import { useAICommands, useSubmitAICommand, useUpdateAICommand, type AICommand } from "@/hooks/useAICommands";
import { AI_TASKS, AI_STATUS_LABELS, validateCommand, type AICommandMode, type AITaskCode, type AICommandStatus } from "@/lib/aiCommands";
import { cn } from "@/lib/utils";

const tone: Record<AICommandStatus, string> = {
  queued: "bg-amber-100 text-amber-900",
  running: "bg-blue-100 text-blue-900",
  needs_attention: "bg-amber-100 text-amber-900",
  done: "bg-emerald-100 text-emerald-900",
  failed: "bg-red-100 text-red-900",
  cancelled: "bg-muted text-muted-foreground",
};

function displayDate(value: string) {
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Casablanca" }).format(new Date(value));
}

function CommandCard({ command }: { command: AICommand }) {
  const update = useUpdateAICommand();
  const [result, setResult] = useState(command.result);
  const name = AI_TASKS.find((t) => t.code === command.task_code)?.label ?? command.task_code;

  const change = (status: AICommandStatus) => {
    const needsResult = ["done", "failed", "needs_attention"].includes(status);
    if (needsResult && !result.trim()) {
      toast.error("Indiquez le résultat ou le blocage.");
      return;
    }
    update.mutate({ id: command.id, from: command.status, status, result: result.trim() }, {
      onSuccess: () => toast.success("Statut enregistré."),
      onError: (error) => toast.error(error.message || "Impossible de modifier le statut."),
    });
  };

  return (
    <article aria-label={`Commande ${command.id}`} className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-muted-foreground">{command.task_code} · {displayDate(command.created_at)}</p>
          <h3 className="mt-1 text-[17px] font-semibold leading-tight">{name}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{command.property_label || "Sans bien spécifié"} · {command.mode === "prepare" ? "Préparation uniquement" : "Exécution demandée"}</p>
          {command.property_id && <p className="mt-1 break-all text-xs text-muted-foreground">ID du bien : {command.property_id}</p>}
        </div>
        <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", tone[command.status])}>{AI_STATUS_LABELS[command.status]}</span>
      </div>
      {command.instructions && <p className="mt-3 whitespace-pre-wrap break-words rounded-md bg-muted/50 p-3 text-sm">{command.instructions}</p>}
      <p className="mt-3 break-all font-mono text-[11px] text-muted-foreground">Réf. {command.id}</p>
      {command.started_at && <p className="mt-1 text-xs text-muted-foreground">Prise en charge : {displayDate(command.started_at)}</p>}
      {command.completed_at && <p className="mt-1 text-xs text-muted-foreground">Clôturée : {displayDate(command.completed_at)}</p>}
      {command.result && command.status !== "running" && <div className="mt-3 rounded-lg border border-border p-3"><p className="mb-1 text-xs font-semibold text-muted-foreground">Résultat</p><p className="whitespace-pre-wrap break-words text-sm">{command.result}</p></div>}
      {command.status === "queued" && <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={btn.primary} disabled={update.isPending} onClick={() => change("running")}>Prendre en charge</button>
        <button type="button" className={btn.outline} disabled={update.isPending} onClick={() => change("cancelled")}>Annuler</button>
      </div>}
      {command.status === "running" && <div className="mt-4 space-y-2 border-t border-border pt-4">
        <label className="block text-sm font-semibold" htmlFor={`result-${command.id}`}>Résultat / blocage</label>
        <textarea id={`result-${command.id}`} value={result} maxLength={6000} onChange={(e) => setResult(e.target.value)} className={cn(field.input, "h-24 py-2")} placeholder="Résultat vérifié, lien ou question à valider…" />
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn.primary} disabled={update.isPending || !result.trim()} onClick={() => change("done")}>Terminer</button>
          <button type="button" className={btn.outline} disabled={update.isPending || !result.trim()} onClick={() => change("needs_attention")}>À valider</button>
          <button type="button" className={btn.outline} disabled={update.isPending || !result.trim()} onClick={() => change("failed")}>Bloqué</button>
        </div>
      </div>}
      {command.status === "needs_attention" && <div className="mt-4 flex flex-wrap items-center gap-3">
        <p className="text-xs text-muted-foreground">Répondez dans ChatGPT ou envoyez une nouvelle commande avec la référence.</p>
        <button type="button" className={btn.outline} disabled={update.isPending} onClick={() => change("cancelled")}>Annuler</button>
      </div>}
    </article>
  );
}

export default function AdminAICommands() {
  const { data: commands = [], isLoading, isError, refetch, dataUpdatedAt } = useAICommands();
  const properties = useProperties();
  const submit = useSubmitAICommand();
  const [task, setTask] = useState<AITaskCode>("T10");
  const [propertyId, setPropertyId] = useState("");
  const [mode, setMode] = useState<AICommandMode>("prepare");
  const [instructions, setInstructions] = useState("");
  const [formError, setFormError] = useState("");
  const pendingId = useRef<string | null>(null);
  const submitting = useRef(false);
  const active = commands.filter((c) => ["queued", "running", "needs_attention"].includes(c.status));
  const history = commands.filter((c) => !active.some((a) => a.id === c.id));
  const selected = properties.data?.find((p) => p.id === propertyId);
  const propertyLabel = selected ? [selected.reference, selected.titre, selected.quartier].filter(Boolean).join(" · ").slice(0, 300) : null;

  function changeForm() {
    pendingId.current = null;
    setFormError("");
  }

  function launch(e: React.FormEvent) {
    e.preventDefault();
    if (submitting.current || isError || isLoading) return;
    const err = validateCommand(task, propertyId, instructions);
    if (err) { setFormError(err); return; }
    pendingId.current ??= crypto.randomUUID();
    submitting.current = true;
    submit.mutate({
      id: pendingId.current,
      task_code: task,
      property_id: propertyId || null,
      property_label: propertyLabel,
      mode,
      instructions: instructions.trim(),
    }, {
      onSuccess: () => {
        pendingId.current = null;
        setInstructions("");
        setFormError("");
        toast.success("Commande enregistrée dans la file.");
      },
      onError: () => setFormError("Enregistrement non confirmé. Réessayez avec la même commande pour éviter un doublon."),
      onSettled: () => { submitting.current = false; },
    });
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-5 sm:px-6 lg:p-8">
      <PageHeader title="Commandes IA">
        <button type="button" className={btn.outline} onClick={() => refetch()}><RefreshCw size={16} /> Actualiser</button>
      </PageHeader>
      <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary-soft p-4">
        <Bot aria-hidden="true" className="mt-1 shrink-0 text-primary" size={24} />
        <div>
          <p className="font-semibold">Centre de commande Live In Marrakech</p>
          <p className="mt-1 text-sm text-muted-foreground">Choisissez une tâche, un bien et le mode de travail. Les commandes enregistrées attendent la prochaine prise en charge du Dot ; le délai dépend de son contrôle automatique et de sa disponibilité.</p>
        </div>
      </div>
      {isError && <ErrorState title="La file de commandes est indisponible. Vérifiez que la migration Supabase Commandes IA a été appliquée." onRetry={() => refetch()} />}
      <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
        <h2 className="mb-4 flex items-center gap-2 font-serif text-2xl font-semibold">Nouvelle commande</h2>
        <form onSubmit={launch}>
          <fieldset disabled={submit.isPending} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label className={field.label}>Tâche</label>
              <SelectField label="Tâche" value={task} onChange={(v) => { setTask(v as AITaskCode); changeForm(); }}>
                {Array.from(new Set(AI_TASKS.map((t) => t.area))).map((area) => <optgroup label={area} key={area}>{AI_TASKS.filter((t) => t.area === area).map((t) => <option key={t.code} value={t.code}>{t.code} · {t.label}</option>)}</optgroup>)}
              </SelectField>
            </div>
            <div className="space-y-1.5">
              <label className={field.label}>Bien</label>
              <SelectField label="Bien" value={propertyId} onChange={(v) => { setPropertyId(v); changeForm(); }}>
                <option value="">Aucun / à préciser</option>
                {(properties.data ?? []).map((p) => <option value={p.id} key={p.id}>{[p.reference, p.titre, p.quartier].filter(Boolean).join(" · ")}</option>)}
              </SelectField>
              {properties.isError && <p className={field.help}>Liste indisponible : indiquez la référence du bien dans les instructions.</p>}
            </div>
          </div>
          <fieldset className="space-y-2">
            <legend className={field.label}>Mode</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {([{ value: "prepare", label: "Préparer seulement", help: "Brouillon / recherche, sans diffusion." }, { value: "execute", label: "Exécuter", help: "Réaliser la tâche explicitement demandée." }] as const).map((option) => (
                <label key={option.value} className={cn("flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm", mode === option.value ? "border-primary bg-primary-soft/50" : "border-border")}>
                  <input type="radio" className="mt-1 accent-primary" name="mode" value={option.value} checked={mode === option.value} onChange={() => { setMode(option.value); changeForm(); }} />
                  <span><span className="block font-semibold">{option.label}</span><span className="block text-xs text-muted-foreground">{option.help}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="space-y-1.5">
            <label className={field.label} htmlFor="ai-instructions">Instructions complémentaires</label>
            <textarea id="ai-instructions" className={cn(field.input, "h-28 py-2")} value={instructions} maxLength={4000} onChange={(e) => { setInstructions(e.target.value); changeForm(); }} placeholder="Ex. Prix 30 000 DH, caution 2 mois, groupes de conciergerie." />
          </div>
          <p className="text-xs text-muted-foreground">Les envois privés WhatsApp, dépenses, suppressions définitives et actes nécessitant une validation ne sont pas déclenchés automatiquement. Aucun mot de passe dans les instructions.</p>
          {formError && <p role="alert" className="text-sm font-medium text-destructive">{formError}</p>}
          <button type="submit" className={cn(btn.primary, "w-full sm:w-auto")} disabled={submit.isPending || isLoading || isError}>
            <Send size={16} /> {submit.isPending ? "Enregistrement…" : "Lancer la commande"}
          </button>
          </fieldset>
        </form>
      </section>
      <div aria-label="Indicateurs de commandes" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([
          { label: "En attente", n: commands.filter((c) => c.status === "queued").length, icon: Clock3 },
          { label: "En cours", n: commands.filter((c) => c.status === "running").length, icon: Bot },
          { label: "À valider", n: commands.filter((c) => c.status === "needs_attention").length, icon: AlertCircle },
          { label: "Terminées", n: commands.filter((c) => c.status === "done").length, icon: CheckCircle2 },
        ]).map(({ label, n, icon: Icon }) => <div className="rounded-xl border border-border bg-card p-3.5" key={label}><Icon size={18} className="text-primary" /><p className="mt-2 text-2xl font-semibold">{n}</p><p className="text-xs text-muted-foreground">{label}</p></div>)}
      </div>
      <section aria-label="Commandes actives" className="space-y-3">
        <h2 className="font-serif text-2xl font-semibold">Commandes actives</h2>
        {dataUpdatedAt > 0 && <p className="text-xs text-muted-foreground">Dernière lecture : {displayDate(new Date(dataUpdatedAt).toISOString())}</p>}
        {isLoading ? <p>Chargement…</p> : !isError && active.length === 0 ? <EmptyState title="Aucune commande active" text="Lancez une tâche pour l’ajouter à la file." /> : [...active].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((c) => <CommandCard key={c.id} command={c} />)}
      </section>
      <section aria-label="Historique des commandes" className="space-y-3">
        <h2 className="font-serif text-2xl font-semibold">Historique</h2>
        {!isLoading && !isError && history.length === 0 && <p className="text-sm text-muted-foreground">Aucune commande clôturée.</p>}
        {history.map((c) => <CommandCard key={c.id} command={c} />)}
      </section>
    </div>
  );
}
