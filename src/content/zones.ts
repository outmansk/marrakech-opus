import type { Bien } from "@/types/property";
import type { Lang } from "@/i18n/routing";
import facts from "./propertyFacts.json";

// Areas where the agency actually has properties. The descriptions only restate what the
// listings themselves say (distances, setting); nothing here comes from market data.

type Facts = { zone?: ZoneId; meuble?: boolean; caution_mois?: number };
const FACTS = facts as unknown as Record<string, Facts>;

export type ZoneId = "route-de-fes" | "sidi-rahal" | "chrifia" | "golf" | "palmeraie" | "village-touristique" | "medina" | "route-essaouira" | "gueliz" | "route-ourika";

export const ZONES: Record<ZoneId, { label: Record<Lang, string>; text: Record<Lang, string> }> = {
  "route-de-fes": {
    label: { fr: "Route de Fès", en: "Fez road", es: "Carretera de Fez" },
    text: {
      fr: "Au nord-est de Marrakech, la route de Fès accueille des villas avec jardin et piscine, dans un environnement calme. D’après nos annonces, on y est à environ 15 à 20 minutes du centre et à une douzaine de kilomètres du Jardin Majorelle.",
      en: "North-east of Marrakech, the Fez road is home to villas with a garden and pool in a quiet setting. According to our listings, it is about 15 to 20 minutes from the centre and around 12 km from the Majorelle Garden.",
      es: "Al noreste de Marrakech, la carretera de Fez reúne villas con jardín y piscina en un entorno tranquilo. Según nuestros anuncios, está a unos 15 o 20 minutos del centro y a unos 12 km del Jardín Majorelle.",
    },
  },
  "sidi-rahal": {
    label: { fr: "Route de Sidi Rahal", en: "Sidi Rahal road", es: "Carretera de Sidi Rahal" },
    text: {
      fr: "À l’est de la ville, la route de Sidi Rahal offre des villas au calme, sans vis-à-vis, dont certaines avec une vue panoramique sur l’Atlas. Nos biens de ce secteur sont accessibles par une route goudronnée.",
      en: "East of the city, the Sidi Rahal road offers quiet villas with no overlooking neighbours, some with a panoramic view of the Atlas. Our properties in this area are reached by a paved road.",
      es: "Al este de la ciudad, la carretera de Sidi Rahal ofrece villas tranquilas, sin vecinos a la vista, algunas con vistas panorámicas al Atlas. A nuestros inmuebles de esta zona se llega por carretera asfaltada.",
    },
  },
  chrifia: {
    label: { fr: "Chrifia", en: "Chrifia", es: "Chrifia" },
    text: {
      fr: "Au sud-ouest de Marrakech, Chrifia est un quartier résidentiel paisible. Notre appartement y est situé dans une résidence sécurisée avec ascenseur, à environ 15 minutes du centre-ville.",
      en: "South-west of Marrakech, Chrifia is a peaceful residential area. Our apartment there is in a secure building with a lift, about 15 minutes from the city centre.",
      es: "Al suroeste de Marrakech, Chrifia es un barrio residencial tranquilo. Nuestro apartamento está en una residencia segura con ascensor, a unos 15 minutos del centro.",
    },
  },
  golf: {
    label: { fr: "Secteur des golfs", en: "Golf area", es: "Zona de los golfs" },
    text: {
      fr: "Autour des parcours de golf, on trouve des domaines sécurisés avec piscines et espaces verts, comme Prestigia Ambre. D’après nos annonces, ce secteur est à quelques minutes de l’aéroport et de l’Hivernage.",
      en: "Around the golf courses are secure estates with pools and green spaces, such as Prestigia Ambre. According to our listings, the area is a few minutes from the airport and Hivernage.",
      es: "Alrededor de los campos de golf hay complejos seguros con piscinas y zonas verdes, como Prestigia Ambre. Según nuestros anuncios, la zona está a pocos minutos del aeropuerto y de Hivernage.",
    },
  },
  palmeraie: {
    label: { fr: "Palmeraie", en: "Palmeraie", es: "Palmeraie" },
    text: {
      fr: "Dans la Palmeraie, notre bien se trouve au sein d’une résidence sécurisée et verdoyante du quartier d’Ennakhil.",
      en: "In the Palmeraie, our property is in a secure, green residence in the Ennakhil area.",
      es: "En la Palmeraie, nuestro inmueble está en una residencia segura y arbolada del barrio de Ennakhil.",
    },
  },
  "village-touristique": {
    label: { fr: "Village Touristique", en: "Village Touristique", es: "Village Touristique" },
    text: {
      fr: "Au Village Touristique, notre riad est situé au calme, à quelques minutes de Guéliz selon l’annonce.",
      en: "In the Village Touristique, our riad is in a quiet spot, a few minutes from Gueliz according to the listing.",
      es: "En el Village Touristique, nuestro riad está en una zona tranquila, a pocos minutos de Gueliz según el anuncio.",
    },
  },
  medina: {
    label: { fr: "Médina", en: "Medina", es: "Medina" },
    text: {
      fr: "Au cœur de la ville historique, la médina de Marrakech est le quartier des riads, organisés autour d’un patio. Notre riad se trouve dans le secteur Touareg.",
      en: "In the heart of the historic city, the Marrakech medina is the home of riads, built around a central patio. Our riad is in the Touareg area.",
      es: "En el corazón de la ciudad histórica, la medina de Marrakech es el barrio de los riads, construidos alrededor de un patio. Nuestro riad está en el sector Touareg.",
    },
  },
  "route-essaouira": {
    label: { fr: "Route d’Essaouira", en: "Essaouira road", es: "Carretera de Esauira" },
    text: {
      fr: "À l’ouest de Marrakech, la route d’Essaouira mène vers la côte atlantique. Notre maison s’y trouve à environ 12 km du centre de Marrakech.",
      en: "West of Marrakech, the Essaouira road leads towards the Atlantic coast. Our house there is about 12 km from the centre of Marrakech.",
      es: "Al oeste de Marrakech, la carretera de Esauira lleva hacia la costa atlántica. Nuestra casa está a unos 12 km del centro de Marrakech.",
    },
  },
  gueliz: {
    label: { fr: "Guéliz", en: "Gueliz", es: "Gueliz" },
    text: {
      fr: "Guéliz est le centre moderne de Marrakech, avec ses commerces, cafés et services accessibles à pied. Notre appartement s’y trouve dans la résidence Zara, en hyper centre.",
      en: "Gueliz is the modern centre of Marrakech, with shops, cafés and services within walking distance. Our apartment is in the Zara residence, right in the city centre.",
      es: "Gueliz es el centro moderno de Marrakech, con tiendas, cafés y servicios a pie. Nuestro apartamento está en la residencia Zara, en pleno centro.",
    },
  },
  "route-ourika": {
    label: { fr: "Route de l’Ourika", en: "Ourika road", es: "Carretera de Ourika" },
    text: {
      fr: "Au sud de Marrakech, la route de l’Ourika mène vers l’Atlas. Notre villa s’y trouve dans une résidence calme, à environ 11 km de Marrakech, avec vue sur le golf.",
      en: "South of Marrakech, the Ourika road leads towards the Atlas. Our villa is in a quiet residence about 11 km from Marrakech, with a view of the golf course.",
      es: "Al sur de Marrakech, la carretera de Ourika lleva hacia el Atlas. Nuestra villa está en una urbanización tranquila a unos 11 km de Marrakech, con vistas al campo de golf.",
    },
  },
};

