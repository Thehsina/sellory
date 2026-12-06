export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type BusinessRole = "owner" | "admin" | "staff";
export type MemberStatus = "active" | "invited" | "disabled";
export type InventoryMovementType =
  | "initial"
  | "restock"
  | "sale"
  | "adjustment"
  | "return";
export type OrderChannel =
  | "instagram"
  | "whatsapp"
  | "website"
  | "in_person"
  | "other";
export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled";
export type OrderPaymentStatus =
  | "unpaid"
  | "partially_paid"
  | "paid"
  | "refunded";
export type InvoiceStatus =
  | "draft"
  | "issued"
  | "partially_paid"
  | "paid"
  | "overdue"
  | "void";
export type PaymentMethod =
  | "cash"
  | "bank_transfer"
  | "card"
  | "mobile_wallet"
  | "payment_link"
  | "other";
export type PaymentStatus = "pending" | "completed" | "failed" | "refunded";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      businesses: {
        Row: {
          id: string;
          name: string;
          slug: string;
          business_type: string | null;
          description: string | null;
          currency: string;
          timezone: string;
          phone: string | null;
          email: string | null;
          address: string | null;
          logo_url: string | null;
          order_prefix: string;
          next_order_number: number;
          invoice_prefix: string;
          next_invoice_number: number;
          created_by: string | null;
          is_demo: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          business_type?: string | null;
          description?: string | null;
          currency?: string;
          timezone?: string;
          phone?: string | null;
          email?: string | null;
          address?: string | null;
          logo_url?: string | null;
          order_prefix?: string;
          next_order_number?: number;
          invoice_prefix?: string;
          next_invoice_number?: number;
          created_by?: string | null;
          is_demo?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          business_type?: string | null;
          description?: string | null;
          currency?: string;
          timezone?: string;
          phone?: string | null;
          email?: string | null;
          address?: string | null;
          logo_url?: string | null;
          order_prefix?: string;
          next_order_number?: number;
          invoice_prefix?: string;
          next_invoice_number?: number;
          created_by?: string | null;
          is_demo?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "businesses_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      business_members: {
        Row: {
          id: string;
          business_id: string;
          user_id: string;
          role: BusinessRole;
          status: MemberStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          user_id: string;
          role: BusinessRole;
          status?: MemberStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          user_id?: string;
          role?: BusinessRole;
          status?: MemberStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "business_members_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "business_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      product_categories: {
        Row: {
          id: string;
          business_id: string;
          name: string;
          description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          name: string;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          name?: string;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "product_categories_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
        ];
      };
      products: {
        Row: {
          id: string;
          business_id: string;
          category_id: string | null;
          name: string;
          sku: string | null;
          description: string | null;
          price: number;
          cost_price: number | null;
          stock_quantity: number;
          low_stock_threshold: number;
          image_url: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          category_id?: string | null;
          name: string;
          sku?: string | null;
          description?: string | null;
          price: number;
          cost_price?: number | null;
          stock_quantity?: number;
          low_stock_threshold?: number;
          image_url?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          category_id?: string | null;
          name?: string;
          sku?: string | null;
          description?: string | null;
          price?: number;
          cost_price?: number | null;
          stock_quantity?: number;
          low_stock_threshold?: number;
          image_url?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "products_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "products_category_id_business_id_fkey";
            columns: ["category_id", "business_id"];
            isOneToOne: false;
            referencedRelation: "product_categories";
            referencedColumns: ["id", "business_id"];
          },
        ];
      };
      inventory_movements: {
        Row: {
          id: string;
          business_id: string;
          product_id: string;
          movement_type: InventoryMovementType;
          quantity_change: number;
          stock_after: number;
          reference_type: "order" | "manual" | null;
          reference_id: string | null;
          notes: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          product_id: string;
          movement_type: InventoryMovementType;
          quantity_change: number;
          stock_after: number;
          reference_type?: "order" | "manual" | null;
          reference_id?: string | null;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          product_id?: string;
          movement_type?: InventoryMovementType;
          quantity_change?: number;
          stock_after?: number;
          reference_type?: "order" | "manual" | null;
          reference_id?: string | null;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_movements_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_movements_product_id_business_id_fkey";
            columns: ["product_id", "business_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id", "business_id"];
          },
          {
            foreignKeyName: "inventory_movements_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      customers: {
        Row: {
          id: string;
          business_id: string;
          name: string;
          email: string | null;
          phone: string | null;
          instagram_handle: string | null;
          whatsapp_number: string | null;
          address: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          name: string;
          email?: string | null;
          phone?: string | null;
          instagram_handle?: string | null;
          whatsapp_number?: string | null;
          address?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          name?: string;
          email?: string | null;
          phone?: string | null;
          instagram_handle?: string | null;
          whatsapp_number?: string | null;
          address?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customers_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
        ];
      };
      orders: {
        Row: {
          id: string;
          business_id: string;
          customer_id: string | null;
          order_number: string;
          channel: OrderChannel;
          status: OrderStatus;
          payment_status: OrderPaymentStatus;
          subtotal: number;
          discount_amount: number;
          tax_amount: number;
          shipping_fee: number;
          total_amount: number;
          notes: string | null;
          ordered_at: string;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          customer_id?: string | null;
          order_number: string;
          channel?: OrderChannel;
          status?: OrderStatus;
          payment_status?: OrderPaymentStatus;
          subtotal?: number;
          discount_amount?: number;
          tax_amount?: number;
          shipping_fee?: number;
          total_amount?: number;
          notes?: string | null;
          ordered_at?: string;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          customer_id?: string | null;
          order_number?: string;
          channel?: OrderChannel;
          status?: OrderStatus;
          payment_status?: OrderPaymentStatus;
          subtotal?: number;
          discount_amount?: number;
          tax_amount?: number;
          shipping_fee?: number;
          total_amount?: number;
          notes?: string | null;
          ordered_at?: string;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "orders_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "orders_customer_id_business_id_fkey";
            columns: ["customer_id", "business_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id", "business_id"];
          },
        ];
      };
      order_items: {
        Row: {
          id: string;
          business_id: string;
          order_id: string;
          product_id: string | null;
          product_name: string;
          sku: string | null;
          quantity: number;
          unit_price: number;
          line_total: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          order_id: string;
          product_id?: string | null;
          product_name: string;
          sku?: string | null;
          quantity: number;
          unit_price: number;
          line_total: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          order_id?: string;
          product_id?: string | null;
          product_name?: string;
          sku?: string | null;
          quantity?: number;
          unit_price?: number;
          line_total?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "order_items_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_items_order_id_business_id_fkey";
            columns: ["order_id", "business_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id", "business_id"];
          },
          {
            foreignKeyName: "order_items_product_id_business_id_fkey";
            columns: ["product_id", "business_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id", "business_id"];
          },
        ];
      };
      invoices: {
        Row: {
          id: string;
          business_id: string;
          order_id: string;
          customer_id: string | null;
          invoice_number: string;
          status: InvoiceStatus;
          issue_date: string;
          due_date: string | null;
          subtotal: number;
          discount_amount: number;
          tax_amount: number;
          shipping_fee: number;
          total_amount: number;
          amount_paid: number;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          order_id: string;
          customer_id?: string | null;
          invoice_number: string;
          status?: InvoiceStatus;
          issue_date?: string;
          due_date?: string | null;
          subtotal?: number;
          discount_amount?: number;
          tax_amount?: number;
          shipping_fee?: number;
          total_amount?: number;
          amount_paid?: number;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          order_id?: string;
          customer_id?: string | null;
          invoice_number?: string;
          status?: InvoiceStatus;
          issue_date?: string;
          due_date?: string | null;
          subtotal?: number;
          discount_amount?: number;
          tax_amount?: number;
          shipping_fee?: number;
          total_amount?: number;
          amount_paid?: number;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invoices_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoices_order_id_business_id_fkey";
            columns: ["order_id", "business_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id", "business_id"];
          },
          {
            foreignKeyName: "invoices_customer_id_business_id_fkey";
            columns: ["customer_id", "business_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id", "business_id"];
          },
        ];
      };
      payments: {
        Row: {
          id: string;
          business_id: string;
          order_id: string;
          invoice_id: string | null;
          amount: number;
          method: PaymentMethod;
          status: PaymentStatus;
          reference: string | null;
          paid_at: string;
          notes: string | null;
          recorded_by: string | null;
          idempotency_key: string | null;
          idempotency_hash: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          order_id: string;
          invoice_id?: string | null;
          amount: number;
          method: PaymentMethod;
          status?: PaymentStatus;
          reference?: string | null;
          paid_at?: string;
          notes?: string | null;
          recorded_by?: string | null;
          idempotency_key?: string | null;
          idempotency_hash?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          order_id?: string;
          invoice_id?: string | null;
          amount?: number;
          method?: PaymentMethod;
          status?: PaymentStatus;
          reference?: string | null;
          paid_at?: string;
          notes?: string | null;
          recorded_by?: string | null;
          idempotency_key?: string | null;
          idempotency_hash?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_order_id_business_id_fkey";
            columns: ["order_id", "business_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id", "business_id"];
          },
          {
            foreignKeyName: "payments_invoice_id_business_id_fkey";
            columns: ["invoice_id", "business_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id", "business_id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_business_member: {
        Args: { target_business_id: string };
        Returns: boolean;
      };
      has_business_role: {
        Args: { target_business_id: string; allowed_roles: string[] };
        Returns: boolean;
      };
      create_business_with_owner: {
        Args: {
          p_name: string;
          p_slug: string;
          p_business_type?: string | null;
          p_description?: string | null;
          p_currency?: string;
          p_timezone?: string;
          p_phone?: string | null;
          p_email?: string | null;
          p_address?: string | null;
        };
        Returns: Database["public"]["Tables"]["businesses"]["Row"];
      };
      adjust_inventory_stock: {
        Args: {
          p_business_id: string;
          p_product_id: string;
          p_quantity_change: number;
          p_movement_type: string;
          p_notes?: string | null;
        };
        Returns: Database["public"]["Tables"]["inventory_movements"]["Row"];
      };
      create_order_with_items: {
        Args: {
          p_business_id: string;
          p_customer_id?: string | null;
          p_channel?: string;
          p_items?: Json;
          p_discount_amount?: number;
          p_tax_amount?: number;
          p_shipping_fee?: number;
          p_notes?: string | null;
        };
        Returns: Database["public"]["Tables"]["orders"]["Row"];
      };
      update_order_status: {
        Args: {
          p_business_id: string;
          p_order_id: string;
          p_next_status: string;
        };
        Returns: Database["public"]["Tables"]["orders"]["Row"];
      };
      cancel_order_with_restock: {
        Args: {
          p_business_id: string;
          p_order_id: string;
          p_reason?: string | null;
        };
        Returns: Database["public"]["Tables"]["orders"]["Row"];
      };
      create_invoice_for_order: {
        Args: {
          p_business_id: string;
          p_order_id: string;
          p_issue_date?: string | null;
          p_due_date?: string | null;
          p_notes?: string | null;
          p_issue_immediately?: boolean;
        };
        Returns: Database["public"]["Tables"]["invoices"]["Row"];
      };
      issue_invoice: {
        Args: {
          p_business_id: string;
          p_invoice_id: string;
        };
        Returns: Database["public"]["Tables"]["invoices"]["Row"];
      };
      void_invoice: {
        Args: {
          p_business_id: string;
          p_invoice_id: string;
          p_reason?: string | null;
        };
        Returns: Database["public"]["Tables"]["invoices"]["Row"];
      };
      record_payment_transaction: {
        Args: {
          p_business_id: string;
          p_order_id: string;
          p_amount: number;
          p_method: string;
          p_status?: string;
          p_reference?: string | null;
          p_paid_at?: string | null;
          p_notes?: string | null;
          p_invoice_id?: string | null;
          p_idempotency_key?: string | null;
        };
        Returns: Database["public"]["Tables"]["payments"]["Row"];
      };
      update_payment_status: {
        Args: {
          p_business_id: string;
          p_payment_id: string;
          p_next_status: string;
          p_notes?: string | null;
        };
        Returns: Database["public"]["Tables"]["payments"]["Row"];
      };
      reset_demo_workspace: {
        Args: {
          p_demo_user_id?: string | null;
        };
        Returns: string;
      };
    };
  };
}
