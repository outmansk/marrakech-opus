import fs from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  buildContratPdf,
  contratErrorMessage,
  contratLink,
  contratReference,
  contratWhatsappText,
  groupEmpreinte,
  isHeading,
  JETON_CONTRAT_RE,
  normalizePiece,
  parseContratTexte,
  sha256Hex,
  validateContrat,
  type ContratPublic,
} from "./contrats";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

const TEXTE = [
  "CONTRAT DE BAIL À USAGE D’HABITATION",
  "",
  "Entre les soussignés : M. Propriétaire Test, et Mme Locataire Test.",
  "",
  "ARTICLE 1 : Objet",
  "Le bailleur donne en location au locataire la villa désignée ci-dessous.",
  "Ligne suivante du même paragraphe.",
  "",
  "ARTICLE 2 : Loyer",
  "Le loyer est fixé à 18 000 dirhams par mois. ".repeat(30),
].join("\n");

const SIGNED: ContratPublic = {
  numero: 3,
  titre: "Contrat de bail – Villa Test, route de Fès",
  texte: TEXTE,
  empreinte_texte: createHash("sha256").update(TEXTE, "utf8").digest("hex"),
  cree_le: "2026-12-20T10:00:00.000Z",
  expire_le: "2027-01-19T10:00:00.000Z",
  expire: false,
  statut: "signe",
  signe_le: "2026-12-21T15:30:00.000Z",
  empreinte_finale: "b".repeat(64),
  mon_role: "locataire",
  signataires: [
    { role: "proprietaire", nom_prevu: "Propriétaire Test", signe: true, nom: "Propriétaire Test", piece_identite: "AB123456", signature: PNG, signe_le: "2026-12-20T11:00:00.000Z", user_agent: "Mozilla/5.0 (iPhone)", empreinte: "c".repeat(64) },
    { role: "locataire", nom_prevu: "Locataire Test", signe: true, nom: "Locataire Test", piece_identite: "X1234567", signature: PNG, signe_le: "2026-12-21T15:30:00.000Z", user_agent: "Mozilla/5.0 (Android)", empreinte: "d".repeat(64) },
  ],
};

describe("contrats : formats et liens", () => {
  it("formate la référence, le lien et le message WhatsApp", () => {
    expect(contratReference(3)).toBe("CL-0003");
    expect(contratLink("https://liveinmarrakech.com", "abcdefghijkmnpqr")).toBe("https://liveinmarrakech.com/contrat/abcdefghijkmnpqr");
    expect(contratWhatsappText("proprietaire", "Karim Benali", "https://x/contrat/abc")).toMatch(/^Bonjour Karim, .*propriétaire.*https:\/\/x\/contrat\/abc$/);
    expect(groupEmpreinte("abcdef0123")).toBe("abcd ef01 23");
  });

  it("n'accepte que les jetons de 16 caractères de l'alphabet", () => {
    expect(JETON_CONTRAT_RE.test("abcdefghijkmnpqr")).toBe(true);
    expect(JETON_CONTRAT_RE.test("abcdefghijkmnpq")).toBe(false);
    expect(JETON_CONTRAT_RE.test("abcdefghijkmnpq0")).toBe(false);
    expect(JETON_CONTRAT_RE.test("ABCDEFGHIJKMNPQR")).toBe(false);
  });

  it("calcule la même empreinte SHA-256 que la base (UTF-8)", async () => {
    expect(await sha256Hex(TEXTE)).toBe(SIGNED.empreinte_texte);
    expect(await sha256Hex("é")).toBe(createHash("sha256").update("é", "utf8").digest("hex"));
  });
});

