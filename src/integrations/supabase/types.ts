export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      ai_questions: {
        Row: {
          actif: boolean
          created_at: string
          id: number
          intention: string
          langue: string
          notes: string | null
          page_cible: string | null
          priorite: number
          question: string
          theme: string
        }
        Insert: {
          actif?: boolean
          created_at?: string
          id?: number
          intention?: string
          langue: string
          notes?: string | null
          page_cible?: string | null
          priorite?: number
          question: string
          theme: string
        }
        Update: {
          actif?: boolean
          created_at?: string
          id?: number
          intention?: string
          langue?: string
          notes?: string | null
          page_cible?: string | null
          priorite?: number
          question?: string
          theme?: string
        }
        Relationships: []
      }
      ai_reponses: {
        Row: {
          assistant: string
          concurrents: string[]
          created_at: string
          id: number
          mode: string | null
          modele: string | null
          notes: string | null
          position_site: number | null
          question_id: number
          recherche_web: boolean | null
          reponse: string | null
          site_cite: boolean
          sources: string[]
          teste_le: string
        }
        Insert: {
          assistant: string
          concurrents?: string[]
          created_at?: string
          id?: number
          mode?: string | null
          modele?: string | null
          notes?: string | null
          position_site?: number | null
          question_id: number
          recherche_web?: boolean | null
          reponse?: string | null
          site_cite?: boolean
          sources?: string[]
          teste_le?: string
        }
        Update: {
          assistant?: string
          concurrents?: string[]
          created_at?: string
          id?: number
          mode?: string | null
          modele?: string | null
          notes?: string | null
          position_site?: number | null
          question_id?: number
          recherche_web?: boolean | null
          reponse?: string | null
          site_cite?: boolean
          sources?: string[]
          teste_le?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_reponses_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "ai_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      articles: {
        Row: {
          category: string
          content: string
          created_at: string
          est_publie: boolean | null
          excerpt: string | null
          id: string
          image_url: string | null
          lang: string
          meta_description: string | null
          meta_title: string | null
          slug: string
          title: string
          translation_key: string | null
          updated_at: string
        }
        Insert: {
          category: string
          content: string
          created_at?: string
          est_publie?: boolean | null
          excerpt?: string | null
          id?: string
          image_url?: string | null
          lang?: string
          meta_description?: string | null
          meta_title?: string | null
          slug: string
          title: string
          translation_key?: string | null
          updated_at?: string
        }
        Update: {
          category?: string
          content?: string
          created_at?: string
          est_publie?: boolean | null
          excerpt?: string | null
          id?: string
          image_url?: string | null
          lang?: string
          meta_description?: string | null
          meta_title?: string | null
          slug?: string
          title?: string
          translation_key?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      client_leads: {
        Row: {
          bien_id: string | null
          origine_reseau: string | null
          origine_groupe_id: string | null
          origine_publication_id: string | null
          origine_ref: string | null
          id: string
          name: string
          phone: string
          email: string | null
          source: string
          transaction_type: string
          property_types: string[]
          budget_min: number | null
          budget_max: number | null
          preferred_areas: string[]
          bedrooms_min: number | null
          furnishing: string
          available_from: string | null
          reference_location: string | null
          max_distance_km: number | null
          profession: string | null
          client_profile: string | null
          status: string
          next_follow_up_at: string | null
          notes: string | null
          created_at: string
          updated_at: string
          created_by: string | null
        }
        Insert: {
          bien_id?: string | null
          origine_reseau?: string | null
          origine_groupe_id?: string | null
          origine_publication_id?: string | null
          origine_ref?: string | null
          id?: string
          name: string
          phone: string
          email?: string | null
          source?: string
          transaction_type?: string
          property_types?: string[]
          budget_min?: number | null
          budget_max?: number | null
          preferred_areas?: string[]
          bedrooms_min?: number | null
          furnishing?: string
          available_from?: string | null
          reference_location?: string | null
          max_distance_km?: number | null
          profession?: string | null
          client_profile?: string | null
          status?: string
          next_follow_up_at?: string | null
          notes?: string | null
          created_at?: string
          updated_at?: string
          created_by?: string | null
        }
        Update: {
          bien_id?: string | null
          origine_reseau?: string | null
          origine_groupe_id?: string | null
          origine_publication_id?: string | null
          origine_ref?: string | null
          id?: string
          name?: string
          phone?: string
          email?: string | null
          source?: string
          transaction_type?: string
          property_types?: string[]
          budget_min?: number | null
          budget_max?: number | null
          preferred_areas?: string[]
          bedrooms_min?: number | null
          furnishing?: string
          available_from?: string | null
          reference_location?: string | null
          max_distance_km?: number | null
          profession?: string | null
          client_profile?: string | null
          status?: string
          next_follow_up_at?: string | null
          notes?: string | null
          created_at?: string
          updated_at?: string
          created_by?: string | null
        }
        Relationships: []
      }
      contacts: {
        Row: {
          id: string
          nom: string
          telephone: string | null
          email: string | null
          role: string
          societe: string | null
          bien_id: string | null
          notes: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          nom: string
          telephone?: string | null
          email?: string | null
          role?: string
          societe?: string | null
          bien_id?: string | null
          notes?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          nom?: string
          telephone?: string | null
          email?: string | null
          role?: string
          societe?: string | null
          bien_id?: string | null
          notes?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      contact_messages: {
        Row: {
          bien_id: string | null
          origine_reseau: string | null
          origine_groupe_id: string | null
          origine_publication_id: string | null
          origine_ref: string | null
          id: string
          name: string
          email: string
          phone: string | null
          message: string
          traite: boolean
          created_at: string
        }
        Insert: {
          bien_id?: string | null
          origine_reseau?: string | null
          origine_groupe_id?: string | null
          origine_publication_id?: string | null
          origine_ref?: string | null
          id?: string
          name: string
          email: string
          phone?: string | null
          message: string
          traite?: boolean
          created_at?: string
        }
        Update: {
          bien_id?: string | null
          origine_reseau?: string | null
          origine_groupe_id?: string | null
          origine_publication_id?: string | null
          origine_ref?: string | null
          id?: string
          name?: string
          email?: string
          phone?: string | null
          message?: string
          traite?: boolean
          created_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string | null
          id: string
          role: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id: string
          role?: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      properties_v2: {
        Row: {
          chambres: number | null
          created_at: string
          description_courte: string | null
          description_longue: string | null
          devise: string
          disponible_le: string | null
          equipements: string[] | null
          id: string
          latitude: number | null
          longitude: number | null
          photo_principale: string | null
          photos: string[] | null
          prix: number | null
          prix_location_courte: number | null
          prix_location_longue: number | null
          prix_vente: number | null
          proximites: Json | null
          quartier: string | null
          reference: string | null
          salles_de_bain: number | null
          service: string | null
          services: string[]
          statut: string
          surface_habitable: number | null
          surface_terrain: number | null
          titre: string
          titre_en: string | null
          titre_es: string | null
          description_courte_en: string | null
          description_courte_es: string | null
          description_longue_en: string | null
          description_longue_es: string | null
          traduction_a_relire: boolean
          meuble: boolean | null
          conclusion_client: string | null
          conclusion_mois: string | null
          conclusion_nationalite: string | null
          conclusion_montant: number | null
          slug: string | null
          type: string
          updated_at: string
        }
        Insert: {
          chambres?: number | null
          created_at?: string
          description_courte?: string | null
          description_longue?: string | null
          devise?: string
          disponible_le?: string | null
          equipements?: string[] | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          photo_principale?: string | null
          photos?: string[] | null
          prix?: number | null
          prix_location_courte?: number | null
          prix_location_longue?: number | null
          prix_vente?: number | null
          proximites?: Json | null
          quartier?: string | null
          reference?: string | null
          salles_de_bain?: number | null
          service?: string | null
          services: string[]
          statut?: string
          surface_habitable?: number | null
          surface_terrain?: number | null
          titre: string
          titre_en?: string | null
          titre_es?: string | null
          description_courte_en?: string | null
          description_courte_es?: string | null
          description_longue_en?: string | null
          description_longue_es?: string | null
          traduction_a_relire?: boolean
          meuble?: boolean | null
          conclusion_client?: string | null
          conclusion_mois?: string | null
          conclusion_nationalite?: string | null
          conclusion_montant?: number | null
          slug?: string | null
          type: string
          updated_at?: string
        }
        Update: {
          chambres?: number | null
          created_at?: string
          description_courte?: string | null
          description_longue?: string | null
          devise?: string
          disponible_le?: string | null
          equipements?: string[] | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          photo_principale?: string | null
          photos?: string[] | null
          prix?: number | null
          prix_location_courte?: number | null
          prix_location_longue?: number | null
          prix_vente?: number | null
          proximites?: Json | null
          quartier?: string | null
          reference?: string | null
          salles_de_bain?: number | null
          service?: string | null
          services?: string[]
          statut?: string
          surface_habitable?: number | null
          surface_terrain?: number | null
          titre?: string
          titre_en?: string | null
          titre_es?: string | null
          description_courte_en?: string | null
          description_courte_es?: string | null
          description_longue_en?: string | null
          description_longue_es?: string | null
          traduction_a_relire?: boolean
          meuble?: boolean | null
          conclusion_client?: string | null
          conclusion_mois?: string | null
          conclusion_nationalite?: string | null
          conclusion_montant?: number | null
          slug?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      properties: {
        Row: {
          bedrooms: number | null
          created_at: string
          description: string | null
          environment_type: string | null
          id: string
          image_urls: string[] | null
          is_available: boolean | null
          price: number
          property_type: string
          proximities: Json | null
          secure_parking: boolean | null
          title: string
          transaction_type: string
          updated_at: string
        }
        Insert: {
          bedrooms?: number | null
          created_at?: string
          description?: string | null
          environment_type?: string | null
          id?: string
          image_urls?: string[] | null
          is_available?: boolean | null
          price: number
          property_type: string
          proximities?: Json | null
          secure_parking?: boolean | null
          title: string
          transaction_type: string
          updated_at?: string
        }
        Update: {
          bedrooms?: number | null
          created_at?: string
          description?: string | null
          environment_type?: string | null
          id?: string
          image_urls?: string[] | null
          is_available?: boolean | null
          price?: number
          property_type?: string
          proximities?: Json | null
          secure_parking?: boolean | null
          title?: string
          transaction_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      bons_visite: {
        Row: {
          id: string
          numero: number
          jeton: string
          type_bien: string
          bien: string
          quartier: string
          date_visite: string
          prix: number
          prix_unite: string
          texte: string
          texte_confirmation: string
          statut: string
          client_nom: string | null
          client_telephone: string | null
          client_email: string | null
          signature: string | null
          signe_le: string | null
          empreinte: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          type_bien: string
          bien: string
          quartier: string
          date_visite: string
          prix: number
          prix_unite: string
        }
        Update: {
          type_bien?: string
          bien?: string
          quartier?: string
          date_visite?: string
          prix?: number
          prix_unite?: string
        }
        Relationships: []
      }
      contrats: {
        Row: {
          id: string
          numero: number
          titre: string
          texte: string
          empreinte_texte: string
          statut: string
          expire_le: string
          signe_le: string | null
          empreinte_finale: string | null
          created_at: string
          jeton_suivi: string
          resume: string | null
          document_pdf: string | null
          document_sha256: string | null
          document_pages: string[] | null
        }
        Insert: { [_ in never]: never }
        Update: { [_ in never]: never }
        Relationships: []
      }
      contrat_signataires: {
        Row: {
          id: string
          contrat_id: string
          role: string
          jeton: string
          nom_prevu: string
          telephone: string | null
          nom: string | null
          piece_identite: string | null
          signature: string | null
          signe_le: string | null
          user_agent: string | null
          ip: string | null
          empreinte: string | null
          created_at: string
        }
        Insert: { [_ in never]: never }
        Update: { [_ in never]: never }
        Relationships: []
      }
      social_account_alerts: {
        Row: {
          id: string
          survenue_le: string
          reseau: string
          type: string
          compte: string | null
          remarque: string | null
          is_demo: boolean
          created_at: string
        }
        Insert: {
          id?: string
          survenue_le?: string
          reseau?: string
          type: string
          compte?: string | null
          remarque?: string | null
          is_demo?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          survenue_le?: string
          reseau?: string
          type?: string
          compte?: string | null
          remarque?: string | null
          is_demo?: boolean
          created_at?: string
        }
        Relationships: []
      }
      social_clicks: {
        Row: {
          id: number
          publication_id: string
          path: string | null
          created_at: string
        }
        Insert: {
          id?: number
          publication_id: string
          path?: string | null
          created_at?: string
        }
        Update: {
          id?: number
          publication_id?: string
          path?: string | null
          created_at?: string
        }
        Relationships: []
      }
      social_groups: {
        Row: {
          id: string
          code: number
          nom: string
          lien: string | null
          reseau: string
          membres: number | null
          type: string
          langue: string
          regles: string | null
          agences_interdites: boolean
          immobilier_interdit: boolean
          approbation_obligatoire: boolean
          statut: string
          statut_raison: string | null
          is_demo: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          code?: number
          nom: string
          lien?: string | null
          reseau?: string
          membres?: number | null
          type?: string
          langue?: string
          regles?: string | null
          agences_interdites?: boolean
          immobilier_interdit?: boolean
          approbation_obligatoire?: boolean
          statut?: string
          statut_raison?: string | null
          is_demo?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          code?: number
          nom?: string
          lien?: string | null
          reseau?: string
          membres?: number | null
          type?: string
          langue?: string
          regles?: string | null
          agences_interdites?: boolean
          immobilier_interdit?: boolean
          approbation_obligatoire?: boolean
          statut?: string
          statut_raison?: string | null
          is_demo?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      social_publications: {
        Row: {
          id: string
          code: number
          bien_id: string | null
          bien_hors_site: string | null
          groupe_id: string | null
          reseau: string
          publie_le: string
          langue: string
          texte_debut: string | null
          nb_photos: number | null
          lien: string | null
          publie_par: string
          statut: string
          statut_change_le: string
          remarque: string | null
          origine: string
          is_demo: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          code?: number
          bien_id?: string | null
          bien_hors_site?: string | null
          groupe_id?: string | null
          reseau?: string
          publie_le?: string
          langue?: string
          texte_debut?: string | null
          nb_photos?: number | null
          lien?: string | null
          publie_par?: string
          statut?: string
          statut_change_le?: string
          remarque?: string | null
          origine?: string
          is_demo?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          code?: number
          bien_id?: string | null
          bien_hors_site?: string | null
          groupe_id?: string | null
          reseau?: string
          publie_le?: string
          langue?: string
          texte_debut?: string | null
          nb_photos?: number | null
          lien?: string | null
          publie_par?: string
          statut?: string
          statut_change_le?: string
          remarque?: string | null
          origine?: string
          is_demo?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      taches: {
        Row: {
          id: string
          type: string
          titre: string
          echeance: string | null
          fait: boolean
          fait_le: string | null
          contact_id: string | null
          bien_id: string | null
          lead_id: string | null
          lieu: string | null
          notes: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          type?: string
          titre: string
          echeance?: string | null
          fait?: boolean
          fait_le?: string | null
          contact_id?: string | null
          bien_id?: string | null
          lead_id?: string | null
          lieu?: string | null
          notes?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          type?: string
          titre?: string
          echeance?: string | null
          fait?: boolean
          fait_le?: string | null
          contact_id?: string | null
          bien_id?: string | null
          lead_id?: string | null
          lieu?: string | null
          notes?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      visit_requests: {
        Row: {
          origine_reseau: string | null
          origine_groupe_id: string | null
          origine_publication_id: string | null
          origine_ref: string | null
          client_name: string
          client_phone: string
          created_at: string
          id: string
          property_id: string | null
          property_v2_id: string | null
          requested_date: string
          status: string
        }
        Insert: {
          origine_reseau?: string | null
          origine_groupe_id?: string | null
          origine_publication_id?: string | null
          origine_ref?: string | null
          client_name: string
          client_phone: string
          created_at?: string
          id?: string
          property_id?: string | null
          property_v2_id?: string | null
          requested_date: string
          status?: string
        }
        Update: {
          origine_reseau?: string | null
          origine_groupe_id?: string | null
          origine_publication_id?: string | null
          origine_ref?: string | null
          client_name?: string
          client_phone?: string
          created_at?: string
          id?: string
          property_id?: string | null
          property_v2_id?: string | null
          requested_date?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "visit_requests_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visit_requests_property_v2_id_fkey"
            columns: ["property_v2_id"]
            isOneToOne: false
            referencedRelation: "properties_v2"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      ai_visibilite_derniere: {
        Row: {
          assistant: string | null
          concurrents: string[] | null
          langue: string | null
          page_cible: string | null
          position_site: number | null
          priorite: number | null
          question: string | null
          question_id: number | null
          site_cite: boolean | null
          sources: string[] | null
          teste_le: string | null
          theme: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      contrat_public: {
        Args: { p_jeton: string }
        Returns: Json
      }
      contrat_document: {
        Args: { p_jeton: string }
        Returns: string[] | null
      }
      contrat_suivi: {
        Args: { p_jeton: string }
        Returns: Json
      }
      signer_contrat: {
        Args: {
          p_jeton: string
          p_nom: string
          p_piece_identite: string | null
          p_accepte: boolean
          p_empreinte_texte: string
          p_signature: string | null
        }
        Returns: Json
      }
      bon_visite_public: {
        Args: { p_jeton: string }
        Returns: {
          numero: number
          type_bien: string
          bien: string
          quartier: string
          date_visite: string
          prix: number
          prix_unite: string
          texte: string
          texte_confirmation: string
          statut: string
          client_nom: string | null
          client_telephone: string | null
          client_email: string | null
          signature: string | null
          signe_le: string | null
          empreinte: string | null
        }[]
      }
      signer_bon_visite: {
        Args: { p_jeton: string; p_nom: string; p_telephone: string; p_email: string | null; p_signature: string | null }
        Returns: {
          numero: number
          type_bien: string
          bien: string
          quartier: string
          date_visite: string
          prix: number
          prix_unite: string
          texte: string
          texte_confirmation: string
          statut: string
          client_nom: string | null
          client_telephone: string | null
          client_email: string | null
          signature: string | null
          signe_le: string | null
          empreinte: string | null
        }[]
      }
      track_social_click: {
        Args: { p_code: number; p_path?: string | null }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
