// Database types. Hand-written compact mirror of the schema in supabase/migrations
// (same shape supabase-js expects). Once the Supabase CLI is linked you may replace this file with
// the generated one: `npm run db:types`. Keep it in sync with every new migration.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

// Must be a type alias, not an interface: supabase-js needs rows assignable to Record<string, unknown>.
type Base = {
  id: string
  user_id: string
  created_at: string
  updated_at: string
}

/** Row + which columns are required on insert. Everything else has a database default. */
type Table<Row, Required extends keyof Row = never> = {
  Row: Row
  Insert: Partial<Row> & Pick<Row, Required>
  Update: Partial<Row>
  Relationships: []
}

type Kind = 'expense' | 'income'

export type Database = {
  __InternalSupabase: { PostgrestVersion: '14.18' }
  public: {
    Tables: {
      user_settings: Table<
        Omit<Base, 'id'> & {
          timezone: string
          week_start: number
          theme: 'dark' | 'light' | 'system'
          default_currency: string
          hide_balances: boolean
          telegram_chat_id: number | null
          habit_rules: Json
        }
      >
      reminders: Table<
        Base & {
          entity_type: 'task' | 'event' | 'recurring_payment' | 'habit'
          entity_id: string
          remind_at: string
          channel: 'push' | 'telegram' | 'email'
          sent_at: string | null
        },
        'entity_type' | 'entity_id' | 'remind_at'
      >
      push_subscriptions: Table<
        Base & { endpoint: string; keys: Json; device_label: string | null },
        'endpoint' | 'keys'
      >
      projects: Table<
        Base & {
          parent_id: string | null
          name: string
          color: string | null
          icon: string | null
          sort: number
          archived: boolean
          is_inbox: boolean
        },
        'name'
      >
      sections: Table<Base & { project_id: string; name: string; sort: number }, 'project_id' | 'name'>
      tasks: Table<
        Base & {
          project_id: string
          section_id: string | null
          parent_task_id: string | null
          title: string
          description: string
          priority: number
          due_date: string | null
          due_time: string | null
          duration_min: number | null
          recurrence: string | null
          completed_at: string | null
          sort: number
        },
        'project_id' | 'title'
      >
      labels: Table<Base & { name: string; color: string | null }, 'name'>
      task_labels: Table<
        Omit<Base, 'id'> & { task_id: string; label_id: string },
        'task_id' | 'label_id'
      >
      task_completions: Table<
        Base & { task_id: string; completed_at: string; due_date_before: string | null },
        'task_id'
      >
      saved_filters: Table<Base & { name: string; query: Json; sort: number }, 'name'>
      habits: Table<
        Base & {
          name: string
          emoji: string | null
          kind: 'positive' | 'avoid'
          is_core: boolean
          min_minutes: number | null
          sort: number
          started_on: string
          archived_on: string | null
        },
        'name'
      >
      habit_logs: Table<
        Base & {
          habit_id: string
          log_date: string
          done: boolean
          minutes: number | null
          note: string | null
        },
        'habit_id' | 'log_date'
      >
      month_plans: Table<
        Base & { month: string; key_tasks: Json; notes: string; prev_year_percent: number | null },
        'month'
      >
      annual_goals: Table<
        Base & {
          year: number
          category: string
          title: string
          done: boolean
          daily_habit: string | null
          weekly_habit: string | null
          monthly_habit: string | null
          sort: number
        },
        'year' | 'category' | 'title'
      >
      monthly_goals: Table<
        Base & {
          month: string
          title: string
          emoji: string | null
          description: string | null
          focus: string | null
          done_rule: string | null
          done: boolean
          sort: number
        },
        'month' | 'title'
      >
      goal_criteria: Table<
        Base & {
          monthly_goal_id: string
          text: string
          target_count: number | null
          unit: 'days' | 'count' | null
          habit_id: string | null
          manual_count: number
          sort: number
        },
        'monthly_goal_id' | 'text'
      >
      accounts: Table<
        Base & {
          name: string
          type: 'cash' | 'card' | 'bank' | 'wallet' | 'crypto' | 'savings'
          currency: string
          icon: string | null
          color: string | null
          initial_balance: number
          hidden: boolean
          include_in_total: boolean
          sort: number
        },
        'name'
      >
      categories: Table<
        Base & {
          kind: Kind
          name: string
          icon: string | null
          color: string | null
          parent_id: string | null
          sort: number
          archived: boolean
        },
        'kind' | 'name'
      >
      tags: Table<Base & { name: string; color: string | null }, 'name'>
      transactions: Table<
        Base & {
          kind: Kind | 'transfer'
          amount: number
          currency: string
          account_id: string
          to_account_id: string | null
          to_amount: number | null
          category_id: string | null
          occurred_on: string
          comment: string | null
          photo_path: string | null
        },
        'kind' | 'amount' | 'currency' | 'account_id'
      >
      transaction_tags: Table<
        Omit<Base, 'id'> & { transaction_id: string; tag_id: string },
        'transaction_id' | 'tag_id'
      >
      recurring_payments: Table<
        Base & {
          name: string
          kind: Kind | 'transfer'
          amount: number
          currency: string
          account_id: string
          to_account_id: string | null
          category_id: string | null
          comment: string | null
          rrule: string
          next_run_on: string
          remind: boolean
          active: boolean
        },
        'name' | 'kind' | 'amount' | 'currency' | 'account_id' | 'rrule' | 'next_run_on'
      >
      events: Table<
        Base & {
          title: string
          description: string
          starts_at: string
          ends_at: string
          all_day: boolean
          color: string | null
          important: boolean
          recurrence: string | null
          linked_task_id: string | null
        },
        'title' | 'starts_at' | 'ends_at'
      >
    }
    Views: {
      account_balances: {
        Row: { account_id: string; user_id: string; currency: string; balance: number }
        Relationships: []
      }
    }
    Functions: {
      complete_task: { Args: { p_task_id: string; p_next_due?: string }; Returns: string }
      undo_task_completion: { Args: { p_completion_id: string }; Returns: undefined }
      copy_monthly_goals: { Args: { p_from: string; p_to: string }; Returns: number }
      habit_month_days: {
        Args: { p_month: string }
        Returns: {
          day: string
          active_count: number
          done_count: number
          percent: number
          core_count: number
          core_done: number
          is_productive: boolean
        }[]
      }
      habit_month_totals: {
        Args: { p_month: string }
        Returns: { habit_id: string; done_count: number; minutes_total: number }[]
      }
      habit_month_summary: {
        Args: { p_month: string }
        Returns: {
          habit_count: number
          done_count: number
          possible_count: number
          percent: number
          prev_year_percent: number | null
        }[]
      }
      habit_year_overview: {
        Args: { p_year: number }
        Returns: { month: string; done_count: number; possible_count: number; percent: number }[]
      }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}

export type Row<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row']
export type InsertRow<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Insert']
export type UpdateRow<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Update']
