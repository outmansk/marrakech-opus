import type React from "react";
import { Helmet } from "react-helmet-async";
import { AlertCircle, MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { whatsappHref } from "@/lib/contact";
import { AGENCY } from "@/content/agency";
import { MENTION_LEGALISATION, MENTION_SIGNATURE, parseContratTexte } from "@/lib/contrats";
import { contratUi } from "./styles";

/* Briques communes aux pages de signature (/contrat/:jeton) et de suivi de l'agence (/contrat/suivi/:jeton). */

export function ContratShell({ title = "Contrat de location – Live In Marrakech", children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-[100svh] bg-background text-foreground">
      <Helmet htmlAttributes={{ lang: "fr" }}>
        <title>{title}</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="referrer" content="no-referrer" />
      </Helmet>
      <main className="mx-auto flex w-full max-w-[680px] flex-col gap-5 px-4 pb-16 pt-8 sm:gap-6 sm:pt-12">{children}</main>
    </div>
  );
}

export function ContratHeading({ titre, children }: { titre?: string; children?: React.ReactNode }) {
  return (
    <header className="flex flex-col gap-1.5 text-center">
      <p className="m-0 text-sm font-semibold uppercase tracking-[0.18em] text-accent">Live In Marrakech</p>
      <h1 className="m-0 font-serif text-[30px] font-semibold leading-tight sm:text-[38px]">{titre ?? "Contrat de location"}</h1>
      {children && <p className="m-0 text-sm text-muted-foreground">{children}</p>}
    </header>
  );
}

export function ContratCard({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="flex flex-col gap-4 rounded-[10px] border border-border bg-card p-4 shadow-[0_1px_2px_rgba(33,31,27,0.05)] sm:p-6">
      <h2 className="m-0 font-serif text-[22px] font-semibold leading-tight">{title}</h2>
      {children}
    </section>
  );
}

export function ContratProblem({ title, text, shellTitle }: { title: string; text: string; shellTitle?: string }) {
  const href = whatsappHref(AGENCY.phone, "Bonjour, j’ai un problème avec le lien de mon contrat de location.");
  return (
    <ContratShell title={shellTitle}>
      <ContratHeading />
      <section role="alert" className="flex flex-col items-center gap-3 rounded-[10px] border border-border bg-card p-6 text-center">
        <AlertCircle size={36} className="text-accent" aria-hidden="true" />
        <p className="m-0 font-serif text-[22px] font-semibold">{title}</p>
        <p className="m-0 text-[15px] text-muted-foreground">{text}</p>
        {href && <a href={href} target="_blank" rel="noopener noreferrer" className={cn(contratUi.outlineBtn, "mt-1")}><MessageCircle size={18} aria-hidden="true" />Contacter l’agence</a>}
      </section>
    </ContratShell>
  );
}

export function ContratTexte({ texte }: { texte: string }) {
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

export function ContratMentions({ signataire = true }: { signataire?: boolean }) {
  return (
    <div className="flex flex-col gap-2 text-xs leading-relaxed text-muted-foreground">
      <p className="m-0">{MENTION_SIGNATURE}</p>
      <p className="m-0">{MENTION_LEGALISATION}</p>
      {signataire && (
        <p className="m-0">
          Vos informations servent uniquement à l’établissement et à la conservation de ce contrat par Live In Marrakech.{" "}
          <a href="/confidentialite" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Politique de confidentialité</a>
        </p>
      )}
    </div>
  );
}

export function ContratLoading({ text, shellTitle }: { text: string; shellTitle?: string }) {
  return (
    <ContratShell title={shellTitle}>
      <ContratHeading />
      <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground" aria-busy="true">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-muted-foreground" aria-hidden="true" />{text}
      </div>
    </ContratShell>
  );
}

export function ContratLoadError({ text, onRetry, shellTitle }: { text: string; onRetry: () => void; shellTitle?: string }) {
  return (
    <ContratShell title={shellTitle}>
      <ContratHeading />
      <section role="alert" className="flex flex-col items-center gap-3 rounded-[10px] border border-border bg-card p-6 text-center">
        <AlertCircle size={36} className="text-accent" aria-hidden="true" />
        <p className="m-0 text-[15px]">{text}</p>
        <button type="button" onClick={onRetry} className={contratUi.outlineBtn}>Réessayer</button>
      </section>
    </ContratShell>
  );
}
