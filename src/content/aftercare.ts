import type { Lang } from "@/i18n/routing";

// "After the signature": the agency stays the client's contact once the lease or the sale is signed.
// Confirmed by the agency (Nov 2026): for every client (tenants, buyers, owners), included in the agency
// fee, sometimes charged when the work is large. Shown on the home page, the property page, the About
// page and in the long-term rental FAQ; mirrored in llms.txt (scripts/generate-sitemap.cjs, AFTERCARE).
// Plain, factual wording only: no client stories or examples.

export type AftercareServiceId = "travaux" | "entretien" | "mediation" | "installation" | "distance";

interface AftercareCopy {
  eyebrow: string;
  title: string;
  intro: string;
  moments: { label: string; text: string }[];
  servicesTitle: string;
  services: { id: AftercareServiceId; title: string; text: string }[];
  pricing: string;
  cta: string;
  whatsapp: string;
  /** One line for the property page. */
  short: { strong: string; text: string };
  faq: { q: string; a: string };
}

export const AFTERCARE: Record<Lang, AftercareCopy> = {
  fr: {
    eyebrow: "Après la signature",
    title: "Nous restons à vos côtés après la signature.",
    intro: "Une fois le bail ou l’acte signé, vous gardez le même contact à l’agence. Pour toute question sur votre logement, vous nous écrivez sur WhatsApp et nous nous en occupons.",
    moments: [
      { label: "Avant", text: "Nous cherchons le bien avec vous, organisons les visites et négocions le prix." },
      { label: "À l’entrée", text: "Nous faisons l’état des lieux, vous remettons les clés et lançons l’eau, l’électricité et internet." },
      { label: "Ensuite", text: "Nous restons votre interlocuteur sur place, aussi longtemps que vous en avez besoin." },
    ],
    servicesTitle: "Ce dont nous nous occupons",
    services: [
      { id: "travaux", title: "Travaux et réparations", text: "Nous trouvons un artisan fiable et suivons les travaux jusqu’au bout." },
      { id: "entretien", title: "Entretien", text: "Ménage, jardin et piscine." },
      { id: "mediation", title: "Relation avec le propriétaire", text: "En cas de désaccord, nous faisons le lien entre vous." },
      { id: "installation", title: "Installation", text: "Eau, électricité et internet." },
      { id: "distance", title: "Propriétaires à l’étranger", text: "Nous suivons votre bien et vos locataires pendant votre absence." },
    ],
    pricing: "Ce service est compris dans nos frais d’agence. Seuls les gros travaux peuvent être facturés, toujours après accord avec vous.",
    cta: "Nous écrire sur WhatsApp",
    whatsapp: "Bonjour, j’aimerais en savoir plus sur votre accompagnement après la signature.",
    short: { strong: "Après la signature", text: "nous restons votre contact : travaux, ménage, relation avec le propriétaire." },
    faq: {
      q: "L’agence vous aide-t-elle après la signature du bail ?",
      a: "Oui. Après la signature, Live In Marrakech reste votre contact : artisans pour les travaux et les réparations, avec le suivi du chantier, ménage, jardin, entretien de la piscine, lien avec le propriétaire en cas de désaccord, installation de l’eau, de l’électricité et d’internet. C’est compris dans les frais d’agence ; de gros travaux peuvent être facturés, toujours après accord.",
    },
  },
  en: {
    eyebrow: "After the signature",
    title: "We stay by your side after the signature.",
    intro: "Once the lease or the deed is signed, you keep the same contact at the agency. For any question about your home, you message us on WhatsApp and we take care of it.",
    moments: [
      { label: "Before", text: "We search with you, arrange the viewings and negotiate the price." },
      { label: "Moving in", text: "We do the check-in inventory, hand over the keys and set up water, electricity and internet." },
      { label: "After", text: "We remain your local contact for as long as you need us." },
    ],
    servicesTitle: "What we take care of",
    services: [
      { id: "travaux", title: "Works and repairs", text: "We find a reliable tradesperson and follow the work to the end." },
      { id: "entretien", title: "Upkeep", text: "Cleaning, garden and pool." },
      { id: "mediation", title: "Dealing with the landlord", text: "If there is a disagreement, we act as the go-between." },
      { id: "installation", title: "Setting up", text: "Water, electricity and internet." },
      { id: "distance", title: "Owners living abroad", text: "We look after your property and your tenants while you are away." },
    ],
    pricing: "This service is included in our agency fee. Only large works may be charged, always with your agreement first.",
    cta: "Message us on WhatsApp",
    whatsapp: "Hello, I would like to know more about your support after the signature.",
    short: { strong: "After the signature", text: "we stay your contact: repairs, cleaning, dealing with the landlord." },
    faq: {
      q: "Does the agency help after the lease is signed?",
      a: "Yes. After the signature, Live In Marrakech stays your contact: tradespeople for works and repairs, with the work followed up, cleaning, garden, pool upkeep, a go-between with the landlord if there is a disagreement, and setting up water, electricity and internet. It is included in the agency fee; large works may be charged, always with your agreement first.",
    },
  },
  es: {
    eyebrow: "Después de la firma",
    title: "Seguimos a su lado después de la firma.",
    intro: "Una vez firmado el contrato o la escritura, mantiene el mismo contacto en la agencia. Para cualquier pregunta sobre su vivienda, nos escribe por WhatsApp y nos ocupamos.",
    moments: [
      { label: "Antes", text: "Buscamos la vivienda con usted, organizamos las visitas y negociamos el precio." },
      { label: "La entrada", text: "Hacemos el inventario, le entregamos las llaves y damos de alta el agua, la luz e internet." },
      { label: "Después", text: "Seguimos siendo su contacto en Marrakech todo el tiempo que lo necesite." },
    ],
    servicesTitle: "De qué nos ocupamos",
    services: [
      { id: "travaux", title: "Obras y reparaciones", text: "Buscamos un profesional de confianza y seguimos la obra hasta el final." },
      { id: "entretien", title: "Mantenimiento", text: "Limpieza, jardín y piscina." },
      { id: "mediation", title: "Relación con el propietario", text: "Si hay un desacuerdo, hacemos de enlace entre ustedes." },
      { id: "installation", title: "Instalación", text: "Agua, luz e internet." },
      { id: "distance", title: "Propietarios en el extranjero", text: "Seguimos su inmueble y a sus inquilinos durante su ausencia." },
    ],
    pricing: "Este servicio está incluido en nuestros honorarios. Solo las obras importantes pueden facturarse, siempre con su acuerdo previo.",
    cta: "Escribirnos por WhatsApp",
    whatsapp: "Hola, me gustaría saber más sobre su acompañamiento después de la firma.",
    short: { strong: "Después de la firma", text: "seguimos siendo su contacto: obras, limpieza, relación con el propietario." },
    faq: {
      q: "¿La agencia ayuda después de firmar el contrato?",
      a: "Sí. Después de la firma, Live In Marrakech sigue siendo su contacto: profesionales para obras y reparaciones, con seguimiento de la obra, limpieza, jardín, mantenimiento de la piscina, enlace con el propietario si hay un desacuerdo y alta del agua, la luz e internet. Está incluido en los honorarios; las obras importantes pueden facturarse, siempre con acuerdo previo.",
    },
  },
};
