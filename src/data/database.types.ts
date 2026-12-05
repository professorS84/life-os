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
          color: string | null
          created_at: string
          currency: string
          hidden: boolean
          icon: string | null
          id: string
          include_in_total: boolean
          initial_balance: number
          name: string
          sort: number
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          currency?: string
          hidden?: boolean
          icon?: string | null
          id?: string
          include_in_total?: boolean
          initial_balance?: number
          name: string
          sort?: number
          type?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          color?: string | null
          created_at?: string
          currency?: string
          hidden?: boolean
          icon?: string | null
          id?: string
          include_in_total?: boolean
          initial_balance?: number
          name?: string
          sort?: number
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      annual_goals: {
        Row: {
          category: string
          created_at: string
          daily_habit: string | null
          done: boolean
          id: string
          monthly_habit: string | null
          sort: number
          title: string
          updated_at: string
          user_id: string
          weekly_habit: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          daily_habit?: string | null
          done?: boolean
          id?: string
          monthly_habit?: string | null
          sort?: number
          title: string
          updated_at?: string
          user_id?: string
          weekly_habit?: string | null
          year: number
        }
        Update: {
          category?: string
          created_at?: string
          daily_habit?: string | null
          done?: boolean
          id?: string
          monthly_habit?: string | null
          sort?: number
          title?: string
          updated_at?: string
          user_id?: string
          weekly_habit?: string | null
          year?: number
        }
        Relationships: []
      }
      categories: {
        Row: {
          archived: boolean
          color: string | null
          created_at: string
          icon: string | null
          id: string
          kind: string
          name: string
          parent_id: string | null
          sort: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          color?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          kind: string
          name: string
          parent_id?: string | null
          sort?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived?: boolean
          color?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          kind?: string
          name?: string
          parent_id?: string | null
          sort?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          all_day: boolean
          color: string | null
          created_at: string
          description: string
          ends_at: string
          id: string
          important: boolean
          linked_task_id: string | null
          recurrence: string | null
          starts_at: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean
          color?: string | null
          created_at?: string
          description?: string
          ends_at: string
          id?: string
          important?: boolean
          linked_task_id?: string | null
          recurrence?: string | null
          starts_at: string
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          all_day?: boolean
          color?: string | null
          created_at?: string
          description?: string
          ends_at?: string
          id?: string
          important?: boolean
          linked_task_id?: string | null
          recurrence?: string | null
          starts_at?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_linked_task_id_fkey"
            columns: ["linked_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_criteria: {
        Row: {
          created_at: string
          habit_id: string | null
          id: string
          manual_count: number
          monthly_goal_id: string
          sort: number
          target_count: number | null
          text: string
          unit: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          habit_id?: string | null
          id?: string
          manual_count?: number
          monthly_goal_id: string
          sort?: number
          target_count?: number | null
          text: string
          unit?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          habit_id?: string | null
          id?: string
          manual_count?: number
          monthly_goal_id?: string
          sort?: number
          target_count?: number | null
          text?: string
          unit?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_criteria_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_criteria_monthly_goal_id_fkey"
            columns: ["monthly_goal_id"]
            isOneToOne: false
            referencedRelation: "monthly_goals"
            referencedColumns: ["id"]
          },
        ]
      }
      habit_logs: {
        Row: {
          created_at: string
          done: boolean
          habit_id: string
          id: string
          log_date: string
          minutes: number | null
          note: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          done?: boolean
          habit_id: string
          id?: string
          log_date: string
          minutes?: number | null
          note?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          done?: boolean
          habit_id?: string
          id?: string
          log_date?: string
          minutes?: number | null
          note?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "habit_logs_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
        ]
      }
      habits: {
        Row: {
          archived_on: string | null
          created_at: string
          emoji: string | null
          id: string
          is_core: boolean
          kind: string
          min_minutes: number | null
          name: string
          sort: number
          started_on: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_on?: string | null
          created_at?: string
          emoji?: string | null
          id?: string
          is_core?: boolean
          kind?: string
          min_minutes?: number | null
          name: string
          sort?: number
          started_on?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived_on?: string | null
          created_at?: string
          emoji?: string | null
          id?: string
          is_core?: boolean
          kind?: string
          min_minutes?: number | null
          name?: string
          sort?: number
          started_on?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      labels: {
        Row: {
          color: string | null
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      month_plans: {
        Row: {
          created_at: string
          id: string
          key_tasks: NonNullable<Json>
          month: string
          notes: string
          prev_year_percent: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key_tasks?: NonNullable<Json>
          month: string
          notes?: string
          prev_year_percent?: number | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          key_tasks?: NonNullable<Json>
          month?: string
          notes?: string
          prev_year_percent?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      monthly_goals: {
        Row: {
          created_at: string
          description: string | null
          done: boolean
          done_rule: string | null
          emoji: string | null
          focus: string | null
          id: string
          month: string
          sort: number
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          done?: boolean
          done_rule?: string | null
          emoji?: string | null
          focus?: string | null
          id?: string
          month: string
          sort?: number
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          done?: boolean
          done_rule?: string | null
          emoji?: string | null
          focus?: string | null
          id?: string
          month?: string
          sort?: number
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      projects: {
        Row: {
          archived: boolean
          color: string | null
          created_at: string
          description: string
          icon: string | null
          id: string
          is_inbox: boolean
          name: string
          parent_id: string | null
          sort: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          color?: string | null
          created_at?: string
          description?: string
          icon?: string | null
          id?: string
          is_inbox?: boolean
          name: string
          parent_id?: string | null
          sort?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived?: boolean
          color?: string | null
          created_at?: string
          description?: string
          icon?: string | null
          id?: string
          is_inbox?: boolean
          name?: string
          parent_id?: string | null
          sort?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      push_deliveries: {
        Row: {
          body: string
          claimed_at: string | null
          created_at: string
          error: string | null
          fire_at: string
          id: string
          kind: string
          sent_at: string | null
          status: string
          task_id: string | null
          title: string
          updated_at: string
          url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          claimed_at?: string | null
          created_at?: string
          error?: string | null
          fire_at?: string
          id?: string
          kind: string
          sent_at?: string | null
          status?: string
          task_id?: string | null
          title: string
          updated_at?: string
          url?: string
          user_id?: string
        }
        Update: {
          body?: string
          claimed_at?: string | null
          created_at?: string
          error?: string | null
          fire_at?: string
          id?: string
          kind?: string
          sent_at?: string | null
          status?: string
          task_id?: string | null
          title?: string
          updated_at?: string
          url?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_deliveries_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          created_at: string
          device_label: string | null
          endpoint: string
          id: string
          keys: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_label?: string | null
          endpoint: string
          id?: string
          keys: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          device_label?: string | null
          endpoint?: string
          id?: string
          keys?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      recurring_payments: {
        Row: {
          account_id: string
          active: boolean
          amount: number
          category_id: string | null
          comment: string | null
          created_at: string
          currency: string
          id: string
          kind: string
          name: string
          next_run_on: string
          remind: boolean
          rrule: string
          to_account_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          active?: boolean
          amount: number
          category_id?: string | null
          comment?: string | null
          created_at?: string
          currency: string
          id?: string
          kind: string
          name: string
          next_run_on: string
          remind?: boolean
          rrule: string
          to_account_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          account_id?: string
          active?: boolean
          amount?: number
          category_id?: string | null
          comment?: string | null
          created_at?: string
          currency?: string
          id?: string
          kind?: string
          name?: string
          next_run_on?: string
          remind?: boolean
          rrule?: string
          to_account_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_payments_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "account_balances"
            referencedColumns: ["account_id"]
          },
          {
            foreignKeyName: "recurring_payments_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_payments_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_payments_to_account_id_fkey"
            columns: ["to_account_id"]
            isOneToOne: false
            referencedRelation: "account_balances"
            referencedColumns: ["account_id"]
          },
          {
            foreignKeyName: "recurring_payments_to_account_id_fkey"
            columns: ["to_account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      reminders: {
        Row: {
          channel: string
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          remind_at: string
          sent_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          remind_at: string
          sent_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          channel?: string
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          remind_at?: string
          sent_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      saved_filters: {
        Row: {
          created_at: string
          id: string
          name: string
          query: NonNullable<Json>
          sort: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          query?: NonNullable<Json>
          sort?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          query?: NonNullable<Json>
          sort?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      sections: {
        Row: {
          created_at: string
          id: string
          name: string
          project_id: string
          sort: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          project_id: string
          sort?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          project_id?: string
          sort?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sections_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      tags: {
        Row: {
          color: string | null
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      task_completions: {
        Row: {
          completed_at: string
          created_at: string
          due_date_before: string | null
          id: string
          task_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          created_at?: string
          due_date_before?: string | null
          id?: string
          task_id: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          completed_at?: string
          created_at?: string
          due_date_before?: string | null
          id?: string
          task_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_completions_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_labels: {
        Row: {
          created_at: string
          label_id: string
          task_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          label_id: string
          task_id: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          label_id?: string
          task_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_labels_label_id_fkey"
            columns: ["label_id"]
            isOneToOne: false
            referencedRelation: "labels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_labels_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          completed_at: string | null
          created_at: string
          description: string
          due_date: string | null
          due_time: string | null
          duration_min: number | null
          id: string
          parent_task_id: string | null
          priority: number
          project_id: string
          recurrence: string | null
          section_id: string | null
          sort: number
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          description?: string
          due_date?: string | null
          due_time?: string | null
          duration_min?: number | null
          id?: string
          parent_task_id?: string | null
          priority?: number
          project_id: string
          recurrence?: string | null
          section_id?: string | null
          sort?: number
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          description?: string
          due_date?: string | null
          due_time?: string | null
          duration_min?: number | null
          id?: string
          parent_task_id?: string | null
          priority?: number
          project_id?: string
          recurrence?: string | null
          section_id?: string | null
          sort?: number
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_parent_task_id_fkey"
            columns: ["parent_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
        ]
      }
      transaction_tags: {
        Row: {
          created_at: string
          tag_id: string
          transaction_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          tag_id: string
          transaction_id: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          tag_id?: string
          transaction_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transaction_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transaction_tags_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          account_id: string
          amount: number
          category_id: string | null
          comment: string | null
          created_at: string
          currency: string
          id: string
          kind: string
          occurred_on: string
          photo_path: string | null
          to_account_id: string | null
          to_amount: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          category_id?: string | null
          comment?: string | null
          created_at?: string
          currency: string
          id?: string
          kind: string
          occurred_on?: string
          photo_path?: string | null
          to_account_id?: string | null
          to_amount?: number | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          account_id?: string
          amount?: number
          category_id?: string | null
          comment?: string | null
          created_at?: string
          currency?: string
          id?: string
          kind?: string
          occurred_on?: string
          photo_path?: string | null
          to_account_id?: string | null
          to_amount?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "account_balances"
            referencedColumns: ["account_id"]
          },
          {
            foreignKeyName: "transactions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_to_account_id_fkey"
            columns: ["to_account_id"]
            isOneToOne: false
            referencedRelation: "account_balances"
            referencedColumns: ["account_id"]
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
      user_settings: {
        Row: {
          created_at: string
          default_currency: string
          habit_rules: NonNullable<Json>
          hide_balances: boolean
          reminder_offset_min: number
          telegram_chat_id: number | null
          theme: string
          timezone: string
          updated_at: string
          user_id: string
          week_start: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_currency?: string
          habit_rules?: NonNullable<Json>
          hide_balances?: boolean
          reminder_offset_min?: number
          telegram_chat_id?: number | null
          theme?: string
          timezone?: string
          updated_at?: string
          user_id?: string
          week_start?: number
        }
        Update: {
          created_at?: string
          default_currency?: string
          habit_rules?: NonNullable<Json>
          hide_balances?: boolean
          reminder_offset_min?: number
          telegram_chat_id?: number | null
          theme?: string
          timezone?: string
          updated_at?: string
          user_id?: string
          week_start?: number
        }
        Relationships: []
      }
    }
    Views: {
      account_balances: {
        Row: {
          account_id: string | null
          balance: number | null
          currency: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          balance?: never
          currency?: string | null
          user_id?: string | null
        }
        Update: {
          account_id?: string | null
          balance?: never
          currency?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      balance_totals: {
        Row: {
          accounts: number | null
          currency: string | null
          total: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      complete_task: {
        Args: { p_next_due?: string; p_task_id: string }
        Returns: string
      }
      copy_monthly_goals: {
        Args: { p_from: string; p_to: string }
        Returns: number
      }
      finance_day_totals: {
        Args: { p_account_id?: string; p_from: string; p_to: string }
        Returns: {
          currency: string
          day: string
          expense: number
          income: number
        }[]
      }
      finance_period_categories: {
        Args: {
          p_account_id?: string
          p_from: string
          p_kind: string
          p_to: string
        }
        Returns: {
          amount: number
          category_id: string
          currency: string
          operations: number
          percent: number
        }[]
      }
      finance_period_summary: {
        Args: { p_account_id?: string; p_from: string; p_to: string }
        Returns: {
          adjustment_in: number
          adjustment_out: number
          currency: string
          expense: number
          income: number
        }[]
      }
      habit_month_days: {
        Args: { p_month: string }
        Returns: {
          active_count: number
          core_count: number
          core_done: number
          day: string
          done_count: number
          is_productive: boolean
          percent: number
        }[]
      }
      habit_month_summary: {
        Args: { p_month: string }
        Returns: {
          done_count: number
          habit_count: number
          percent: number
          possible_count: number
          prev_year_percent: number
        }[]
      }
      habit_month_totals: {
        Args: { p_month: string }
        Returns: {
          active_days: number
          done_count: number
          habit_id: string
          minutes_total: number
          percent: number
        }[]
      }
      habit_year_overview: {
        Args: { p_year: number }
        Returns: {
          done_count: number
          month: string
          percent: number
          possible_count: number
        }[]
      }
      ping: { Args: Record<PropertyKey, never>; Returns: string }
      set_account_balance: {
        Args: {
          p_account_id: string
          p_on: string
          p_target: number
          p_transaction_id: string
        }
        Returns: number
      }
      undo_task_completion: {
        Args: { p_completion_id: string }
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
