import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, ChevronDown, ChevronUp, Eraser, FileText, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import SignaturePad, { type SignaturePadHandle } from "@/components/bons/SignaturePad";
import {
  ContratCard,
  ContratHeading,
  ContratLoadError,
  ContratLoading,
  ContratMentions,
  ContratProblem,
  ContratShell,
  ContratTexte,
} from "@/components/contrats/ContratUi";
import { contratUi } from "@/components/contrats/styles";
import {
  JETON_CONTRAT_RE,
  ROLE_COURT,
  TEXTE_ACCEPTATION,
  contratErrorMessage,
  contratReference,
  formatContratSigneLe,
  formatContratDate,
  resumeLignes,
  sha256Hex,
  validateContrat,
  type ContratChamp,
  type ContratPublic,
  type ContratSaisie,
  type ContratSignataire,
} from "@/lib/contrats";

/*
 * Page de signature d'un contrat, ouverte par le lien secret envoyé sur WhatsApp. Français uniquement.
 * Courte : l'essentiel en quelques règles, le contrat complet à la demande (pages du PDF d'origine), puis la signature.
 * Le signataire ne reçoit rien ensuite : c'est l'agence qui récupère les signatures et envoie le contrat signé.
 */

type Loaded = { contrat: ContratPublic; integre: boolean };

async function fetchContrat(jeton: string): Promise<Loaded | null> {
  const { data, error } = await supabase.rpc("contrat_public", { p_jeton: jeton });
  if (error) throw error;
  const contrat = (data ?? null) as unknown as ContratPublic | null;
  if (!contrat) return null;
  // Le navigateur recalcule l'empreinte du texte reçu : c'est elle qui sera renvoyée à la signature.
  const integre = (await sha256Hex(contrat.texte)) === contrat.empreinte_texte;
  return { contrat, integre };
}

async function fetchPages(jeton: string): Promise<string[]> {
  const { data, error } = await supabase.rpc("contrat_document", { p_jeton: jeton });
  if (error) throw error;
  return ((data ?? []) as unknown as string[]).filter((p) => typeof p === "string" && p.startsWith("data:image/"));
}

function prenomDe(s: ContratSignataire) {
  return (s.nom || s.nom_prevu).trim().split(/\s+/)[0] ?? "";
}

