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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      messages: {
        Row: {
          author_avatar: string | null
          author_name: string
          body: string
          created_at: string
          id: string
          room: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          author_avatar?: string | null
          author_name?: string
          body: string
          created_at?: string
          id?: string
          room: string
          user_id?: string
        }
        Update: {
          author_avatar?: string | null
          author_name?: string
          body?: string
          created_at?: string
          id?: string
          room?: string
          user_id?: string
        }
        Relationships: []
      }
      pq_scans: {
        Row: {
          full_name: string
          repo_id: number
          result: NonNullable<Json>
          scanned_at: string
          score: number | null
        }
        ComputedFields: never
        Insert: {
          full_name: string
          repo_id: number
          result: NonNullable<Json>
          scanned_at?: string
          score?: number | null
        }
        Update: {
          full_name?: string
          repo_id?: number
          result?: NonNullable<Json>
          scanned_at?: string
          score?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pq_scans_repo_id_fkey"
            columns: ["repo_id"]
            isOneToOne: true
            referencedRelation: "repos"
            referencedColumns: ["id"]
          },
        ]
      }
      radar_state: {
        Row: {
          attempted_at: string
          github_calls: number
          id: number
          lease_until: string
          refreshed_at: string | null
          status: string
          step: number
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string
          github_calls?: number
          id: number
          lease_until?: string
          refreshed_at?: string | null
          status?: string
          step?: number
        }
        Update: {
          attempted_at?: string
          github_calls?: number
          id?: number
          lease_until?: string
          refreshed_at?: string | null
          status?: string
          step?: number
        }
        Relationships: []
      }
      repo_snapshots: {
        Row: {
          forks: number
          repo_id: number
          stars: number
          taken_at: string
        }
        ComputedFields: never
        Insert: {
          forks: number
          repo_id: number
          stars: number
          taken_at?: string
        }
        Update: {
          forks?: number
          repo_id?: number
          stars?: number
          taken_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "repo_snapshots_repo_id_fkey"
            columns: ["repo_id"]
            isOneToOne: false
            referencedRelation: "repos"
            referencedColumns: ["id"]
          },
        ]
      }
      repo_votes: {
        Row: {
          created_at: string
          day: string
          full_name: string
          id: string
          kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day?: string
          full_name: string
          id?: string
          kind: string
          user_id?: string
        }
        Update: {
          created_at?: string
          day?: string
          full_name?: string
          id?: string
          kind?: string
          user_id?: string
        }
        Relationships: []
      }
      repos: {
        Row: {
          archived: boolean
          avatar_url: string | null
          description: string | null
          details: Json | null
          details_fetched_at: string | null
          fetched_at: string
          forks: number
          full_name: string
          gain_24h: number | null
          homepage: string | null
          id: number
          language: string | null
          license: string | null
          momentum: number
          name: string
          open_issues: number
          owner: string
          pushed_at: string | null
          repo_created_at: string
          sector: string
          stars: number
          stars_per_day: number
          topics: string[]
          v1h: number
          v1h_measured: boolean
          v24h: number
          v24h_measured: boolean
          v7d: number
          v7d_measured: boolean
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          avatar_url?: string | null
          description?: string | null
          details?: Json | null
          details_fetched_at?: string | null
          fetched_at?: string
          forks?: number
          full_name: string
          gain_24h?: number | null
          homepage?: string | null
          id: number
          language?: string | null
          license?: string | null
          momentum?: number
          name: string
          open_issues?: number
          owner: string
          pushed_at?: string | null
          repo_created_at: string
          sector?: string
          stars?: number
          stars_per_day?: number
          topics?: string[]
          v1h?: number
          v1h_measured?: boolean
          v24h?: number
          v24h_measured?: boolean
          v7d?: number
          v7d_measured?: boolean
        }
        Update: {
          archived?: boolean
          avatar_url?: string | null
          description?: string | null
          details?: Json | null
          details_fetched_at?: string | null
          fetched_at?: string
          forks?: number
          full_name?: string
          gain_24h?: number | null
          homepage?: string | null
          id?: number
          language?: string | null
          license?: string | null
          momentum?: number
          name?: string
          open_issues?: number
          owner?: string
          pushed_at?: string | null
          repo_created_at?: string
          sector?: string
          stars?: number
          stars_per_day?: number
          topics?: string[]
          v1h?: number
          v1h_measured?: boolean
          v24h?: number
          v24h_measured?: boolean
          v7d?: number
          v7d_measured?: boolean
        }
        Relationships: []
      }
      scan_state: {
        Row: {
          id: number
          last_scan_at: string
        }
        ComputedFields: never
        Insert: {
          id: number
          last_scan_at?: string
        }
        Update: {
          id?: number
          last_scan_at?: string
        }
        Relationships: []
      }
      watchlist_items: {
        Row: {
          created_at: string
          full_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          user_id?: string
        }
        Update: {
          created_at?: string
          full_name?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_refresh: { Args: { min_age_seconds: number }; Returns: number }
      claim_scan: { Args: { min_gap_seconds: number }; Returns: boolean }
      finish_refresh: {
        Args: { calls: number; ok: boolean }
        Returns: undefined
      }
      ingest_repos: { Args: { payload: Json }; Returns: number }
      radar_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      repo_sparks: {
        Args: { ids: number[] }
        Returns: {
          points: number[]
          repo_id: number
        }[]
      }
      repo_vote_counts: {
        Args: { repo: string }
        Returns: {
          kind: string
          votes: number
        }[]
      }
      sector_breakdown: { Args: { sector_name: string }; Returns: Json }
      trending_authors: { Args: { max_rows?: number }; Returns: Json }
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
