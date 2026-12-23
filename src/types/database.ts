export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type CollectionType = 'special' | 'year' | 'category' | 'custom';
export type PublicationStatus = 'draft' | 'published' | 'archived';
export type DateStatus = 'exact' | 'undated';
export type StorageBucketName = 'rajiyin-kolams' | 'rajiyin-kolams-drafts';

export type DominantColour = {
  name: string;
  hex: string;
};

export type CollectionRow = {
  id: string;
  name: string;
  tamil_name: string | null;
  description: string | null;
  cover_image: string | null;
  collection_type: CollectionType;
  year: number | null;
  is_permanent: boolean;
  display_order: number;
  publication_status: PublicationStatus;
  created_at: string;
};

export type CollectionInsert = {
  id?: string;
  name: string;
  tamil_name?: string | null;
  description?: string | null;
  cover_image?: string | null;
  collection_type?: CollectionType;
  year?: number | null;
  is_permanent?: boolean;
  display_order?: number;
  publication_status?: PublicationStatus;
  created_at?: string;
};

export type CollectionUpdate = {
  name?: string;
  tamil_name?: string | null;
  description?: string | null;
  cover_image?: string | null;
  collection_type?: CollectionType;
  year?: number | null;
  display_order?: number;
  publication_status?: PublicationStatus;
};

export type ArtworkRow = {
  id: string;
  collection_id: string;
  image_url: string | null;
  storage_bucket: StorageBucketName;
  storage_path: string | null;
  thumbnail_url: string | null;
  original_filename: string;
  title: string;
  tamil_title: string | null;
  description: string;
  category: string;
  creation_date: string | null;
  creation_year: number | null;
  date_status: DateStatus;
  dominant_colours: DominantColour[];
  motifs: string[];
  ai_generated: boolean;
  publication_status: PublicationStatus;
  created_at: string;
};

export type ArtworkInsert = {
  id?: string;
  collection_id?: string;
  image_url?: string | null;
  storage_bucket?: StorageBucketName;
  storage_path?: string | null;
  thumbnail_url?: string | null;
  original_filename: string;
  title: string;
  tamil_title?: string | null;
  description?: string;
  category?: string;
  creation_date?: string | null;
  creation_year?: number | null;
  date_status?: DateStatus;
  dominant_colours?: DominantColour[];
  motifs?: string[];
  ai_generated?: boolean;
  publication_status?: PublicationStatus;
  created_at?: string;
};

export type ArtworkUpdate = {
  collection_id?: string;
  image_url?: string | null;
  storage_bucket?: StorageBucketName;
  storage_path?: string | null;
  thumbnail_url?: string | null;
  original_filename?: string;
  title?: string;
  tamil_title?: string | null;
  description?: string;
  category?: string;
  creation_date?: string | null;
  creation_year?: number | null;
  date_status?: DateStatus;
  dominant_colours?: DominantColour[];
  motifs?: string[];
  ai_generated?: boolean;
  publication_status?: PublicationStatus;
};

export type AdminUserRow = {
  user_id: string;
  email: string | null;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      collections: {
        Row: CollectionRow;
        Insert: CollectionInsert;
        Update: CollectionUpdate;
        Relationships: [];
      };
      artworks: {
        Row: ArtworkRow;
        Insert: ArtworkInsert;
        Update: ArtworkUpdate;
        Relationships: [
          {
            foreignKeyName: 'artworks_collection_id_fkey';
            columns: ['collection_id'];
            isOneToOne: false;
            referencedRelation: 'collections';
            referencedColumns: ['id'];
          }
        ];
      };
      admin_users: {
        Row: AdminUserRow;
        Insert: {
          user_id: string;
          email?: string | null;
          created_at?: string;
        };
        Update: {
          email?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      ensure_earlier_creations_collection: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      ensure_year_collection: {
        Args: { p_year: number };
        Returns: string;
      };
      ensure_collection_for_date: {
        Args: { p_creation_date: string | null };
        Returns: string;
      };
      sync_year_collection_status: {
        Args: { p_collection_id: string };
        Returns: undefined;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

/**
 * Editable metadata returned by the secure AI analysis endpoint.
 * Intentionally excludes creation_date / creation_year so AI never guesses dates.
 */
export interface AiAnalysisResult {
  title: string;
  tamilTitle: string;
  description: string;
  category: string;
  motifs: string[];
  dominantColours: DominantColour[];
}

export type AiStatusResponse =
  | {
      status: 'configured';
      provider: string;
      model: string;
      message: string;
    }
  | {
      status: 'not_configured';
      message: string;
      requiredEnv: string[];
    };

export type AiAnalysisResponse =
  | {
      status: 'ready';
      provider: string;
      model: string;
      data: AiAnalysisResult;
    }
  | {
      status: 'not_configured';
      message: string;
      requiredEnv: string[];
    };