const QUARTIER_TO_ZONE: Record<string, ZoneId> = {
  "route de fes": "route-de-fes",
  chrifia: "chrifia",
  palmeraie: "palmeraie",
  medina: "medina",
  "route d'essaouira": "route-essaouira",
  gueliz: "gueliz",
  "route de l'ourika": "route-ourika",
};

/** Zone of a property: from its quartier, else from the confirmed facts file. */
export function zoneOf(property: Pick<Bien, "id" | "quartier">): ZoneId | null {
  const normalized = property.quartier?.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/’/g, "'");
  const fromQuartier = normalized && Object.prototype.hasOwnProperty.call(QUARTIER_TO_ZONE, normalized) ? QUARTIER_TO_ZONE[normalized] : undefined;
  return fromQuartier ?? FACTS[property.id]?.zone ?? null;
}

/** Area to display: zone label, else the raw quartier, else "Marrakech". */
export function zoneLabel(property: Pick<Bien, "id" | "quartier">, lang: Lang) {
  const zone = zoneOf(property);
  return zone ? ZONES[zone].label[lang] : property.quartier?.trim() || "Marrakech";
}

const ZONE_IN: Record<ZoneId, Record<Lang, string>> = {
  "route-de-fes": { fr: "sur la route de Fès", en: "on the Fez road", es: "en la carretera de Fez" },
  "sidi-rahal": { fr: "sur la route de Sidi Rahal", en: "on the Sidi Rahal road", es: "en la carretera de Sidi Rahal" },
  chrifia: { fr: "à Chrifia", en: "in Chrifia", es: "en Chrifia" },
  golf: { fr: "dans le secteur des golfs", en: "in the golf area", es: "en la zona de los golfs" },
  palmeraie: { fr: "à la Palmeraie", en: "in the Palmeraie", es: "en la Palmeraie" },
  "village-touristique": { fr: "au Village Touristique", en: "in the Village Touristique", es: "en el Village Touristique" },
  medina: { fr: "dans la médina", en: "in the medina", es: "en la medina" },
  "route-essaouira": { fr: "sur la route d’Essaouira", en: "on the Essaouira road", es: "en la carretera de Esauira" },
  gueliz: { fr: "à Guéliz", en: "in Gueliz", es: "en Gueliz" },
  "route-ourika": { fr: "sur la route de l’Ourika", en: "on the Ourika road", es: "en la carretera de Ourika" },
};

