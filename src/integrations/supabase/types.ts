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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      cash_withdrawals: {
        Row: {
          amount: number
          charged_amount: number
          charged_currency: string | null
          created_at: string
          created_by: string
          currency: string
          id: string
          member_id: string
          note: string | null
          occurred_at: string
          trip_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          charged_amount?: number
          charged_currency?: string | null
          created_at?: string
          created_by?: string
          currency: string
          id?: string
          member_id: string
          note?: string | null
          occurred_at?: string
          trip_id: string
        }
        Update: {
          amount?: number
          charged_amount?: number
          charged_currency?: string | null
          created_at?: string
          created_by?: string
          currency?: string
          id?: string
          member_id?: string
          note?: string | null
          occurred_at?: string
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_withdrawals_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "trip_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_withdrawals_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_splits: {
        Row: {
          expense_id: string
          id: string
          member_id: string
          owed_amount: number
          paid_amount: number
        }
        ComputedFields: never
        Insert: {
          expense_id: string
          id?: string
          member_id: string
          owed_amount?: number
          paid_amount?: number
        }
        Update: {
          expense_id?: string
          id?: string
          member_id?: string
          owed_amount?: number
          paid_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "expense_splits_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_splits_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "trip_members"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          category: string
          created_at: string
          created_by: string
          date: string
          description: string
          id: string
          is_personal: boolean
          latitude: number | null
          location_name: string | null
          longitude: number | null
          original_cost: number
          original_currency: string
          payment_method: string
          receipt_path: string | null
          trip_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          created_by?: string
          date?: string
          description: string
          id?: string
          is_personal?: boolean
          latitude?: number | null
          location_name?: string | null
          longitude?: number | null
          original_cost: number
          original_currency: string
          payment_method?: string
          receipt_path?: string | null
          trip_id: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string
          date?: string
          description?: string
          id?: string
          is_personal?: boolean
          latitude?: number | null
          location_name?: string | null
          longitude?: number | null
          original_cost?: number
          original_currency?: string
          payment_method?: string
          receipt_path?: string | null
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_id: string | null
          body: string
          created_at: string
          id: string
          is_read: boolean
          link: string
          title: string
          trip_id: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          body?: string
          created_at?: string
          id?: string
          is_read?: boolean
          link?: string
          title: string
          trip_id: string
          type: string
          user_id: string
        }
        Update: {
          actor_id?: string | null
          body?: string
          created_at?: string
          id?: string
          is_read?: boolean
          link?: string
          title?: string
          trip_id?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      settlements: {
        Row: {
          amount: number
          currency: string
          from_member_id: string
          id: string
          note: string | null
          recorded_by: string
          settled_at: string
          to_member_id: string
          trip_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          currency: string
          from_member_id: string
          id?: string
          note?: string | null
          recorded_by?: string
          settled_at?: string
          to_member_id: string
          trip_id: string
        }
        Update: {
          amount?: number
          currency?: string
          from_member_id?: string
          id?: string
          note?: string | null
          recorded_by?: string
          settled_at?: string
          to_member_id?: string
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "settlements_from_member_id_fkey"
            columns: ["from_member_id"]
            isOneToOne: false
            referencedRelation: "trip_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settlements_to_member_id_fkey"
            columns: ["to_member_id"]
            isOneToOne: false
            referencedRelation: "trip_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settlements_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_members: {
        Row: {
          avatar: string
          created_at: string
          id: string
          name: string
          personal_budget: number | null
          role: string
          trip_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          avatar?: string
          created_at?: string
          id?: string
          name: string
          personal_budget?: number | null
          role?: string
          trip_id: string
          user_id?: string | null
        }
        Update: {
          avatar?: string
          created_at?: string
          id?: string
          name?: string
          personal_budget?: number | null
          role?: string
          trip_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trip_members_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trips: {
        Row: {
          base_currency: string
          created_at: string
          created_by: string
          destination: string
          end_date: string
          global_budget: number | null
          id: string
          invite_code: string
          name: string
          simplify_debts: boolean
          start_date: string
        }
        ComputedFields: never
        Insert: {
          base_currency?: string
          created_at?: string
          created_by?: string
          destination?: string
          end_date: string
          global_budget?: number | null
          id?: string
          invite_code?: string
          name: string
          simplify_debts?: boolean
          start_date: string
        }
        Update: {
          base_currency?: string
          created_at?: string
          created_by?: string
          destination?: string
          end_date?: string
          global_budget?: number | null
          id?: string
          invite_code?: string
          name?: string
          simplify_debts?: boolean
          start_date?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      webhook_tokens: {
        Row: {
          created_at: string
          id: string
          last_used_at: string | null
          token_hash: string
          token_hint: string
          trip_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_used_at?: string | null
          token_hash: string
          token_hint?: string
          trip_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_used_at?: string | null
          token_hash?: string
          token_hint?: string
          trip_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_tokens_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      notify_trip_users: {
        Args: {
          _body: string
          _title: string
          _trip_id: string
          _type: string
          _user_ids: string[]
        }
        Returns: number
      }
      save_expense:
        | {
            Args: {
              _category: string
              _date: string
              _description: string
              _id: string
              _latitude?: number
              _location_name?: string
              _longitude?: number
              _original_cost: number
              _original_currency: string
              _receipt_path?: string
              _splits: Json
              _trip_id: string
            }
            Returns: string
          }
        | {
            Args: {
              _category: string
              _date: string
              _description: string
              _id: string
              _is_personal?: boolean
              _latitude?: number
              _location_name?: string
              _longitude?: number
              _original_cost: number
              _original_currency: string
              _payment_method?: string
              _receipt_path?: string
              _splits: Json
              _trip_id: string
            }
            Returns: string
          }
    }
    Enums: {
      app_role: "superadmin"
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
      app_role: ["superadmin"],
    },
  },
} as const
