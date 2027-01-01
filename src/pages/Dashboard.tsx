
import { useState, useEffect, useMemo, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useSearchParams } from "react-router";
import { Search, Package, X } from "lucide-react";
import ProductDetail from "@/components/ProductDetail";
import ProductCard from "@/components/ProductCard";

// Categories displayed on the catalogue page.
const sectionCategories = [
  "Essential",
  "Whey",
  "Iso",
  "Hydrolysed",
  "Casein",
  "Mass Gainer",
  "Pre-Workout",
  "BCAA",
  "EAA",
  "Amino",
  "Creatine",
  "Glutamine",
  "Fat Burner",
  "Greens",
  "Collagen",
  "L-Carnitine",
  "L-Arginine",
  "Omega 3",
  "Multivitamin",
  "Protein Bar",
  "Test Booster",
  "Shaker",
  "Other Products",
];

// Product structure used by the frontend.
type Product = {
  id: string;
  name: string;
  brand: string;
  category: string;
  description: string;
  sku: string;
  inStock: boolean;
  imageUrl?: string;
  tags: string[];
  servings?: string;
  weight?: string;
  featured?: boolean;
  stockQuantity: number;
  price?: string;
  mrp?: string;
  longDescription?: string;
  shortDescription?: string;
  expiryDate?: string | null;
};

// Raw database row structure.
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

// Normalize category names.
const normalizeCategory = (
  category: string | null | undefined
) => (category ?? "").trim().toLowerCase().replace(/\s+/g, " ");

