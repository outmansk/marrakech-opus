import { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Clock, Download, FileCheck2, Loader2, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { ContratCard, ContratHeading, ContratLoadError, ContratLoading, ContratMentions, ContratProblem, ContratShell } from "@/components/contrats/ContratUi";
import { contratUi } from "@/components/contrats/styles";
import {
  JETON_CONTRAT_RE,
  ROLE_COURT,
  ROLE_LABELS,
  contratAvancement,
  contratReference,
  downloadDataUrl,
  downloadPreuvePdf,
  formatContratDate,
  formatContratSigneLe,
  signatureFileName,
  type ContratSignataire,
  type ContratSuivi as ContratSuiviData,
} from "@/lib/contrats";

/*
 * Lien de suivi de l'agence (/contrat/suivi/:jeton), en lecture seule : qui a signé et quand, chaque signature
 * en image dès qu'elle est faite (à placer dans le contrat de l'agence), puis la preuve de signature en PDF.
 * Il ne permet pas de signer. Français uniquement, jamais pré-rendu.
 */

const SHELL_TITLE = "Suivi du contrat – Live In Marrakech";

async function fetchSuivi(jeton: string) {
  const { data, error } = await supabase.rpc("contrat_suivi", { p_jeton: jeton });
  if (error) throw error;
  return (data ?? null) as unknown as ContratSuiviData | null;
}

function useDownload() {
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  const run = async (task: () => Promise<void>) => {
    setState("busy");
    try {
      await task();
      setState("idle");
    } catch {
      setState("error");
    }
  };
  return { state, run };
}

function Signataire({ numero, s }: { numero: number; s: ContratSignataire }) {
  const dl = useDownload();
  return (
    <li className="flex flex-col gap-3 border-b border-border pb-4 last:border-0 last:pb-0">
      <div className="flex flex-col gap-1">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{ROLE_LABELS[s.role]}</span>
        <span className="text-base font-medium">{s.nom || s.nom_prevu}</span>
        {s.signe && s.signe_le ? (
          <span className="inline-flex w-fit items-center gap-1 rounded-full bg-success px-2.5 py-1 text-xs font-semibold text-success-foreground"><CheckCircle2 size={14} aria-hidden="true" />Signé le {formatContratSigneLe(s.signe_le)}</span>
        ) : (
          <span className="inline-flex w-fit items-center gap-1 rounded-full bg-[hsl(38_60%_92%)] px-2.5 py-1 text-xs font-semibold text-[hsl(30_60%_28%)]"><Clock size={14} aria-hidden="true" />Pas encore signé</span>
        )}
      </div>
      {s.signe && s.signature && (
        <>
          <div className="rounded-md border border-border bg-white p-3">
            <img src={s.signature} alt={`Signature de ${s.nom || s.nom_prevu}`} className="mx-auto block h-auto max-h-40 w-auto max-w-full" />
          </div>
          <button type="button" disabled={dl.state === "busy"} onClick={() => void dl.run(() => downloadDataUrl(s.signature!, signatureFileName(numero, s.role)))} className={contratUi.outlineBtn}>
            {dl.state === "busy" ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Download size={18} aria-hidden="true" />}
            Télécharger la signature (image PNG)
          </button>
          {dl.state === "error" && <p role="alert" className={cn(contratUi.errorText, "m-0")}><AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />Le téléchargement a échoué. Réessayez.</p>}
        </>
      )}
    </li>
  );
}

function PreuveButton({ contrat }: { contrat: ContratSuiviData }) {
  const dl = useDownload();
  return (
    <div className="flex flex-col gap-2">
      <button type="button" disabled={dl.state === "busy"} onClick={() => void dl.run(() => downloadPreuvePdf(contrat))} className={contratUi.primaryBtn}>
        {dl.state === "busy" ? <Loader2 size={20} className="animate-spin" aria-hidden="true" /> : <FileCheck2 size={20} aria-hidden="true" />}
        Télécharger la preuve de signature (PDF)
      </button>
      {dl.state === "error" && <p role="alert" className={cn(contratUi.errorText, "m-0")}><AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />Le PDF n’a pas pu être créé. Réessayez.</p>}
    </div>
  );
}

export default function ContratSuivi() {
  const { jeton = "" } = useParams();
  const valid = JETON_CONTRAT_RE.test(jeton);
  const { data: contrat, isPending, isError, isFetching, refetch, dataUpdatedAt } = useQuery({
    queryKey: ["contrat-suivi", jeton],
    queryFn: () => fetchSuivi(jeton),
    enabled: valid,
    retry: 1,
    staleTime: 0,
    refetchOnWindowFocus: true,
    // Tant que le contrat n'est pas signé par les deux, la page se met à jour toute seule.
    refetchInterval: (query) => (query.state.data?.statut === "signe" ? false : 30_000),
  });

  if (!valid) return <ContratProblem shellTitle={SHELL_TITLE} title="Lien incomplet" text="Ce lien de suivi n’est pas complet. Ouvrez de nouveau le lien enregistré." />;
  if (isPending) return <ContratLoading shellTitle={SHELL_TITLE} text="Chargement du suivi…" />;
  if (isError) return <ContratLoadError shellTitle={SHELL_TITLE} text="Le suivi n’a pas pu être chargé. Vérifiez votre connexion." onRetry={() => void refetch()} />;
  if (!contrat) return <ContratProblem shellTitle={SHELL_TITLE} title="Suivi introuvable" text="Ce lien de suivi n’est pas valide, ou le contrat a été supprimé." />;

  const av = contratAvancement(contrat);
  const parties = [...contrat.signataires].sort((a, b) => (a.role === "proprietaire" ? -1 : b.role === "proprietaire" ? 1 : 0));
  const attente = av.enAttente.map((s) => `${s.nom_prevu} (${ROLE_COURT[s.role]})`).join(" et ");
  const majA = new Date(dataUpdatedAt).toLocaleTimeString("fr-FR", { timeZone: "Africa/Casablanca", hour: "2-digit", minute: "2-digit" });

  return (
    <ContratShell title={SHELL_TITLE}>
      <ContratHeading titre={contrat.titre}>Contrat {contratReference(contrat.numero)} · suivi de l’agence</ContratHeading>

      {av.complet ? (
        <section role="status" className="flex flex-col items-center gap-2 rounded-[10px] border border-[hsl(92_25%_80%)] bg-success p-5 text-center">
          <CheckCircle2 size={36} className="text-success-foreground" aria-hidden="true" />
          <p className="m-0 font-serif text-[22px] font-semibold leading-snug text-success-foreground">Signé par les deux parties.</p>
          <p className="m-0 text-sm text-success-foreground">Finalisé le {formatContratSigneLe(contrat.signe_le!)} (heure de Marrakech). Téléchargez les deux signatures ci-dessous pour les placer dans votre contrat.</p>
        </section>
      ) : contrat.expire ? (
        <section role="status" className="flex flex-col gap-1.5 rounded-[10px] border border-border bg-card p-5">
          <p className="m-0 flex items-center gap-2 font-semibold"><AlertCircle size={18} className="text-accent" aria-hidden="true" />{av.resume}</p>
          <p className="m-0 text-sm text-muted-foreground">Les liens de signature ont expiré le {formatContratDate(contrat.expire_le)}. Créez un nouveau contrat pour obtenir de nouveaux liens.</p>
        </section>
      ) : (
        <section role="status" className="flex flex-col gap-1.5 rounded-[10px] border border-border bg-card p-5">
          <p className="m-0 flex items-center gap-2 font-semibold"><Clock size={18} className="text-accent" aria-hidden="true" />{av.resume}</p>
          <p className="m-0 text-sm text-muted-foreground">
            En attente de {attente}. Liens valables jusqu’au {formatContratDate(contrat.expire_le)}. Cette page se met à jour toute seule.
          </p>
        </section>
      )}

      <ContratCard title="Signatures">
        <ul className="m-0 flex list-none flex-col gap-4 p-0">
          {parties.map((s) => <Signataire key={s.role} numero={contrat.numero} s={s} />)}
        </ul>
      </ContratCard>

      {av.complet && <PreuveButton contrat={contrat} />}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>Mis à jour à {majA}</span>
        <button type="button" onClick={() => void refetch()} disabled={isFetching} className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 font-semibold text-foreground hover:bg-muted disabled:opacity-60">
          <RefreshCw size={14} className={isFetching ? "animate-spin" : undefined} aria-hidden="true" />Actualiser
        </button>
      </div>

      <p className="m-0 rounded-md border-l-[3px] border-accent bg-card px-4 py-3 text-sm leading-relaxed">
        Ce lien est réservé à l’agence : il donne accès aux signatures. Ne l’envoyez pas aux signataires. Il ne permet pas de signer.
      </p>
      <ContratMentions signataire={false} />
    </ContratShell>
  );
}
