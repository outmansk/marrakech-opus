import fs from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  buildPreuvePdf,
  contratAvancement,
  contratErrorMessage,
  contratLink,
  contratReference,
  contratSuiviLink,
  contratWhatsappText,
  groupEmpreinte,
  isHeading,
  JETON_CONTRAT_RE,
  parseContratTexte,
  preuvePdfFileName,
  resumeLignes,
  sha256Hex,
  signatureFileName,
  TEXTE_ACCEPTATION,
  validateContrat,
  type ContratSuivi,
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
].join("\n");

const RESUME = "- Durée : trois ans, du 1er janvier 2027 au 31 décembre 2029.\n• Loyer : 500 € par mois.\n\n3) Sous-location autorisée.";

const SIGNE: ContratSuivi = {
  numero: 2,
  titre: "Contrat de location longue durée",
  resume: RESUME,
  empreinte_texte: createHash("sha256").update(TEXTE, "utf8").digest("hex"),
  document_sha256: "e".repeat(64),
  cree_le: "2026-12-20T10:00:00.000Z",
  expire_le: "2027-01-19T10:00:00.000Z",
  expire: false,
  statut: "signe",
  signe_le: "2026-12-21T15:30:00.000Z",
  empreinte_finale: "b".repeat(64),
  signataires: [
    { role: "locataire", nom_prevu: "Locataire Test", signe: true, nom: "Locataire Test", signature: PNG, signe_le: "2026-12-21T15:30:00.000Z", user_agent: "Mozilla/5.0 (Android)", empreinte: "d".repeat(64) },
    { role: "proprietaire", nom_prevu: "Propriétaire Test", signe: true, nom: "Propriétaire Test", signature: PNG, signe_le: "2026-12-20T11:00:00.000Z", user_agent: "Mozilla/5.0 (iPhone)", empreinte: "c".repeat(64) },
  ],
};

describe("contrats : formats et liens", () => {
  it("formate la référence, les liens, les noms de fichiers et le message WhatsApp", () => {
    expect(contratReference(2)).toBe("CL-0002");
    expect(contratLink("https://liveinmarrakech.com", "abcdefghijkmnpqr")).toBe("https://liveinmarrakech.com/contrat/abcdefghijkmnpqr");
    expect(contratSuiviLink("https://liveinmarrakech.com", "abcdefghijkmnpqr")).toBe("https://liveinmarrakech.com/contrat/suivi/abcdefghijkmnpqr");
    expect(signatureFileName(2, "proprietaire")).toBe("CL-0002-signature-proprietaire.png");
    expect(preuvePdfFileName(2)).toBe("CL-0002-preuve-de-signature.pdf");
    expect(contratWhatsappText("locataire", "Claire Marie EXEMPLE", "https://x/contrat/abc")).toMatch(/^Bonjour Claire, .*locataire.*https:\/\/x\/contrat\/abc$/);
    expect(groupEmpreinte("abcdef0123")).toBe("abcd ef01 23");
  });

  it("n'accepte que les jetons de 16 caractères de l'alphabet", () => {
    expect(JETON_CONTRAT_RE.test("abcdefghijkmnpqr")).toBe(true);
    expect(JETON_CONTRAT_RE.test("abcdefghijkmnpq")).toBe(false);
    expect(JETON_CONTRAT_RE.test("abcdefghijkmnpq0")).toBe(false);
    expect(JETON_CONTRAT_RE.test("ABCDEFGHIJKMNPQR")).toBe(false);
  });

  it("calcule la même empreinte SHA-256 que la base (UTF-8)", async () => {
    expect(await sha256Hex(TEXTE)).toBe(SIGNE.empreinte_texte);
    expect(await sha256Hex("é")).toBe(createHash("sha256").update("é", "utf8").digest("hex"));
  });
});

