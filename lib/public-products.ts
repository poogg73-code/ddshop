import type { Product } from "@/types/database";

export const PUBLIC_PRODUCT_COLUMNS = "id,sku,title,description,style,category,size_label,chest_inch,waist_inch,length_inch,condition_badge,price,images,status,reserved_until,created_at";
export type PublicProduct = Omit<Product, "reserved_by" | "created_by">;

export function withPrivateFieldsOmitted(product: PublicProduct): Product {
  return { ...product, reserved_by: null, created_by: null };
}
