/**
 * Contrats de location signés à distance (tables contrats + contrat_signataires,
 * SQL : supabase/migrations/20261223_contrats_signature.sql).
 * Le contrat est rédigé par l'agence en texte libre, enregistré par creer_contrat() (rôle serveur),
 * puis signé par le propriétaire et le locataire depuis /contrat/<jeton>.
 * Le PDF est construit ici, à l'identique pour les deux parties.
 */
import { formatBonSigneLe, pdfSafe } from "@/lib/bonsVisite";

export type ContratRole = "proprietaire" | "locataire";
export type ContratStatut = "envoye" | "signe";

export interface ContratSignataire {
  role: ContratRole;
  nom_prevu: string;
  signe: boolean;
  signe_le: string | null;
  /** Renvoyés pour soi-même, et pour les deux parties une fois le contrat signé par les deux. */
  nom?: string | null;
  piece_identite?: string | null;
  signature?: string | null;
  user_agent?: string | null;
  empreinte?: string | null;
}

/** Ce que renvoie la fonction SQL contrat_public(jeton). */
export interface ContratPublic {
  numero: number;
  titre: string;
  texte: string;
  empreinte_texte: string;
  cree_le: string;
  expire_le: string;
  expire: boolean;
  statut: ContratStatut;
  signe_le: string | null;
  empreinte_finale: string | null;
  mon_role: ContratRole;
  signataires: ContratSignataire[];
}

export const CONTRAT_PATH = "/contrat";
/** Jeton de lien : 16 caractères, alphabet sans 0/o/1/l (80 bits aléatoires). */
export const JETON_CONTRAT_RE = /^[a-z2-9]{16}$/;

// Libellés épicènes : la partie peut être un homme, une femme, une société.
export const ROLE_LABELS: Record<ContratRole, string> = { proprietaire: "Propriétaire", locataire: "Locataire" };
export const ROLE_COURT: Record<ContratRole, string> = { proprietaire: "propriétaire", locataire: "locataire" };

export const TEXTE_ACCEPTATION = "J’ai lu l’intégralité du contrat ci-dessus et j’en accepte toutes les conditions.";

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

export function contratWhatsappText(role: ContratRole, nom: string, link: string) {
  const prenom = nom.trim().split(/\s+/)[0] ?? "";
  return `Bonjour ${prenom}, voici votre contrat de location Live In Marrakech à signer en tant que ${ROLE_COURT[role]}. Merci de le lire en entier, puis de le signer depuis ce lien personnel (ne le transférez pas) : ${link}`;
}

export function autreRole(role: ContratRole): ContratRole {
  return role === "proprietaire" ? "locataire" : "proprietaire";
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

/** Horodatage exact en UTC pour la page de preuve : « 2026-12-23 14:42:07 UTC ». */
export function formatUtc(iso: string) {
  return `${new Date(iso).toISOString().replace("T", " ").slice(0, 19)} UTC`;
}

// ─── Mise en forme du texte ────────────────────────────────────────────────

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
  piece: string;
  accepte: boolean;
}

export type ContratChamp = "nom" | "piece" | "accepte" | "signature";

export function normalizePiece(piece: string) {
  return piece.trim().replace(/\s+/g, " ").toUpperCase();
}

const PIECE_RE = /^[A-Z0-9][A-Z0-9 -]{2,23}[A-Z0-9]$/;

export function validateContrat(saisie: ContratSaisie, hasSignature: boolean, aLu: boolean) {
  const errors: Partial<Record<ContratChamp, string>> = {};
  const nom = saisie.nom.trim().replace(/\s+/g, " ");
  if (nom.length < 2) errors.nom = "Indiquez votre nom et votre prénom.";
  else if (nom.length > 120) errors.nom = "Le nom ne doit pas dépasser 120 caractères.";
  else if (/[<>{}\\]/.test(nom)) errors.nom = "Le nom contient des caractères non autorisés.";
  const piece = normalizePiece(saisie.piece);
  if (!piece) errors.piece = "Indiquez le numéro de votre CIN ou de votre passeport.";
  else if (!PIECE_RE.test(piece) || !/\d/.test(piece)) errors.piece = "Ce numéro ne semble pas valide : lettres et chiffres uniquement, tel qu’il figure sur la pièce.";
  if (!aLu) errors.accepte = "Faites défiler le contrat jusqu’à la fin avant de l’accepter.";
  else if (!saisie.accepte) errors.accepte = "Cochez cette case pour accepter le contrat.";
  if (!hasSignature) errors.signature = "Signez dans le cadre avant de valider.";
  return errors;
}

/** Message lisible pour une erreur renvoyée par signer_contrat(). */
export function contratErrorMessage(error: { message?: string } | null | undefined): { field?: ContratChamp; message: string; reload?: boolean } {
  const m = error?.message ?? "";
  if (m.includes("deja_signe")) return { message: "Ce contrat a déjà été signé depuis ce lien.", reload: true };
  if (m.includes("contrat_introuvable")) return { message: "Ce lien n’est plus valide. Contactez Live In Marrakech." };
  if (m.includes("contrat_expire")) return { message: "Ce lien a expiré. Demandez un nouveau lien à Live In Marrakech.", reload: true };
  if (m.includes("texte_different")) return { message: "Le texte du contrat ne correspond pas à la version enregistrée. Rechargez la page puis relisez le contrat.", reload: true };
  if (m.includes("acceptation_requise")) return { field: "accepte", message: "Cochez la case pour accepter le contrat." };
  if (m.includes("nom_invalide")) return { field: "nom", message: "Indiquez votre nom et votre prénom." };
  if (m.includes("piece_invalide")) return { field: "piece", message: "Ce numéro de CIN ou de passeport ne semble pas valide." };
  if (m.includes("signature_invalide")) return { field: "signature", message: "La signature n’a pas pu être lue. Effacez et signez de nouveau." };
  return { message: "L’envoi a échoué. Vérifiez votre connexion puis réessayez : vos informations sont conservées." };
}

