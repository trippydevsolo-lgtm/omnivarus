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
      builder_followers: {
        Row: {
          day: string
          followers: number
          login: string
        }
        ComputedFields: never
        Insert: {
          day?: string
          followers: number
          login: string
        }
        Update: {
          day?: string
          followers?: number
          login?: string
        }
        Relationships: []
      }
      calls: {
        Row: {
          called_at: string
          checked_30d_at: string | null
          checked_7d_at: string | null
          confidence: number
          forks_at_call: number
          full_name: string
          id: number
          reasons: Json | null
          repo_gone_at: string | null
          repo_id: number
          score: number
          stars_30d: number | null
          stars_7d: number | null
          stars_at_call: number
        }
        ComputedFields: never
        Insert: {
          called_at?: string
          checked_30d_at?: string | null
          checked_7d_at?: string | null
          confidence: number
          forks_at_call: number
          full_name: string
          id?: never
          reasons?: Json | null
          repo_gone_at?: string | null
          repo_id: number
          score: number
          stars_30d?: number | null
          stars_7d?: number | null
          stars_at_call: number
        }
        Update: {
          called_at?: string
          checked_30d_at?: string | null
          checked_7d_at?: string | null
          confidence?: number
          forks_at_call?: number
          full_name?: string
          id?: never
          reasons?: Json | null
          repo_gone_at?: string | null
          repo_id?: number
          score?: number
          stars_30d?: number | null
          stars_7d?: number | null
          stars_at_call?: number
        }
        Relationships: []
      }
      calls_ledger: {
        Row: {
          call_count: number
          commit_sha: string | null
          day: string
          file_url: string
          prev_root: string | null
          published_at: string
          root: string
        }
        ComputedFields: never
        Insert: {
          call_count: number
          commit_sha?: string | null
          day: string
          file_url: string
          prev_root?: string | null
          published_at?: string
          root: string
        }
        Update: {
          call_count?: number
          commit_sha?: string | null
          day?: string
          file_url?: string
          prev_root?: string | null
          published_at?: string
          root?: string
        }
        Relationships: []
      }
      early_daily: {
        Row: {
          conf: number | null
          day: string
          days: number | null
          flagged: boolean
          parts: Json | null
          prev: number | null
          recorded_at: string
          repo_id: number
          score: number | null
          scored_at: string | null
          sector: string | null
          stars: number | null
        }
        ComputedFields: never
        Insert: {
          conf?: number | null
          day: string
          days?: number | null
          flagged?: boolean
          parts?: Json | null
          prev?: number | null
          recorded_at?: string
          repo_id: number
          score?: number | null
          scored_at?: string | null
          sector?: string | null
          stars?: number | null
        }
        Update: {
          conf?: number | null
          day?: string
          days?: number | null
          flagged?: boolean
          parts?: Json | null
          prev?: number | null
          recorded_at?: string
          repo_id?: number
          score?: number | null
          scored_at?: string | null
          sector?: string | null
          stars?: number | null
        }
        Relationships: []
      }
      early_history: {
        Row: {
          day: string
          repo_id: number
          score: number
        }
        ComputedFields: never
        Insert: {
          day: string
          repo_id: number
          score: number
        }
        Update: {
          day?: string
          repo_id?: number
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "early_history_repo_id_fkey"
            columns: ["repo_id"]
            isOneToOne: false
            referencedRelation: "repos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "early_history_repo_id_fkey"
            columns: ["repo_id"]
            isOneToOne: false
            referencedRelation: "repos_listed"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "early_history_repo_id_fkey"
            columns: ["repo_id"]
            isOneToOne: false
            referencedRelation: "repos_visible"
            referencedColumns: ["id"]
          },
        ]
      }
      evidence_daily: {
        Row: {
          checked_at: string
          day: string
          ext: NonNullable<Json>
          hn_points: number
          notable_count: number
          recorded_at: string
          repo_id: number
        }
        ComputedFields: never
        Insert: {
          checked_at: string
          day: string
          ext: NonNullable<Json>
          hn_points?: number
          notable_count?: number
          recorded_at?: string
          repo_id: number
        }
        Update: {
          checked_at?: string
          day?: string
          ext?: NonNullable<Json>
          hn_points?: number
          notable_count?: number
          recorded_at?: string
          repo_id?: number
        }
        Relationships: []
      }
      feature_requests: {
        Row: {
          auto: boolean
          body: string
          created_at: string
          decided_at: string | null
          id: string
          reason: string | null
          status: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auto?: boolean
          body?: string
          created_at?: string
          decided_at?: string | null
          id?: string
          reason?: string | null
          status?: string
          title: string
          user_id: string
        }
        Update: {
          auto?: boolean
          body?: string
          created_at?: string
          decided_at?: string | null
          id?: string
          reason?: string | null
          status?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      followed_builders: {
        Row: {
          created_at: string
          login: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          login: string
          user_id?: string
        }
        Update: {
          created_at?: string
          login?: string
          user_id?: string
        }
        Relationships: []
      }
      guard_log: {
        Row: {
          action: string
          created_at: string
          full_name: string | null
          id: number
          reason: string
          repo_id: number | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          full_name?: string | null
          id?: never
          reason: string
          repo_id?: number | null
        }
        Update: {
          action?: string
          created_at?: string
          full_name?: string | null
          id?: never
          reason?: string
          repo_id?: number | null
        }
        Relationships: []
      }
      job_state: {
        Row: {
          last_run_at: string
          name: string
        }
        ComputedFields: never
        Insert: {
          last_run_at?: string
          name: string
        }
        Update: {
          last_run_at?: string
          name?: string
        }
        Relationships: []
      }
      member_names: {
        Row: {
          name: string
          provider: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          name: string
          provider?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          name?: string
          provider?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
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
      page_snapshots: {
        Row: {
          built_at: string
          key: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          built_at?: string
          key: string
          value: NonNullable<Json>
        }
        Update: {
          built_at?: string
          key?: string
          value?: NonNullable<Json>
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
          {
            foreignKeyName: "pq_scans_repo_id_fkey"
            columns: ["repo_id"]
            isOneToOne: true
            referencedRelation: "repos_listed"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pq_scans_repo_id_fkey"
            columns: ["repo_id"]
            isOneToOne: true
            referencedRelation: "repos_visible"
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
      repo_aliases: {
        Row: {
          created_at: string
          old_name: string
          repo_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          old_name: string
          repo_id: number
        }
        Update: {
          created_at?: string
          old_name?: string
          repo_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "repo_aliases_repo_id_fkey"
            columns: ["repo_id"]
            isOneToOne: false
            referencedRelation: "repos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repo_aliases_repo_id_fkey"
            columns: ["repo_id"]
            isOneToOne: false
            referencedRelation: "repos_listed"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repo_aliases_repo_id_fkey"
            columns: ["repo_id"]
            isOneToOne: false
            referencedRelation: "repos_visible"
            referencedColumns: ["id"]
          },
        ]
      }
      repo_builders: {
        Row: {
          commits: number
          first_commit_at: string | null
          followers: number | null
          is_owner: boolean
          login: string
          move: string | null
          moved_at: string | null
          repo_id: number
          seen_at: string
        }
        ComputedFields: never
        Insert: {
          commits?: number
          first_commit_at?: string | null
          followers?: number | null
          is_owner?: boolean
          login: string
          move?: string | null
          moved_at?: string | null
          repo_id: number
          seen_at?: string
        }
        Update: {
          commits?: number
          first_commit_at?: string | null
          followers?: number | null
          is_owner?: boolean
          login?: string
          move?: string | null
          moved_at?: string | null
          repo_id?: number
          seen_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "repo_builders_repo_id_fkey"
            columns: ["repo_id"]
            isOneToOne: false
            referencedRelation: "repos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repo_builders_repo_id_fkey"
            columns: ["repo_id"]
            isOneToOne: false
            referencedRelation: "repos_listed"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repo_builders_repo_id_fkey"
            columns: ["repo_id"]
            isOneToOne: false
            referencedRelation: "repos_visible"
            referencedColumns: ["id"]
          },
        ]
      }
      repo_daily: {
        Row: {
          day: string
          forks: number
          repo_id: number
          stars: number
          taken_at: string
        }
        ComputedFields: never
        Insert: {
          day: string
          forks: number
          repo_id: number
          stars: number
          taken_at: string
        }
        Update: {
          day?: string
          forks?: number
          repo_id?: number
          stars?: number
          taken_at?: string
        }
        Relationships: []
      }
      repo_reports: {
        Row: {
          admin_note: string | null
          created_at: string
          full_name: string
          id: string
          reason: string
          repo_id: number
          reviewed_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          created_at?: string
          full_name: string
          id?: string
          reason: string
          repo_id: number
          reviewed_at?: string | null
          status?: string
          user_id?: string
        }
        Update: {
          admin_note?: string | null
          created_at?: string
          full_name?: string
          id?: string
          reason?: string
          repo_id?: number
          reviewed_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "repo_reports_repo_id_fkey"
            columns: ["repo_id"]
            isOneToOne: false
            referencedRelation: "repos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repo_reports_repo_id_fkey"
            columns: ["repo_id"]
            isOneToOne: false
            referencedRelation: "repos_listed"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repo_reports_repo_id_fkey"
            columns: ["repo_id"]
            isOneToOne: false
            referencedRelation: "repos_visible"
            referencedColumns: ["id"]
          },
        ]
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
          {
            foreignKeyName: "repo_snapshots_repo_id_fkey"
            columns: ["repo_id"]
            isOneToOne: false
            referencedRelation: "repos_listed"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repo_snapshots_repo_id_fkey"
            columns: ["repo_id"]
            isOneToOne: false
            referencedRelation: "repos_visible"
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
          early_at: string | null
          early_conf: number | null
          early_days: number
          early_parts: Json | null
          early_prev: number | null
          early_score: number | null
          ext: Json | null
          ext_at: string | null
          fetched_at: string
          flag_reasons: NonNullable<Json>
          flagged: boolean
          forks: number
          found_by: string
          full_name: string
          gain_24h: number | null
          homepage: string | null
          id: number
          language: string | null
          license: string | null
          momentum: number
          name: string
          not_featured: boolean | null
          signal_label: string | null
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
          early_at?: string | null
          early_conf?: number | null
          early_days?: number
          early_parts?: Json | null
          early_prev?: number | null
          early_score?: number | null
          ext?: Json | null
          ext_at?: string | null
          fetched_at?: string
          flag_reasons?: NonNullable<Json>
          flagged?: boolean
          forks?: number
          found_by?: string
          full_name: string
          gain_24h?: number | null
          homepage?: string | null
          id: number
          language?: string | null
          license?: string | null
          momentum?: number
          name: string
          not_featured?: never
          signal_label?: never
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
          early_at?: string | null
          early_conf?: number | null
          early_days?: number
          early_parts?: Json | null
          early_prev?: number | null
          early_score?: number | null
          ext?: Json | null
          ext_at?: string | null
          fetched_at?: string
          flag_reasons?: NonNullable<Json>
          flagged?: boolean
          forks?: number
          found_by?: string
          full_name?: string
          gain_24h?: number | null
          homepage?: string | null
          id?: number
          language?: string | null
          license?: string | null
          momentum?: number
          name?: string
          not_featured?: never
          signal_label?: never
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
      request_log: {
        Row: {
          created_at: string
          decision: string
          id: number
          reason: string
          request_id: string | null
          title: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision: string
          id?: never
          reason?: string
          request_id?: string | null
          title: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          decision?: string
          id?: never
          reason?: string
          request_id?: string | null
          title?: string
          user_id?: string | null
        }
        Relationships: []
      }
      rising_daily: {
        Row: {
          day: string
          days: number
          gain: number
          median: number
          name: string
          older: number
          owner: string
          rank: number
          rate: number
          ratio: number
          recorded_at: string
          sector: string | null
          stars: number
        }
        ComputedFields: never
        Insert: {
          day: string
          days: number
          gain: number
          median: number
          name: string
          older: number
          owner: string
          rank: number
          rate: number
          ratio: number
          recorded_at?: string
          sector?: string | null
          stars: number
        }
        Update: {
          day?: string
          days?: number
          gain?: number
          median?: number
          name?: string
          older?: number
          owner?: string
          rank?: number
          rate?: number
          ratio?: number
          recorded_at?: string
          sector?: string | null
          stars?: number
        }
        Relationships: []
      }
      roadmap_votes: {
        Row: {
          created_at: string
          target: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          target: string
          user_id?: string
        }
        Update: {
          created_at?: string
          target?: string
          user_id?: string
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
      sector_daily: {
        Row: {
          breakout: number | null
          climbing: number | null
          cooling: number | null
          day: string
          median_growth: number | null
          median_momentum: number | null
          recorded_at: string
          repos: number
          sector: string
          source: string
          stars_gained: number
          stars_measured: number
          steady: number | null
        }
        ComputedFields: never
        Insert: {
          breakout?: number | null
          climbing?: number | null
          cooling?: number | null
          day: string
          median_growth?: number | null
          median_momentum?: number | null
          recorded_at?: string
          repos: number
          sector: string
          source: string
          stars_gained: number
          stars_measured: number
          steady?: number | null
        }
        Update: {
          breakout?: number | null
          climbing?: number | null
          cooling?: number | null
          day?: string
          median_growth?: number | null
          median_momentum?: number | null
          recorded_at?: string
          repos?: number
          sector?: string
          source?: string
          stars_gained?: number
          stars_measured?: number
          steady?: number | null
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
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
      repos_listed: {
        Row: {
          archived: boolean | null
          avatar_url: string | null
          description: string | null
          details: Json | null
          details_fetched_at: string | null
          early_at: string | null
          early_conf: number | null
          early_days: number | null
          early_parts: Json | null
          early_prev: number | null
          early_score: number | null
          ext: Json | null
          ext_at: string | null
          fetched_at: string | null
          flag_reasons: Json | null
          flagged: boolean | null
          forks: number | null
          found_by: string | null
          full_name: string | null
          gain_24h: number | null
          homepage: string | null
          id: number | null
          language: string | null
          license: string | null
          momentum: number | null
          name: string | null
          open_issues: number | null
          owner: string | null
          pushed_at: string | null
          repo_created_at: string | null
          sector: string | null
          stars: number | null
          stars_per_day: number | null
          topics: string[] | null
          v1h: number | null
          v1h_measured: boolean | null
          v24h: number | null
          v24h_measured: boolean | null
          v7d: number | null
          v7d_measured: boolean | null
        }
        ComputedFields: never
        Insert: {
          archived?: boolean | null
          avatar_url?: string | null
          description?: string | null
          details?: Json | null
          details_fetched_at?: string | null
          early_at?: string | null
          early_conf?: number | null
          early_days?: number | null
          early_parts?: Json | null
          early_prev?: number | null
          early_score?: number | null
          ext?: Json | null
          ext_at?: string | null
          fetched_at?: string | null
          flag_reasons?: Json | null
          flagged?: boolean | null
          forks?: number | null
          found_by?: string | null
          full_name?: string | null
          gain_24h?: number | null
          homepage?: string | null
          id?: number | null
          language?: string | null
          license?: string | null
          momentum?: number | null
          name?: string | null
          open_issues?: number | null
          owner?: string | null
          pushed_at?: string | null
          repo_created_at?: string | null
          sector?: string | null
          stars?: number | null
          stars_per_day?: number | null
          topics?: string[] | null
          v1h?: number | null
          v1h_measured?: boolean | null
          v24h?: number | null
          v24h_measured?: boolean | null
          v7d?: number | null
          v7d_measured?: boolean | null
        }
        Update: {
          archived?: boolean | null
          avatar_url?: string | null
          description?: string | null
          details?: Json | null
          details_fetched_at?: string | null
          early_at?: string | null
          early_conf?: number | null
          early_days?: number | null
          early_parts?: Json | null
          early_prev?: number | null
          early_score?: number | null
          ext?: Json | null
          ext_at?: string | null
          fetched_at?: string | null
          flag_reasons?: Json | null
          flagged?: boolean | null
          forks?: number | null
          found_by?: string | null
          full_name?: string | null
          gain_24h?: number | null
          homepage?: string | null
          id?: number | null
          language?: string | null
          license?: string | null
          momentum?: number | null
          name?: string | null
          open_issues?: number | null
          owner?: string | null
          pushed_at?: string | null
          repo_created_at?: string | null
          sector?: string | null
          stars?: number | null
          stars_per_day?: number | null
          topics?: string[] | null
          v1h?: number | null
          v1h_measured?: boolean | null
          v24h?: number | null
          v24h_measured?: boolean | null
          v7d?: number | null
          v7d_measured?: boolean | null
        }
        Relationships: []
      }
      repos_visible: {
        Row: {
          archived: boolean | null
          avatar_url: string | null
          description: string | null
          details: Json | null
          details_fetched_at: string | null
          early_at: string | null
          early_conf: number | null
          early_days: number | null
          early_parts: Json | null
          early_prev: number | null
          early_score: number | null
          ext: Json | null
          ext_at: string | null
          fetched_at: string | null
          flag_reasons: Json | null
          flagged: boolean | null
          forks: number | null
          found_by: string | null
          full_name: string | null
          gain_24h: number | null
          homepage: string | null
          id: number | null
          language: string | null
          license: string | null
          momentum: number | null
          name: string | null
          open_issues: number | null
          owner: string | null
          pushed_at: string | null
          repo_created_at: string | null
          sector: string | null
          stars: number | null
          stars_per_day: number | null
          topics: string[] | null
          v1h: number | null
          v1h_measured: boolean | null
          v24h: number | null
          v24h_measured: boolean | null
          v7d: number | null
          v7d_measured: boolean | null
        }
        ComputedFields: never
        Insert: {
          archived?: boolean | null
          avatar_url?: string | null
          description?: string | null
          details?: Json | null
          details_fetched_at?: string | null
          early_at?: string | null
          early_conf?: number | null
          early_days?: number | null
          early_parts?: Json | null
          early_prev?: number | null
          early_score?: number | null
          ext?: Json | null
          ext_at?: string | null
          fetched_at?: string | null
          flag_reasons?: Json | null
          flagged?: boolean | null
          forks?: number | null
          found_by?: string | null
          full_name?: string | null
          gain_24h?: number | null
          homepage?: string | null
          id?: number | null
          language?: string | null
          license?: string | null
          momentum?: number | null
          name?: string | null
          open_issues?: number | null
          owner?: string | null
          pushed_at?: string | null
          repo_created_at?: string | null
          sector?: string | null
          stars?: number | null
          stars_per_day?: number | null
          topics?: string[] | null
          v1h?: number | null
          v1h_measured?: boolean | null
          v24h?: number | null
          v24h_measured?: boolean | null
          v7d?: number | null
          v7d_measured?: boolean | null
        }
        Update: {
          archived?: boolean | null
          avatar_url?: string | null
          description?: string | null
          details?: Json | null
          details_fetched_at?: string | null
          early_at?: string | null
          early_conf?: number | null
          early_days?: number | null
          early_parts?: Json | null
          early_prev?: number | null
          early_score?: number | null
          ext?: Json | null
          ext_at?: string | null
          fetched_at?: string | null
          flag_reasons?: Json | null
          flagged?: boolean | null
          forks?: number | null
          found_by?: string | null
          full_name?: string | null
          gain_24h?: number | null
          homepage?: string | null
          id?: number | null
          language?: string | null
          license?: string | null
          momentum?: number | null
          name?: string | null
          open_issues?: number | null
          owner?: string | null
          pushed_at?: string | null
          repo_created_at?: string | null
          sector?: string | null
          stars?: number | null
          stars_per_day?: number | null
          topics?: string[] | null
          v1h?: number | null
          v1h_measured?: boolean | null
          v24h?: number | null
          v24h_measured?: boolean | null
          v7d?: number | null
          v7d_measured?: boolean | null
        }
        Relationships: []
      }
    }
    Functions: {
      builder_graph: { Args: { max_builders?: number }; Returns: Json }
      builder_profile: { Args: { who: string }; Returns: Json }
      claim_job: {
        Args: { job: string; min_gap_seconds: number }
        Returns: boolean
      }
      claim_refresh: { Args: { min_age_seconds: number }; Returns: number }
      claim_scan: { Args: { min_gap_seconds: number }; Returns: boolean }
      early_inputs: { Args: Record<PropertyKey, never>; Returns: Json }
      finish_refresh: {
        Args: { calls: number; ok: boolean }
        Returns: undefined
      }
      follow_totals: {
        Args: { max_rows?: number }
        Returns: {
          follows: number
          login: string
          recent: number
        }[]
      }
      follower_trends: { Args: { max_rows?: number }; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      ingest_counts: { Args: { payload: Json }; Returns: number }
      ingest_repos: { Args: { payload: Json }; Returns: number }
      is_adult_repo: {
        Args: { description: string; full_name: string; topics: string[] }
        Returns: boolean
      }
      is_bypass_tool: {
        Args: { p_description: string; p_name: string; p_topics: string[] }
        Returns: boolean
      }
      radar_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      record_rising_daily: { Args: Record<PropertyKey, never>; Returns: number }
      rename_repos: { Args: { payload: Json }; Returns: number }
      repo_day_close: {
        Args: { from_day: string; to_day: string }
        Returns: {
          day: string
          repo_id: number
          stars: number
        }[]
      }
      repo_public_counts: {
        Args: { names: string[] }
        Returns: {
          boost: number
          docs: number
          friction: number
          full_name: string
          prod: number
          side: number
          watchers: number
        }[]
      }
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
      rising_builders: { Args: { max_rows?: number }; Returns: Json }
      roadmap_requests: {
        Args: Record<PropertyKey, never>
        Returns: {
          body: string
          created_at: string
          id: string
          mine: boolean
          status: string
          title: string
        }[]
      }
      roadmap_vote_totals: {
        Args: Record<PropertyKey, never>
        Returns: {
          target: string
          voted: boolean
          votes: number
        }[]
      }
      room_messages: {
        Args: { max_rows?: number; room_name?: string }
        Returns: {
          author_avatar: string
          author_name: string
          body: string
          created_at: string
          id: string
          mine: boolean
          room: string
        }[]
      }
      screener_most_watched: {
        Args: {
          p_adult: boolean
          p_asc: boolean
          p_flagged: boolean
          p_lang: string
          p_like: string
          p_limit: number
          p_offset: number
          p_sector: string
        }
        Returns: {
          id: number
          total: number
          watchers: number
        }[]
      }
      screener_signal_sort: {
        Args: {
          p_adult: boolean
          p_asc: boolean
          p_flagged: boolean
          p_kind: string
          p_lang: string
          p_like: string
          p_limit: number
          p_offset: number
          p_sector: string
        }
        Returns: {
          id: number
          total: number
          votes: number
        }[]
      }
      sector_breakdown: { Args: { sector_name: string }; Returns: Json }
      signal_counts: { Args: Record<PropertyKey, never>; Returns: Json }
      store_builders: {
        Args: { payload: Json; repo: number }
        Returns: undefined
      }
      store_early: {
        Args: { min_conf: number; payload: Json; threshold: number }
        Returns: Json
      }
      trending_authors: { Args: { max_rows?: number }; Returns: Json }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
    Enums: {
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