/** « Voir le contrat complet » : les pages du PDF d'origine, chargées seulement à l'ouverture. */
function ContratComplet({ jeton, contrat }: { jeton: string; contrat: ContratPublic }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const avecPages = contrat.nb_pages > 0;
  const pages = useQuery({
    queryKey: ["contrat-pages", jeton],
    queryFn: () => fetchPages(jeton),
    enabled: open && avecPages,
    staleTime: Infinity,
    retry: 1,
  });
  return (
    <div className="flex flex-col gap-3">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls={panelId} className={cn(contratUi.outlineBtn, "w-full justify-between")}>
        <span className="inline-flex items-center gap-2">
          <FileText size={18} aria-hidden="true" />
          {open ? "Masquer le contrat complet" : `Voir le contrat complet${avecPages ? ` (${contrat.nb_pages} page${contrat.nb_pages > 1 ? "s" : ""})` : ""}`}
        </span>
        {open ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
      </button>
      {open && (
        <div id={panelId} className="flex flex-col gap-3">
          {!avecPages ? (
            <ContratTexte texte={contrat.texte} />
          ) : pages.isPending ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground" aria-busy="true"><Loader2 size={18} className="animate-spin" aria-hidden="true" />Chargement du contrat…</div>
          ) : pages.isError ? (
            <div role="alert" className="flex flex-col items-start gap-2 text-sm">
              <p className={cn(contratUi.errorText, "m-0")}><AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />Le contrat n’a pas pu être affiché. Vérifiez votre connexion.</p>
              <button type="button" onClick={() => void pages.refetch()} className={contratUi.outlineBtn}>Réessayer</button>
            </div>
          ) : (
            <>
              {pages.data.map((src, i) => (
                <img key={i} src={src} alt={`Page ${i + 1} sur ${pages.data.length} du contrat`} loading="lazy" decoding="async"
                  className="block h-auto w-full rounded-md border border-border bg-white shadow-sm" />
              ))}
              <p className="m-0 text-xs text-muted-foreground">Pour agrandir une page, écartez deux doigts sur l’écran.</p>
              {/* Version texte du même contrat, pour les lecteurs d'écran. */}
              <div className="sr-only"><ContratTexte texte={contrat.texte} /></div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Merci({ contrat, moi, justSigned }: { contrat: ContratPublic; moi: ContratSignataire; justSigned: boolean }) {
  return (
    <ContratShell>
      <ContratHeading titre={contrat.titre}>Contrat {contratReference(contrat.numero)}</ContratHeading>
      <section className="flex flex-col items-center gap-3 rounded-[10px] border border-[hsl(92_25%_80%)] bg-success p-6 text-center" role="status">
        <CheckCircle2 size={40} className="text-success-foreground" aria-hidden="true" />
        <p className="m-0 font-serif text-[24px] font-semibold leading-snug text-success-foreground">
          {justSigned ? `Merci ${prenomDe(moi)}, votre signature est enregistrée.` : "Vous avez déjà signé ce contrat."}
        </p>
        {moi.signe_le && <p className="m-0 text-sm text-success-foreground">Signé le {formatContratSigneLe(moi.signe_le)} (heure de Marrakech).</p>}
        <p className="m-0 text-[15px] text-success-foreground">Live In Marrakech vous enverra le contrat signé par les deux parties.</p>
      </section>
      <ContratMentions />
    </ContratShell>
  );
}

export default function Contrat() {
  const { jeton = "" } = useParams();
  const queryClient = useQueryClient();
  const valid = JETON_CONTRAT_RE.test(jeton);
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["contrat", jeton],
    queryFn: () => fetchContrat(jeton),
    enabled: valid,
    retry: 1,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });

  const [saisie, setSaisie] = useState<ContratSaisie>({ nom: "", accepte: false });
  const [hasSignature, setHasSignature] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<ContratChamp, string>>>({});
  const [formError, setFormError] = useState("");
  const [sending, setSending] = useState(false);
  const [justSigned, setJustSigned] = useState(false);
  const padRef = useRef<SignaturePadHandle>(null);
  const ids = useId();
  const id = (name: string) => `${ids}-${name}`;
  const contrat = data?.contrat;
  const moi = contrat?.signataires.find((s) => s.role === contrat.mon_role);

  // Nom prérempli avec celui du contrat (modifiable).
  useEffect(() => {
    if (!moi) return;
    setSaisie((s) => (s.nom ? s : { ...s, nom: moi.nom_prevu }));
  }, [moi]);

  const set = <K extends keyof ContratSaisie>(key: K, value: ContratSaisie[K]) => {
    setSaisie((s) => ({ ...s, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const onSignatureChange = useCallback((value: boolean) => {
    setHasSignature(value);
    if (value) setErrors((e) => ({ ...e, signature: undefined }));
  }, []);

  if (!valid) return <ContratProblem title="Lien incomplet" text="Ce lien de contrat n’est pas complet. Ouvrez de nouveau le lien reçu sur WhatsApp, ou contactez l’agence." />;
  // isPending (et non isLoading) : une requête mise en pause, onglet en arrière-plan, reste « en chargement ».
  if (isPending) return <ContratLoading text="Chargement du contrat…" />;
  if (isError) return <ContratLoadError text="Le contrat n’a pas pu être chargé. Vérifiez votre connexion." onRetry={() => void refetch()} />;
  if (!contrat || !moi) return <ContratProblem title="Contrat introuvable" text="Ce lien n’est pas valide ou le contrat a été retiré par l’agence." />;
  if (moi.signe) return <Merci contrat={contrat} moi={moi} justSigned={justSigned} />;
  if (contrat.expire) return <ContratProblem title="Lien expiré" text="Le délai de signature de ce contrat est dépassé. Demandez un nouveau lien à Live In Marrakech." />;
  if (!data.integre) return <ContratProblem title="Contrat illisible" text="Le contrat reçu ne correspond pas à la version enregistrée. Rechargez la page ; si le problème continue, contactez l’agence." />;

  const lignes = resumeLignes(contrat.resume);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setFormError("");
    const found = validateContrat(saisie, hasSignature);
    const signature = hasSignature ? padRef.current?.toDataURL() ?? null : null;
    if (hasSignature && !signature) found.signature = "Signez dans le cadre avant de valider.";
    setErrors(found);
    const first = (["nom", "accepte", "signature"] as ContratChamp[]).find((k) => found[k]);
    if (first) {
      document.getElementById(id(first))?.focus({ preventScroll: false });
      setFormError("Certaines informations sont à compléter.");
      return;
    }
    setSending(true);
    try {
      // Empreinte recalculée au moment de signer, sur le contrat réellement reçu.
      const empreinte = await sha256Hex(contrat.texte);
      const { data: row, error } = await supabase.rpc("signer_contrat", {
        p_jeton: jeton,
        p_nom: saisie.nom.trim().replace(/\s+/g, " "),
        p_piece_identite: null,
        p_accepte: saisie.accepte,
        p_empreinte_texte: empreinte,
        p_signature: signature,
      });
      const next = (row ?? null) as unknown as ContratPublic | null;
      if (error || !next) {
        const problem = contratErrorMessage(error);
        if (problem.reload) void queryClient.invalidateQueries({ queryKey: ["contrat", jeton] });
        if (problem.field) setErrors((x) => ({ ...x, [problem.field!]: problem.message }));
        setFormError(problem.message);
        return;
      }
      queryClient.setQueryData<Loaded>(["contrat", jeton], { contrat: next, integre: true });
      setJustSigned(true);
      window.scrollTo(0, 0);
    } catch {
      setFormError(contratErrorMessage(null).message);
    } finally {
      setSending(false);
    }
  };

  const fieldError = (name: ContratChamp) => errors[name] && (
    <p id={id(`${name}-error`)} className={contratUi.errorText}><AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{errors[name]}</p>
  );
  const describe = (name: ContratChamp, extra?: string) => [errors[name] ? id(`${name}-error`) : null, extra].filter(Boolean).join(" ") || undefined;
  const border = (name: ContratChamp) => (errors[name] ? "border-destructive" : "border-input");

  return (
    <ContratShell>
      <ContratHeading titre={contrat.titre}>
        Contrat {contratReference(contrat.numero)} · vous signez en tant que <strong className="font-semibold text-foreground">{ROLE_COURT[contrat.mon_role]}</strong>
      </ContratHeading>

      <ContratCard title="L’essentiel du contrat">
        {lignes.length > 0 ? (
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {lignes.map((l) => (
              <li key={l} className="flex items-start gap-2.5 text-[15px] leading-relaxed">
                <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                <span>{l}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-[15px] leading-relaxed">Lisez le contrat complet avant de signer.</p>
        )}
        {lignes.length > 0 && <p className="m-0 text-xs text-muted-foreground">Résumé pour vous aider : seul le contrat complet fait foi.</p>}
        <ContratComplet jeton={jeton} contrat={contrat} />
      </ContratCard>

      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        <ContratCard title="Votre signature">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={id("nom")} className={contratUi.label}>Nom et prénom <span className="text-accent">*</span></label>
            <input id={id("nom")} type="text" autoComplete="name" required maxLength={120} value={saisie.nom} onChange={(e) => set("nom", e.target.value)}
              aria-invalid={!!errors.nom} aria-describedby={describe("nom")} className={cn(contratUi.input, border("nom"))} />
            {fieldError("nom")}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={id("accepte")} className="flex min-h-12 cursor-pointer items-start gap-3 rounded-md py-1">
              <input id={id("accepte")} type="checkbox" checked={saisie.accepte} onChange={(e) => set("accepte", e.target.checked)}
                aria-invalid={!!errors.accepte} aria-describedby={describe("accepte")}
                className="mt-0.5 h-6 w-6 shrink-0 cursor-pointer accent-[hsl(var(--accent))]" />
              <span className="text-[15px] font-medium leading-snug">{TEXTE_ACCEPTATION} <span className="text-accent">*</span></span>
            </label>
            {fieldError("accepte")}
          </div>

          <p id={id("signature-help")} className="m-0 text-sm text-muted-foreground">Signez avec votre doigt dans le cadre ci-dessous (ou avec la souris sur ordinateur).</p>
          <div id={id("signature")} tabIndex={-1} className="outline-none">
            <SignaturePad ref={padRef} onChange={onSignatureChange} invalid={!!errors.signature} describedBy={describe("signature", id("signature-help"))} />
          </div>
          {fieldError("signature")}
          <button type="button" onClick={() => padRef.current?.clear()} className={cn(contratUi.outlineBtn, "self-start")}>
            <Eraser size={18} aria-hidden="true" />Effacer et recommencer
          </button>
        </ContratCard>

        <div className="flex flex-col gap-3">
          {formError && <p role="alert" className={cn(contratUi.errorText, "rounded-md bg-[hsl(0_70%_97%)] p-3")}><AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{formError}</p>}
          <button type="submit" disabled={sending} className={contratUi.primaryBtn}>
            {sending && <Loader2 size={20} className="animate-spin" aria-hidden="true" />}
            {sending ? "Envoi en cours…" : "Signer le contrat"}
          </button>
          <p className="m-0 text-center text-xs text-muted-foreground">
            Une fois validée, votre signature ne peut plus être modifiée. Lien valable jusqu’au {formatContratDate(contrat.expire_le)}.
          </p>
          <ContratMentions />
        </div>
      </form>
    </ContratShell>
  );
}
