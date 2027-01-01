import { useEffect, useRef, useState } from "react";
import {
  X,
  Check,
  ChevronDown,
  Link2,
  ShieldCheck,
  Share2,
} from "lucide-react";
import PriceAndBuy from "@/components/PriceAndBuy";
import ProductCard from "@/components/ProductCard";
import { supabase } from "@/lib/supabase";
import { productUrl } from "@/lib/productLink";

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
  price?: number | string | null;
  mrp?: number | string | null;
  expiryDate?: string | null;
};

type DescriptionEntry = {
  short: string;
  long: string[];
  usage: string;
  points: string[];
};

// Descriptions for the 520 catalogue products live in a JSON file that is
// lazy-loaded only when a product modal opens, keeping the main bundle lean.
// Cached after first load so subsequent modals render instantly.
let descriptionsCache: Record<string, DescriptionEntry> | null = null;
let descriptionsPromise: Promise<Record<string, DescriptionEntry>> | null = null;

function loadDescriptions(): Promise<Record<string, DescriptionEntry>> {
  if (descriptionsCache) return Promise.resolve(descriptionsCache);
  if (!descriptionsPromise) {
    descriptionsPromise = import("@/data/descriptions.json").then((mod) => {
      descriptionsCache = mod.default as Record<string, DescriptionEntry>;
      return descriptionsCache;
    });
  }
  return descriptionsPromise;
}

const formatPrice = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);

// Flavour grouping: catalogue rows are named "Brand Product - Flavour",
// with size sometimes inside the flavour part ("- Cinnabon (5 lbs)",
// "- S'Mores 1kg") and single bars marked "(Single Piece)". Size
// annotation is inconsistent — one flavour may carry "(72 Servings)"
// while its siblings carry nothing — so servings never split a group,
// a missing size joins the product's only size, and near-equal weights
// (235 g vs 242 g flavour variants, 5 lb vs 2.27 kg) cluster together.
// Real size variants (2 lb vs 5 lb) and single vs box never mix. When
// the part after the dash is only a size ("- 240 g", "- 60 Servings")
// the chips become a size selector instead.
type FlavourKey = {
  base: string;
  label: string;
  size: string;
  single: boolean;
  sizeOnly: boolean;
};

function flavourKey(name: string): FlavourKey | null {
  const clean = name.replace(/\s+/g, " ").trim();
  const dash = clean.indexOf(" - ");
  if (dash <= 0) return null;
  const base = clean.slice(0, dash).trim();
  let rest = clean.slice(dash + 3).trim();
  if (!base || !rest) return null;

  let single = false;
  if (/\(single piece\)/i.test(rest)) {
    single = true;
    rest = rest.replace(/\s*\(single piece\)/i, "").trim();
  }

  // Pull a size token out of the flavour part, e.g. "(5 lbs)",
  // "(Box, 2 lbs)", "(120 Softgels)", "(Box of 12)", trailing "1kg".
  let size = "";
  const boxOf = rest.match(/\(box of (\d+)\)$/i);
  const paren = rest.match(
    /\((?:box,\s*)?(\d+(?:\.\d+)?)\s*(kg|g|gm|lbs?|oz|ml|bars?|capsules?|caps?|softgels?|tablets?|sticks?|sachets?|count|pcs?)\)$/i,
  );
  const trailing = rest.match(
    /\s(\d+(?:\.\d+)?)\s*(kg|g|gm|lbs?|oz|ml|softgels?|tablets?|capsules?)$/i,
  );
  const sizeMatch = boxOf ?? paren ?? trailing;
  if (sizeMatch) {
    const unit = boxOf
      ? "box"
      : sizeMatch[2]
          .toLowerCase()
          .replace(/^lbs$/, "lb")
          .replace(/^gm$/, "g")
          .replace(/s$/, "");
    size = `${sizeMatch[1]}${unit}`;
    rest = rest.slice(0, sizeMatch.index).trim();
  }

  // Servings annotation is descriptive, not a variant discriminator —
  // strip it from the label without splitting the group.
  let servings = "";
  const servingsMatch = rest.match(
    /(?:\((\d+)\s*servings?\)|(\d+)\s*servings?)$/i,
  );
  if (servingsMatch) {
    servings = `${servingsMatch[1] ?? servingsMatch[2]}serving`;
    rest = rest.slice(0, servingsMatch.index).trim();
  }

  if (!rest) {
    // Nothing but a size after the dash — size selector chip.
    const label = size || servings;
    if (!label) return null;
    return { base, label: label.replace(/(\d)([a-z])/i, "$1 $2"), size: label, single, sizeOnly: true };
  }
  return { base, label: rest, size, single, sizeOnly: false };
}

