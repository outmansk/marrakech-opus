import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Clock, Download, Eraser, Loader2, MessageCircle, ShieldCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { whatsappHref } from "@/lib/contact";
import { AGENCY } from "@/content/agency";
import SignaturePad, { type SignaturePadHandle } from "@/components/bons/SignaturePad";
import {
  JETON_CONTRAT_RE,
  MENTION_LEGALISATION,
  MENTION_SIGNATURE,
  ROLE_COURT,
  ROLE_LABELS,
  TEXTE_ACCEPTATION,
  autreRole,
  contratErrorMessage,
  contratReference,
  downloadContratPdf,
  formatContratDate,
  formatContratSigneLe,
  groupEmpreinte,
  normalizePiece,
  parseContratTexte,
  sha256Hex,
  validateContrat,
  type ContratChamp,
  type ContratPublic,
  type ContratSaisie,
} from "@/lib/contrats";

/* Page publique de signature d'un contrat, ouverte par le lien secret envoyé sur WhatsApp. Français uniquement. */

const input = "h-12 w-full rounded-md border bg-white px-3.5 text-base text-foreground outline-none transition-colors placeholder:text-[hsl(36_8%_55%)] focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/25";
const label = "text-sm font-semibold text-foreground";
const errorText = "flex items-start gap-1.5 text-sm font-medium text-destructive";
const primaryBtn = "inline-flex h-14 w-full items-center justify-center gap-2 rounded-md bg-accent px-5 text-base font-semibold text-white shadow-sm transition-colors hover:bg-[hsl(15_42%_38%)] disabled:opacity-60";
const outlineBtn = "inline-flex h-12 items-center justify-center gap-2 rounded-md border border-input bg-white px-4 text-[15px] font-semibold text-foreground transition-colors hover:bg-muted";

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

function draftKey(jeton: string) {
  return `contrat-${jeton.slice(0, 8)}`;
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[100svh] bg-background text-foreground">
      <Helmet htmlAttributes={{ lang: "fr" }}>
        <title>Contrat de location – Live In Marrakech</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="referrer" content="no-referrer" />
      </Helmet>
      <main className="mx-auto flex w-full max-w-[680px] flex-col gap-6 px-4 pb-16 pt-8 sm:pt-12">{children}</main>
    </div>
  );
}

function Heading({ contrat }: { contrat?: ContratPublic }) {
  return (
    <header className="flex flex-col gap-1.5 text-center">
      <p className="m-0 text-sm font-semibold uppercase tracking-[0.18em] text-accent">Live In Marrakech</p>
      <h1 className="m-0 font-serif text-[30px] font-semibold leading-tight sm:text-[38px]">{contrat ? contrat.titre : "Contrat de location"}</h1>
      {contrat && (
        <p className="m-0 text-sm text-muted-foreground">
          Contrat {contratReference(contrat.numero)} · vous signez en tant que <strong className="font-semibold text-foreground">{ROLE_COURT[contrat.mon_role]}</strong>
        </p>
      )}
    </header>
  );
}

function Card({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="flex flex-col gap-4 rounded-[10px] border border-border bg-card p-4 shadow-[0_1px_2px_rgba(33,31,27,0.05)] sm:p-6">
      <h2 className="m-0 font-serif text-[22px] font-semibold leading-tight">{title}</h2>
      {children}
    </section>
  );
}

function Problem({ title, text }: { title: string; text: string }) {
  const href = whatsappHref(AGENCY.phone, "Bonjour, j’ai un problème avec le lien de mon contrat de location.");
  return (
    <Shell>
      <Heading />
      <section role="alert" className="flex flex-col items-center gap-3 rounded-[10px] border border-border bg-card p-6 text-center">
        <AlertCircle size={36} className="text-accent" aria-hidden="true" />
        <p className="m-0 font-serif text-[22px] font-semibold">{title}</p>
        <p className="m-0 text-[15px] text-muted-foreground">{text}</p>
        {href && <a href={href} target="_blank" rel="noopener noreferrer" className={cn(outlineBtn, "mt-1")}><MessageCircle size={18} aria-hidden="true" />Contacter l’agence</a>}
      </section>
    </Shell>
  );
}

