/**
 * Contrats de location signés à distance (tables contrats + contrat_signataires, SQL :
 * supabase/migrations/20261223_contrats_signature.sql, _suivi.sql, _v2.sql).
 *
 * Le contrat est celui de l'agence, sans rien changer : son PDF d'origine est conservé et ses pages sont montrées
 * aux signataires à la demande. La page de signature (/contrat/<jeton>) commence par un résumé de 2 ou 3 règles,
 * puis la signature (nom prérempli, case d'acceptation, signature au doigt). Les signataires ne reçoivent rien :
 * c'est l'agence, par son lien de suivi (/contrat/suivi/<jeton>), qui récupère les signatures en image pour les
 * placer dans son contrat, et une preuve de signature (PDF) à garder avec le contrat.
 */
import { formatBonSigneLe, pdfSafe } from "@/lib/bonsVisite";

export type ContratRole = "proprietaire" | "locataire";
export type ContratStatut = "envoye" | "signe";

export interface ContratSignataire {
  role: ContratRole;
  nom_prevu: string;
  signe: boolean;
  signe_le: string | null;
  nom?: string | null;
  /** Champs renvoyés à l'agence seulement (lien de suivi), une fois la partie signée. */
  piece_identite?: string | null;
  signature?: string | null;
  user_agent?: string | null;
  empreinte?: string | null;
}

/** Ce que voit un signataire (fonction SQL contrat_public) : ce qu'il signe et son propre statut, rien d'autre. */
export interface ContratPublic {
  numero: number;
  titre: string;
  resume: string | null;
  texte: string;
  empreinte_texte: string;
  document_sha256: string | null;
  /** Nombre de pages du contrat d'origine (chargées à la demande par contrat_document). */
  nb_pages: number;
  cree_le: string;
  expire_le: string;
  expire: boolean;
  mon_role: ContratRole;
  /** Un seul élément : le signataire lui-même. */
  signataires: ContratSignataire[];
}

/** Ce que voit l'agence par son lien de suivi (fonction SQL contrat_suivi). */
export interface ContratSuivi {
  numero: number;
  titre: string;
  resume: string | null;
  empreinte_texte: string;
  document_sha256: string | null;
  cree_le: string;
  expire_le: string;
  expire: boolean;
  statut: ContratStatut;
  signe_le: string | null;
  empreinte_finale: string | null;
  signataires: ContratSignataire[];
}

export const CONTRAT_PATH = "/contrat";
export const SUIVI_PATH = `${CONTRAT_PATH}/suivi`;
/** Jeton de lien : 16 caractères, alphabet sans 0/o/1/l (80 bits aléatoires). */
export const JETON_CONTRAT_RE = /^[a-z2-9]{16}$/;

// Libellés épicènes : la partie peut être un homme, une femme, une société.
export const ROLE_LABELS: Record<ContratRole, string> = { proprietaire: "Propriétaire", locataire: "Locataire" };
export const ROLE_COURT: Record<ContratRole, string> = { proprietaire: "propriétaire", locataire: "locataire" };

export const TEXTE_ACCEPTATION = "J’ai pris connaissance du contrat complet et j’en accepte toutes les conditions.";

export const MENTION_SIGNATURE =
  "Signature manuscrite tracée à l’écran par chaque signataire, depuis le lien personnel que lui a transmis Live In Marrakech. La date et l’heure sont enregistrées par le serveur au moment de la signature.";
export const MENTION_LEGALISATION =
  "Les parties peuvent, si elles le souhaitent, faire légaliser leurs signatures auprès de l’autorité compétente. Pour toute question sur la portée juridique de ce document, référez-vous à votre notaire ou à votre avocat.";

export function contratReference(numero: number) {
  return `CL-${String(numero).padStart(4, "0")}`;
}

export function contratLink(origin: string, jeton: string) {
  return `${origin}${CONTRAT_PATH}/${jeton}`;
}

export function contratSuiviLink(origin: string, jeton: string) {
  return `${origin}${SUIVI_PATH}/${jeton}`;
}

