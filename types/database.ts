export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = "customer" | "staff" | "admin";

export type ProductStyle = "korean" | "japanese" | "chinese";

export type ProductCategory =
  | "dress"
  | "top"
  | "skirt"
  | "pants"
  | "outerwear";

export type ProductSizeLabel = "F" | "S" | "M" | "L" | "XL";

export type ProductStatus = "available" | "reserved" | "sold";

export type ShippingType = "standard_ship" | "hold_for_merge";

export type PaymentStatus =
  | "pending"
  | "verifying"
  | "paid"
  | "expired"
  | "cancelled";

export type FulfillmentStatus = "unfulfilled" | "packed" | "shipped";

export type ShippingAddress = {
  recipient_name: string;
  phone: string;
  address_line: string;
  subdistrict: string;
  district: string;
  province: string;
  postal_code: string;
}

export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  role: UserRole;
  is_active: boolean;
  default_address: ShippingAddress | null;
  updated_at: string;
}

export type Product = {
  id: string;
  sku: string;
  title: string;
  description: string | null;
  style: ProductStyle;
  category: ProductCategory;
  size_label: ProductSizeLabel;
  chest_inch: number | null;
  waist_inch: number | null;
  length_inch: number | null;
  condition_badge: string | null;
  price: number;
  images: string[];
  status: ProductStatus;
  reserved_by: string | null;
  reserved_until: string | null;
  created_by: string | null;
  created_at: string;
}

export type Order = {
  id: string;
  order_number: string;
  user_id: string;
  total_amount: number;
  shipping_fee: number;
  shipping_type: ShippingType;
  merged_into_order_id: string | null;
  shipping_address: ShippingAddress | null;
  payment_status: PaymentStatus;
  slip_url: string | null;
  slip_ref: string | null;
  fulfillment_status: FulfillmentStatus;
  tracking_number: string | null;
  processed_by: string | null;
  created_at: string;
}

export type OrderItem = {
  id: string;
  order_id: string;
  product_id: string;
  price_at_purchase: number;
}

export type AdminAuditLog = {
  id: string;
  actor_id: string;
  action: string;
  target_id: string | null;
  details: Json | null;
  created_at: string;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: {
          id: string;
          email?: string | null;
          full_name?: string | null;
          phone?: string | null;
          role?: UserRole;
          is_active?: boolean;
          default_address?: ShippingAddress | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string | null;
          full_name?: string | null;
          phone?: string | null;
          role?: UserRole;
          is_active?: boolean;
          default_address?: ShippingAddress | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      products: {
        Row: Product;
        Insert: {
          id?: string;
          sku: string;
          title: string;
          description?: string | null;
          style: ProductStyle;
          category: ProductCategory;
          size_label: ProductSizeLabel;
          chest_inch?: number | null;
          waist_inch?: number | null;
          length_inch?: number | null;
          condition_badge?: string | null;
          price: number;
          images?: string[];
          status?: ProductStatus;
          reserved_by?: string | null;
          reserved_until?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          sku?: string;
          title?: string;
          description?: string | null;
          style?: ProductStyle;
          category?: ProductCategory;
          size_label?: ProductSizeLabel;
          chest_inch?: number | null;
          waist_inch?: number | null;
          length_inch?: number | null;
          condition_badge?: string | null;
          price?: number;
          images?: string[];
          status?: ProductStatus;
          reserved_by?: string | null;
          reserved_until?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      orders: {
        Row: Order;
        Insert: {
          id?: string;
          order_number: string;
          user_id: string;
          total_amount: number;
          shipping_fee?: number;
          shipping_type: ShippingType;
          merged_into_order_id?: string | null;
          shipping_address?: ShippingAddress | null;
          payment_status?: PaymentStatus;
          slip_url?: string | null;
          slip_ref?: string | null;
          fulfillment_status?: FulfillmentStatus;
          tracking_number?: string | null;
          processed_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          order_number?: string;
          user_id?: string;
          total_amount?: number;
          shipping_fee?: number;
          shipping_type?: ShippingType;
          merged_into_order_id?: string | null;
          shipping_address?: ShippingAddress | null;
          payment_status?: PaymentStatus;
          slip_url?: string | null;
          slip_ref?: string | null;
          fulfillment_status?: FulfillmentStatus;
          tracking_number?: string | null;
          processed_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      order_items: {
        Row: OrderItem;
        Insert: {
          id?: string;
          order_id: string;
          product_id: string;
          price_at_purchase: number;
        };
        Update: {
          id?: string;
          order_id?: string;
          product_id?: string;
          price_at_purchase?: number;
        };
        Relationships: [];
      };
      admin_audit_logs: {
        Row: AdminAuditLog;
        Insert: {
          id?: string;
          actor_id: string;
          action: string;
          target_id?: string | null;
          details?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          actor_id?: string;
          action?: string;
          target_id?: string | null;
          details?: Json | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      reserve_products_for_order: { Args: { p_product_ids: string[] }; Returns: string };
      complete_paid_order: { Args: { p_order_id: string; p_slip_url: string; p_slip_ref: string }; Returns: string };
      release_expired_product_reservations: { Args: Record<string, never>; Returns: number };
    };
    Enums: {
      user_role: UserRole;
      product_style: ProductStyle;
      product_category: ProductCategory;
      product_size_label: ProductSizeLabel;
      product_status: ProductStatus;
      shipping_type: ShippingType;
      payment_status: PaymentStatus;
      fulfillment_status: FulfillmentStatus;
    };
    CompositeTypes: Record<string, never>;
  };
}
