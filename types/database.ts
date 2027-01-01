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

export type ProductStatus = "draft" | "available" | "reserved" | "sold";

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
  source_ingestion_key?: string | null;
  draft_review_notes?: string[];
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
  paid_at: string | null;
}

export type StoreSettings = {
  id: boolean;
  brand_name: string;
  brand_tagline: string;
  logo_url: string | null;
  hero_kicker: string;
  hero_title: string;
  hero_emphasis: string;
  hero_subtitle: string;
  hero_image_url: string | null;
  location_text: string;
  promise_text: string;
  hero_cta_label: string;
  collection_title: string;
  collection_subtitle: string;
  footer_tagline: string;
  shipping_fee: number;
  updated_at: string;
}

export type FinanceSettings = {
  id: boolean;
  business_name: string;
  tax_id: string | null;
  business_type: "individual" | "company" | "partnership";
  fiscal_year_start_month: number;
  vat_registered: boolean;
  vat_rate: number;
  prices_include_vat: boolean;
  vat_effective_from: string | null;
  accounting_basis: "cash" | "accrual";
  updated_by: string | null;
  updated_at: string;
}

export type BusinessExpense = {
  id: string;
  expense_date: string;
  category: "inventory" | "shipping" | "packaging" | "platform_fee" | "marketing" | "rent" | "utilities" | "professional_fee" | "equipment" | "other";
  description: string;
  payee: string | null;
  document_number: string | null;
  tax_invoice_number: string | null;
  amount_before_tax: number;
  input_vat: number;
  input_vat_claimable: boolean;
  withholding_tax: number;
  payment_method: "cash" | "bank_transfer" | "card" | "promptpay" | "other";
  notes: string | null;
  created_by: string;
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

export type ProductIngestionEvent = {
  id: string;
  product_id: string;
  ingestion_key: string;
  actor_id: string;
  action: "draft_created" | "published";
  details: Json;
  created_at: string;
}

export type OpenbotSettings = {
  id: boolean;
  enabled: boolean;
  min_images: number;
  max_images: number;
  require_price_source: boolean;
  watch_folder: string;
  review_folder: string;
  completed_folder: string;
  schedule_local: string;
  timezone: string;
  updated_by: string | null;
  updated_at: string;
}

export type OpenbotPairing = {
  id: string;
  label: string;
  token_hash: string;
  created_by: string;
  created_at: string;
  expires_at: string;
  revoked_at: string | null;
  last_used_at: string | null;
}

export type OpenbotIngestionRun = {
  id: string;
  pairing_id: string | null;
  ingestion_key: string | null;
  sku: string | null;
  status: "created" | "duplicate" | "rejected" | "failed";
  product_id: string | null;
  message: string | null;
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
          source_ingestion_key?: string | null;
          draft_review_notes?: string[];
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
          source_ingestion_key?: string | null;
          draft_review_notes?: string[];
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
          paid_at?: string | null;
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
          paid_at?: string | null;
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
      product_ingestion_events: {
        Row: ProductIngestionEvent;
        Insert: {
          id?: string;
          product_id: string;
          ingestion_key: string;
          actor_id: string;
          action: ProductIngestionEvent["action"];
          details?: Json;
          created_at?: string;
        };
        Update: Partial<ProductIngestionEvent>;
        Relationships: [];
      };
      openbot_settings: {
        Row: OpenbotSettings;
        Insert: Partial<OpenbotSettings>;
        Update: Partial<OpenbotSettings>;
        Relationships: [];
      };
      openbot_pairings: {
        Row: OpenbotPairing;
        Insert: Omit<OpenbotPairing, "id" | "created_at" | "revoked_at" | "last_used_at"> & { id?: string; created_at?: string; revoked_at?: string | null; last_used_at?: string | null };
        Update: Partial<OpenbotPairing>;
        Relationships: [];
      };
      openbot_ingestion_runs: {
        Row: OpenbotIngestionRun;
        Insert: { id?: string; pairing_id?: string | null; ingestion_key?: string | null; sku?: string | null; status: OpenbotIngestionRun["status"]; product_id?: string | null; message?: string | null; created_at?: string };
        Update: Partial<OpenbotIngestionRun>;
        Relationships: [];
      };
      store_settings: {
        Row: StoreSettings;
        Insert: Partial<StoreSettings>;
        Update: Partial<StoreSettings>;
        Relationships: [];
      };
      finance_settings: {
        Row: FinanceSettings;
        Insert: Partial<FinanceSettings>;
        Update: Partial<FinanceSettings>;
        Relationships: [];
      };
      business_expenses: {
        Row: BusinessExpense;
        Insert: Omit<BusinessExpense, "id" | "created_at"> & { id?: string; created_at?: string };
        Update: Partial<Omit<BusinessExpense, "id" | "created_by" | "created_at">>;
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