describe("contrats : mise en forme du texte", () => {
  it("repère les titres", () => {
    expect(isHeading("ARTICLE 3 : Loyer et charges")).toBe(true);
    expect(isHeading("Article 12 - Fin du bail")).toBe(true);
    expect(isHeading("CONDITIONS PARTICULIÈRES")).toBe(true);
    expect(isHeading("Le loyer est payable d’avance.")).toBe(false);
    expect(isHeading("M. ET MME DUPONT, DEMEURANT À MARRAKECH,")).toBe(false);
  });

  it("repère les titres numérotés sans confondre les montants ni les phrases", () => {
    for (const t of ["1. Maison louée et entretien", "4. Premier versement et utilisation du dépôt de garantie", "1.2 Loyer", "1.2. Loyer", "3 - Charges", "12 – Fin du bail", "4) Durée", "IV. Fin du bail"]) {
      expect(isHeading(t), t).toBe(true);
    }
    for (const t of ["1 500 € (mille cinq cents euros)", "1. Un lit dans chaque chambre.", "2026. Les parties conviennent", "3 chambres et une terrasse", "1. La locataire paie :"]) {
      expect(isHeading(t), t).toBe(false);
    }
  });

  it("découpe en titres et paragraphes en gardant les retours à la ligne", () => {
    const blocs = parseContratTexte(TEXTE.replace(/\n/g, "\r\n"));
    expect(blocs.slice(0, 4)).toEqual([
      { type: "titre", text: "CONTRAT DE BAIL À USAGE D’HABITATION" },
      { type: "paragraphe", text: "Entre les soussignés : M. Propriétaire Test, et Mme Locataire Test." },
      { type: "titre", text: "ARTICLE 1 : Objet" },
      { type: "paragraphe", text: "Le bailleur donne en location au locataire la villa désignée ci-dessous.\nLigne suivante du même paragraphe." },
    ]);
  });
});

describe("contrats : saisie du signataire", () => {
  const ok = { nom: "Locataire Test", piece: "ab 123456", accepte: true };

  it("accepte une saisie complète", () => {
    expect(validateContrat(ok, true, true)).toEqual({});
    expect(normalizePiece("  ab   123456 ")).toBe("AB 123456");
  });

  it("signale chaque champ manquant ou invalide", () => {
    const e = validateContrat({ nom: " ", piece: "", accepte: false }, false, true);
    expect(Object.keys(e).sort()).toEqual(["accepte", "nom", "piece", "signature"]);
    expect(validateContrat({ ...ok, piece: "ABCDEF" }, true, true).piece).toBeDefined();
    expect(validateContrat({ ...ok, piece: "AB<123>" }, true, true).piece).toBeDefined();
    expect(validateContrat({ ...ok, nom: "<script>" }, true, true).nom).toBeDefined();
  });

  it("exige d'avoir fait défiler le contrat jusqu'au bout", () => {
    expect(validateContrat(ok, true, false).accepte).toMatch(/Faites défiler/);
  });

  it("traduit les erreurs de la base", () => {
    expect(contratErrorMessage({ message: "texte_different" }).reload).toBe(true);
    expect(contratErrorMessage({ message: "piece_invalide" }).field).toBe("piece");
    expect(contratErrorMessage({ message: "deja_signe" }).message).toMatch(/déjà été signé/);
    expect(contratErrorMessage({ message: "contrat_expire" }).message).toMatch(/expiré/);
    expect(contratErrorMessage(null).message).toMatch(/connexion/);
  });
});

describe("contrats : PDF", () => {
  it("refuse un contrat qui n'est pas signé par les deux parties", async () => {
    await expect(buildContratPdf({ ...SIGNED, statut: "envoye", signe_le: null, empreinte_finale: null })).rejects.toThrow();
    await expect(buildContratPdf({ ...SIGNED, signataires: [SIGNED.signataires[0], { ...SIGNED.signataires[1], signature: null }] })).rejects.toThrow();
  });

  it("contient le texte, les deux signataires, la page de preuve et la mention de légalisation", async () => {
    const doc = await buildContratPdf(SIGNED, { compress: false });
    const out = doc.output();
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(2);
    for (const needle of ["ARTICLE 1 : Objet", "Propriétaire Test", "AB123456", "X1234567", "Page de preuve", "légaliser", "notaire", "CL-0003", "/Subtype /Image"]) {
      expect(out).toContain(needle);
    }
    expect(out).not.toMatch(/certifi|qualifi/i);
    if (process.env.CONTRAT_PDF_OUT) fs.writeFileSync(process.env.CONTRAT_PDF_OUT, Buffer.from(doc.output("arraybuffer")));
  });

  it("produit exactement le même fichier pour les deux parties", async () => {
    const a = (await buildContratPdf(SIGNED, { compress: false })).output();
    const b = (await buildContratPdf({ ...SIGNED, mon_role: "proprietaire", signataires: [...SIGNED.signataires].reverse() }, { compress: false })).output();
    expect(a).toBe(b);
  });
});