function Parties({ contrat }: { contrat: ContratPublic }) {
  return (
    <ul className="m-0 grid list-none gap-3 p-0">
      {contrat.signataires.map((s) => (
        <li key={s.role} className="flex flex-col items-start gap-2 border-b border-border pb-3 last:border-0 last:pb-0 sm:flex-row sm:justify-between sm:gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{ROLE_LABELS[s.role]}{s.role === contrat.mon_role ? " · vous" : ""}</span>
            <span className="text-base font-medium">{s.nom || s.nom_prevu}</span>
          </div>
          {s.signe && s.signe_le ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success px-2.5 py-1 text-xs font-semibold text-success-foreground"><CheckCircle2 size={14} aria-hidden="true" />Signé le {formatContratDate(s.signe_le)}</span>
          ) : (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[hsl(38_60%_92%)] px-2.5 py-1 text-xs font-semibold text-[hsl(30_60%_28%)]"><Clock size={14} aria-hidden="true" />À signer</span>
          )}
        </li>
      ))}
    </ul>
  );
}

function ContratTexte({ texte }: { texte: string }) {
  return (
    <div className="flex flex-col gap-3 text-[15px] leading-relaxed">
      {parseContratTexte(texte).map((b, i) =>
        b.type === "titre"
          ? <h3 key={i} className="m-0 mt-2 text-[15px] font-bold">{b.text}</h3>
          : <p key={i} className="m-0 whitespace-pre-line break-words">{b.text}</p>,
      )}
    </div>
  );
}

function Empreinte({ contrat }: { contrat: ContratPublic }) {
  return (
    <p className="m-0 flex items-start gap-2 rounded-md bg-background px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
      <ShieldCheck size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
      <span>Texte enregistré le {formatContratDate(contrat.cree_le)}, vérifié sur cet appareil. Empreinte SHA-256 : <code className="break-all font-mono text-[11px] text-foreground">{groupEmpreinte(contrat.empreinte_texte)}</code></span>
    </p>
  );
}

function Mentions() {
  return (
    <div className="flex flex-col gap-2 text-xs leading-relaxed text-muted-foreground">
      <p className="m-0">{MENTION_SIGNATURE}</p>
      <p className="m-0">{MENTION_LEGALISATION}</p>
      <p className="m-0">
        Vos informations servent uniquement à l’établissement et à la conservation de ce contrat par Live In Marrakech.{" "}
        <a href="/confidentialite" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Politique de confidentialité</a>
      </p>
    </div>
  );
}

function PdfButton({ contrat }: { contrat: ContratPublic }) {
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  const download = async () => {
    setState("busy");
    try {
      await downloadContratPdf(contrat);
      setState("idle");
    } catch {
      setState("error");
    }
  };
  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={() => void download()} disabled={state === "busy"} className={primaryBtn}>
        {state === "busy" ? <Loader2 size={20} className="animate-spin" aria-hidden="true" /> : <Download size={20} aria-hidden="true" />}
        Télécharger le contrat signé (PDF)
      </button>
      {state === "error" && <p role="alert" className={errorText}><AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />Le PDF n’a pas pu être créé. Réessayez.</p>}
    </div>
  );
}

