import { Suspense } from "react";
import { connection } from "next/server";
import { Loader2 } from "lucide-react";
import { createPublicClient } from "@/lib/supabase/public";
import StorefrontCatalog from "@/components/StorefrontCatalog";
import type { Product } from "@/types/database";
import type { StoreSettings } from "@/types/database";
import { PUBLIC_PRODUCT_COLUMNS, withPrivateFieldsOmitted, type PublicProduct } from "@/lib/public-products";

async function StorefrontLoader() {
  await connection();
  let initialProducts: Product[] = [];
  let settings: StoreSettings | null = null;

  try {
    const supabase = createPublicClient();
    const [{ data, error }, { data: storeSettings }] = await Promise.all([supabase
      .from("products")
      .select(PUBLIC_PRODUCT_COLUMNS)
      .order("created_at", { ascending: false })
      .returns<PublicProduct[]>(), supabase.from("store_settings").select("*").eq("id", true).maybeSingle()]);

    if (!error && Array.isArray(data)) {
      initialProducts = data.map(withPrivateFieldsOmitted);
    }
    if (storeSettings) settings = storeSettings;
  } catch {
    initialProducts = [];
  }

  return <StorefrontCatalog initialProducts={initialProducts} settings={settings} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-cream flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </main>
      }
    >
      <StorefrontLoader />
    </Suspense>
  );
}