export function contratWhatsappText(role: ContratRole, nom: string, link: string) {
  const prenom = nom.trim().split(/\s+/)[0] ?? "";
  return `Bonjour ${prenom}, voici votre contrat de location à signer en tant que ${ROLE_COURT[role]}, transmis par Live In Marrakech. Merci de le signer depuis ce lien personnel (ne le transférez pas) : ${link}`;
}

/** Les 2 ou 3 règles du résumé, une par ligne (puces « - » ou « • » retirées). */
export function resumeLignes(resume: string | null | undefined) {
  return (resume ?? "")
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-–•*]|\d+[.)])\s*/, "").trim())
    .filter(Boolean);
}

/** Empreinte SHA-256 (hexadécimal) du texte, calculée dans le navigateur. */
export async function sha256Hex(text: string) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Empreinte groupée par 4 caractères pour la lecture : « 3f2a 91c0 … ». */
export function groupEmpreinte(hex: string) {
  return hex.replace(/(.{4})(?=.)/g, "$1 ");
}

export function formatContratDate(iso: string) {
  return new Date(iso).toLocaleDateString("fr-FR", { timeZone: "Africa/Casablanca", day: "numeric", month: "long", year: "numeric" });
}

export const formatContratSigneLe = formatBonSigneLe;

/** Horodatage exact en UTC pour la preuve : « 2026-12-23 14:42:07 UTC ». */
export function formatUtc(iso: string) {
  return `${new Date(iso).toISOString().replace("T", " ").slice(0, 19)} UTC`;
}

/** Où en est le contrat, pour l'agence. */
export function contratAvancement(contrat: Pick<ContratSuivi, "statut" | "expire" | "signataires">) {
  const total = contrat.signataires.length;
  const signes = contrat.signataires.filter((s) => s.signe).length;
  const enAttente = contrat.signataires.filter((s) => !s.signe);
  const complet = contrat.statut === "signe";
  let resume: string;
  if (complet) resume = "Signé par les deux parties";
  else if (contrat.expire) resume = signes ? `Liens expirés, signé par ${signes} sur ${total}` : "Liens expirés, aucune signature";
  else if (signes === 0) resume = "Envoyé, en attente des deux signatures";
  else resume = `Signé par ${signes} sur ${total}`;
  return { total, signes, enAttente, complet, resume };
}

// ─── Mise en forme d'un texte de contrat (contrats sans PDF d'origine) ────

export type ContratBloc = { type: "titre" | "paragraphe"; text: string };

/** Titre numéroté : « 1. Objet », « 1.2 Loyer », « 3 - Charges », « 4) Durée », « IV. Fin du bail » (pas « 1 500 € … »). */
const NUMBERED_HEADING = /^(?:\d{1,2}(?:\.\d{1,2})*\.|\d{1,2}(?:\.\d{1,2})+|\d{1,2}\s*[)–-]|[IVX]{1,5}\s*[.)–-])\s+\S/;

/** Ligne courte qui ressemble à un titre : « ARTICLE 3 : Loyer », « 2. Durée du bail », « CONDITIONS PARTICULIÈRES ». */
export function isHeading(line: string) {
  const t = line.trim();
  if (!t || t.length > 90) return false;
  if (/^(article|chapitre|titre|section|annexe)\s+[\divxlc]+\b/i.test(t)) return true;
  if (NUMBERED_HEADING.test(t) && !/[.;:,]$/.test(t)) return true;
  const letters = t.replace(/[^A-Za-zÀ-ÖØ-öø-ÿŒœ]/g, "");
  return letters.length >= 4 && letters === letters.toUpperCase() && !/[.;,]$/.test(t);
}

