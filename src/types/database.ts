export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      dish_ingredients: {
        Row: {
          dish_id: string;
          id: string;
          name: string;
          name_normalized: string;
          position: number;
          quantity: number;
          unit: Database["public"]["Enums"]["ingredient_unit"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          dish_id: string;
          id?: string;
          name: string;
          name_normalized: string;
          position: number;
          quantity: number;
          unit: Database["public"]["Enums"]["ingredient_unit"];
          user_id: string;
        };
        Update: {
          dish_id?: string;
          id?: string;
          name?: string;
          name_normalized?: string;
          position?: number;
          quantity?: number;
          unit?: Database["public"]["Enums"]["ingredient_unit"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "dish_ingredients_dish_fk";
            columns: ["dish_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "dishes";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      dish_tags: {
        Row: {
          dish_id: string;
          tag_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          dish_id: string;
          tag_id: string;
          user_id: string;
        };
        Update: {
          dish_id?: string;
          tag_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "dish_tags_dish_fk";
            columns: ["dish_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "dishes";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "dish_tags_tag_id_fkey";
            columns: ["tag_id"];
            isOneToOne: false;
            referencedRelation: "tags";
            referencedColumns: ["id"];
          },
        ];
      };
      dishes: {
        Row: {
          created_at: string;
          id: string;
          image_path: string | null;
          instructions: string | null;
          name: string;
          name_normalized: string;
          updated_at: string;
          user_id: string;
          youtube_url: string | null;
          youtube_video_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          image_path?: string | null;
          instructions?: string | null;
          name: string;
          name_normalized: string;
          updated_at?: string;
          user_id: string;
          youtube_url?: string | null;
          youtube_video_id?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          image_path?: string | null;
          instructions?: string | null;
          name?: string;
          name_normalized?: string;
          updated_at?: string;
          user_id?: string;
          youtube_url?: string | null;
          youtube_video_id?: string | null;
        };
        Relationships: [];
      };
      meal_plan_slots: {
        Row: {
          day_index: number;
          dish_id: string | null;
          id: string;
          plan_id: string;
          position: number;
          tag_id: string | null;
          tag_name: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          day_index: number;
          dish_id?: string | null;
          id?: string;
          plan_id: string;
          position: number;
          tag_id?: string | null;
          tag_name: string;
          user_id: string;
        };
        Update: {
          day_index?: number;
          dish_id?: string | null;
          id?: string;
          plan_id?: string;
          position?: number;
          tag_id?: string | null;
          tag_name?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "meal_plan_slots_dish_fk";
            columns: ["dish_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "dishes";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "meal_plan_slots_plan_fk";
            columns: ["plan_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "meal_plans";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "meal_plan_slots_tag_id_fkey";
            columns: ["tag_id"];
            isOneToOne: false;
            referencedRelation: "tags";
            referencedColumns: ["id"];
          },
        ];
      };
      meal_plans: {
        Row: {
          checked_grocery_keys: string[];
          created_at: string;
          end_date: string | null;
          id: string;
          name: string;
          num_days: number;
          people_count: number;
          seed: number;
          start_date: string;
          template_id: string | null;
          timeframe: Database["public"]["Enums"]["plan_timeframe"];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          checked_grocery_keys?: string[];
          created_at?: string;
          end_date?: never;
          id?: string;
          name: string;
          num_days: number;
          people_count?: number;
          seed: number;
          start_date: string;
          template_id?: string | null;
          timeframe: Database["public"]["Enums"]["plan_timeframe"];
          updated_at?: string;
          user_id: string;
        };
        Update: {
          checked_grocery_keys?: string[];
          created_at?: string;
          end_date?: never;
          id?: string;
          name?: string;
          num_days?: number;
          people_count?: number;
          seed?: number;
          start_date?: string;
          template_id?: string | null;
          timeframe?: Database["public"]["Enums"]["plan_timeframe"];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "meal_plans_template_id_fkey";
            columns: ["template_id"];
            isOneToOne: false;
            referencedRelation: "meal_templates";
            referencedColumns: ["id"];
          },
        ];
      };
      meal_template_slots: {
        Row: {
          id: string;
          position: number;
          tag_id: string;
          template_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          position: number;
          tag_id: string;
          template_id: string;
          user_id: string;
        };
        Update: {
          id?: string;
          position?: number;
          tag_id?: string;
          template_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "meal_template_slots_tag_id_fkey";
            columns: ["tag_id"];
            isOneToOne: false;
            referencedRelation: "tags";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meal_template_slots_template_fk";
            columns: ["template_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "meal_templates";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      meal_templates: {
        Row: {
          created_at: string;
          id: string;
          is_default: boolean;
          name: string;
          name_normalized: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_default?: boolean;
          name: string;
          name_normalized: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_default?: boolean;
          name?: string;
          name_normalized?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string | null;
          id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name?: string | null;
          id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          display_name?: string | null;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      tags: {
        Row: {
          color: Database["public"]["Enums"]["tag_color"];
          created_at: string;
          id: string;
          name: string;
          name_normalized: string;
          system_rank: number | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          color: Database["public"]["Enums"]["tag_color"];
          created_at?: string;
          id?: string;
          name: string;
          name_normalized: string;
          system_rank?: number | null;
          user_id?: string | null;
        };
        Update: {
          color?: Database["public"]["Enums"]["tag_color"];
          created_at?: string;
          id?: string;
          name?: string;
          name_normalized?: string;
          system_rank?: number | null;
          user_id?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      assign_slot_dishes: {
        Args: { p_assignments: Json; p_plan_id: string; p_seed?: number };
        Returns: number;
      };
      create_meal_plan: { Args: { p_plan: Json; p_slots: Json }; Returns: string };
      delete_template: { Args: { p_template_id: string }; Returns: undefined };
      save_dish: {
        Args: {
          p_dish_id?: string;
          p_ingredients?: Json;
          p_instructions?: string;
          p_name?: string;
          p_name_normalized?: string;
          p_tag_ids?: string[];
          p_youtube_url?: string;
          p_youtube_video_id?: string;
        };
        Returns: string;
      };
      save_template: {
        Args: {
          p_is_default?: boolean;
          p_name?: string;
          p_name_normalized?: string;
          p_tag_ids?: string[];
          p_template_id?: string;
        };
        Returns: string;
      };
    };
    Enums: {
      ingredient_unit: "g" | "ml" | "pcs" | "pinch";
      plan_timeframe: "day" | "week" | "month";
      tag_color: "leaf" | "sky" | "tomato" | "sun" | "tangerine" | "grape" | "bubblegum" | "teal";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      ingredient_unit: ["g", "ml", "pcs", "pinch"],
      plan_timeframe: ["day", "week", "month"],
      tag_color: ["leaf", "sky", "tomato", "sun", "tangerine", "grape", "bubblegum", "teal"],
    },
  },
} as const;