/** "sur la route de Fès", "in Chrifia"…: the area with the right preposition, for sentences. */
export function inZone(property: Pick<Bien, "id" | "quartier">, lang: Lang) {
  const zone = zoneOf(property);
  if (zone) return ZONE_IN[zone][lang];
  return `${lang === "fr" ? "à" : lang === "en" ? "in" : "en"} ${property.quartier?.trim() || "Marrakech"}`;
}

// Per-listing rental terms confirmed by the agency, independent of furnishing.
const CONFIRMED_DEPOSIT_MONTHS: Readonly<Partial<Record<string, number>>> = {
  "DP-26-AGFAY": 3,
  "DP-26-SALMA": 2,
};

// The owner of Maison Chwiter confirmed a fixed MAD amount, not a multiple of the rent.
const CONFIRMED_FIXED_DEPOSIT_MAD: Readonly<Partial<Record<string, number>>> = {
  "DP-26-CHW20": 50000,
};

/** Fixed security deposit in MAD, if expressly confirmed for the listing. */
export function fixedDepositMadOf(property: Pick<Bien, "reference">): number | null {
  return CONFIRMED_FIXED_DEPOSIT_MAD[property.reference?.trim().toUpperCase() ?? ""] ?? null;
}

/** Deposit in months of rent, or null for a fixed amount or an unknown furnishing status. */
export function depositMonthsOf(property: Pick<Bien, "id" | "meuble" | "reference">): number | null {
  if (fixedDepositMadOf(property) !== null) return null;
  const owner = CONFIRMED_DEPOSIT_MONTHS[property.reference?.trim().toUpperCase() ?? ""] ?? FACTS[property.id]?.caution_mois;
  if (owner) return owner;
  const furnished = furnishedOf(property);
  return furnished === null ? null : furnished ? 2 : 1;
}

/** Furnished status: database first, then the facts confirmed by the agency; null = not specified. */
export function furnishedOf(property: Pick<Bien, "id" | "meuble">): boolean | null {
  if (property.meuble === true || property.meuble === false) return property.meuble;
  return FACTS[property.id]?.meuble ?? null;
}

/** "sur la route de Fès", "in Gueliz"…: a zone with the right preposition, for sentences. */
export const zoneIn = (zone: ZoneId, lang: Lang) => ZONE_IN[zone][lang];