// Weight sizes in grams for near-equal clustering; null for counts.
function sizeGrams(size: string): number | null {
  const m = size.match(/^(\d+(?:\.\d+)?)(kg|g|lb|oz|ml)$/);
  if (!m) return null;
  const n = Number(m[1]);
  return m[2] === "kg" ? n * 1000 : m[2] === "lb" ? n * 453.6 : m[2] === "oz" ? n * 28.35 : n;
}

export default function ProductDetail({
  product,
  onClose,
  onSelectProduct,
}: {
  product: Product;
  onClose: () => void;
  onSelectProduct?: (product: Product) => void;
}) {
  const [visible, setVisible] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shareMenuRef = useRef<HTMLDivElement | null>(null);
  const shareMenuOpenRef = useRef(false);
  const [entry, setEntry] = useState<DescriptionEntry | null>(
    () => descriptionsCache?.[String(product.id)] ?? null,
  );
  const [related, setRelated] = useState<Product[]>([]);
  const [flavours, setFlavours] = useState<
    { product: Product; label: string; sizeOnly: boolean }[]
  >([]);
  const flavoursBaseRef = useRef<string | null>(null);

  // "You may also like" — same brand first, then same category,
  // in-stock only, never the product itself.
  useEffect(() => {
    let cancelled = false;
    setRelated([]);
    (async () => {
      const cols =
        'productID,productName,categoryName,brandName,shortDescription,all_images_url,in_stock,stock_quantity,sku,featured,"100475-The Diet Store-Price","100475-The Diet Store-MRP",weight,servings,expiry_date';
      const queries = [];
      if (product.brand)
        queries.push(
          supabase.from("keep_products").select(cols)
            .eq("brandName", product.brand).eq("in_stock", true)
            .gt("stock_quantity", 0).neq("productID", product.id).limit(12),
        );
      if (product.category)
        queries.push(
          supabase.from("keep_products").select(cols)
            .ilike("categoryName", `%${product.category}%`).eq("in_stock", true)
            .gt("stock_quantity", 0).neq("productID", product.id).limit(12),
        );
      const results = await Promise.all(queries);
      if (cancelled) return;
      const seen = new Set<string>([String(product.id)]);
      const mapped: Product[] = [];
      for (const { data } of results) {
        for (const row of (data ?? []) as unknown as Record<string, unknown>[]) {
          const id = String(row.productID);
          if (seen.has(id)) continue;
          seen.add(id);
          const clean = (v: unknown) =>
            String(v ?? "").replace(/_x000d_/gi, " ").replace(/\s+/g, " ").trim();
          mapped.push({
            id,
            name: clean(row.productName),
            brand: clean(row.brandName),
            category: clean(row.categoryName),
            description: clean(row.shortDescription),
            shortDescription: clean(row.shortDescription),
            sku: clean(row.sku),
            inStock: true,
            stockQuantity: Number(row.stock_quantity ?? 0),
            imageUrl: String(row.all_images_url ?? "").match(/https?:\/\/[^\s,|;"'[\]]+/)?.[0],
            tags: [],
            featured: Boolean(row.featured),
            price: (row["100475-The Diet Store-Price"] as string) ?? undefined,
            mrp: (row["100475-The Diet Store-MRP"] as string) ?? undefined,
            weight: (row.weight as string) ?? undefined,
            servings: (row.servings as string) ?? undefined,
            expiryDate: (row.expiry_date as string) ?? null,
          });
        }
      }
      setRelated(mapped.slice(0, 8));
    })().catch(() => { if (!cancelled) setRelated([]); });
    return () => { cancelled = true; };
  }, [product.id, product.brand, product.category]);

  // "Select flavour" — every flavour of this exact product (same base
  // name, size and single/box), so the customer switches flavour here
  // instead of going back to the catalogue. Sold-out flavours stay
  // visible, marked sold out. Duplicate rows for one flavour collapse
  // to a single chip, preferring an in-stock row.
  useEffect(() => {
    let cancelled = false;
    setImageFailed(false);
    const mine = flavourKey(product.name);
    // Keep the chips mounted when switching flavour within the same
    // product (no flicker, keyboard focus stays on the chip); clear
    // them only when moving to a different product.
    if (!mine || flavoursBaseRef.current !== mine.base.toLowerCase()) {
      setFlavours([]);
      flavoursBaseRef.current = mine ? mine.base.toLowerCase() : null;
    }
    if (!mine) return;
    (async () => {
      const cols =
        'productID,productName,categoryName,brandName,shortDescription,longDescription,all_images_url,in_stock,stock_quantity,sku,featured,"100475-The Diet Store-Price","100475-The Diet Store-MRP",weight,servings,expiry_date';
      const basePattern = mine.base.replace(/[%_\\]/g, "\\$&");
      const { data } = await supabase
        .from("keep_products")
        .select(cols)
        .ilike("productName", `${basePattern} - %`)
        .limit(60);
      if (cancelled || !data) return;
      const clean = (v: unknown) =>
        String(v ?? "").replace(/_x000d_/gi, " ").replace(/\s+/g, " ").trim();
      // Candidates: same base, same single/box, same flavour-vs-size kind.
      const candidates = (data as unknown as Record<string, unknown>[])
        .map((row) => ({ row, name: clean(row.productName), key: flavourKey(clean(row.productName)) }))
        .filter(
          (c): c is { row: Record<string, unknown>; name: string; key: FlavourKey } =>
            !!c.key &&
            c.key.base.toLowerCase() === mine.base.toLowerCase() &&
            c.key.single === mine.single &&
            c.key.sizeOnly === mine.sizeOnly,
        );
      // Size acceptance: size-selector chips show every size. Flavour
      // chips accept a missing size when the product has only one real
      // size, and near-equal weights cluster (235 g / 242 g, 5 lb /
      // 2.27 kg); genuinely different sizes stay separate.
      const distinctSizes = [...new Set(candidates.map((c) => c.key.size).filter(Boolean))];
      const mineGrams = sizeGrams(mine.size);
      const sizeAccepted = (size: string) => {
        if (mine.sizeOnly) return true;
        if (!size || !mine.size) return distinctSizes.length <= 1;
        if (size === mine.size) return true;
        const grams = sizeGrams(size);
        return (
          grams !== null &&
          mineGrams !== null &&
          Math.abs(grams - mineGrams) / Math.max(grams, mineGrams) <= 0.1
        );
      };
      const byLabel = new Map<
        string,
        { product: Product; label: string; sizeOnly: boolean }
      >();
      for (const { row, name, key } of candidates) {
        if (!sizeAccepted(key.size)) continue;
        const stockQuantity = Math.max(0, Math.floor(Number(row.stock_quantity ?? 0) || 0));
        const item: Product = {
          id: String(row.productID),
          name,
          brand: clean(row.brandName) || product.brand,
          category: clean(row.categoryName) || product.category,
          description: clean(row.shortDescription),
          shortDescription: clean(row.shortDescription),
          longDescription: clean(row.longDescription),
          sku: clean(row.sku),
          inStock: row.in_stock === true && stockQuantity > 0,
          stockQuantity,
          imageUrl: String(row.all_images_url ?? "").match(/https?:\/\/[^\s,|;"'[\]]+/)?.[0],
          tags: [],
          featured: Boolean(row.featured),
          price: (row["100475-The Diet Store-Price"] as string) ?? undefined,
          mrp: (row["100475-The Diet Store-MRP"] as string) ?? undefined,
          weight: (row.weight as string) ?? undefined,
          servings: (row.servings as string) ?? undefined,
          expiryDate: (row.expiry_date as string) ?? null,
        };
        const labelKey = key.label.toLowerCase();
        const existing = byLabel.get(labelKey);
        if (
          !existing ||
          item.id === String(product.id) ||
          (item.inStock && !existing.product.inStock && existing.product.id !== String(product.id))
        ) {
          byLabel.set(labelKey, { product: item, label: key.label, sizeOnly: key.sizeOnly });
        }
      }
      // In-stock flavours first, sold-out flavours below them;
      // alphabetical inside each group.
      const list = [...byLabel.values()].sort(
        (a, b) =>
          Number(b.product.inStock) - Number(a.product.inStock) ||
          a.label.localeCompare(b.label, undefined, { numeric: true }),
      );
      if (!cancelled) setFlavours(list.length > 1 ? list : []);
    })().catch(() => { if (!cancelled) setFlavours([]); });
    return () => { cancelled = true; };
  }, [product.id, product.name, product.brand, product.category]);

  useEffect(() => {
    let cancelled = false;
    loadDescriptions()
      .then((all) => {
        if (!cancelled) setEntry(all[String(product.id)] ?? null);
      })
      .catch(() => {
        // JSON failed to load — DB description fallback below still renders.
      });
    return () => {
      cancelled = true;
    };
  }, [product.id]);

  // Fallbacks for products not in the JSON (e.g. newly added Naka/Elev8 rows
  // carry a short description in the DB).
  const shortText =
    entry?.short || product.shortDescription || product.description || "";
  const longParts =
    entry?.long ??
    (product.longDescription
      ? product.longDescription
          .split(/\||\n+/)
          .map((part) => part.trim())
          .filter(Boolean)
      : []);

  const price = Number(product.price);
  const mrp = Number(product.mrp);
  const hasPrice = Number.isFinite(price) && price > 0;
  const hasMrp = Number.isFinite(mrp) && mrp > price;
  const discount = hasPrice && hasMrp ? Math.round((1 - price / mrp) * 100) : 0;

  const showImage = Boolean(product.imageUrl) && !imageFailed;
  const brandInitial =
    (product.brand || product.name || "D").trim().charAt(0).toUpperCase() || "D";

  const expiryLabel = product.expiryDate
    ? (() => {
        const date = new Date(product.expiryDate);
        return Number.isNaN(date.getTime())
          ? product.expiryDate
          : date.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
      })()
    : null;

  const facts = [
    product.weight ? { label: "Weight / Size", value: product.weight } : null,
    product.servings ? { label: "Servings", value: product.servings } : null,
    expiryLabel ? { label: "Expiry", value: expiryLabel } : null,
    {
      label: "Availability",
      value: product.inStock
        ? product.stockQuantity && product.stockQuantity <= 5
          ? `Only ${product.stockQuantity} left`
          : "In stock"
        : "Sold out",
      tone: product.inStock ? "text-[#1d7a3a]" : "text-[#c2202f]",
    },
  ].filter(Boolean) as { label: string; value: string; tone?: string }[];

  const showCopiedFeedback = () => {
    setLinkCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setLinkCopied(false), 2500);
  };

  // Copy URL lives inside the Share menu (owner asked for one merged
  // Share button): explicit copy for pasting the link anywhere
  // (Instagram caption/bio, WhatsApp status, etc.) — the native share
  // sheet alone does not give the user a copyable link on every phone.
  const handleCopyLink = async () => {
    setShareMenuOpen(false);
    const url = productUrl(product);
    try {
      if (navigator.clipboard?.writeText && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
        showCopiedFeedback();
        return;
      }
      throw new Error("Clipboard API unavailable");
    } catch {
      // Fallback: temporary textarea + execCommand (older browsers,
      // non-secure contexts, denied clipboard permission).
      const textarea = document.createElement("textarea");
      textarea.value = url;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.top = "0";
      textarea.style.left = "0";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      try {
        const copied = document.execCommand("copy");
        if (!copied) throw new Error("Copy command failed");
        showCopiedFeedback();
      } catch {
        // Last resort: let the user copy the URL manually.
        window.prompt("Copy this product link:", url);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  const handleShare = async () => {
    setShareMenuOpen(false);
    const shareData = {
      title: product.name,
      text: `${product.name} — The Diet Store Jind`,
      url: productUrl(product),
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }
      throw new Error("Web Share unavailable");
    } catch (error) {
      // User cancelled the share sheet — do nothing.
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      // No share sheet (desktop etc.) — copying is the useful fallback.
      await handleCopyLink();
    }
  };

  useEffect(() => {
    setLinkCopied(false);
    setShareMenuOpen(false);
  }, [product.id]);

  useEffect(() => {
    shareMenuOpenRef.current = shareMenuOpen;
  }, [shareMenuOpen]);

  // Close the Share menu on any tap/click outside it.
  useEffect(() => {
    if (!shareMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        shareMenuRef.current &&
        !shareMenuRef.current.contains(e.target as Node)
      ) {
        setShareMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [shareMenuOpen]);

  const handleClose = () => {
    setVisible(false);
    setTimeout(onClose, 220);
  };

  useEffect(() => {
    const raf = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Escape closes the Share menu first, the modal only after that.
      if (shareMenuOpenRef.current) {
        setShareMenuOpen(false);
        return;
      }
      handleClose();
    };

    window.addEventListener("keydown", onKey);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-end justify-center transition-opacity duration-200 ease-out sm:items-center sm:p-4 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative flex max-h-[94dvh] w-full min-w-0 flex-col overflow-hidden bg-white text-neutral-950 shadow-2xl transition-all duration-300 ease-out sm:max-h-[88dvh] sm:w-[92vw] sm:max-w-4xl ${
          visible
            ? "translate-y-0 opacity-100 sm:scale-100"
            : "translate-y-full opacity-0 sm:translate-y-4 sm:scale-95"
        }`}
      >
        {/* Close button — always visible above the scroll area */}
        <button
          onClick={handleClose}
          aria-label="Close product details"
          className="absolute right-3 top-3 z-30 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-neutral-300 bg-white text-neutral-950 shadow-sm transition-colors hover:border-neutral-950 hover:bg-neutral-950 hover:text-white sm:right-4 sm:top-4"
        >
          <X className="h-5 w-5" strokeWidth={2.5} />
        </button>

        {/* Scrollable product content */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {/* Mobile drag handle */}
          <div className="flex justify-center bg-white pb-1 pt-2.5 sm:hidden">
            <div className="h-1 w-10 rounded-full bg-neutral-300" />
          </div>

          <div className="flex min-w-0 flex-col sm:flex-row">
            {/* Image — uniform off-white stage, same treatment as cards */}
            <div className="relative aspect-[4/3] shrink-0 overflow-hidden bg-[#f6f6f4] sm:aspect-auto sm:min-h-[460px] sm:w-[46%]">
              {showImage ? (
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                  className={`absolute inset-0 h-full w-full object-contain p-6 sm:p-10 ${
                    !product.inStock ? "grayscale" : ""
                  }`}
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <span className="font-display flex h-20 w-20 items-center justify-center rounded-full border-2 border-neutral-300 text-4xl font-extrabold text-neutral-400">
                    {brandInitial}
                  </span>
                  <span className="max-w-full truncate text-[11px] font-bold uppercase tracking-[0.18em] text-neutral-400">
                    {product.brand || "The Diet Store"}
                  </span>
                </div>
              )}

              {!product.inStock ? (
                <span className="absolute left-0 top-4 bg-neutral-950 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white">
                  Sold out
                </span>
              ) : discount > 0 ? (
                <span className="absolute left-0 top-4 bg-[#c2202f] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white">
                  {discount}% off
                </span>
              ) : null}
            </div>

            {/* Information */}
            <div className="flex min-w-0 flex-col px-5 pb-6 pt-5 sm:w-[54%] sm:px-8 sm:py-8">
              <p className="eyebrow max-w-full truncate pr-12 !text-[11px]">
                {product.brand || "The Diet Store"}
                {product.category ? (
                  <span className="text-neutral-400"> · {product.category}</span>
                ) : null}
              </p>

              <h2 className="font-display mt-2 break-words text-[clamp(1.7rem,7.5vw,2.6rem)] font-extrabold uppercase leading-[1.02] tracking-tight text-neutral-950">
                {product.name}
              </h2>

              {/* Price */}
              <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                {hasPrice ? (
                  <>
                    <span className="text-3xl font-extrabold tracking-tight text-neutral-950">
                      {formatPrice(price)}
                    </span>
                    {hasMrp && (
                      <>
                        <span className="text-base text-neutral-400 line-through">
                          {formatPrice(mrp)}
                        </span>
                        <span className="bg-[#c2202f] px-2 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-white">
                          {discount}% off
                        </span>
                        <span className="w-full text-xs font-semibold text-[#1d7a3a] sm:w-auto">
                          You save {formatPrice(mrp - price)}
                        </span>
                      </>
                    )}
                  </>
                ) : (
                  <span className="text-base font-semibold text-neutral-500">
                    Price on request — ask on WhatsApp
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-neutral-500">
                MRP inclusive of all taxes. GST bill included.
              </p>

              {/* Select flavour — switch flavour without going back */}
              {flavours.length > 1 && (
                <div className="mt-5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-500">
                    {flavours[0]?.sizeOnly ? "Select size" : "Select flavour"}
                    <span className="ml-2 normal-case tracking-normal text-neutral-950">
                      {flavours.find((f) => f.product.id === String(product.id))?.label}
                    </span>
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {flavours.map(({ product: flavour, label }) => {
                      const selected = flavour.id === String(product.id);
                      return (
                        <button
                          key={flavour.id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => {
                            if (selected || !onSelectProduct) return;
                            onSelectProduct(flavour);
                            document
                              .querySelector('[role="dialog"] .overflow-y-auto')
                              ?.scrollTo({ top: 0 });
                          }}
                          className={`min-h-[44px] cursor-pointer border px-3.5 py-2 text-left text-[12px] font-bold uppercase tracking-[0.06em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c2202f] focus-visible:ring-offset-2 ${
                            selected
                              ? "border-neutral-950 bg-neutral-950 text-white shadow-[inset_0_-3px_0_#c2202f]"
                              : flavour.inStock
                                ? "border-neutral-300 bg-white text-neutral-800 hover:border-neutral-950"
                                : "border-neutral-200 bg-[#fafafa] text-neutral-500 hover:border-neutral-400"
                          }`}
                        >
                          {label}
                          {!flavour.inStock && (
                            <span
                              className={`ml-2 text-[9px] font-bold uppercase tracking-[0.12em] ${
                                selected ? "text-white/60" : "text-[#c2202f]"
                              }`}
                            >
                              Sold out
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {shortText && (
                <p className="mt-4 text-[15px] leading-relaxed text-neutral-700">
                  {shortText}
                </p>
              )}

              {entry && entry.points.length > 0 && (
                <ul className="mt-4 space-y-2">
                  {entry.points.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2 text-sm leading-snug text-neutral-700"
                    >
                      <Check
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#c2202f]"
                        strokeWidth={3}
                      />
                      <span className="min-w-0">{point}</span>
                    </li>
                  ))}
                </ul>
              )}

              {/* Facts grid */}
              <div className="mt-5 grid grid-cols-2 gap-px border border-neutral-200 bg-neutral-200">
                {facts.map((fact) => (
                  <div key={fact.label} className="min-w-0 bg-[#fafafa] px-3.5 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-500">
                      {fact.label}
                    </p>
                    <p
                      className={`mt-1 break-words text-sm font-bold ${
                        fact.tone ?? "text-neutral-950"
                      }`}
                    >
                      {fact.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Long description */}
              {longParts.length > 0 && (
                <div className="mt-6">
                  <h3 className="font-display text-lg font-extrabold uppercase tracking-wide text-neutral-950">
                    Product details
                  </h3>
                  <div className="mt-2 space-y-2.5">
                    {longParts.map((part, i) => (
                      <p key={i} className="text-sm leading-relaxed text-neutral-600">
                        {part}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {entry?.usage && (
                <div className="mt-5 border-l-4 border-[#c2202f] bg-[#fdf3f4] px-4 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#c2202f]">
                    How to use
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-neutral-700">
                    {entry.usage}
                  </p>
                </div>
              )}

              <div className="mt-5 flex items-start gap-2.5 text-sm text-neutral-600">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#c2202f]" />
                <p className="leading-relaxed">
                  100% genuine, sealed pack. Check batch, expiry and importer
                  details in store — GST &amp; FSSAI registered store, Jind.
                </p>
              </div>

              <p className="mt-3 text-xs italic leading-relaxed text-neutral-500">
                Note: Product packaging may differ slightly from the photo
                shown.
              </p>

              {Array.isArray(product.tags) && product.tags.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-2">
                  {product.tags.map((tag) => (
                    <span
                      key={tag}
                      className="border border-neutral-300 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-500"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
          {/* You may also like */}
          {related.length > 0 && (
            <div className="border-t border-neutral-200 bg-[#f6f6f4] px-5 py-7 sm:px-8">
              <p className="eyebrow !text-[11px]">Keep exploring</p>
              <h3 className="font-display mt-1.5 text-2xl font-extrabold uppercase leading-none text-neutral-950 sm:text-3xl">
                You may also like
              </h3>
              <div className="no-scrollbar -mx-5 mt-5 flex snap-x gap-3 overflow-x-auto px-5 pb-1 sm:-mx-8 sm:px-8">
                {related.map((item) => (
                  <div key={item.id} className="w-[62vw] max-w-[240px] shrink-0 snap-start sm:w-[220px]">
                    <ProductCard
                      product={{ ...item, price: item.price != null ? String(item.price) : undefined, mrp: item.mrp != null ? String(item.mrp) : undefined }}
                      onSelect={(p) => {
                        if (onSelectProduct) {
                          onSelectProduct(p as unknown as Product);
                          document.querySelector('[role="dialog"] .overflow-y-auto')?.scrollTo({ top: 0 });
                        }
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sticky action footer */}
        <div className="shrink-0 border-t border-neutral-200 bg-white px-4 pb-[max(0.85rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_rgba(0,0,0,0.06)] sm:px-6">
          <PriceAndBuy
            variant="light"
            layout="row"
            showPrice={false}
            product={{ ...product, productId: product.id }}
          />
          <div className="mt-2">
            {/* Single merged Share button — opens a small menu with
                Share (native share sheet) and Copy Link options. */}
            <div ref={shareMenuRef} className="relative w-full">
              {shareMenuOpen && (
                <div
                  role="menu"
                  aria-label="Share options"
                  className="absolute bottom-full left-0 z-30 mb-2 w-full max-w-[calc(100vw-2rem)] sm:w-80 border border-neutral-950 bg-white shadow-[0_16px_40px_rgba(0,0,0,0.22)]"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleShare}
                    className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-neutral-950 hover:text-white"
                  >
                    <Share2 className="h-5 w-5 shrink-0" />
                    <span className="min-w-0">
                      <span className="block text-[12px] font-bold uppercase tracking-[0.12em]">
                        Share
                      </span>
                      <span className="block text-[11px] normal-case tracking-normal opacity-60">
                        Send via WhatsApp, Instagram…
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleCopyLink}
                    className="flex w-full cursor-pointer items-center gap-3 border-t border-neutral-200 px-4 py-3 text-left transition-colors hover:bg-neutral-950 hover:text-white"
                  >
                    <Link2 className="h-5 w-5 shrink-0" />
                    <span className="min-w-0">
                      <span className="block text-[12px] font-bold uppercase tracking-[0.12em]">
                        Copy URL
                      </span>
                      <span className="block text-[11px] normal-case tracking-normal opacity-60">
                        Paste the product link anywhere
                      </span>
                    </span>
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => setShareMenuOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={shareMenuOpen}
                aria-label="Share this product or copy its link"
                title="Share this product or copy its link"
                className={`flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 border px-2 text-[11px] font-bold uppercase tracking-[0.12em] transition-colors ${
                  linkCopied
                    ? "border-[#1d7a3a] bg-[#1d7a3a] text-white"
                    : shareMenuOpen
                      ? "border-neutral-950 bg-neutral-950 text-white"
                      : "border-neutral-950 text-neutral-950 hover:bg-neutral-950 hover:text-white"
                }`}
              >
                {linkCopied ? (
                  <Check className="h-4 w-4 shrink-0" strokeWidth={3} />
                ) : (
                  <Share2 className="h-4 w-4 shrink-0" />
                )}
                {linkCopied ? "Copied!" : "Share"}
                {!linkCopied && (
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform ${
                      shareMenuOpen ? "rotate-180" : ""
                    }`}
                  />
                )}
              </button>
            </div>
          </div>
          <p
            aria-live="polite"
            className={`mt-2 text-center text-[11px] ${
              linkCopied ? "font-semibold text-[#1d7a3a]" : "text-neutral-500"
            }`}
          >
            {linkCopied
              ? "Product link copied — paste it anywhere."
              : "Tap Share to share this product or copy its link."}
          </p>
        </div>
      </div>
    </div>
  );
}
