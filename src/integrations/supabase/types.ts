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
      body_profiles: {
        Row: {
          height_cm: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          height_cm: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          height_cm?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      care_appointments: {
        Row: {
          appointment_date: string
          appointment_time: string | null
          created_at: string
          doctor: string | null
          id: string
          institution: string
          purpose: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          appointment_date: string
          appointment_time?: string | null
          created_at?: string
          doctor?: string | null
          id?: string
          institution: string
          purpose?: string | null
          user_id?: string
        }
        Update: {
          appointment_date?: string
          appointment_time?: string | null
          created_at?: string
          doctor?: string | null
          id?: string
          institution?: string
          purpose?: string | null
          user_id?: string
        }
        Relationships: []
      }
      caregiver_shares: {
        Row: {
          caregiver_email: string
          created_at: string
          id: string
          owner_email: string | null
          owner_id: string
          sections: string[]
        }
        ComputedFields: never
        Insert: {
          caregiver_email: string
          created_at?: string
          id?: string
          owner_email?: string | null
          owner_id?: string
          sections?: string[]
        }
        Update: {
          caregiver_email?: string
          created_at?: string
          id?: string
          owner_email?: string | null
          owner_id?: string
          sections?: string[]
        }
        Relationships: []
      }
      doctor_advice: {
        Row: {
          advice: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          advice: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Update: {
          advice?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      dose_logs: {
        Row: {
          dose_date: string
          id: string
          medicine_id: string
          recorded_at: string
          slot: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          dose_date: string
          id?: string
          medicine_id: string
          recorded_at?: string
          slot: string
          status: string
          user_id?: string
        }
        Update: {
          dose_date?: string
          id?: string
          medicine_id?: string
          recorded_at?: string
          slot?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dose_logs_medicine_id_fkey"
            columns: ["medicine_id"]
            isOneToOne: false
            referencedRelation: "medicines"
            referencedColumns: ["id"]
          },
        ]
      }
      health_logs: {
        Row: {
          headache: number | null
          id: string
          log_date: string
          note: string | null
          sleep_hours: number | null
          updated_at: string
          user_id: string
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          headache?: number | null
          id?: string
          log_date: string
          note?: string | null
          sleep_hours?: number | null
          updated_at?: string
          user_id?: string
          weight_kg?: number | null
        }
        Update: {
          headache?: number | null
          id?: string
          log_date?: string
          note?: string | null
          sleep_hours?: number | null
          updated_at?: string
          user_id?: string
          weight_kg?: number | null
        }
        Relationships: []
      }
      healthcare_portals: {
        Row: {
          created_at: string
          id: string
          name: string
          url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          url: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          url?: string
          user_id?: string
        }
        Relationships: []
      }
      medication_reminder_preferences: {
        Row: {
          afternoon: string
          bedtime: string
          enabled_slots: string[]
          evening: string
          morning: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          afternoon?: string
          bedtime?: string
          enabled_slots?: string[]
          evening?: string
          morning?: string
          user_id?: string
        }
        Update: {
          afternoon?: string
          bedtime?: string
          enabled_slots?: string[]
          evening?: string
          morning?: string
          user_id?: string
        }
        Relationships: []
      }
      medicines: {
        Row: {
          active_ingredients: string[]
          brand_name: string | null
          category: string
          created_at: string
          dispensed_date: string | null
          expiry_date: string | null
          generic_name: string | null
          id: string
          imprint: string | null
          in_cabinet: boolean
          instructions: string | null
          is_antibiotic: boolean
          package_colour: string | null
          photo_path: string | null
          pill_count: number | null
          pill_shape: string | null
          prescriber: string | null
          source: string
          strength: string | null
          time_slots: string[]
          treats: string | null
          user_id: string
          warnings: string[]
        }
        ComputedFields: never
        Insert: {
          active_ingredients?: string[]
          brand_name?: string | null
          category?: string
          created_at?: string
          dispensed_date?: string | null
          expiry_date?: string | null
          generic_name?: string | null
          id?: string
          imprint?: string | null
          in_cabinet?: boolean
          instructions?: string | null
          is_antibiotic?: boolean
          package_colour?: string | null
          photo_path?: string | null
          pill_count?: number | null
          pill_shape?: string | null
          prescriber?: string | null
          source?: string
          strength?: string | null
          time_slots?: string[]
          treats?: string | null
          user_id?: string
          warnings?: string[]
        }
        Update: {
          active_ingredients?: string[]
          brand_name?: string | null
          category?: string
          created_at?: string
          dispensed_date?: string | null
          expiry_date?: string | null
          generic_name?: string | null
          id?: string
          imprint?: string | null
          in_cabinet?: boolean
          instructions?: string | null
          is_antibiotic?: boolean
          package_colour?: string | null
          photo_path?: string | null
          pill_count?: number | null
          pill_shape?: string | null
          prescriber?: string | null
          source?: string
          strength?: string | null
          time_slots?: string[]
          treats?: string | null
          user_id?: string
          warnings?: string[]
        }
        Relationships: []
      }
      pre_existing_conditions: {
        Row: {
          conditions: string[]
          other_notes: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conditions?: string[]
          other_notes?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          conditions?: string[]
          other_notes?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      visit_questions: {
        Row: {
          answered: boolean
          answered_at: string | null
          created_at: string
          id: string
          question: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answered?: boolean
          answered_at?: string | null
          created_at?: string
          id?: string
          question: string
          user_id?: string
        }
        Update: {
          answered?: boolean
          answered_at?: string | null
          created_at?: string
          id?: string
          question?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      caregiver_view: { Args: { _share_id: string }; Returns: Json }
      leave_caregiver_share: { Args: { _share_id: string }; Returns: undefined }
      my_verified_email: { Args: Record<PropertyKey, never>; Returns: string }
      shared_with_me: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          owner_email: string
          sections: string[]
          share_id: string
        }[]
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
