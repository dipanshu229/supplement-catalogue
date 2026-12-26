import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { supabase } from "@/lib/supabase";
import { parseProductId, productPath } from "@/lib/productLink";
import ProductDetail from "@/components/ProductDetail";

// Shareable product page: /product/<slug>--<productID> (or /product/<id>).
// Fetches the single product and opens the same detail view used in the
// catalogue; closing it returns to the catalogue.

type Product = {
  id: string;
  name: string;
  brand: string;
  category: string;
  description: string;
  shortDescription?: string;
  longDescription?: string;
  sku: string;
  inStock: boolean;
  imageUrl?: string;
  tags: string[];
  servings?: string;
  weight?: string;
  featured?: boolean;
  stockQuantity?: number;
  price?: string;
  mrp?: string;
  expiryDate?: string | null;
};

type KeepProductRow = {
  productID: string;
  productName: string | null;
  categoryName: string | null;
  brandName: string | null;
  shortDescription: string | null;
  longDescription: string | null;
  description: string | null;
  all_images_url: string | null;
  in_stock: boolean | null;
  stock_quantity: number | null;
  sku: string | null;
  featured: boolean | null;
  "100475-The Diet Store-Price": string | null;
  "100475-The Diet Store-MRP": string | null;
  weight: string | null;
  servings: string | null;
  expiry_date: string | null;
};

const clean = (value: string | null | undefined) =>
  (value ?? "").replace(/_x000d_/gi, " ").replace(/\s+/g, " ").trim();

// Short display label matching the catalogue chips for common categories.
function displayCategory(row: KeepProductRow): string {
  const name = clean(row.productName).toLowerCase();
  const category = clean(row.categoryName);
  if (/\b(isolate|iso protein)\b/.test(name)) return "Iso";
  if (/protein bar/.test(name)) return "Protein Bar";
  if (/pre[-\s]?workout/.test(name)) return "Pre-Workout";
  if (/creatine/.test(name)) return "Creatine";
  if (/whey/.test(name)) return "Whey";
  return category;
}

function toProduct(row: KeepProductRow): Product {
  const stockQuantity = Math.max(
    0,
    Math.floor(Number(row.stock_quantity ?? 0) || 0),
  );
  return {
    id: String(row.productID),
    name: clean(row.productName),
    brand: clean(row.brandName),
    category: displayCategory(row),
    description: row.description ?? row.shortDescription ?? "",
    longDescription: row.longDescription ?? "",
    shortDescription: row.shortDescription ?? "",
    sku: row.sku ?? "",
    inStock: row.in_stock === true && stockQuantity > 0,
    stockQuantity,
    imageUrl: row.all_images_url?.match(/https?:\/\/[^\s,|;"'[\]]+/)?.[0],
    tags: [],
    featured: row.featured ?? false,
    price: row["100475-The Diet Store-Price"] ?? undefined,
    mrp: row["100475-The Diet Store-MRP"] ?? undefined,
    weight: row.weight ?? undefined,
    servings: row.servings ?? undefined,
    expiryDate: row.expiry_date ?? null,
  };
}

function setMeta(selector: string, attr: string, value: string) {
  document.querySelector(selector)?.setAttribute(attr, value);
}

export default function ProductPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const productId = parseProductId(slug);
  const [product, setProduct] = useState<Product | null | undefined>(
    undefined,
  );

  useEffect(() => {
    let cancelled = false;
    setProduct(undefined);
    (async () => {
      const { data, error } = await supabase
        .from("keep_products")
        .select("*")
        .eq("productID", productId)
        .maybeSingle();
      if (cancelled) return;
      if (error || !data) {
        setProduct(null);
        return;
      }
      const mapped = toProduct(data as KeepProductRow);
      setProduct(mapped);
      // Canonicalise the URL to the slugged form without a reload.
      const canonical = productPath(mapped);
      if (window.location.pathname !== canonical) {
        window.history.replaceState(null, "", canonical);
      }
      // Page title / description for the tab and in-app share previews.
      // (Static crawlers still see index.html defaults — SPA limitation.)
      document.title = `${mapped.name} — The Diet Store Jind`;
      const price = Number(mapped.price);
      const desc = `${mapped.name}${price > 0 ? ` — ₹${price.toLocaleString("en-IN")}` : ""} at The Diet Store Jind. 100% genuine, sealed pack, GST bill, Pan India delivery.`;
      setMeta('meta[name="description"]', "content", desc);
    })();
    return () => {
      cancelled = true;
    };
  }, [productId]);

  if (product === undefined) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-white">
        <p className="animate-pulse text-sm font-semibold uppercase tracking-[0.18em] text-neutral-500">
          Loading product…
        </p>
      </div>
    );
  }

  if (product === null) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 bg-white px-6 text-center">
        <h1 className="font-display text-4xl font-extrabold uppercase text-neutral-950">
          Product not found
        </h1>
        <p className="max-w-md text-sm text-neutral-600">
          This product link may be old or the product may have been removed.
          Browse the full catalogue instead.
        </p>
        <Link
          to="/catalogue"
          className="bg-[#c2202f] px-6 py-3 text-xs font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-neutral-950"
        >
          View catalogue
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-[60vh] bg-[#f6f6f4]">
      {/* Backdrop page behind the detail view */}
      <div className="mx-auto max-w-[1440px] px-4 pb-20 pt-10 sm:px-6 lg:px-10">
        <p className="eyebrow">The Diet Store Jind</p>
        <h1 className="font-display mt-2 max-w-3xl text-4xl font-extrabold uppercase leading-none text-neutral-950 sm:text-5xl">
          {product.name}
        </h1>
        <Link
          to="/catalogue"
          className="mt-4 inline-block text-xs font-bold uppercase tracking-[0.16em] text-[#c2202f] hover:text-neutral-950"
        >
          ← Back to catalogue
        </Link>
      </div>
      <ProductDetail
        product={product}
        onClose={() => navigate("/catalogue")}
        onSelectProduct={(p) => navigate(productPath(p))}
      />
    </div>
  );
}