/** Découpe le texte en titres et paragraphes (les retours à la ligne simples sont gardés). */
export function parseContratTexte(texte: string): ContratBloc[] {
  const blocs: ContratBloc[] = [];
  for (const raw of texte.replace(/\r\n?/g, "\n").split(/\n\s*\n/)) {
    const lines = raw.split("\n").map((l) => l.replace(/\s+$/, ""));
    while (lines.length && !lines[0].trim()) lines.shift();
    if (!lines.length) continue;
    if (isHeading(lines[0])) {
      blocs.push({ type: "titre", text: lines.shift()!.trim() });
    }
    const rest = lines.join("\n").trim();
    if (rest) blocs.push({ type: "paragraphe", text: rest });
  }
  return blocs;
}

// ─── Saisie du signataire ──────────────────────────────────────────────────

export interface ContratSaisie {
  nom: string;
  accepte: boolean;
}

export type ContratChamp = "nom" | "accepte" | "signature";

export function validateContrat(saisie: ContratSaisie, hasSignature: boolean) {
  const errors: Partial<Record<ContratChamp, string>> = {};
  const nom = saisie.nom.trim().replace(/\s+/g, " ");
  if (nom.length < 2) errors.nom = "Indiquez votre nom et votre prénom.";
  else if (nom.length > 120) errors.nom = "Le nom ne doit pas dépasser 120 caractères.";
  else if (/[<>{}\\]/.test(nom)) errors.nom = "Le nom contient des caractères non autorisés.";
  if (!saisie.accepte) errors.accepte = "Cochez cette case pour accepter le contrat.";
  if (!hasSignature) errors.signature = "Signez dans le cadre avant de valider.";
  return errors;
}

/** Message lisible pour une erreur renvoyée par signer_contrat(). */
export function contratErrorMessage(error: { message?: string } | null | undefined): { field?: ContratChamp; message: string; reload?: boolean } {
  const m = error?.message ?? "";
  if (m.includes("deja_signe")) return { message: "Ce contrat a déjà été signé depuis ce lien.", reload: true };
  if (m.includes("contrat_introuvable")) return { message: "Ce lien n’est plus valide. Contactez Live In Marrakech." };
  if (m.includes("contrat_expire")) return { message: "Ce lien a expiré. Demandez un nouveau lien à Live In Marrakech.", reload: true };
  if (m.includes("texte_different")) return { message: "Le contrat ne correspond pas à la version enregistrée. Rechargez la page puis réessayez.", reload: true };
  if (m.includes("acceptation_requise")) return { field: "accepte", message: "Cochez la case pour accepter le contrat." };
  if (m.includes("nom_invalide")) return { field: "nom", message: "Indiquez votre nom et votre prénom." };
  if (m.includes("signature_invalide")) return { field: "signature", message: "La signature n’a pas pu être lue. Effacez et signez de nouveau." };
  return { message: "L’envoi a échoué. Vérifiez votre connexion puis réessayez : vos informations sont conservées." };
}

// ─── Fichiers pour l'agence ────────────────────────────────────────────────

export function signatureFileName(numero: number, role: ContratRole) {
  return `${contratReference(numero)}-signature-${role}.png`;
}

export function preuvePdfFileName(numero: number) {
  return `${contratReference(numero)}-preuve-de-signature.pdf`;
}