function Signed({ contrat, justSigned }: { contrat: ContratPublic; justSigned: boolean }) {
  const complet = contrat.statut === "signe";
  const autre = contrat.signataires.find((s) => s.role === autreRole(contrat.mon_role));
  return (
    <Shell>
      <Heading contrat={contrat} />
      <section className="flex flex-col items-center gap-3 rounded-[10px] border border-[hsl(92_25%_80%)] bg-success p-6 text-center" role="status">
        <CheckCircle2 size={40} className="text-success-foreground" aria-hidden="true" />
        <p className="m-0 font-serif text-[24px] font-semibold leading-snug text-success-foreground">
          {complet ? "Le contrat est signé par les deux parties." : justSigned ? "Votre signature est enregistrée. Merci." : "Vous avez déjà signé ce contrat."}
        </p>
        <p className="m-0 text-sm text-success-foreground">
          {complet
            ? `Finalisé le ${formatContratSigneLe(contrat.signe_le!)} (heure de Marrakech). Téléchargez et conservez votre exemplaire.`
            : `Le contrat sera complet quand ${autre ? `${autre.role === "proprietaire" ? "le propriétaire" : "le locataire"} (${autre.nom_prevu})` : "l’autre partie"} aura signé. Revenez sur ce même lien pour télécharger le PDF.`}
        </p>
      </section>
      {complet && <PdfButton contrat={contrat} />}
      <Card title="Les parties"><Parties contrat={contrat} /></Card>
      <Mentions />
    </Shell>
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
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  const [saisie, setSaisie] = useState<ContratSaisie>({ nom: "", piece: "", accepte: false });
  const [aLu, setALu] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<ContratChamp, string>>>({});
  const [formError, setFormError] = useState("");
  const [sending, setSending] = useState(false);
  const [justSigned, setJustSigned] = useState(false);
  const padRef = useRef<SignaturePadHandle>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const ids = useId();
  const id = (name: string) => `${ids}-${name}`;
  const contrat = data?.contrat;
  const moi = contrat?.signataires.find((s) => s.role === contrat.mon_role);
  const peutSigner = !!contrat && !!data?.integre && !contrat.expire && contrat.statut !== "signe" && !!moi && !moi.signe;

  // Brouillon (nom et pièce, jamais la signature) gardé si la page se recharge, pour cet onglet seulement.
  useEffect(() => {
    if (!valid) return;
    try {
      const raw = sessionStorage.getItem(draftKey(jeton));
      if (raw) {
        const d = JSON.parse(raw) as Partial<ContratSaisie>;
        setSaisie((s) => ({ ...s, nom: typeof d.nom === "string" ? d.nom : s.nom, piece: typeof d.piece === "string" ? d.piece : s.piece }));
      }
    } catch { /* stockage indisponible : sans conséquence */ }
  }, [jeton, valid]);
  useEffect(() => {
    if (!moi) return;
    setSaisie((s) => (s.nom ? s : { ...s, nom: moi.nom_prevu }));
  }, [moi]);
  useEffect(() => {
    if (!valid) return;
    try { sessionStorage.setItem(draftKey(jeton), JSON.stringify({ nom: saisie.nom, piece: saisie.piece })); } catch { /* sans conséquence */ }
  }, [saisie.nom, saisie.piece, jeton, valid]);

  // La case « J'ai lu » ne s'active qu'une fois la fin du contrat atteinte à l'écran
  // (position testée à chaque défilement : un saut direct en bas de page compte aussi).
  useEffect(() => {
    if (!peutSigner || aLu) return;
    const el = endRef.current;
    if (!el) return;
    let frame = 0;
    const check = () => {
      frame = 0;
      if (el.getBoundingClientRect().top <= window.innerHeight) setALu(true);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(check); };
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [peutSigner, aLu]);

  const set = <K extends keyof ContratSaisie>(key: K, value: ContratSaisie[K]) => {
    setSaisie((s) => ({ ...s, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const onSignatureChange = useCallback((value: boolean) => {
    setHasSignature(value);
    if (value) setErrors((e) => ({ ...e, signature: undefined }));
  }, []);

  if (!valid) return <Problem title="Lien incomplet" text="Ce lien de contrat n’est pas complet. Ouvrez de nouveau le lien reçu sur WhatsApp, ou contactez l’agence." />;
  if (isPending) {
    return (
      <Shell>
        <Heading />
        <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground" aria-busy="true"><Loader2 size={20} className="animate-spin" aria-hidden="true" />Chargement du contrat…</div>
      </Shell>
    );
  }
  if (isError) {
    return (
      <Shell>
        <Heading />
        <section role="alert" className="flex flex-col items-center gap-3 rounded-[10px] border border-border bg-card p-6 text-center">
          <AlertCircle size={36} className="text-accent" aria-hidden="true" />
          <p className="m-0 text-[15px]">Le contrat n’a pas pu être chargé. Vérifiez votre connexion.</p>
          <button type="button" onClick={() => void refetch()} className={outlineBtn}>Réessayer</button>
        </section>
      </Shell>
    );
  }
  if (!contrat || !moi) return <Problem title="Contrat introuvable" text="Ce lien n’est pas valide ou le contrat a été retiré par l’agence." />;
  if (contrat.statut === "signe" || moi.signe) return <Signed contrat={contrat} justSigned={justSigned} />;
  if (contrat.expire) return <Problem title="Lien expiré" text="Le délai de signature de ce contrat est dépassé. Demandez un nouveau lien à Live In Marrakech." />;
  if (!data.integre) return <Problem title="Contrat illisible" text="Le texte reçu ne correspond pas à la version enregistrée. Rechargez la page ; si le problème continue, contactez l’agence." />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setFormError("");
    const found = validateContrat(saisie, hasSignature, aLu);
    const signature = hasSignature ? padRef.current?.toDataURL() ?? null : null;
    if (hasSignature && !signature) found.signature = "Signez dans le cadre avant de valider.";
    setErrors(found);
    const first = (["nom", "piece", "accepte", "signature"] as ContratChamp[]).find((k) => found[k]);
    if (first) {
      document.getElementById(id(first))?.focus({ preventScroll: false });
      setFormError("Certaines informations sont à compléter.");
      return;
    }
    setSending(true);
    try {
      // Empreinte recalculée au moment de signer, sur le texte réellement affiché.
      const empreinte = await sha256Hex(contrat.texte);
      const { data: row, error } = await supabase.rpc("signer_contrat", {
        p_jeton: jeton,
        p_nom: saisie.nom.trim().replace(/\s+/g, " "),
        p_piece_identite: normalizePiece(saisie.piece),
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
      try { sessionStorage.removeItem(draftKey(jeton)); } catch { /* sans conséquence */ }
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
    <p id={id(`${name}-error`)} className={errorText}><AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{errors[name]}</p>
  );
  const describe = (name: ContratChamp, extra?: string) => [errors[name] ? id(`${name}-error`) : null, extra].filter(Boolean).join(" ") || undefined;
  const border = (name: ContratChamp) => (errors[name] ? "border-destructive" : "border-input");

  return (
    <Shell>
      <Heading contrat={contrat} />

      <p className="m-0 rounded-md border-l-[3px] border-accent bg-card px-4 py-3 text-[15px] leading-relaxed">
        Lisez le contrat en entier. En bas de la page, indiquez votre nom et le numéro de votre CIN ou de votre passeport, acceptez le contrat puis signez avec votre doigt.
        Le lien est valable jusqu’au {formatContratDate(contrat.expire_le)}.
      </p>

      <Card title="Les parties"><Parties contrat={contrat} /></Card>

      <Card title="Le contrat">
        <ContratTexte texte={contrat.texte} />
        <div ref={endRef} aria-hidden="true" className="h-px" />
        <Empreinte contrat={contrat} />
      </Card>

      <form noValidate onSubmit={submit} className="flex flex-col gap-6">
        <Card title="Votre identité">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={id("nom")} className={label}>Nom et prénom <span className="text-accent">*</span></label>
            <input id={id("nom")} type="text" autoComplete="name" required maxLength={120} value={saisie.nom} onChange={(e) => set("nom", e.target.value)}
              aria-invalid={!!errors.nom} aria-describedby={describe("nom")} className={cn(input, border("nom"))} />
            {fieldError("nom")}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={id("piece")} className={label}>N° de CIN ou de passeport <span className="text-accent">*</span></label>
            <input id={id("piece")} type="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} required maxLength={25} placeholder="Ex. AB123456"
              value={saisie.piece} onChange={(e) => set("piece", e.target.value)}
              aria-invalid={!!errors.piece} aria-describedby={describe("piece", id("piece-help"))} className={cn(input, "uppercase", border("piece"))} />
            <p id={id("piece-help")} className="m-0 text-xs text-muted-foreground">Tel qu’il figure sur votre pièce d’identité.</p>
            {fieldError("piece")}
          </div>
        </Card>

        <Card title="Acceptation et signature">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={id("accepte")} className={cn("flex min-h-12 items-start gap-3 rounded-md py-1", aLu ? "cursor-pointer" : "cursor-not-allowed opacity-70")}>
              <input id={id("accepte")} type="checkbox" checked={saisie.accepte} disabled={!aLu} onChange={(e) => set("accepte", e.target.checked)}
                aria-invalid={!!errors.accepte} aria-describedby={describe("accepte", aLu || errors.accepte ? undefined : id("accepte-help"))}
                className="mt-0.5 h-6 w-6 shrink-0 cursor-pointer accent-[hsl(var(--accent))] disabled:cursor-not-allowed" />
              <span className="text-[15px] font-medium leading-snug">{TEXTE_ACCEPTATION} <span className="text-accent">*</span></span>
            </label>
            {!aLu && !errors.accepte && <p id={id("accepte-help")} className="m-0 text-xs text-muted-foreground">Faites défiler le contrat jusqu’à la fin pour pouvoir cocher cette case.</p>}
            {fieldError("accepte")}
          </div>

          <p id={id("signature-help")} className="m-0 text-sm text-muted-foreground">Signez avec votre doigt dans le cadre ci-dessous (ou avec la souris sur ordinateur).</p>
          <div id={id("signature")} tabIndex={-1} className="outline-none">
            <SignaturePad ref={padRef} onChange={onSignatureChange} invalid={!!errors.signature} describedBy={describe("signature", id("signature-help"))} />
          </div>
          {fieldError("signature")}
          <button type="button" onClick={() => padRef.current?.clear()} className={cn(outlineBtn, "self-start")}>
            <Eraser size={18} aria-hidden="true" />Effacer et recommencer
          </button>
        </Card>

        <div className="flex flex-col gap-3">
          {formError && <p role="alert" className={cn(errorText, "rounded-md bg-[hsl(0_70%_97%)] p-3")}><AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{formError}</p>}
          <button type="submit" disabled={sending} className={primaryBtn}>
            {sending && <Loader2 size={20} className="animate-spin" aria-hidden="true" />}
            {sending ? "Envoi en cours…" : "Signer le contrat"}
          </button>
          <p className="m-0 text-center text-xs text-muted-foreground">Une fois validée, votre signature ne peut plus être modifiée.</p>
          <Mentions />
        </div>
      </form>
    </Shell>
  );
}