// ─── PDF ───────────────────────────────────────────────────────────────────

export function contratPdfFileName(numero: number) {
  return `contrat-de-location-${contratReference(numero)}.pdf`;
}

type Rgb = [number, number, number];

/**
 * PDF du contrat signé par les deux parties (jsPDF chargé à la demande) : texte intégral,
 * signatures, page de preuve. Mêmes données = même document pour les deux parties
 * (date de création et identifiant du fichier tirés du contrat). `compress: false` sert aux tests.
 */
export async function buildContratPdf(contrat: ContratPublic, { compress = true } = {}) {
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
  doc.setProperties({ title: `Contrat de location ${ref}`, author: "Live In Marrakech", creator: "liveinmarrakech.com" });
  doc.setCreationDate(new Date(contrat.signe_le));
  doc.setFileId(contrat.empreinte_finale.slice(0, 32).toUpperCase());

  const newPage = () => { doc.addPage(); y = top; };
  const ensure = (h: number) => { if (y + h > bottom) newPage(); };
  const write = (text: string, { size = 10, bold = false, color = dark, lh = 4.7, indent = 0, font = "helvetica" }: { size?: number; bold?: boolean; color?: Rgb; lh?: number; indent?: number; font?: string } = {}) => {
    doc.setFont(font, bold ? "bold" : "normal");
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

  // ── Titre ──
  doc.setFont("times", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...dark);
  const titleLines = doc.splitTextToSize(pdfSafe(contrat.titre), inner) as string[];
  doc.text(titleLines, M, y);
  y += titleLines.length * 8 + 1;
  doc.setDrawColor(...terracotta);
  doc.setLineWidth(0.6);
  doc.line(M, y, M + 28, y);
  y += 7;
  write(`Contrat ${ref} · texte enregistré le ${formatContratDate(contrat.cree_le)} · signé par les deux parties le ${formatContratSigneLe(contrat.signe_le)} (heure de Marrakech)`, { size: 9, color: grey, lh: 4.2 });
  y += 5;

  // ── Texte intégral ──
  for (const bloc of parseContratTexte(contrat.texte)) {
    if (bloc.type === "titre") {
      ensure(14);
      y += 2;
      write(bloc.text, { size: 10.5, bold: true });
      y += 1;
    } else {
      write(bloc.text);
      y += 2.6;
    }
  }

  // ── Signatures ──
  const boxH = 34;
  const blockH = 6 + 5 * 4.6 + boxH + 10;
  if (y + blockH + 8 > bottom) newPage(); else y += 6;
  label("Signatures");
  const colW = (inner - 8) / 2;
  const startY = y;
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
    const lines = [
      p.nom ?? "",
      `CIN / passeport : ${p.piece_identite ?? ""}`,
      `Signé le ${formatContratSigneLe(p.signe_le!)}`,
      "(heure de Marrakech) · Lu et approuvé",
    ];
    for (const l of lines) {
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
  });
  y = startY + blockH;

  // ── Page de preuve ──
  newPage();
  doc.setFont("times", "bold");
  doc.setFontSize(18);
  doc.setTextColor(...dark);
  doc.text("Page de preuve", M, y);
  y += 4;
  doc.setDrawColor(...terracotta);
  doc.setLineWidth(0.6);
  doc.line(M, y, M + 28, y);
  y += 9;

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

  label("Contrat");
  row("Référence", ref);
  row("Titre", contrat.titre);
  row("Texte enregistré le", `${formatContratSigneLe(contrat.cree_le)} (heure de Marrakech) · ${formatUtc(contrat.cree_le)}`);
  row("Empreinte du texte", groupEmpreinte(contrat.empreinte_texte), true);
  y += 3;
  for (const p of parties) {
    label(ROLE_LABELS[p.role]);
    row("Nom saisi", p.nom ?? "");
    row("Nom indiqué par l’agence", p.nom_prevu);
    row("CIN / passeport", p.piece_identite ?? "");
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
    "L’empreinte du texte (SHA-256) a été calculée par le serveur lors de l’enregistrement du contrat, avant tout envoi. Le texte ne pouvait plus être modifié ensuite, et chaque signataire n’a pu signer que si le texte affiché sur son écran avait exactement cette empreinte.",
    "L’empreinte de chaque signature lie le texte, le rôle, le nom, le numéro de pièce d’identité, l’image de la signature, la date et l’heure du serveur et le navigateur utilisé. L’empreinte finale lie le texte aux deux signatures.",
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
    doc.text(`Contrat de location ${ref}`, W - M, 16, { align: "right" });
    doc.setDrawColor(230, 224, 214);
    doc.setLineWidth(0.2);
    doc.line(M, 19, W - M, 19);
    doc.setFontSize(7.5);
    doc.text(pdfSafe(`Empreinte du texte : ${contrat.empreinte_texte.slice(0, 16)}… · liveinmarrakech.com`), M, H - 12);
    doc.text(`Page ${i} / ${total}`, W - M, H - 12, { align: "right" });
  }
  return doc;
}

export async function downloadContratPdf(contrat: ContratPublic) {
  const doc = await buildContratPdf(contrat);
  doc.save(contratPdfFileName(contrat.numero));
}
