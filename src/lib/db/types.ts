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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      accounts: {
        Row: {
          archived: boolean
          created_at: string
          grp: string
          id: string
          name: string
          sort_order: number
          source_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          archived?: boolean
          created_at?: string
          grp: string
          id?: string
          name: string
          sort_order?: number
          source_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived?: boolean
          created_at?: string
          grp?: string
          id?: string
          name?: string
          sort_order?: number
          source_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      activities: {
        Row: {
          created_at: string
          date: string
          id: string
          minutes: number | null
          note: string | null
          source_id: string | null
          type_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          date: string
          id?: string
          minutes?: number | null
          note?: string | null
          source_id?: string | null
          type_id: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          minutes?: number | null
          note?: string | null
          source_id?: string | null
          type_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activities_type_id_fkey"
            columns: ["type_id"]
            isOneToOne: false
            referencedRelation: "activity_types"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_types: {
        Row: {
          active: boolean
          created_at: string
          id: string
          intensity: string
          name: string
          points_per_10min: number
          sort_order: number
          source_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          intensity?: string
          name: string
          points_per_10min?: number
          sort_order?: number
          source_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          intensity?: string
          name?: string
          points_per_10min?: number
          sort_order?: number
          source_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      actual_balances: {
        Row: {
          account_id: string | null
          amount_eur: number
          created_at: string
          date: string
          envelope_id: string | null
          id: string
          legacy_account: string | null
          origin: string
          source_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          account_id?: string | null
          amount_eur: number
          created_at?: string
          date: string
          envelope_id?: string | null
          id?: string
          legacy_account?: string | null
          origin?: string
          source_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          account_id?: string | null
          amount_eur?: number
          created_at?: string
          date?: string
          envelope_id?: string | null
          id?: string
          legacy_account?: string | null
          origin?: string
          source_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "actual_balances_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "actual_balances_envelope_id_fkey"
            columns: ["envelope_id"]
            isOneToOne: false
            referencedRelation: "envelopes"
            referencedColumns: ["id"]
          },
        ]
      }
      core_programs: {
        Row: {
          created_at: string
          id: string
          minutes: number
          name: string
          offer_after: string | null
          rules: string[]
          source_id: string | null
          stage: number
          stage_since: string
          stages: Json
          start_date: string
          test_every_days: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          minutes?: number
          name: string
          offer_after?: string | null
          rules?: string[]
          source_id?: string | null
          stage?: number
          stage_since: string
          stages: Json
          start_date: string
          test_every_days?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          minutes?: number
          name?: string
          offer_after?: string | null
          rules?: string[]
          source_id?: string | null
          stage?: number
          stage_since?: string
          stages?: Json
          start_date?: string
          test_every_days?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      core_sessions: {
        Row: {
          created_at: string
          date: string
          dome: boolean | null
          done: string[]
          done_at: string | null
          id: string
          minimal: boolean
          program_id: string
          source_id: string | null
          stage: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          date: string
          dome?: boolean | null
          done?: string[]
          done_at?: string | null
          id?: string
          minimal?: boolean
          program_id: string
          source_id?: string | null
          stage: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          date?: string
          dome?: boolean | null
          done?: string[]
          done_at?: string | null
          id?: string
          minimal?: boolean
          program_id?: string
          source_id?: string | null
          stage?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "core_sessions_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "core_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      core_tests: {
        Row: {
          created_at: string
          date: string
          dome: boolean | null
          fingers: number | null
          id: string
          program_id: string
          source_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          date: string
          dome?: boolean | null
          fingers?: number | null
          id?: string
          program_id: string
          source_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          date?: string
          dome?: boolean | null
          fingers?: number | null
          id?: string
          program_id?: string
          source_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "core_tests_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "core_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      course_criteria: {
        Row: {
          carried_points: number | null
          clarify: string | null
          course: string
          created_at: string
          id: string
          item_pass_percent: number | null
          kind: string
          required: number | null
          required_percent: number | null
          rule: string | null
          sort_order: number
          source_id: string | null
          title: string
          total_points: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          carried_points?: number | null
          clarify?: string | null
          course: string
          created_at?: string
          id?: string
          item_pass_percent?: number | null
          kind: string
          required?: number | null
          required_percent?: number | null
          rule?: string | null
          sort_order?: number
          source_id?: string | null
          title: string
          total_points?: number | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          carried_points?: number | null
          clarify?: string | null
          course?: string
          created_at?: string
          id?: string
          item_pass_percent?: number | null
          kind?: string
          required?: number | null
          required_percent?: number | null
          rule?: string | null
          sort_order?: number
          source_id?: string | null
          title?: string
          total_points?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      course_submissions: {
        Row: {
          created_at: string
          criterion_id: string
          due_date: string | null
          due_time: string | null
          id: string
          in_sum: boolean
          mandatory: boolean
          max_points: number | null
          optional: boolean
          points: number | null
          sort_order: number
          source_id: string | null
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          criterion_id: string
          due_date?: string | null
          due_time?: string | null
          id?: string
          in_sum?: boolean
          mandatory?: boolean
          max_points?: number | null
          optional?: boolean
          points?: number | null
          sort_order?: number
          source_id?: string | null
          status?: string
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          criterion_id?: string
          due_date?: string | null
          due_time?: string | null
          id?: string
          in_sum?: boolean
          mandatory?: boolean
          max_points?: number | null
          optional?: boolean
          points?: number | null
          sort_order?: number
          source_id?: string | null
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_submissions_criterion_id_fkey"
            columns: ["criterion_id"]
            isOneToOne: false
            referencedRelation: "course_criteria"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_logs: {
        Row: {
          body_cream: boolean
          care: string[]
          coffee_cups: number | null
          created_at: string
          date: string
          energy: number | null
          face_evening: string | null
          id: string
          intake_skipped: boolean
          minimum_mode: boolean
          mood: number | null
          morning: boolean
          note: string | null
          outside: boolean
          sleep_h: number | null
          slump: boolean | null
          source_id: string | null
          updated_at: string
          user_id: string
          water: boolean
        }
        Insert: {
          body_cream?: boolean
          care?: string[]
          coffee_cups?: number | null
          created_at?: string
          date: string
          energy?: number | null
          face_evening?: string | null
          id?: string
          intake_skipped?: boolean
          minimum_mode?: boolean
          mood?: number | null
          morning?: boolean
          note?: string | null
          outside?: boolean
          sleep_h?: number | null
          slump?: boolean | null
          source_id?: string | null
          updated_at?: string
          user_id?: string
          water?: boolean
        }
        Update: {
          body_cream?: boolean
          care?: string[]
          coffee_cups?: number | null
          created_at?: string
          date?: string
          energy?: number | null
          face_evening?: string | null
          id?: string
          intake_skipped?: boolean
          minimum_mode?: boolean
          mood?: number | null
          morning?: boolean
          note?: string | null
          outside?: boolean
          sleep_h?: number | null
          slump?: boolean | null
          source_id?: string | null
          updated_at?: string
          user_id?: string
          water?: boolean
        }
        Relationships: []
      }
      debts: {
        Row: {
          account_id: string | null
          amount_eur: number
          created_at: string
          direction: string
          due_date: string | null
          id: string
          note: string | null
          pot_id: string | null
          repaid_eur: number | null
          source_id: string | null
          status: string
          updated_at: string
          user_id: string
          who: string
        }
        Insert: {
          account_id?: string | null
          amount_eur: number
          created_at?: string
          direction: string
          due_date?: string | null
          id?: string
          note?: string | null
          pot_id?: string | null
          repaid_eur?: number | null
          source_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          who: string
        }
        Update: {
          account_id?: string | null
          amount_eur?: number
          created_at?: string
          direction?: string
          due_date?: string | null
          id?: string
          note?: string | null
          pot_id?: string | null
          repaid_eur?: number | null
          source_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          who?: string
        }
        Relationships: [
          {
            foreignKeyName: "debts_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "debts_pot_id_fkey"
            columns: ["pot_id"]
            isOneToOne: false
            referencedRelation: "envelopes"
            referencedColumns: ["id"]
          },
        ]
      }
      envelopes: {
        Row: {
          account_id: string | null
          archived: boolean
          created_at: string
          goal_date: string | null
          goal_eur: number | null
          id: string
          name: string
          note: string | null
          pay_month: string | null
          planned_eur: number | null
          reserved_early: boolean
          source_id: string | null
          type: string
          updated_at: string
          user_id: string
          when_text: string | null
        }
        Insert: {
          account_id?: string | null
          archived?: boolean
          created_at?: string
          goal_date?: string | null
          goal_eur?: number | null
          id?: string
          name: string
          note?: string | null
          pay_month?: string | null
          planned_eur?: number | null
          reserved_early?: boolean
          source_id?: string | null
          type?: string
          updated_at?: string
          user_id?: string
          when_text?: string | null
        }
        Update: {
          account_id?: string | null
          archived?: boolean
          created_at?: string
          goal_date?: string | null
          goal_eur?: number | null
          id?: string
          name?: string
          note?: string | null
          pay_month?: string | null
          planned_eur?: number | null
          reserved_early?: boolean
          source_id?: string | null
          type?: string
          updated_at?: string
          user_id?: string
          when_text?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "envelopes_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      habit_marks: {
        Row: {
          created_at: string
          date: string
          done: boolean
          habit_id: string
          id: string
          source_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          date: string
          done?: boolean
          habit_id: string
          id?: string
          source_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          date?: string
          done?: boolean
          habit_id?: string
          id?: string
          source_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "habit_marks_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
        ]
      }
      habit_plan: {
        Row: {
          created_at: string
          from_date: string | null
          habit_id: string
          id: string
          source_id: string | null
          to_date: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          from_date?: string | null
          habit_id: string
          id?: string
          source_id?: string | null
          to_date?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          from_date?: string | null
          habit_id?: string
          id?: string
          source_id?: string | null
          to_date?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "habit_plan_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
        ]
      }
      habits: {
        Row: {
          archived_at: string | null
          created_at: string
          freq: string
          freq_per_week: number | null
          freq_weekdays: number[] | null
          group_name: string | null
          icon: string | null
          id: string
          in_minimum: boolean
          kind: string
          legacy_care: string | null
          legacy_column: string | null
          minimum_note: string | null
          name: string
          phrase: string | null
          program_id: string | null
          sort_order: number
          source_id: string | null
          starts_on: string
          time_of_day: string
          updated_at: string
          user_id: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          freq?: string
          freq_per_week?: number | null
          freq_weekdays?: number[] | null
          group_name?: string | null
          icon?: string | null
          id?: string
          in_minimum?: boolean
          kind: string
          legacy_care?: string | null
          legacy_column?: string | null
          minimum_note?: string | null
          name: string
          phrase?: string | null
          program_id?: string | null
          sort_order?: number
          source_id?: string | null
          starts_on: string
          time_of_day?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          freq?: string
          freq_per_week?: number | null
          freq_weekdays?: number[] | null
          group_name?: string | null
          icon?: string | null
          id?: string
          in_minimum?: boolean
          kind?: string
          legacy_care?: string | null
          legacy_column?: string | null
          minimum_note?: string | null
          name?: string
          phrase?: string | null
          program_id?: string | null
          sort_order?: number
          source_id?: string | null
          starts_on?: string
          time_of_day?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "habits_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "core_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      import_baseline: {
        Row: {
          created_at: string
          data: Json
          id: string
          imported_at: string
          removed: boolean
          source_id: string
          table_name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          data: Json
          id?: string
          imported_at?: string
          removed?: boolean
          source_id: string
          table_name: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          data?: Json
          id?: string
          imported_at?: string
          removed?: boolean
          source_id?: string
          table_name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      intake: {
        Row: {
          course_until: string | null
          created_at: string
          dose: string | null
          end_date: string | null
          id: string
          kind: string
          name: string
          note: string | null
          schedule: string | null
          source_id: string | null
          start_date: string
          time_of_day: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          course_until?: string | null
          created_at?: string
          dose?: string | null
          end_date?: string | null
          id?: string
          kind?: string
          name: string
          note?: string | null
          schedule?: string | null
          source_id?: string | null
          start_date: string
          time_of_day?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          course_until?: string | null
          created_at?: string
          dose?: string | null
          end_date?: string | null
          id?: string
          kind?: string
          name?: string
          note?: string | null
          schedule?: string | null
          source_id?: string | null
          start_date?: string
          time_of_day?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      item_series: {
        Row: {
          archived_at: string | null
          cadence: string | null
          created_at: string
          id: string
          kind: string
          sort_order: number
          source_id: string | null
          sphere: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          archived_at?: string | null
          cadence?: string | null
          created_at?: string
          id?: string
          kind: string
          sort_order?: number
          source_id?: string | null
          sphere?: string
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived_at?: string | null
          cadence?: string | null
          created_at?: string
          id?: string
          kind?: string
          sort_order?: number
          source_id?: string | null
          sphere?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      items: {
        Row: {
          area: string | null
          clickup: string | null
          created_at: string
          data_status: string | null
          done_at: string | null
          due_date: string | null
          due_time: string | null
          happens_on: string | null
          happens_time: string | null
          hours_est: number | null
          id: string
          is_fixed: boolean | null
          links: string[]
          next_step: string | null
          notes: string | null
          outcome: string | null
          people: string[]
          priority: string | null
          ready_by: string | null
          rollover_count: number
          series_id: string | null
          sort_order: number
          source_id: string | null
          sphere: string
          starts_on: string | null
          status: string | null
          status_since: string | null
          backup_for: string | null
          passed: boolean | null
          result_ask_on: string | null
          step: string | null
          synergy: string | null
          title: string
          trap: string | null
          type: string | null
          updated_at: string
          user_id: string
          waiting_on: string | null
          week_id: string | null
        }
        Insert: {
          area?: string | null
          clickup?: string | null
          created_at?: string
          data_status?: string | null
          done_at?: string | null
          due_date?: string | null
          due_time?: string | null
          happens_on?: string | null
          happens_time?: string | null
          hours_est?: number | null
          id?: string
          is_fixed?: boolean | null
          links?: string[]
          next_step?: string | null
          notes?: string | null
          outcome?: string | null
          people?: string[]
          priority?: string | null
          ready_by?: string | null
          rollover_count?: number
          series_id?: string | null
          sort_order?: number
          source_id?: string | null
          sphere: string
          starts_on?: string | null
          status?: string | null
          status_since?: string | null
          backup_for?: string | null
          passed?: boolean | null
          result_ask_on?: string | null
          step?: string | null
          synergy?: string | null
          title: string
          trap?: string | null
          type?: string | null
          updated_at?: string
          user_id?: string
          waiting_on?: string | null
          week_id?: string | null
        }
        Update: {
          area?: string | null
          clickup?: string | null
          created_at?: string
          data_status?: string | null
          done_at?: string | null
          due_date?: string | null
          due_time?: string | null
          happens_on?: string | null
          happens_time?: string | null
          hours_est?: number | null
          id?: string
          is_fixed?: boolean | null
          links?: string[]
          next_step?: string | null
          notes?: string | null
          outcome?: string | null
          people?: string[]
          priority?: string | null
          ready_by?: string | null
          rollover_count?: number
          series_id?: string | null
          sort_order?: number
          source_id?: string | null
          sphere?: string
          starts_on?: string | null
          status?: string | null
          status_since?: string | null
          backup_for?: string | null
          passed?: boolean | null
          result_ask_on?: string | null
          step?: string | null
          synergy?: string | null
          title?: string
          trap?: string | null
          type?: string | null
          updated_at?: string
          user_id?: string
          waiting_on?: string | null
          week_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "items_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "item_series"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "items_week_id_fkey"
            columns: ["week_id"]
            isOneToOne: false
            referencedRelation: "weeks"
            referencedColumns: ["id"]
          },
        ]
      }
      measurements: {
        Row: {
          arm_cm: number | null
          created_at: string
          date: string
          hips_cm: number | null
          id: string
          note: string | null
          photo_body: boolean
          photo_face: boolean
          photo_part: boolean
          source_id: string | null
          thigh_cm: number | null
          updated_at: string
          user_id: string
          waist_cm: number | null
          weight_kg: number | null
        }
        Insert: {
          arm_cm?: number | null
          created_at?: string
          date: string
          hips_cm?: number | null
          id?: string
          note?: string | null
          photo_body?: boolean
          photo_face?: boolean
          photo_part?: boolean
          source_id?: string | null
          thigh_cm?: number | null
          updated_at?: string
          user_id?: string
          waist_cm?: number | null
          weight_kg?: number | null
        }
        Update: {
          arm_cm?: number | null
          created_at?: string
          date?: string
          hips_cm?: number | null
          id?: string
          note?: string | null
          photo_body?: boolean
          photo_face?: boolean
          photo_part?: boolean
          source_id?: string | null
          thigh_cm?: number | null
          updated_at?: string
          user_id?: string
          waist_cm?: number | null
          weight_kg?: number | null
        }
        Relationships: []
      }
      notes: {
        Row: {
          body_md: string | null
          created_at: string
          id: string
          pinned: boolean
          source_id: string | null
          sphere: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          body_md?: string | null
          created_at?: string
          id?: string
          pinned?: boolean
          source_id?: string | null
          sphere: string
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          body_md?: string | null
          created_at?: string
          id?: string
          pinned?: boolean
          source_id?: string | null
          sphere?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      people: {
        Row: {
          created_at: string
          id: string
          name: string
          role: string | null
          source_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          role?: string | null
          source_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          role?: string | null
          source_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      plan_stages: {
        Row: {
          care_items: string[]
          created_at: string
          end_date: string
          habits: string[]
          id: string
          minimum_habits: string[]
          name: string
          source_id: string | null
          sphere: string
          start_date: string
          targets: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          care_items?: string[]
          created_at?: string
          end_date: string
          habits?: string[]
          id?: string
          minimum_habits?: string[]
          name: string
          source_id?: string | null
          sphere?: string
          start_date: string
          targets?: Json
          updated_at?: string
          user_id?: string
        }
        Update: {
          care_items?: string[]
          created_at?: string
          end_date?: string
          habits?: string[]
          id?: string
          minimum_habits?: string[]
          name?: string
          source_id?: string | null
          sphere?: string
          start_date?: string
          targets?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      recurring: {
        Row: {
          account_id: string | null
          active: boolean
          amount_eur: number
          anchor_date: string
          created_at: string
          end_date: string | null
          envelope_id: string | null
          freq: string
          grp: string | null
          id: string
          interval_n: number
          kind: string
          note: string | null
          source_id: string | null
          title: string
          to_account_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          account_id?: string | null
          active?: boolean
          amount_eur: number
          anchor_date: string
          created_at?: string
          end_date?: string | null
          envelope_id?: string | null
          freq: string
          grp?: string | null
          id?: string
          interval_n?: number
          kind: string
          note?: string | null
          source_id?: string | null
          title: string
          to_account_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          account_id?: string | null
          active?: boolean
          amount_eur?: number
          anchor_date?: string
          created_at?: string
          end_date?: string | null
          envelope_id?: string | null
          freq?: string
          grp?: string | null
          id?: string
          interval_n?: number
          kind?: string
          note?: string | null
          source_id?: string | null
          title?: string
          to_account_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_envelope_id_fkey"
            columns: ["envelope_id"]
            isOneToOne: false
            referencedRelation: "envelopes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_to_account_id_fkey"
            columns: ["to_account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          answers: Json
          balances: Json
          completed_at: string | null
          created_at: string
          id: string
          impulse_note: string | null
          source_id: string | null
          updated_at: string
          user_id: string
          week_id: string
          week_thought: string | null
        }
        Insert: {
          answers?: Json
          balances?: Json
          completed_at?: string | null
          created_at?: string
          id?: string
          impulse_note?: string | null
          source_id?: string | null
          updated_at?: string
          user_id?: string
          week_id: string
          week_thought?: string | null
        }
        Update: {
          answers?: Json
          balances?: Json
          completed_at?: string | null
          created_at?: string
          id?: string
          impulse_note?: string | null
          source_id?: string | null
          updated_at?: string
          user_id?: string
          week_id?: string
          week_thought?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reviews_week_id_fkey"
            columns: ["week_id"]
            isOneToOne: false
            referencedRelation: "weeks"
            referencedColumns: ["id"]
          },
        ]
      }
      strength_sets: {
        Row: {
          created_at: string
          date: string
          exercise: string
          exercise_key: string | null
          hard_at_end: boolean | null
          id: string
          load: string | null
          loads: string[] | null
          note: string | null
          reps: number[]
          session_id: string | null
          sets_done: boolean[] | null
          source_id: string | null
          updated_at: string
          user_id: string
          workout: string | null
        }
        Insert: {
          created_at?: string
          date: string
          exercise: string
          exercise_key?: string | null
          hard_at_end?: boolean | null
          id?: string
          load?: string | null
          loads?: string[] | null
          note?: string | null
          reps?: number[]
          session_id?: string | null
          sets_done?: boolean[] | null
          source_id?: string | null
          updated_at?: string
          user_id?: string
          workout?: string | null
        }
        Update: {
          created_at?: string
          date?: string
          exercise?: string
          exercise_key?: string | null
          hard_at_end?: boolean | null
          id?: string
          load?: string | null
          loads?: string[] | null
          note?: string | null
          reps?: number[]
          session_id?: string | null
          sets_done?: boolean[] | null
          source_id?: string | null
          updated_at?: string
          user_id?: string
          workout?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "strength_sets_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "workout_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          account_id: string | null
          amount_eur: number
          cancelled_at: string | null
          category: string | null
          confirmed_at: string | null
          created_at: string
          date: string
          debt_id: string | null
          entry_kind: string
          envelope_id: string | null
          grp: string | null
          id: string
          is_planned: boolean
          kind: string
          note: string | null
          occurrence_date: string | null
          planned_amount_eur: number | null
          recurring_id: string | null
          source_id: string | null
          title: string
          to_account_id: string | null
          updated_at: string
          user_id: string
          week_no: number | null
        }
        Insert: {
          account_id?: string | null
          amount_eur: number
          cancelled_at?: string | null
          category?: string | null
          confirmed_at?: string | null
          created_at?: string
          date: string
          debt_id?: string | null
          entry_kind?: string
          envelope_id?: string | null
          grp?: string | null
          id?: string
          is_planned?: boolean
          kind: string
          note?: string | null
          occurrence_date?: string | null
          planned_amount_eur?: number | null
          recurring_id?: string | null
          source_id?: string | null
          title: string
          to_account_id?: string | null
          updated_at?: string
          user_id?: string
          week_no?: number | null
        }
        Update: {
          account_id?: string | null
          amount_eur?: number
          cancelled_at?: string | null
          category?: string | null
          confirmed_at?: string | null
          created_at?: string
          date?: string
          debt_id?: string | null
          entry_kind?: string
          envelope_id?: string | null
          grp?: string | null
          id?: string
          is_planned?: boolean
          kind?: string
          note?: string | null
          occurrence_date?: string | null
          planned_amount_eur?: number | null
          recurring_id?: string | null
          source_id?: string | null
          title?: string
          to_account_id?: string | null
          updated_at?: string
          user_id?: string
          week_no?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "transactions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_debt_id_fkey"
            columns: ["debt_id"]
            isOneToOne: false
            referencedRelation: "debts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_envelope_id_fkey"
            columns: ["envelope_id"]
            isOneToOne: false
            referencedRelation: "envelopes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_recurring_id_fkey"
            columns: ["recurring_id"]
            isOneToOne: false
            referencedRelation: "recurring"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_to_account_id_fkey"
            columns: ["to_account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      week_limits: {
        Row: {
          category: string
          created_at: string
          id: string
          limit_eur: number
          source_id: string | null
          updated_at: string
          user_id: string
          week_id: string
        }
        Insert: {
          category: string
          created_at?: string
          id?: string
          limit_eur: number
          source_id?: string | null
          updated_at?: string
          user_id?: string
          week_id: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          limit_eur?: number
          source_id?: string | null
          updated_at?: string
          user_id?: string
          week_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "week_limits_week_id_fkey"
            columns: ["week_id"]
            isOneToOne: false
            referencedRelation: "weeks"
            referencedColumns: ["id"]
          },
        ]
      }
      weeks: {
        Row: {
          budget_week_no: number | null
          capacity_base_h: number | null
          capacity_max_h: number | null
          created_at: string
          end_date: string | null
          events: string | null
          glowup_week_no: number | null
          id: string
          place_mode: string | null
          source_id: string | null
          start_date: string
          study_week: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          budget_week_no?: number | null
          capacity_base_h?: number | null
          capacity_max_h?: number | null
          created_at?: string
          end_date?: string | null
          events?: string | null
          glowup_week_no?: number | null
          id?: string
          place_mode?: string | null
          source_id?: string | null
          start_date: string
          study_week?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          budget_week_no?: number | null
          capacity_base_h?: number | null
          capacity_max_h?: number | null
          created_at?: string
          end_date?: string | null
          events?: string | null
          glowup_week_no?: number | null
          id?: string
          place_mode?: string | null
          source_id?: string | null
          start_date?: string
          study_week?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      wishlist: {
        Row: {
          added_at: string
          created_at: string
          decided_at: string | null
          decision: string | null
          id: string
          price_eur: number | null
          source_id: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          added_at?: string
          created_at?: string
          decided_at?: string | null
          decision?: string | null
          id?: string
          price_eur?: number | null
          source_id?: string | null
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          added_at?: string
          created_at?: string
          decided_at?: string | null
          decision?: string | null
          id?: string
          price_eur?: number | null
          source_id?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      workout_queue: {
        Row: {
          created_at: string
          id: string
          position: number
          source_id: string | null
          starts_on: string
          template_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          position: number
          source_id?: string | null
          starts_on: string
          template_id: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          position?: number
          source_id?: string | null
          starts_on?: string
          template_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_queue_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "workout_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_sessions: {
        Row: {
          activity_id: string | null
          cardio_min: number | null
          created_at: string
          date: string
          dome: boolean | null
          done_at: string | null
          id: string
          place: string
          source_id: string | null
          template_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          activity_id?: string | null
          cardio_min?: number | null
          created_at?: string
          date: string
          dome?: boolean | null
          done_at?: string | null
          id?: string
          place?: string
          source_id?: string | null
          template_id: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          activity_id?: string | null
          cardio_min?: number | null
          created_at?: string
          date?: string
          dome?: boolean | null
          done_at?: string | null
          id?: string
          place?: string
          source_id?: string | null
          template_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_sessions_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workout_sessions_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "workout_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_templates: {
        Row: {
          archived_at: string | null
          code: string
          created_at: string
          exercises: Json
          focus: string
          id: string
          name: string
          reminders: string[]
          rules: string[]
          sort_order: number
          source_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          archived_at?: string | null
          code: string
          created_at?: string
          exercises?: Json
          focus: string
          id?: string
          name: string
          reminders?: string[]
          rules?: string[]
          sort_order?: number
          source_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived_at?: string | null
          code?: string
          created_at?: string
          exercises?: Json
          focus?: string
          id?: string
          name?: string
          reminders?: string[]
          rules?: string[]
          sort_order?: number
          source_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      delete_push_subscription: { Args: { endpoint: string }; Returns: undefined }
      ping: { Args: never; Returns: number }
      save_push_subscription: { Args: { auth: string; endpoint: string; p256dh: string }; Returns: undefined }
      send_test_reminder: { Args: never; Returns: undefined }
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
