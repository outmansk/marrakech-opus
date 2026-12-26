// ─── Legacy Property (ancienne table) ────────────────────────────────────────
export interface Property {
  id: string;
  title: string;
  description: string | null;
  price: number;
  price_vente: number;
  price_location_courte: number;
  price_location_longue: number;
  transaction_types: string[];
  property_type: string;
  bedrooms: number | null;
  secure_parking: boolean;
  environment_type: string | null;
  proximities: Array<{ place: string; time: string }>;
  image_urls: string[];
  is_available: boolean;
  created_at: string;
  updated_at: string;
}

export interface VisitRequest {
  id: string;
  property_id: string | null;
  property_v2_id: string | null;
  client_name: string;
  client_phone: string;
  requested_date: string;
  status: string;
  created_at: string;
  /** Origine réseaux sociaux (colonnes ajoutées par le SQL de la section Réseaux sociaux). */
  origine_reseau?: string | null;
  origine_groupe_id?: string | null;
  origine_publication_id?: string | null;
  origine_ref?: string | null;
}

// ─── Bien (nouvelle table properties_v2) ─────────────────────────────────────
export type BienType = 'villa' | 'appartement' | 'riad' | 'maison' | 'terrain' | 'bureau';
export type BienService = 'location-longue-duree' | 'location-courte-duree' | 'vente' | 'sous-location';
export type BienStatut = 'publie' | 'brouillon' | 'vendu-loue';
export type BienDevise = 'MAD' | 'EUR';

export const BIEN_TYPES: BienType[] = ['villa', 'appartement', 'riad', 'maison', 'terrain', 'bureau'];
export const BIEN_SERVICES: BienService[] = ['location-longue-duree', 'location-courte-duree', 'vente', 'sous-location'];
export const BIEN_STATUTS: BienStatut[] = ['publie', 'brouillon', 'vendu-loue'];
export const BIEN_DEVISES: BienDevise[] = ['MAD', 'EUR'];

export const QUARTIERS = [
  'Hivernage',
  'Gueliz',
  'Palmeraie',
  'Medina',
  'Chrifia',
  'Targa',
  'Route de l\'Ourika',
  'Route d\'Amizmiz',
  'Sidi Ghanem',
  'Agdal',
  'Route de Fes',
];

export const EQUIPEMENTS_LIST = [
  'Piscine',
  'Jardin',
  'Climatisation',
  'Chauffage central',
  'Cuisine équipée',
  'Parking',
  'Gardiennage 24/7',
  'Ascenseur',
  'Salle de sport',
  'Terrasse',
  'Hammam',
  'Cheminée',
  'Internet Fibre',
  'Meublé',
];

// ... (omit lines 43 to 71) ...

export interface Bien {
  id: string;
  titre: string;
  type: BienType;
  services: BienService[];
  /** Legacy single-service value kept while old records are migrated. */
  service: BienService | null;
  prix_vente: number | null;
  prix_location_longue: number | null;
  prix_location_courte: number | null;
  prix: number | null; // Legacy/Default
  devise: BienDevise;
  surface_habitable: number | null;
  surface_terrain: number | null;
  chambres: number | null;
  salles_de_bain: number | null;
  quartier: string | null;
  description_courte: string | null;
  description_longue: string | null;
  /** Translations edited in the admin (empty → proposed text from src/content/propertyTranslations.json). */
  titre_en?: string | null;
  titre_es?: string | null;
  description_courte_en?: string | null;
  description_courte_es?: string | null;
  description_longue_en?: string | null;
  description_longue_es?: string | null;
  /** The agency still has to review the EN/ES texts. */
  traduction_a_relire?: boolean;
  /** true = furnished, false = unfurnished, null = not specified yet. */
  meuble?: boolean | null;
  /** Short stored address (/bien/<slug>) of properties created after October 2026; null = legacy <title>-<uuid> address. */
  slug?: string | null;
  equipements: string[];
  photos: string[];
  photo_principale: string | null;
  proximites: Array<{ place: string; time: string }>;
  statut: BienStatut;
  /** Fiche « Déjà loué / vendu » saisie dans l'admin : profil anonyme (type + nationalité), montant conclu, mois AAAA-MM. */
  conclusion_client?: string | null;
  conclusion_nationalite?: string | null;
  conclusion_montant?: number | null;
  conclusion_mois?: string | null;
  disponible_le: string | null;
  reference: string | null;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
  updated_at: string;
}

export type BienInsert = Omit<Bien, 'id' | 'created_at' | 'updated_at'>;
export type BienUpdate = Partial<BienInsert>;
