import { Suspense } from "react";
import { connection } from "next/server";
import { Loader2 } from "lucide-react";
import { createPublicClient } from "@/lib/supabase/public";
import StorefrontCatalog from "@/components/StorefrontCatalog";
import type { Product } from "@/types/database";

async function StorefrontLoader() {
  await connection();
  let initialProducts: Product[] = [];

  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .order("created_at", { ascending: false })
      .returns<Product[]>();

    if (!error && Array.isArray(data)) {
      initialProducts = data;
    }
  } catch {
    initialProducts = [];
  }

  return <StorefrontCatalog initialProducts={initialProducts} />;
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