/** Fait télécharger une image ou un fichier fourni en data URL (signature PNG). */
export async function downloadDataUrl(dataUrl: string, fileName: string) {
  const blob = await (await fetch(dataUrl)).blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

type Rgb = [number, number, number];

/**
 * Preuve de signature (jsPDF chargé à la demande), pour l'agence : il accompagne le contrat de l'agence
 * et prouve qui a signé, quand, depuis quel navigateur, et sur quel document (empreintes).
 * Mêmes données = même fichier (date de création et identifiant tirés du contrat). `compress: false` sert aux tests.
 */
export async function buildPreuvePdf(contrat: ContratSuivi, { compress = true } = {}) {
  const parties = [...contrat.signataires].sort((a, b) => (a.role === "proprietaire" ? -1 : b.role === "proprietaire" ? 1 : 0));
  if (contrat.statut !== "signe" || !contrat.signe_le || !contrat.empreinte_finale || parties.length !== 2 || parties.some((p) => !p.signature || !p.signe_le)) {
    throw new Error("Contrat non signé par les deux parties");
  }
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4", compress });
  const W = 210;
  const H = 297;
  const M = 20;
  const inner = W - 2 * M;
  const top = 30;
  const bottom = H - 22;
  const dark: Rgb = [33, 31, 27];
  const grey: Rgb = [110, 104, 96];
  const terracotta: Rgb = [156, 85, 61];
  const ref = contratReference(contrat.numero);
  let y = top;

  // Métadonnées en ASCII : les accents y sont mal encodés par jsPDF.
  doc.setProperties({ title: `Preuve de signature ${ref}`, author: "Live In Marrakech", creator: "liveinmarrakech.com" });
  doc.setCreationDate(new Date(contrat.signe_le));
  doc.setFileId(contrat.empreinte_finale.slice(0, 32).toUpperCase());

  const newPage = () => { doc.addPage(); y = top; };
  const ensure = (h: number) => { if (y + h > bottom) newPage(); };
  const write = (text: string, { size = 10, bold = false, color = dark, lh = 4.7, indent = 0 }: { size?: number; bold?: boolean; color?: Rgb; lh?: number; indent?: number } = {}) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    for (const line of text.split("\n")) {
      const wrapped = doc.splitTextToSize(pdfSafe(line), inner - indent) as string[];
      for (const w of wrapped.length ? wrapped : [""]) {
        ensure(lh);
        doc.text(w, M + indent, y);
        y += lh;
      }
    }
  };
  const label = (text: string) => {
    ensure(12);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...terracotta);
    doc.text(pdfSafe(text.toUpperCase()), M, y);
    y += 6;
  };
  const row = (k: string, v: string, mono = false) => {
    doc.setFontSize(9);
    // La largeur des lignes dépend de la police : on découpe avec celle qui servira à écrire.
    doc.setFont(mono ? "courier" : "helvetica", "normal");
    const vLines = doc.splitTextToSize(pdfSafe(v), inner - 50) as string[];
    ensure(vLines.length * 4.3 + 1.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...grey);
    doc.text(pdfSafe(k), M, y);
    doc.setTextColor(...dark);
    doc.setFont(mono ? "courier" : "helvetica", "normal");
    doc.text(vLines, M + 50, y);
    y += Math.max(1, vLines.length) * 4.3 + 1.5;
  };

  // ── Titre ──
  doc.setFont("times", "bold");
  doc.setFontSize(22);
  doc.setTextColor(...dark);
  doc.text("Preuve de signature", M, y);
  y += 4;
  doc.setDrawColor(...terracotta);
  doc.setLineWidth(0.6);
  doc.line(M, y, M + 28, y);
  y += 8;
  write(`${contrat.titre} · contrat ${ref}`, { size: 11, bold: true, lh: 5 });
  write(`Signé par les deux parties le ${formatContratSigneLe(contrat.signe_le)} (heure de Marrakech).`, { size: 9.5, color: grey, lh: 4.4 });
  y += 5;

  // ── Signatures ──
  label("Signatures");
  const colW = (inner - 8) / 2;
  const boxH = 34;
  const startY = y;
  let maxY = y;
  parties.forEach((p, i) => {
    const x = M + i * (colW + 8);
    let cy = startY;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...dark);
    doc.text(pdfSafe(ROLE_LABELS[p.role]), x, cy);
    cy += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    for (const l of [p.nom ?? p.nom_prevu, `Signé le ${formatContratSigneLe(p.signe_le!)}`, "(heure de Marrakech) · Lu et approuvé"]) {
      const w = doc.splitTextToSize(pdfSafe(l), colW) as string[];
      doc.text(w, x, cy);
      cy += w.length * 4.4;
    }
    cy += 2;
    doc.setDrawColor(220, 212, 200);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, cy, colW, boxH, 1.5, 1.5);
    const img = doc.getImageProperties(p.signature!);
    const ratio = img.width / img.height;
    let iw = colW - 6;
    let ih = iw / ratio;
    if (ih > boxH - 6) { ih = boxH - 6; iw = ih * ratio; }
    doc.addImage(p.signature!, "PNG", x + (colW - iw) / 2, cy + (boxH - ih) / 2, iw, ih, undefined, "FAST");
    maxY = Math.max(maxY, cy + boxH);
  });
  y = maxY + 10;

  // ── Contrat ──
  label("Contrat signé");
  row("Référence", ref);
  row("Titre", contrat.titre);
  row("Enregistré le", `${formatContratSigneLe(contrat.cree_le)} (heure de Marrakech) · ${formatUtc(contrat.cree_le)}`);
  if (contrat.document_sha256) row("Empreinte du PDF d’origine", groupEmpreinte(contrat.document_sha256), true);
  row("Empreinte du texte", groupEmpreinte(contrat.empreinte_texte), true);
  const lignes = resumeLignes(contrat.resume);
  if (lignes.length) {
    y += 2;
    write("Résumé présenté aux signataires avant leur signature (le contrat complet fait foi) :", { size: 9, color: grey, lh: 4.3 });
    for (const l of lignes) write(`• ${l}`, { size: 9, lh: 4.3, indent: 3 });
  }
  y += 4;

  // ── Preuves techniques ──
  for (const p of parties) {
    label(ROLE_LABELS[p.role]);
    row("Nom saisi", p.nom ?? "");
    row("Nom indiqué par l’agence", p.nom_prevu);
    if (p.piece_identite) row("Pièce d’identité saisie", p.piece_identite);
    row("Signé le", `${formatContratSigneLe(p.signe_le!)} (heure de Marrakech) · ${formatUtc(p.signe_le!)}`);
    row("Navigateur", p.user_agent || "Non transmis");
    row("Empreinte de la signature", groupEmpreinte(p.empreinte ?? ""), true);
    y += 3;
  }
  label("Contrat signé par les deux parties");
  row("Finalisé le", `${formatContratSigneLe(contrat.signe_le)} (heure de Marrakech) · ${formatUtc(contrat.signe_le)}`);
  row("Empreinte finale", groupEmpreinte(contrat.empreinte_finale), true);
  y += 5;

  const notes = [
    "Le contrat (PDF d’origine fourni par l’agence et son texte) a été enregistré avant tout envoi ; ses empreintes SHA-256 sont calculées par le serveur et il ne pouvait plus être modifié ensuite. Chaque signataire a vu le résumé ci-dessus et pouvait afficher le contrat complet, page par page, avant de signer.",
    "L’empreinte de chaque signature lie le contrat (PDF et texte), le résumé, le rôle, le nom, l’image de la signature, la date et l’heure du serveur et le navigateur utilisé. L’empreinte finale lie le contrat aux deux signatures.",
    MENTION_SIGNATURE,
    MENTION_LEGALISATION,
  ];
  for (const n of notes) {
    write(n, { size: 8.5, color: grey, lh: 4 });
    y += 2;
  }

  // ── En-têtes et pieds de page ──
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...terracotta);
    doc.text("LIVE IN MARRAKECH", M, 16);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...grey);
    doc.text(`Preuve de signature ${ref}`, W - M, 16, { align: "right" });
    doc.setDrawColor(230, 224, 214);
    doc.setLineWidth(0.2);
    doc.line(M, 19, W - M, 19);
    doc.setFontSize(7.5);
    doc.text(pdfSafe(`Empreinte finale : ${contrat.empreinte_finale.slice(0, 16)}… · liveinmarrakech.com`), M, H - 12);
    doc.text(`Page ${i} / ${total}`, W - M, H - 12, { align: "right" });
  }
  return doc;
}

export async function downloadPreuvePdf(contrat: ContratSuivi) {
  const doc = await buildPreuvePdf(contrat);
  doc.save(preuvePdfFileName(contrat.numero));
}