// Identify the correct display category for a product.
function getDisplayCategory(row: KeepProductRow): string {
  const nameAndDescription = [
    row.productName,
    row.shortDescription,
    row.longDescription,
    row.description,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  const category = normalizeCategory(row.categoryName);

  // Identify specific product types from their names first.
  if (/\b(isolate|iso protein|whey isolate)\b/.test(nameAndDescription)) {
    return "Iso";
  }

  if (/\bwhey\b/.test(nameAndDescription)) return "Whey";

  if (/\bcreatine\b/.test(nameAndDescription)) return "Creatine";

  if (/\b(mass gainer|weight gainer|lean mass gainer)\b/.test(nameAndDescription)) {
    return "Mass Gainer";
  }

  if (/\b(pre[\s-]*workout)\b/.test(nameAndDescription)) {
    return "Pre-Workout";
  }

  if (/\b(bcaa|eaa|bcaas|eaas)\b/.test(nameAndDescription)) {
    return "BCAA / EAA";
  }

  if (/\b(fat burner|fatburner)\b/.test(nameAndDescription)) {
    return "Fat Burner";
  }

  if (/\bcollagen\b/.test(nameAndDescription)) return "Collagen";
  if (/\bgreens\b/.test(nameAndDescription)) return "Greens";
  if (/\bomega[\s-]*3\b/.test(nameAndDescription)) return "Omega 3";
  if (/\bmultivitamin\b/.test(nameAndDescription)) return "Multivitamin";
  if (/\bglutamine\b/.test(nameAndDescription)) return "Glutamine";
  if (/\bl[\s-]*carnitine\b/.test(nameAndDescription)) return "L-Carnitine";
  if (/\bl[\s-]*arginine\b/.test(nameAndDescription)) return "L-Arginine";
  if (/\bshaker\b/.test(nameAndDescription)) return "Shaker";
  if (/\bprotein bar\b/.test(nameAndDescription)) return "Protein Bar";

  if (
    /\b(vitamin|magnesium|zinc|calcium|electrolytes?|iron|selenium)\b/.test(
      nameAndDescription
    )
  ) {
    return "Vitamins & Minerals";
  }

  // Map existing Supabase category names.
  if (category === "whey protein" || category === "whey") return "Whey";

  if (
    category === "isolate protein" ||
    category === "iso" ||
    category === "isolate"
  ) {
    return "Iso";
  }

  if (category === "pre workout" || category === "pre-workout") {
    return "Pre-Workout";
  }

  if (category === "mass gainer" || category === "gainer") {
    return "Mass Gainer";
  }

  if (category === "creatine") return "Creatine";
  if (category === "shaker") return "Shaker";
  if (category === "essential") return "Essential";

  if (
    category === "bcaa" ||
    category === "eaa" ||
    category === "bcaa / eaa"
  ) {
    return "BCAA / EAA";
  }

  if (category === "fat burner") return "Fat Burner";
  if (category === "collagen") return "Collagen";
  if (category === "greens") return "Greens";
  if (category === "omega 3") return "Omega 3";
  if (category === "multivitamin") return "Multivitamin";
  if (category === "glutamine") return "Glutamine";
  if (category === "l-carnitine") return "L-Carnitine";
  if (category === "l-arginine") return "L-Arginine";
  if (category === "protein bar") return "Protein Bar";

  return "Other Products";
}

// Convert Supabase row into frontend Product.
function toProduct(row: KeepProductRow): Product {
  // Never treat NULL, negative, or invalid stock as available.
  const stockQuantity = Math.max(
    0,
    Math.floor(Number(row.stock_quantity ?? 0) || 0)
  );

  // Both the admin availability flag and actual stock must permit purchase.
  const inStock = row.in_stock === true && stockQuantity > 0;

  const cleanDisplayText = (value: string | null | undefined) =>
    (value ?? "").replace(/_x000d_/gi, " ").replace(/\s+/g, " ").trim();

  return {
    id: String(row.productID),
    name: cleanDisplayText(row.productName),
    brand: cleanDisplayText(row.brandName),
    category: getDisplayCategory(row),
    description: row.description ?? row.shortDescription ?? "",
    longDescription: row.longDescription ?? "",
    shortDescription: row.shortDescription ?? "",
    sku: row.sku ?? "",
    inStock,
    stockQuantity,

    // all_images_url may contain multiple URLs.
    imageUrl: row.all_images_url?.match(
      /https?:\/\/[^\s,|;"'[\]]+/
    )?.[0],

    tags: [],
    featured: row.featured ?? false,
    price: row["100475-The Diet Store-Price"] ?? undefined,
    mrp: row["100475-The Diet Store-MRP"] ?? undefined,
    weight: row.weight ?? undefined,
servings: row.servings ?? undefined,
expiryDate: row.expiry_date ?? null,
  };
}

export default function Dashboard() {
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const selectedCategory = searchParams.get("category") ?? "";
  const budget = searchParams.get("budget") ?? "";
  const brand = searchParams.get("brand") ?? "";
  const [chip, setChip] = useState(selectedCategory || "All");
  const [visibleCount, setVisibleCount] = useState(48);
  const [products, setProducts] = useState<Product[] | undefined>(undefined);

  // Keep chip/search in sync when arriving via nav links (adjust during render).
  const [prevCategory, setPrevCategory] = useState(selectedCategory);
  if (prevCategory !== selectedCategory) {
    setPrevCategory(selectedCategory);
    setChip(selectedCategory || "All");
    setVisibleCount(48);
  }
  const searchParam = searchParams.get("search") ?? "";
  const [prevSearchParam, setPrevSearchParam] = useState(searchParam);
  if (prevSearchParam !== searchParam) {
    setPrevSearchParam(searchParam);
    setSearch(searchParam);
  }

  // Fetch products once; search/filter locally so typing does not refetch
  // the whole catalogue from Supabase on every keystroke.
  useEffect(() => {
    let isMounted = true;
    async function fetchProducts() {
      const { data, error } = await supabase
        .from("keep_products")
        .select(
          'productID,productName,categoryName,brandName,shortDescription,longDescription,description,all_images_url,in_stock,stock_quantity,sku,featured,"100475-The Diet Store-Price","100475-The Diet Store-MRP",weight,servings,expiry_date'
        )
        .order("productName", { ascending: true });
      if (error) {
        console.error("Error fetching products:", error);
        if (isMounted) setProducts([]);
        return;
      }
      if (isMounted) {
        setProducts((data ?? []).map((row) => toProduct(row as unknown as KeepProductRow)));
      }
    }
    fetchProducts();
    return () => { isMounted = false; };
  }, []);

  const handleSelect = useCallback((p: unknown) => {
    setSelectedProduct(p as Product);
  }, []);

  const allProducts = useMemo(() => products ?? [], [products]);

  // Navigation-menu categories can span several display categories.
  const menuCategoryMap: Record<string, string[]> = {
    Stacks: ["Stacks"],
    Protein: ["Whey", "Iso", "Mass Gainer", "Protein Bar"],
    "Pre-Workout": ["Pre-Workout"],
    Creatine: ["Creatine"],
    "Muscle Building": ["Whey", "Iso", "Creatine", "Mass Gainer"],
    Hydration: ["Hydration"],
    "Post-Workout": ["Post-Workout"],
    "Immunity & Wellness": ["Immunity & Wellness", "Vitamins & Minerals", "Multivitamin", "Greens"],
    "Weight Management": ["Fat Burner", "L-Carnitine"],
    "Digestion & Gut Health": ["Digestion & Gut Health"],
    Longevity: ["Longevity"],
    Recovery: ["Recovery", "Glutamine"],
    "Amino Acids": ["BCAA / EAA", "Amino", "Glutamine", "L-Arginine", "L-Carnitine"],
    "Travel Pack": ["Travel Pack"],
  };

  const chips = useMemo(() => {
    const present = sectionCategories.filter((category) =>
      allProducts.some(
        (p) => normalizeCategory(p.category) === normalizeCategory(category)
      )
    );
    const list = ["All", ...present];
    if (chip !== "All" && !list.includes(chip)) list.splice(1, 0, chip);
    return list;
  }, [allProducts, chip]);

  // Brand filter — brands present in the catalogue, most products first.
  const brands = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of allProducts) {
      const b = (p.brand ?? "").trim();
      if (b) counts.set(b, (counts.get(b) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count }));
  }, [allProducts]);

  const filteredProducts = useMemo(() => {
    let list = allProducts;
    const term = search.trim().toLowerCase();
    if (term) {
      list = list.filter((product) =>
        [product.name, product.brand, product.category, product.description, product.shortDescription]
          .some((value) => (value ?? "").toLowerCase().includes(term))
      );
    }
    if (!search.trim() && chip !== "All") {
      const targets = menuCategoryMap[chip] ?? [chip];
      list = list.filter((product) =>
        targets.some(
          (category) =>
            normalizeCategory(product.category) === normalizeCategory(category)
        )
      );
    }
    if (brand) {
      const wanted = brand.trim().toLowerCase();
      list = list.filter((product) => {
        const b = (product.brand ?? "").trim().toLowerCase();
        // Exact brand match, plus brand-family match (e.g. "Panda"
        // matches "Panda Supplements", "CBum Raw" matches "CBum").
        return b === wanted || b.startsWith(wanted) || wanted.startsWith(b);
      });
    }
    if (budget) {
      const ranges: Record<string, [number, number]> = {
        "under-1000": [0, 1000],
        "1000-2500": [1000, 2500],
        "2500-5000": [2500, 5000],
        "5000-plus": [5000, Number.POSITIVE_INFINITY],
      };
      const range = ranges[budget];
      if (range) {
        list = list.filter((product) => {
          const price = Number(String(product.price ?? "").replace(/[^0-9.]/g, ""));
          return price > 0 && price >= range[0] && price < range[1];
        });
      }
    }
    // Out-of-stock products always sit below in-stock ones, in every
    // view (all, category, brand, budget and search). The sort is
    // stable, so the existing alphabetical order is kept inside each
    // group. Copy first: `list` can be allProducts itself.
    return [...list].sort(
      (a, b) => Number(b.inStock) - Number(a.inStock),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allProducts, chip, search, budget, brand]);

  const selectChip = (next: string) => {
    setChip(next);
    setVisibleCount(48);
    const params = new URLSearchParams(searchParams);
    if (next === "All") params.delete("category");
    else params.set("category", next);
    setSearchParams(params, { replace: true });
  };

  const budgetLabels: Record<string, string> = {
    "under-1000": "Under ₹1,000",
    "1000-2500": "₹1,000 – ₹2,500",
    "2500-5000": "₹2,500 – ₹5,000",
    "5000-plus": "₹5,000+",
  };
  const title = search.trim()
    ? "Search results"
    : brand
      ? brand
    : budget && budgetLabels[budget]
      ? budgetLabels[budget]
      : chip === "All"
        ? "Catalogue"
        : chip;

  return (
    <div className="min-h-screen bg-white text-neutral-950">
      {selectedProduct && (
        <ProductDetail product={selectedProduct} onClose={() => setSelectedProduct(null)} onSelectProduct={(p) => setSelectedProduct(p as Product)} />
      )}

      <div className="mx-auto max-w-[1440px] px-4 pb-20 pt-10 sm:px-6 sm:pt-14 lg:px-10">
        <p className="eyebrow">The Diet Store Jind</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-display max-w-full text-[clamp(2.2rem,10vw,3.2rem)] font-extrabold uppercase leading-none [overflow-wrap:break-word] sm:text-6xl">
            {title}
          </h1>
          <p className="pb-1 text-sm text-neutral-500">
            {products === undefined
              ? "Loading…"
              : `${filteredProducts.length} product${filteredProducts.length !== 1 ? "s" : ""}`}
          </p>
        </div>

        {/* Search */}
        <div className="relative mt-8 max-w-2xl">
          <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400" />
          <Input
            value={search}
            onChange={(event) => { setSearch(event.target.value); setVisibleCount(48); }}
            placeholder="Search products, brands, or keywords…"
            className="h-13 rounded-none border-neutral-300 bg-white pl-12 text-base text-neutral-950 placeholder:text-neutral-400 focus-visible:border-[#c2202f] focus-visible:ring-[#c2202f]/20"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-950"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        {search.trim() && products !== undefined && (
          <p className="mt-3 text-sm text-neutral-500">
            <span className="font-semibold text-neutral-950">{filteredProducts.length}</span>{" "}
            result{filteredProducts.length !== 1 ? "s" : ""} for{" "}
            <span className="font-semibold text-[#c2202f]">“{search}”</span>
          </p>
        )}

        {/* Category pill chips */}
        {!search.trim() && (
          <div className="no-scrollbar -mx-4 mt-7 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
            {chips.map((category) => {
              const active = chip === category;
              return (
                <button
                  key={category}
                  onClick={() => selectChip(category)}
                  className={`shrink-0 rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] transition-colors ${
                    active
                      ? "border-neutral-950 bg-neutral-950 text-white"
                      : "border-neutral-300 bg-white text-neutral-600 hover:border-neutral-950 hover:text-neutral-950"
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        )}


        {/* Brand filter */}
        {!search.trim() && brands.length > 0 && (
          <div className="mt-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-neutral-500">
              Shop by brand
            </p>
            <div className="no-scrollbar -mx-4 mt-2.5 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
              <button
                onClick={() => {
                  const params = new URLSearchParams(searchParams);
                  params.delete("brand");
                  setSearchParams(params, { replace: true });
                  setVisibleCount(48);
                }}
                className={`shrink-0 rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-[0.1em] transition-colors ${
                  !brand
                    ? "border-[#c2202f] bg-[#c2202f] text-white"
                    : "border-neutral-300 bg-white text-neutral-600 hover:border-[#c2202f] hover:text-[#c2202f]"
                }`}
              >
                All brands
              </button>
              {brands.map(({ name, count }) => {
                const active = brand.toLowerCase() === name.toLowerCase();
                return (
                  <button
                    key={name}
                    onClick={() => {
                      const params = new URLSearchParams(searchParams);
                      if (active) params.delete("brand");
                      else params.set("brand", name);
                      setSearchParams(params, { replace: true });
                      setVisibleCount(48);
                    }}
                    className={`shrink-0 rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-[0.1em] transition-colors ${
                      active
                        ? "border-[#c2202f] bg-[#c2202f] text-white"
                        : "border-neutral-300 bg-white text-neutral-600 hover:border-[#c2202f] hover:text-[#c2202f]"
                    }`}
                  >
                    {name} <span className="opacity-60">({count})</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Budget pills */}
        {!search.trim() && (
          <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
            {Object.entries(budgetLabels).map(([value, label]) => {
              const active = budget === value;
              return (
                <button
                  key={value}
                  onClick={() => {
                    const params = new URLSearchParams(searchParams);
                    if (active) params.delete("budget");
                    else params.set("budget", value);
                    setSearchParams(params, { replace: true });
                    setVisibleCount(48);
                  }}
                  className={`shrink-0 rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-[0.1em] transition-colors ${
                    active
                      ? "border-[#c2202f] bg-[#c2202f] text-white"
                      : "border-neutral-300 bg-white text-neutral-600 hover:border-[#c2202f] hover:text-[#c2202f]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}

        {/* Grid */}
        <div className="mt-8">
          {products === undefined ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="animate-pulse border border-neutral-200">
                  <div className="aspect-[4/5] bg-neutral-100" />
                  <div className="space-y-2 p-4">
                    <div className="h-3 w-1/3 bg-neutral-200" />
                    <div className="h-4 w-3/4 bg-neutral-200" />
                    <div className="h-4 w-1/2 bg-neutral-200" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-28 text-center">
              <Package className="h-14 w-14 text-neutral-300" />
              <h3 className="font-display mt-5 text-3xl font-bold uppercase">No products found</h3>
              <p className="mt-2 max-w-sm text-neutral-500">
                Try another search, or browse the full catalogue.
              </p>
              <Button
                variant="outline"
                className="mt-6 rounded-none border-neutral-950 text-neutral-950 hover:bg-neutral-950 hover:text-white"
                onClick={() => { setSearch(""); const params = new URLSearchParams(searchParams); params.delete("budget"); params.delete("category"); params.delete("brand"); setSearchParams(params, { replace: true }); setChip("All"); }}
              >
                Browse all
              </Button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                {filteredProducts.slice(0, visibleCount).map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onSelect={handleSelect}
                  />
                ))}
              </div>
              {visibleCount < filteredProducts.length && (
                <div className="mt-12 text-center">
                  <button
                    onClick={() => setVisibleCount((c) => c + 48)}
                    className="btn-store border border-neutral-950 px-10 py-4 text-neutral-950 hover:bg-neutral-950 hover:text-white"
                  >
                    Load more ({filteredProducts.length - visibleCount} left)
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        <p className="mt-14 border-t border-neutral-200 pt-5 text-center text-xs italic leading-relaxed text-neutral-500">
          Note: Product packaging may differ slightly from the photo shown.
        </p>
      </div>
    </div>
  );
}