describe("contrats : résumé et texte", () => {
  it("découpe le résumé en règles, sans puces ni lignes vides", () => {
    expect(resumeLignes(RESUME)).toEqual([
      "Durée : trois ans, du 1er janvier 2027 au 31 décembre 2029.",
      "Loyer : 500 € par mois.",
      "Sous-location autorisée.",
    ]);
    expect(resumeLignes(null)).toEqual([]);
  });

  it("repère les titres", () => {
    expect(isHeading("ARTICLE 3 : Loyer et charges")).toBe(true);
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

  it("découpe le texte en titres et paragraphes en gardant les retours à la ligne", () => {
    expect(parseContratTexte(TEXTE.replace(/\n/g, "\r\n"))).toEqual([
      { type: "titre", text: "CONTRAT DE BAIL À USAGE D’HABITATION" },
      { type: "paragraphe", text: "Entre les soussignés : M. Propriétaire Test, et Mme Locataire Test." },
      { type: "titre", text: "ARTICLE 1 : Objet" },
      { type: "paragraphe", text: "Le bailleur donne en location au locataire la villa désignée ci-dessous.\nLigne suivante du même paragraphe." },
    ]);
  });
});

describe("contrats : signature", () => {
  it("ne demande plus de pièce d'identité : nom, acceptation et signature suffisent", () => {
    expect(validateContrat({ nom: "Claire Marie Anne EXEMPLE", accepte: true }, true)).toEqual({});
    expect(Object.keys(validateContrat({ nom: " ", accepte: false }, false)).sort()).toEqual(["accepte", "nom", "signature"]);
    expect(validateContrat({ nom: "<script>", accepte: true }, true).nom).toBeDefined();
    expect(TEXTE_ACCEPTATION).toMatch(/contrat complet/);
  });

  it("traduit les erreurs de la base", () => {
    expect(contratErrorMessage({ message: "texte_different" }).reload).toBe(true);
    expect(contratErrorMessage({ message: "nom_invalide" }).field).toBe("nom");
    expect(contratErrorMessage({ message: "deja_signe" }).message).toMatch(/déjà été signé/);
    expect(contratErrorMessage({ message: "contrat_expire" }).message).toMatch(/expiré/);
    expect(contratErrorMessage(null).message).toMatch(/connexion/);
  });
});

describe("contrats : suivi de l'agence", () => {
  const attente = (signes: boolean[], expire = false): Pick<ContratSuivi, "statut" | "expire" | "signataires"> => ({
    statut: signes.every(Boolean) ? "signe" : "envoye",
    expire,
    signataires: signes.map((signe, i) => ({ role: i ? "locataire" : "proprietaire", nom_prevu: `Partie ${i}`, signe, signe_le: signe ? "2026-12-21T10:00:00Z" : null })),
  });

  it("résume l'avancement", () => {
    expect(contratAvancement(attente([false, false])).resume).toBe("Envoyé, en attente des deux signatures");
    const un = contratAvancement(attente([true, false]));
    expect(un.resume).toBe("Signé par 1 sur 2");
    expect(un.enAttente.map((s) => s.role)).toEqual(["locataire"]);
    expect(contratAvancement(attente([true, true])).complet).toBe(true);
    expect(contratAvancement(attente([true, false], true)).resume).toBe("Liens expirés, signé par 1 sur 2");
  });

  it("refuse la preuve tant que les deux parties n'ont pas signé", async () => {
    await expect(buildPreuvePdf({ ...SIGNE, statut: "envoye", signe_le: null, empreinte_finale: null })).rejects.toThrow();
    await expect(buildPreuvePdf({ ...SIGNE, signataires: [SIGNE.signataires[0], { ...SIGNE.signataires[1], signature: null }] })).rejects.toThrow();
  });

  it("produit la preuve de signature : signatures, dates, empreintes, résumé, mentions", async () => {
    const doc = await buildPreuvePdf(SIGNE, { compress: false });
    const out = doc.output();
    for (const needle of ["Preuve de signature", "CL-0002", "Propriétaire Test", "Locataire Test", "origine", "Sous-location autorisée", "/Subtype /Image", "légaliser", "notaire"]) {
      expect(out, needle).toContain(needle);
    }
    // Jamais de « signature certifiée / qualifiée ».
    expect(out).not.toMatch(/certifi|qualifi/i);
    if (process.env.CONTRAT_PDF_OUT) fs.writeFileSync(process.env.CONTRAT_PDF_OUT, Buffer.from(doc.output("arraybuffer")));
  });

  it("donne le même fichier quel que soit l'ordre des signataires", async () => {
    const a = (await buildPreuvePdf(SIGNE, { compress: false })).output();
    const b = (await buildPreuvePdf({ ...SIGNE, signataires: [...SIGNE.signataires].reverse() }, { compress: false })).output();
    expect(a).toBe(b);
  });
});
