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
      announcements: {
        Row: {
          audience: Database["public"]["Enums"]["notif_audience"]
          audience_role: Database["public"]["Enums"]["mosque_role"] | null
          body: Json
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          mosque_id: string
          pinned: boolean
          publish_at: string
          title: Json
          updated_at: string
        }
        Insert: {
          audience?: Database["public"]["Enums"]["notif_audience"]
          audience_role?: Database["public"]["Enums"]["mosque_role"] | null
          body?: Json
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          mosque_id: string
          pinned?: boolean
          publish_at?: string
          title: Json
          updated_at?: string
        }
        Update: {
          audience?: Database["public"]["Enums"]["notif_audience"]
          audience_role?: Database["public"]["Enums"]["mosque_role"] | null
          body?: Json
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          mosque_id?: string
          pinned?: boolean
          publish_at?: string
          title?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_mosque_id_fkey"
            columns: ["mosque_id"]
            isOneToOne: false
            referencedRelation: "mosques"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: Json | null
          id: string
          mosque_id: string | null
          target_id: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          mosque_id?: string | null
          target_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          mosque_id?: string | null
          target_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_mosque_id_fkey"
            columns: ["mosque_id"]
            isOneToOne: false
            referencedRelation: "mosques"
            referencedColumns: ["id"]
          },
        ]
      }
      devices: {
        Row: {
          app_version: string | null
          created_at: string
          expo_push_token: string
          id: string
          last_seen_at: string
          locale: string | null
          platform: Database["public"]["Enums"]["device_platform"]
          timezone: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          app_version?: string | null
          created_at?: string
          expo_push_token: string
          id?: string
          last_seen_at?: string
          locale?: string | null
          platform: Database["public"]["Enums"]["device_platform"]
          timezone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          app_version?: string | null
          created_at?: string
          expo_push_token?: string
          id?: string
          last_seen_at?: string
          locale?: string | null
          platform?: Database["public"]["Enums"]["device_platform"]
          timezone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      event_rsvps: {
        Row: {
          created_at: string
          event_id: string
          status: Database["public"]["Enums"]["event_rsvp_status"]
          user_id: string
        }
        Insert: {
          created_at?: string
          event_id: string
          status: Database["public"]["Enums"]["event_rsvp_status"]
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          status?: Database["public"]["Enums"]["event_rsvp_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_rsvps_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          capacity: number | null
          cover_url: string | null
          created_at: string
          created_by: string | null
          description: Json
          end_at: string | null
          id: string
          location: string | null
          mosque_id: string
          rsvp_required: boolean
          start_at: string
          title: Json
          updated_at: string
        }
        Insert: {
          capacity?: number | null
          cover_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: Json
          end_at?: string | null
          id?: string
          location?: string | null
          mosque_id: string
          rsvp_required?: boolean
          start_at: string
          title: Json
          updated_at?: string
        }
        Update: {
          capacity?: number | null
          cover_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: Json
          end_at?: string | null
          id?: string
          location?: string | null
          mosque_id?: string
          rsvp_required?: boolean
          start_at?: string
          title?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_mosque_id_fkey"
            columns: ["mosque_id"]
            isOneToOne: false
            referencedRelation: "mosques"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_answers: {
        Row: {
          audio_path: string | null
          body: string | null
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          edited_at: string | null
          id: string
          post_id: string
          removed_reason: string | null
          search_doc: unknown
          sheikh_id: string
          transcript: string | null
          transcript_status:
            | Database["public"]["Enums"]["transcript_status"]
            | null
          updated_at: string
        }
        Insert: {
          audio_path?: string | null
          body?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          edited_at?: string | null
          id?: string
          post_id: string
          removed_reason?: string | null
          search_doc?: unknown
          sheikh_id: string
          transcript?: string | null
          transcript_status?:
            | Database["public"]["Enums"]["transcript_status"]
            | null
          updated_at?: string
        }
        Update: {
          audio_path?: string | null
          body?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          edited_at?: string | null
          id?: string
          post_id?: string
          removed_reason?: string | null
          search_doc?: unknown
          sheikh_id?: string
          transcript?: string | null
          transcript_status?:
            | Database["public"]["Enums"]["transcript_status"]
            | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_answers_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: true
            referencedRelation: "feed_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_answers_sheikh_id_fkey"
            columns: ["sheikh_id"]
            isOneToOne: false
            referencedRelation: "sheikh_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      feed_attachments: {
        Row: {
          created_at: string
          deleted_at: string | null
          duration_ms: number | null
          height: number | null
          id: string
          kind: Database["public"]["Enums"]["feed_attach_kind"]
          mime: string | null
          owner_id: string
          owner_type: Database["public"]["Enums"]["feed_content_type"]
          poster_path: string | null
          size_bytes: number | null
          sort_order: number
          storage_path: string
          width: number | null
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          duration_ms?: number | null
          height?: number | null
          id?: string
          kind: Database["public"]["Enums"]["feed_attach_kind"]
          mime?: string | null
          owner_id: string
          owner_type: Database["public"]["Enums"]["feed_content_type"]
          poster_path?: string | null
          size_bytes?: number | null
          sort_order?: number
          storage_path: string
          width?: number | null
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          duration_ms?: number | null
          height?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["feed_attach_kind"]
          mime?: string | null
          owner_id?: string
          owner_type?: Database["public"]["Enums"]["feed_content_type"]
          poster_path?: string | null
          size_bytes?: number | null
          sort_order?: number
          storage_path?: string
          width?: number | null
        }
        Relationships: []
      }
      feed_categories: {
        Row: {
          created_at: string
          id: string
          name: Json
          slug: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          id?: string
          name: Json
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: Json
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      feed_comments: {
        Row: {
          body: string | null
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          edited_at: string | null
          id: string
          parent_comment_id: string | null
          post_id: string
          removed_reason: string | null
          search_doc: unknown
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          edited_at?: string | null
          id?: string
          parent_comment_id?: string | null
          post_id: string
          removed_reason?: string | null
          search_doc?: unknown
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          edited_at?: string | null
          id?: string
          parent_comment_id?: string | null
          post_id?: string
          removed_reason?: string | null
          search_doc?: unknown
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_comments_parent_comment_id_fkey"
            columns: ["parent_comment_id"]
            isOneToOne: false
            referencedRelation: "feed_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "feed_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_posts: {
        Row: {
          answered_at: string | null
          assigned_sheikh_id: string | null
          body: Json
          category_id: string | null
          created_at: string
          edited_at: string | null
          id: string
          is_public: boolean
          language: Database["public"]["Enums"]["app_locale"]
          removed_at: string | null
          removed_by: string | null
          search_doc: unknown
          status: Database["public"]["Enums"]["feed_post_status"]
          title: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          answered_at?: string | null
          assigned_sheikh_id?: string | null
          body?: Json
          category_id?: string | null
          created_at?: string
          edited_at?: string | null
          id?: string
          is_public?: boolean
          language?: Database["public"]["Enums"]["app_locale"]
          removed_at?: string | null
          removed_by?: string | null
          search_doc?: unknown
          status?: Database["public"]["Enums"]["feed_post_status"]
          title: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          answered_at?: string | null
          assigned_sheikh_id?: string | null
          body?: Json
          category_id?: string | null
          created_at?: string
          edited_at?: string | null
          id?: string
          is_public?: boolean
          language?: Database["public"]["Enums"]["app_locale"]
          removed_at?: string | null
          removed_by?: string | null
          search_doc?: unknown
          status?: Database["public"]["Enums"]["feed_post_status"]
          title?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_posts_assigned_sheikh_id_fkey"
            columns: ["assigned_sheikh_id"]
            isOneToOne: false
            referencedRelation: "sheikh_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "feed_posts_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "feed_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_reports: {
        Row: {
          content_id: string
          content_type: Database["public"]["Enums"]["feed_content_type"]
          created_at: string
          details: string | null
          id: string
          reason: Database["public"]["Enums"]["feed_report_reason"]
          reporter_id: string
          resolved_at: string | null
          resolver_id: string | null
          resolver_notes: string | null
          status: Database["public"]["Enums"]["feed_report_status"]
        }
        Insert: {
          content_id: string
          content_type: Database["public"]["Enums"]["feed_content_type"]
          created_at?: string
          details?: string | null
          id?: string
          reason: Database["public"]["Enums"]["feed_report_reason"]
          reporter_id: string
          resolved_at?: string | null
          resolver_id?: string | null
          resolver_notes?: string | null
          status?: Database["public"]["Enums"]["feed_report_status"]
        }
        Update: {
          content_id?: string
          content_type?: Database["public"]["Enums"]["feed_content_type"]
          created_at?: string
          details?: string | null
          id?: string
          reason?: Database["public"]["Enums"]["feed_report_reason"]
          reporter_id?: string
          resolved_at?: string | null
          resolver_id?: string | null
          resolver_notes?: string | null
          status?: Database["public"]["Enums"]["feed_report_status"]
        }
        Relationships: []
      }
      flags: {
        Row: {
          created_at: string
          details: string | null
          id: string
          mosque_id: string
          reason: Database["public"]["Enums"]["flag_reason"]
          reporter_id: string | null
          resolved_at: string | null
          resolver_id: string | null
          resolver_notes: string | null
          status: Database["public"]["Enums"]["flag_status"]
        }
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          mosque_id: string
          reason: Database["public"]["Enums"]["flag_reason"]
          reporter_id?: string | null
          resolved_at?: string | null
          resolver_id?: string | null
          resolver_notes?: string | null
          status?: Database["public"]["Enums"]["flag_status"]
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          mosque_id?: string
          reason?: Database["public"]["Enums"]["flag_reason"]
          reporter_id?: string | null
          resolved_at?: string | null
          resolver_id?: string | null
          resolver_notes?: string | null
          status?: Database["public"]["Enums"]["flag_status"]
        }
        Relationships: [
          {
            foreignKeyName: "flags_mosque_id_fkey"
            columns: ["mosque_id"]
            isOneToOne: false
            referencedRelation: "mosques"
            referencedColumns: ["id"]
          },
        ]
      }
      iqamah_rules: {
        Row: {
          created_at: string
          created_by: string | null
          fixed_time: string | null
          id: string
          mode: Database["public"]["Enums"]["iqamah_mode"]
          mosque_id: string
          note: string | null
          offset_minutes: number | null
          prayer: Database["public"]["Enums"]["prayer_name"]
          updated_at: string
          valid_from: string | null
          valid_to: string | null
          weekday_mask: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          fixed_time?: string | null
          id?: string
          mode: Database["public"]["Enums"]["iqamah_mode"]
          mosque_id: string
          note?: string | null
          offset_minutes?: number | null
          prayer: Database["public"]["Enums"]["prayer_name"]
          updated_at?: string
          valid_from?: string | null
          valid_to?: string | null
          weekday_mask?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          fixed_time?: string | null
          id?: string
          mode?: Database["public"]["Enums"]["iqamah_mode"]
          mosque_id?: string
          note?: string | null
          offset_minutes?: number | null
          prayer?: Database["public"]["Enums"]["prayer_name"]
          updated_at?: string
          valid_from?: string | null
          valid_to?: string | null
          weekday_mask?: number
        }
        Relationships: [
          {
            foreignKeyName: "iqamah_rules_mosque_id_fkey"
            columns: ["mosque_id"]
            isOneToOne: false
            referencedRelation: "mosques"
            referencedColumns: ["id"]
          },
        ]
      }
      mosque_admins: {
        Row: {
          accepted_at: string | null
          created_at: string
          invited_at: string
          invited_by: string | null
          mosque_id: string
          role: Database["public"]["Enums"]["mosque_role"]
          user_id: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          invited_at?: string
          invited_by?: string | null
          mosque_id: string
          role: Database["public"]["Enums"]["mosque_role"]
          user_id: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          invited_at?: string
          invited_by?: string | null
          mosque_id?: string
          role?: Database["public"]["Enums"]["mosque_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mosque_admins_mosque_id_fkey"
            columns: ["mosque_id"]
            isOneToOne: false
            referencedRelation: "mosques"
            referencedColumns: ["id"]
          },
        ]
      }
      mosque_claim_codes: {
        Row: {
          code_hash: string
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          mosque_id: string
          used_at: string | null
          used_by: string | null
        }
        Insert: {
          code_hash: string
          created_at?: string
          created_by?: string | null
          expires_at: string
          id?: string
          mosque_id: string
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          code_hash?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          mosque_id?: string
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mosque_claim_codes_mosque_id_fkey"
            columns: ["mosque_id"]
            isOneToOne: false
            referencedRelation: "mosques"
            referencedColumns: ["id"]
          },
        ]
      }
      mosque_claims: {
        Row: {
          claimant_id: string
          contact_phone: string | null
          created_at: string
          evidence_paths: string[]
          evidence_url: string | null
          id: string
          method: Database["public"]["Enums"]["claim_method"]
          mosque_id: string
          notes: string | null
          reviewed_at: string | null
          reviewer_id: string | null
          reviewer_notes: string | null
          status: Database["public"]["Enums"]["claim_status"]
          updated_at: string
        }
        Insert: {
          claimant_id: string
          contact_phone?: string | null
          created_at?: string
          evidence_paths?: string[]
          evidence_url?: string | null
          id?: string
          method: Database["public"]["Enums"]["claim_method"]
          mosque_id: string
          notes?: string | null
          reviewed_at?: string | null
          reviewer_id?: string | null
          reviewer_notes?: string | null
          status?: Database["public"]["Enums"]["claim_status"]
          updated_at?: string
        }
        Update: {
          claimant_id?: string
          contact_phone?: string | null
          created_at?: string
          evidence_paths?: string[]
          evidence_url?: string | null
          id?: string
          method?: Database["public"]["Enums"]["claim_method"]
          mosque_id?: string
          notes?: string | null
          reviewed_at?: string | null
          reviewer_id?: string | null
          reviewer_notes?: string | null
          status?: Database["public"]["Enums"]["claim_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mosque_claims_mosque_id_fkey"
            columns: ["mosque_id"]
            isOneToOne: false
            referencedRelation: "mosques"
            referencedColumns: ["id"]
          },
        ]
      }
      mosque_invites: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          declined_at: string | null
          declined_by: string | null
          email: string
          expires_at: string
          id: string
          invited_at: string
          invited_by: string | null
          mosque_id: string
          revoked_at: string | null
          role: Database["public"]["Enums"]["mosque_role"]
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          declined_at?: string | null
          declined_by?: string | null
          email: string
          expires_at?: string
          id?: string
          invited_at?: string
          invited_by?: string | null
          mosque_id: string
          revoked_at?: string | null
          role: Database["public"]["Enums"]["mosque_role"]
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          declined_at?: string | null
          declined_by?: string | null
          email?: string
          expires_at?: string
          id?: string
          invited_at?: string
          invited_by?: string | null
          mosque_id?: string
          revoked_at?: string | null
          role?: Database["public"]["Enums"]["mosque_role"]
        }
        Relationships: [
          {
            foreignKeyName: "mosque_invites_mosque_id_fkey"
            columns: ["mosque_id"]
            isOneToOne: false
            referencedRelation: "mosques"
            referencedColumns: ["id"]
          },
        ]
      }
      mosque_members: {
        Row: {
          joined_at: string
          mosque_id: string
          notif_prefs: Json
          user_id: string
        }
        Insert: {
          joined_at?: string
          mosque_id: string
          notif_prefs?: Json
          user_id: string
        }
        Update: {
          joined_at?: string
          mosque_id?: string
          notif_prefs?: Json
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mosque_members_mosque_id_fkey"
            columns: ["mosque_id"]
            isOneToOne: false
            referencedRelation: "mosques"
            referencedColumns: ["id"]
          },
        ]
      }
      mosque_photos: {
        Row: {
          caption: string | null
          created_at: string
          id: string
          mosque_id: string
          sort_order: number
          storage_path: string
          uploaded_by: string | null
        }
        Insert: {
          caption?: string | null
          created_at?: string
          id?: string
          mosque_id: string
          sort_order?: number
          storage_path: string
          uploaded_by?: string | null
        }
        Update: {
          caption?: string | null
          created_at?: string
          id?: string
          mosque_id?: string
          sort_order?: number
          storage_path?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mosque_photos_mosque_id_fkey"
            columns: ["mosque_id"]
            isOneToOne: false
            referencedRelation: "mosques"
            referencedColumns: ["id"]
          },
        ]
      }
      mosques: {
        Row: {
          accent_color: string | null
          address: string | null
          asr_school: Database["public"]["Enums"]["asr_school"]
          banner_url: string | null
          calc_method: Database["public"]["Enums"]["calc_method"]
          city: string | null
          claim_status: Database["public"]["Enums"]["claim_status"]
          contact_email: string | null
          contact_phone: string | null
          country_code: string | null
          created_at: string
          created_by: string | null
          description: Json | null
          external_donation_url: string | null
          fajr_angle: number | null
          id: string
          isha_angle: number | null
          isha_interval: number | null
          location: unknown
          logo_url: string | null
          name: Json
          plan_tier: Database["public"]["Enums"]["plan_tier"]
          primary_photo_id: string | null
          status: Database["public"]["Enums"]["mosque_status"]
          timezone: string
          updated_at: string
          website_url: string | null
        }
        Insert: {
          accent_color?: string | null
          address?: string | null
          asr_school?: Database["public"]["Enums"]["asr_school"]
          banner_url?: string | null
          calc_method?: Database["public"]["Enums"]["calc_method"]
          city?: string | null
          claim_status?: Database["public"]["Enums"]["claim_status"]
          contact_email?: string | null
          contact_phone?: string | null
          country_code?: string | null
          created_at?: string
          created_by?: string | null
          description?: Json | null
          external_donation_url?: string | null
          fajr_angle?: number | null
          id?: string
          isha_angle?: number | null
          isha_interval?: number | null
          location: unknown
          logo_url?: string | null
          name: Json
          plan_tier?: Database["public"]["Enums"]["plan_tier"]
          primary_photo_id?: string | null
          status?: Database["public"]["Enums"]["mosque_status"]
          timezone: string
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          accent_color?: string | null
          address?: string | null
          asr_school?: Database["public"]["Enums"]["asr_school"]
          banner_url?: string | null
          calc_method?: Database["public"]["Enums"]["calc_method"]
          city?: string | null
          claim_status?: Database["public"]["Enums"]["claim_status"]
          contact_email?: string | null
          contact_phone?: string | null
          country_code?: string | null
          created_at?: string
          created_by?: string | null
          description?: Json | null
          external_donation_url?: string | null
          fajr_angle?: number | null
          id?: string
          isha_angle?: number | null
          isha_interval?: number | null
          location?: unknown
          logo_url?: string | null
          name?: Json
          plan_tier?: Database["public"]["Enums"]["plan_tier"]
          primary_photo_id?: string | null
          status?: Database["public"]["Enums"]["mosque_status"]
          timezone?: string
          updated_at?: string
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mosques_primary_photo_fk"
            columns: ["primary_photo_id"]
            isOneToOne: false
            referencedRelation: "mosque_photos"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications_queue: {
        Row: {
          attempts: number
          audience: Database["public"]["Enums"]["notif_audience"]
          audience_role: Database["public"]["Enums"]["mosque_role"] | null
          body: Json
          created_at: string
          created_by: string | null
          data: Json
          id: string
          kind: Database["public"]["Enums"]["notif_kind"]
          last_error: string | null
          mosque_id: string | null
          priority: string
          scheduled_at: string
          sent_at: string | null
          status: Database["public"]["Enums"]["notif_status"]
          target_user_id: string | null
          title: Json
        }
        Insert: {
          attempts?: number
          audience: Database["public"]["Enums"]["notif_audience"]
          audience_role?: Database["public"]["Enums"]["mosque_role"] | null
          body: Json
          created_at?: string
          created_by?: string | null
          data?: Json
          id?: string
          kind: Database["public"]["Enums"]["notif_kind"]
          last_error?: string | null
          mosque_id?: string | null
          priority?: string
          scheduled_at?: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notif_status"]
          target_user_id?: string | null
          title: Json
        }
        Update: {
          attempts?: number
          audience?: Database["public"]["Enums"]["notif_audience"]
          audience_role?: Database["public"]["Enums"]["mosque_role"] | null
          body?: Json
          created_at?: string
          created_by?: string | null
          data?: Json
          id?: string
          kind?: Database["public"]["Enums"]["notif_kind"]
          last_error?: string | null
          mosque_id?: string | null
          priority?: string
          scheduled_at?: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notif_status"]
          target_user_id?: string | null
          title?: Json
        }
        Relationships: [
          {
            foreignKeyName: "notifications_queue_mosque_id_fkey"
            columns: ["mosque_id"]
            isOneToOne: false
            referencedRelation: "mosques"
            referencedColumns: ["id"]
          },
        ]
      }
      prayer_overrides: {
        Row: {
          adhan_time: string | null
          created_at: string
          created_by: string | null
          id: string
          iqamah_time: string | null
          mosque_id: string
          note: Json | null
          on_date: string
          prayer: Database["public"]["Enums"]["prayer_name"]
          updated_at: string
        }
        Insert: {
          adhan_time?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          iqamah_time?: string | null
          mosque_id: string
          note?: Json | null
          on_date: string
          prayer: Database["public"]["Enums"]["prayer_name"]
          updated_at?: string
        }
        Update: {
          adhan_time?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          iqamah_time?: string | null
          mosque_id?: string
          note?: Json | null
          on_date?: string
          prayer?: Database["public"]["Enums"]["prayer_name"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "prayer_overrides_mosque_id_fkey"
            columns: ["mosque_id"]
            isOneToOne: false
            referencedRelation: "mosques"
            referencedColumns: ["id"]
          },
        ]
      }
      prayer_schedule_cache: {
        Row: {
          adhan_at: string
          computed_at: string
          iqamah_at: string | null
          is_override: boolean
          mosque_id: string
          on_date: string
          prayer: Database["public"]["Enums"]["prayer_name"]
        }
        Insert: {
          adhan_at: string
          computed_at?: string
          iqamah_at?: string | null
          is_override?: boolean
          mosque_id: string
          on_date: string
          prayer: Database["public"]["Enums"]["prayer_name"]
        }
        Update: {
          adhan_at?: string
          computed_at?: string
          iqamah_at?: string | null
          is_override?: boolean
          mosque_id?: string
          on_date?: string
          prayer?: Database["public"]["Enums"]["prayer_name"]
        }
        Relationships: [
          {
            foreignKeyName: "prayer_schedule_cache_mosque_id_fkey"
            columns: ["mosque_id"]
            isOneToOne: false
            referencedRelation: "mosques"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          asr_school: Database["public"]["Enums"]["asr_school"]
          calc_method: Database["public"]["Enums"]["calc_method"]
          created_at: string
          display_name: string | null
          id: string
          is_staff: boolean
          locale: Database["public"]["Enums"]["app_locale"]
          notif_prefs: Json
          onboarded_at: string | null
          primary_mosque_id: string | null
          timezone: string
          updated_at: string
        }
        Insert: {
          asr_school?: Database["public"]["Enums"]["asr_school"]
          calc_method?: Database["public"]["Enums"]["calc_method"]
          created_at?: string
          display_name?: string | null
          id: string
          is_staff?: boolean
          locale?: Database["public"]["Enums"]["app_locale"]
          notif_prefs?: Json
          onboarded_at?: string | null
          primary_mosque_id?: string | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          asr_school?: Database["public"]["Enums"]["asr_school"]
          calc_method?: Database["public"]["Enums"]["calc_method"]
          created_at?: string
          display_name?: string | null
          id?: string
          is_staff?: boolean
          locale?: Database["public"]["Enums"]["app_locale"]
          notif_prefs?: Json
          onboarded_at?: string | null
          primary_mosque_id?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_primary_mosque_id_fkey"
            columns: ["primary_mosque_id"]
            isOneToOne: false
            referencedRelation: "mosques"
            referencedColumns: ["id"]
          },
        ]
      }
      sheikh_profiles: {
        Row: {
          available_to_answer: boolean
          bio: string | null
          contact_email: string | null
          contact_phone: string | null
          country: string | null
          created_at: string
          credentials: string | null
          display_name: string
          evidence_paths: string[]
          pending_questions_count: number
          specialization: Json
          updated_at: string
          user_id: string
          verification_status: Database["public"]["Enums"]["sheikh_verification_status"]
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          available_to_answer?: boolean
          bio?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          country?: string | null
          created_at?: string
          credentials?: string | null
          display_name: string
          evidence_paths?: string[]
          pending_questions_count?: number
          specialization?: Json
          updated_at?: string
          user_id: string
          verification_status?: Database["public"]["Enums"]["sheikh_verification_status"]
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          available_to_answer?: boolean
          bio?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          country?: string | null
          created_at?: string
          credentials?: string | null
          display_name?: string
          evidence_paths?: string[]
          pending_questions_count?: number
          specialization?: Json
          updated_at?: string
          user_id?: string
          verification_status?: Database["public"]["Enums"]["sheikh_verification_status"]
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sheikh_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          features: Json
          id: string
          interval: string | null
          mosque_id: string
          paddle_customer_id: string
          paddle_subscription_id: string
          status: Database["public"]["Enums"]["subscription_status"]
          tier: Database["public"]["Enums"]["plan_tier"]
          updated_at: string
        }
        Insert: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          features?: Json
          id?: string
          interval?: string | null
          mosque_id: string
          paddle_customer_id: string
          paddle_subscription_id: string
          status: Database["public"]["Enums"]["subscription_status"]
          tier: Database["public"]["Enums"]["plan_tier"]
          updated_at?: string
        }
        Update: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          features?: Json
          id?: string
          interval?: string | null
          mosque_id?: string
          paddle_customer_id?: string
          paddle_subscription_id?: string
          status?: Database["public"]["Enums"]["subscription_status"]
          tier?: Database["public"]["Enums"]["plan_tier"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_mosque_id_fkey"
            columns: ["mosque_id"]
            isOneToOne: false
            referencedRelation: "mosques"
            referencedColumns: ["id"]
          },
        ]
      }
      user_notifications: {
        Row: {
          body: Json
          created_at: string
          data: Json
          id: string
          kind: Database["public"]["Enums"]["notif_kind"]
          post_id: string | null
          read_at: string | null
          title: Json
          user_id: string
        }
        Insert: {
          body?: Json
          created_at?: string
          data?: Json
          id?: string
          kind: Database["public"]["Enums"]["notif_kind"]
          post_id?: string | null
          read_at?: string | null
          title: Json
          user_id: string
        }
        Update: {
          body?: Json
          created_at?: string
          data?: Json
          id?: string
          kind?: Database["public"]["Enums"]["notif_kind"]
          post_id?: string | null
          read_at?: string | null
          title?: Json
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_notifications_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "feed_posts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _claim_code_hash: { Args: { p_code: string }; Returns: string }
      _enqueue_announcement_push: { Args: { p_id: string }; Returns: undefined }
      _enqueue_event_reminders: {
        Args: { p_event: string }
        Returns: undefined
      }
      _feed_attachments_json: {
        Args: {
          p_owner_id: string
          p_owner_type: Database["public"]["Enums"]["feed_content_type"]
        }
        Returns: Json
      }
      _feed_insert_attachments: {
        Args: {
          p_attachments: Json
          p_owner_id: string
          p_owner_type: Database["public"]["Enums"]["feed_content_type"]
        }
        Returns: undefined
      }
      _feed_media_preview: {
        Args: {
          p_owner_id: string
          p_owner_type: Database["public"]["Enums"]["feed_content_type"]
        }
        Returns: Json
      }
      _feed_notify_user: {
        Args: {
          p_body: Json
          p_data: Json
          p_kind: Database["public"]["Enums"]["notif_kind"]
          p_title: Json
          p_user: string
        }
        Returns: undefined
      }
      _require_staff: { Args: never; Returns: undefined }
      _thread_sort_key: {
        Args: { p_id: string; p_is_sheikh: boolean; p_ts: string }
        Returns: string
      }
      accept_team_invite: {
        Args: { p_invite: string }
        Returns: {
          accepted_at: string | null
          created_at: string
          invited_at: string
          invited_by: string | null
          mosque_id: string
          role: Database["public"]["Enums"]["mosque_role"]
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "mosque_admins"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      apply_sheikh:
        | {
            Args: { p_display_name: string; p_specialization: Json }
            Returns: {
              available_to_answer: boolean
              bio: string | null
              contact_email: string | null
              contact_phone: string | null
              country: string | null
              created_at: string
              credentials: string | null
              display_name: string
              evidence_paths: string[]
              pending_questions_count: number
              specialization: Json
              updated_at: string
              user_id: string
              verification_status: Database["public"]["Enums"]["sheikh_verification_status"]
              verified_at: string | null
              verified_by: string | null
            }
            SetofOptions: {
              from: "*"
              to: "sheikh_profiles"
              isOneToOne: true
              isSetofReturn: false
            }
          }
        | {
            Args: {
              p_bio: string
              p_contact_email: string
              p_contact_phone: string
              p_country: string
              p_credentials: string
              p_display_name: string
              p_evidence_paths: string[]
              p_specialization: Json
            }
            Returns: {
              available_to_answer: boolean
              bio: string | null
              contact_email: string | null
              contact_phone: string | null
              country: string | null
              created_at: string
              credentials: string | null
              display_name: string
              evidence_paths: string[]
              pending_questions_count: number
              specialization: Json
              updated_at: string
              user_id: string
              verification_status: Database["public"]["Enums"]["sheikh_verification_status"]
              verified_at: string | null
              verified_by: string | null
            }
            SetofOptions: {
              from: "*"
              to: "sheikh_profiles"
              isOneToOne: true
              isSetofReturn: false
            }
          }
      audit: {
        Args: {
          p_action: string
          p_details: Json
          p_mosque_id: string
          p_target_id: string
        }
        Returns: undefined
      }
      create_announcement: {
        Args: {
          p_audience: Database["public"]["Enums"]["notif_audience"]
          p_audience_role: Database["public"]["Enums"]["mosque_role"]
          p_body: Json
          p_expires_at: string
          p_mosque: string
          p_pinned: boolean
          p_publish_at: string
          p_push: boolean
          p_title: Json
        }
        Returns: {
          audience: Database["public"]["Enums"]["notif_audience"]
          audience_role: Database["public"]["Enums"]["mosque_role"] | null
          body: Json
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          mosque_id: string
          pinned: boolean
          publish_at: string
          title: Json
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "announcements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_claim_code: {
        Args: { p_code: string; p_mosque_id: string; p_ttl_days?: number }
        Returns: string
      }
      create_event: {
        Args: {
          p_capacity: number
          p_cover_url: string
          p_description: Json
          p_end_at: string
          p_location: string
          p_mosque: string
          p_rsvp_required: boolean
          p_start_at: string
          p_title: Json
        }
        Returns: {
          capacity: number | null
          cover_url: string | null
          created_at: string
          created_by: string | null
          description: Json
          end_at: string | null
          id: string
          location: string | null
          mosque_id: string
          rsvp_required: boolean
          start_at: string
          title: Json
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "events"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_feed_comment: {
        Args: {
          p_attachments?: Json
          p_body: string
          p_parent_comment_id?: string
          p_post_id: string
        }
        Returns: {
          body: string | null
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          edited_at: string | null
          id: string
          parent_comment_id: string | null
          post_id: string
          removed_reason: string | null
          search_doc: unknown
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "feed_comments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_feed_post: {
        Args: {
          p_assigned_sheikh_id: string
          p_attachments?: Json
          p_body: Json
          p_category_id: string
          p_is_public: boolean
          p_language: Database["public"]["Enums"]["app_locale"]
          p_title: Json
        }
        Returns: {
          answered_at: string | null
          assigned_sheikh_id: string | null
          body: Json
          category_id: string | null
          created_at: string
          edited_at: string | null
          id: string
          is_public: boolean
          language: Database["public"]["Enums"]["app_locale"]
          removed_at: string | null
          removed_by: string | null
          search_doc: unknown
          status: Database["public"]["Enums"]["feed_post_status"]
          title: Json
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "feed_posts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      decline_team_invite: { Args: { p_invite: string }; Returns: undefined }
      delete_account: { Args: never; Returns: undefined }
      delete_announcement: { Args: { p_id: string }; Returns: undefined }
      delete_event: { Args: { p_event: string }; Returns: undefined }
      delete_feed_comment: {
        Args: { p_comment_id: string }
        Returns: undefined
      }
      get_feed_post_detail: {
        Args: { p_post_id: string }
        Returns: {
          answer_attachments: Json
          answer_audio_path: string
          answer_body: string
          answer_created_at: string
          answer_edited_at: string
          answer_id: string
          answer_is_deleted: boolean
          answer_sheikh_id: string
          answer_transcript: string
          answer_transcript_status: Database["public"]["Enums"]["transcript_status"]
          answered_at: string
          assigned_sheikh_id: string
          author_name: string
          body: Json
          category_id: string
          category_name: Json
          created_at: string
          edited_at: string
          id: string
          is_public: boolean
          language: Database["public"]["Enums"]["app_locale"]
          post_attachments: Json
          sheikh_name: string
          sheikh_specialization: Json
          status: Database["public"]["Enums"]["feed_post_status"]
          title: Json
          user_id: string
        }[]
      }
      get_mosque_detail: {
        Args: { p_id: string }
        Returns: {
          accent_color: string
          address: string
          asr_school: Database["public"]["Enums"]["asr_school"]
          banner_url: string
          calc_method: Database["public"]["Enums"]["calc_method"]
          city: string
          claim_status: Database["public"]["Enums"]["claim_status"]
          contact_email: string
          contact_phone: string
          country_code: string
          created_at: string
          created_by: string
          description: Json
          fajr_angle: number
          id: string
          isha_angle: number
          lat: number
          lng: number
          logo_url: string
          name: Json
          plan_tier: Database["public"]["Enums"]["plan_tier"]
          primary_photo_id: string
          status: Database["public"]["Enums"]["mosque_status"]
          timezone: string
          updated_at: string
          website_url: string
        }[]
      }
      get_unread_thread_count: { Args: never; Returns: number }
      has_mosque_permission: {
        Args: { p_mosque: string; p_perm: string; p_user: string }
        Returns: boolean
      }
      i18n_text: { Args: { p: Json }; Returns: string }
      invite_team_member: {
        Args: {
          p_email: string
          p_mosque: string
          p_role: Database["public"]["Enums"]["mosque_role"]
        }
        Returns: {
          accepted_at: string | null
          accepted_by: string | null
          declined_at: string | null
          declined_by: string | null
          email: string
          expires_at: string
          id: string
          invited_at: string
          invited_by: string | null
          mosque_id: string
          revoked_at: string | null
          role: Database["public"]["Enums"]["mosque_role"]
        }
        SetofOptions: {
          from: "*"
          to: "mosque_invites"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      is_mosque_admin: {
        Args: { p_mosque: string; p_user: string }
        Returns: boolean
      }
      is_mosque_claim_verified: { Args: { p_mosque: string }; Returns: boolean }
      is_pro_gated_permission: { Args: { p_perm: string }; Returns: boolean }
      is_real_user: { Args: never; Returns: boolean }
      is_staff: { Args: { p_user: string }; Returns: boolean }
      jwt_is_anonymous: { Args: never; Returns: boolean }
      list_available_sheikhs: {
        Args: never
        Returns: {
          display_name: string
          pending_questions_count: number
          specialization: Json
          user_id: string
        }[]
      }
      list_feed_posts: {
        Args: {
          p_category_id?: string
          p_cursor?: string
          p_cursor_id?: string
          p_limit?: number
        }
        Returns: {
          answer_media: Json
          answer_preview: string
          answered_at: string
          assigned_sheikh_id: string
          author_name: string
          body: Json
          category_id: string
          category_name: Json
          comment_count: number
          created_at: string
          edited_at: string
          id: string
          language: Database["public"]["Enums"]["app_locale"]
          post_media: Json
          sheikh_name: string
          status: Database["public"]["Enums"]["feed_post_status"]
          title: Json
          user_id: string
        }[]
      }
      list_mosque_announcements: {
        Args: { p_include_expired?: boolean; p_mosque: string }
        Returns: {
          audience: Database["public"]["Enums"]["notif_audience"]
          audience_role: Database["public"]["Enums"]["mosque_role"] | null
          body: Json
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          mosque_id: string
          pinned: boolean
          publish_at: string
          title: Json
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "announcements"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      list_mosque_events: {
        Args: { p_include_past?: boolean; p_mosque: string }
        Returns: {
          capacity: number
          cover_url: string
          description: Json
          end_at: string
          going_count: number
          id: string
          location: string
          my_rsvp: Database["public"]["Enums"]["event_rsvp_status"]
          rsvp_required: boolean
          start_at: string
          title: Json
        }[]
      }
      list_mosque_invites: {
        Args: { p_mosque: string }
        Returns: {
          accepted_at: string | null
          accepted_by: string | null
          declined_at: string | null
          declined_by: string | null
          email: string
          expires_at: string
          id: string
          invited_at: string
          invited_by: string | null
          mosque_id: string
          revoked_at: string | null
          role: Database["public"]["Enums"]["mosque_role"]
        }[]
        SetofOptions: {
          from: "*"
          to: "mosque_invites"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      list_mosque_team: {
        Args: { p_mosque: string }
        Returns: {
          accepted_at: string
          display_name: string
          invited_at: string
          invited_by: string
          role: Database["public"]["Enums"]["mosque_role"]
          user_id: string
        }[]
      }
      list_my_feed_posts: {
        Args: {
          p_limit?: number
          p_status?: Database["public"]["Enums"]["feed_post_status"]
        }
        Returns: {
          answer_media: Json
          answer_preview: string
          answered_at: string
          assigned_sheikh_id: string
          category_name: Json
          comment_count: number
          created_at: string
          edited_at: string
          id: string
          is_public: boolean
          language: Database["public"]["Enums"]["app_locale"]
          post_media: Json
          sheikh_name: string
          status: Database["public"]["Enums"]["feed_post_status"]
          title: Json
        }[]
      }
      list_my_team_invites: {
        Args: never
        Returns: {
          expires_at: string
          id: string
          invited_at: string
          mosque_id: string
          mosque_name: string
          role: Database["public"]["Enums"]["mosque_role"]
        }[]
      }
      list_notification_threads: {
        Args: { p_before?: string; p_limit?: number }
        Returns: {
          first_unread_anchor: string
          latest_created_at: string
          latest_kind: Database["public"]["Enums"]["notif_kind"]
          latest_title: Json
          post_id: string
          post_title: Json
          unread_count: number
        }[]
      }
      list_post_comments: {
        Args: { p_post_id: string }
        Returns: {
          author_name: string
          body: string
          created_at: string
          id: string
          parent_comment_id: string
          user_id: string
        }[]
      }
      list_post_thread: {
        Args: { p_post_id: string }
        Returns: {
          attachments: Json
          author_is_sheikh: boolean
          author_name: string
          body: string
          created_at: string
          depth: number
          edited_at: string
          id: string
          is_deleted: boolean
          parent_comment_id: string
          removed_reason: string
          reply_count: number
          user_id: string
        }[]
      }
      list_sheikh_queue: {
        Args: { p_limit?: number }
        Returns: {
          assigned_sheikh_id: string
          author_name: string
          body: Json
          category_name: Json
          created_at: string
          id: string
          language: Database["public"]["Enums"]["app_locale"]
          title: Json
          user_id: string
        }[]
      }
      mark_all_notifications_read: { Args: never; Returns: undefined }
      mark_notifications_read: { Args: { p_ids: string[] }; Returns: undefined }
      mosque_admin_overview: {
        Args: { p_mosque: string }
        Returns: {
          admin_count: number
          caller_role: Database["public"]["Enums"]["mosque_role"]
          member_count: number
          next_adhan_at: string
          next_iqamah_at: string
          next_prayer: Database["public"]["Enums"]["prayer_name"]
          open_flags: number
          pending_claims: number
          pending_invites: number
        }[]
      }
      mosque_insights: {
        Args: { p_days?: number; p_mosque: string }
        Returns: Json
      }
      my_mosque_permissions: {
        Args: { p_mosque: string }
        Returns: {
          permissions: string[]
          role: Database["public"]["Enums"]["mosque_role"]
        }[]
      }
      my_mosques: {
        Args: never
        Returns: {
          asr_school: Database["public"]["Enums"]["asr_school"]
          calc_method: Database["public"]["Enums"]["calc_method"]
          city: string
          country_code: string
          id: string
          joined_at: string
          lat: number
          lng: number
          name: Json
          timezone: string
        }[]
      }
      nearby_mosques: {
        Args: {
          p_lat: number
          p_limit?: number
          p_lng: number
          p_radius_m?: number
        }
        Returns: {
          city: string
          claim_status: Database["public"]["Enums"]["claim_status"]
          country_code: string
          distance_m: number
          id: string
          lat: number
          lng: number
          name: Json
          plan_tier: Database["public"]["Enums"]["plan_tier"]
          primary_photo_id: string
        }[]
      }
      remove_team_member: {
        Args: { p_mosque: string; p_user: string }
        Returns: undefined
      }
      report_feed_content: {
        Args: {
          p_content_id: string
          p_content_type: Database["public"]["Enums"]["feed_content_type"]
          p_details?: string
          p_reason: Database["public"]["Enums"]["feed_report_reason"]
        }
        Returns: undefined
      }
      revoke_team_invite: { Args: { p_invite: string }; Returns: undefined }
      role_permissions: {
        Args: { p_role: Database["public"]["Enums"]["mosque_role"] }
        Returns: string[]
      }
      rsvp_event: {
        Args: {
          p_event: string
          p_status: Database["public"]["Enums"]["event_rsvp_status"]
        }
        Returns: {
          created_at: string
          event_id: string
          status: Database["public"]["Enums"]["event_rsvp_status"]
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "event_rsvps"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      run_prayer_scheduler: { Args: never; Returns: number }
      run_push_dispatcher: { Args: never; Returns: number }
      search_feed: {
        Args: { p_limit?: number; p_query: string }
        Returns: {
          author_name: string
          created_at: string
          node_id: string
          post_id: string
          rank: number
          snippet: string
          surface: string
          title: Json
        }[]
      }
      staff_decide_claim: {
        Args: { p_approve: boolean; p_claim_id: string; p_notes?: string }
        Returns: undefined
      }
      staff_list_audit: {
        Args: { p_limit?: number }
        Returns: {
          action: string
          actor_email: string
          actor_id: string
          created_at: string
          details: Json
          id: string
          mosque_id: string
          mosque_name: Json
          target_id: string
        }[]
      }
      staff_list_feed_reports: {
        Args: { p_limit?: number }
        Returns: {
          content_author_name: string
          content_excerpt: string
          content_id: string
          content_type: Database["public"]["Enums"]["feed_content_type"]
          created_at: string
          details: string
          id: string
          post_id: string
          reason: Database["public"]["Enums"]["feed_report_reason"]
          reporter_name: string
        }[]
      }
      staff_list_open_flags: {
        Args: { p_limit?: number }
        Returns: {
          created_at: string
          details: string
          id: string
          mosque_id: string
          mosque_name: Json
          reason: string
          reporter_id: string
        }[]
      }
      staff_list_pending_claims: {
        Args: { p_limit?: number }
        Returns: {
          claimant_email: string
          claimant_id: string
          claimant_name: string
          contact_phone: string
          created_at: string
          evidence_paths: string[]
          evidence_url: string
          id: string
          method: Database["public"]["Enums"]["claim_method"]
          mosque_city: string
          mosque_country: string
          mosque_id: string
          mosque_name: Json
          notes: string
        }[]
      }
      staff_list_pending_sheikhs: {
        Args: { p_limit?: number }
        Returns: {
          account_email: string
          bio: string
          contact_email: string
          contact_phone: string
          country: string
          created_at: string
          credentials: string
          display_name: string
          evidence_paths: string[]
          specialization: Json
          user_id: string
        }[]
      }
      staff_moderate_feed_content: {
        Args: {
          p_action: string
          p_content_id: string
          p_content_type: Database["public"]["Enums"]["feed_content_type"]
          p_notes?: string
        }
        Returns: undefined
      }
      staff_resolve_flag: {
        Args: { p_archive?: boolean; p_flag_id: string; p_notes?: string }
        Returns: undefined
      }
      staff_verify_sheikh: {
        Args: { p_approve: boolean; p_notes?: string; p_user_id: string }
        Returns: undefined
      }
      submit_claim_for_review:
        | {
            Args: {
              p_contact_phone: string
              p_evidence_paths: string[]
              p_method: Database["public"]["Enums"]["claim_method"]
              p_mosque_id: string
              p_notes: string
            }
            Returns: string
          }
        | {
            Args: {
              p_contact_phone: string
              p_evidence_url: string
              p_method: Database["public"]["Enums"]["claim_method"]
              p_mosque_id: string
              p_notes: string
            }
            Returns: string
          }
      submit_claim_with_code: {
        Args: {
          p_code: string
          p_mosque_id: string
          p_radius_m?: number
          p_user_lat: number
          p_user_lng: number
        }
        Returns: string
      }
      submit_feed_answer: {
        Args: {
          p_attachments?: Json
          p_audio_path: string
          p_body: string
          p_post_id: string
        }
        Returns: {
          audio_path: string | null
          body: string | null
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          edited_at: string | null
          id: string
          post_id: string
          removed_reason: string | null
          search_doc: unknown
          sheikh_id: string
          transcript: string | null
          transcript_status:
            | Database["public"]["Enums"]["transcript_status"]
            | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "feed_answers"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      toggle_post_visibility: {
        Args: { p_is_public: boolean; p_post_id: string }
        Returns: {
          answered_at: string | null
          assigned_sheikh_id: string | null
          body: Json
          category_id: string | null
          created_at: string
          edited_at: string | null
          id: string
          is_public: boolean
          language: Database["public"]["Enums"]["app_locale"]
          removed_at: string | null
          removed_by: string | null
          search_doc: unknown
          status: Database["public"]["Enums"]["feed_post_status"]
          title: Json
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "feed_posts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_announcement: {
        Args: {
          p_audience: Database["public"]["Enums"]["notif_audience"]
          p_audience_role: Database["public"]["Enums"]["mosque_role"]
          p_body: Json
          p_expires_at: string
          p_id: string
          p_pinned: boolean
          p_publish_at: string
          p_push: boolean
          p_title: Json
        }
        Returns: {
          audience: Database["public"]["Enums"]["notif_audience"]
          audience_role: Database["public"]["Enums"]["mosque_role"] | null
          body: Json
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          mosque_id: string
          pinned: boolean
          publish_at: string
          title: Json
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "announcements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_event: {
        Args: {
          p_capacity: number
          p_cover_url: string
          p_description: Json
          p_end_at: string
          p_event: string
          p_location: string
          p_rsvp_required: boolean
          p_start_at: string
          p_title: Json
        }
        Returns: {
          capacity: number | null
          cover_url: string | null
          created_at: string
          created_by: string | null
          description: Json
          end_at: string | null
          id: string
          location: string | null
          mosque_id: string
          rsvp_required: boolean
          start_at: string
          title: Json
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "events"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_feed_answer: {
        Args: { p_answer_id: string; p_body: string }
        Returns: {
          audio_path: string | null
          body: string | null
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          edited_at: string | null
          id: string
          post_id: string
          removed_reason: string | null
          search_doc: unknown
          sheikh_id: string
          transcript: string | null
          transcript_status:
            | Database["public"]["Enums"]["transcript_status"]
            | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "feed_answers"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_feed_comment: {
        Args: { p_body: string; p_comment_id: string }
        Returns: {
          body: string | null
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          edited_at: string | null
          id: string
          parent_comment_id: string | null
          post_id: string
          removed_reason: string | null
          search_doc: unknown
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "feed_comments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_feed_post: {
        Args: { p_body?: Json; p_post_id: string; p_title: Json }
        Returns: {
          answered_at: string | null
          assigned_sheikh_id: string | null
          body: Json
          category_id: string | null
          created_at: string
          edited_at: string | null
          id: string
          is_public: boolean
          language: Database["public"]["Enums"]["app_locale"]
          removed_at: string | null
          removed_by: string | null
          search_doc: unknown
          status: Database["public"]["Enums"]["feed_post_status"]
          title: Json
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "feed_posts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_mosque_branding: {
        Args: {
          p_accent_color?: string
          p_banner_url?: string
          p_clear_accent?: boolean
          p_clear_banner?: boolean
          p_clear_logo?: boolean
          p_logo_url?: string
          p_mosque: string
        }
        Returns: undefined
      }
      update_sheikh_availability: {
        Args: { p_available: boolean }
        Returns: undefined
      }
      update_team_role: {
        Args: {
          p_mosque: string
          p_role: Database["public"]["Enums"]["mosque_role"]
          p_user: string
        }
        Returns: {
          accepted_at: string | null
          created_at: string
          invited_at: string
          invited_by: string | null
          mosque_id: string
          role: Database["public"]["Enums"]["mosque_role"]
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "mosque_admins"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      app_locale: "en" | "ar" | "ur"
      asr_school: "standard" | "hanafi"
      calc_method:
        | "muslim_world_league"
        | "egyptian"
        | "karachi"
        | "umm_al_qura"
        | "dubai"
        | "qatar"
        | "kuwait"
        | "moonsighting_committee"
        | "singapore"
        | "turkey"
        | "tehran"
        | "north_america"
      claim_method: "on_site_code" | "phone" | "document"
      claim_status: "unclaimed" | "pending" | "verified" | "rejected"
      device_platform: "ios" | "android" | "web"
      event_rsvp_status: "going" | "maybe" | "declined"
      feed_attach_kind: "image" | "video"
      feed_content_type: "post" | "answer" | "comment"
      feed_post_status: "pending_sheikh" | "answered_private" | "published"
      feed_report_reason:
        | "spam"
        | "offensive"
        | "misinformation"
        | "off_topic"
        | "other"
      feed_report_status: "open" | "resolved" | "dismissed"
      flag_reason:
        | "duplicate"
        | "incorrect_info"
        | "inappropriate"
        | "closed_permanently"
        | "other"
      flag_status: "open" | "reviewing" | "resolved" | "dismissed"
      iqamah_mode: "offset" | "fixed"
      mosque_role:
        | "owner"
        | "admin"
        | "moderator"
        | "muezzin"
        | "content_editor"
        | "imam"
      mosque_status: "draft" | "active" | "flagged" | "archived"
      notif_audience: "all_members" | "admins" | "role" | "user"
      notif_kind:
        | "announcement"
        | "event"
        | "iqamah_change"
        | "system"
        | "feed_answer"
        | "feed_question"
        | "feed_comment"
        | "feed_reply"
      notif_status: "pending" | "sent" | "partial" | "failed" | "skipped"
      plan_tier: "free" | "pro" | "custom"
      prayer_name: "fajr" | "dhuhr" | "asr" | "maghrib" | "isha" | "jumuah"
      sheikh_verification_status: "pending" | "verified" | "rejected"
      subscription_status:
        | "trialing"
        | "active"
        | "past_due"
        | "canceled"
        | "unpaid"
        | "incomplete"
        | "incomplete_expired"
        | "paused"
      transcript_status: "pending" | "done" | "failed"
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
    Enums: {
      app_locale: ["en", "ar", "ur"],
      asr_school: ["standard", "hanafi"],
      calc_method: [
        "muslim_world_league",
        "egyptian",
        "karachi",
        "umm_al_qura",
        "dubai",
        "qatar",
        "kuwait",
        "moonsighting_committee",
        "singapore",
        "turkey",
        "tehran",
        "north_america",
      ],
      claim_method: ["on_site_code", "phone", "document"],
      claim_status: ["unclaimed", "pending", "verified", "rejected"],
      device_platform: ["ios", "android", "web"],
      event_rsvp_status: ["going", "maybe", "declined"],
      feed_attach_kind: ["image", "video"],
      feed_content_type: ["post", "answer", "comment"],
      feed_post_status: ["pending_sheikh", "answered_private", "published"],
      feed_report_reason: [
        "spam",
        "offensive",
        "misinformation",
        "off_topic",
        "other",
      ],
      feed_report_status: ["open", "resolved", "dismissed"],
      flag_reason: [
        "duplicate",
        "incorrect_info",
        "inappropriate",
        "closed_permanently",
        "other",
      ],
      flag_status: ["open", "reviewing", "resolved", "dismissed"],
      iqamah_mode: ["offset", "fixed"],
      mosque_role: [
        "owner",
        "admin",
        "moderator",
        "muezzin",
        "content_editor",
        "imam",
      ],
      mosque_status: ["draft", "active", "flagged", "archived"],
      notif_audience: ["all_members", "admins", "role", "user"],
      notif_kind: [
        "announcement",
        "event",
        "iqamah_change",
        "system",
        "feed_answer",
        "feed_question",
        "feed_comment",
        "feed_reply",
      ],
      notif_status: ["pending", "sent", "partial", "failed", "skipped"],
      plan_tier: ["free", "pro", "custom"],
      prayer_name: ["fajr", "dhuhr", "asr", "maghrib", "isha", "jumuah"],
      sheikh_verification_status: ["pending", "verified", "rejected"],
      subscription_status: [
        "trialing",
        "active",
        "past_due",
        "canceled",
        "unpaid",
        "incomplete",
        "incomplete_expired",
        "paused",
      ],
      transcript_status: ["pending", "done", "failed"],
    },
  },
} as const
