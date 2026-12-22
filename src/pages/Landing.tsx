import { motion, AnimatePresence } from "framer-motion";
import HomepageCoupons from "@/components/HomepageCoupans";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  BadgeCheck,
  Check,
  MessageCircle,
  PackageCheck,
  QrCode,
  ReceiptText,
} from "lucide-react";
import { useNavigate } from "react-router";
import { useRef, useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase"; // adjust path to wherever your client lives
import ProductDetail from "@/components/ProductDetail";
import ProductCard from "@/components/ProductCard";
import { FreeGiftBanner, OfferPopup } from "@/components/FreeGiftOffer";

const fadeUp = {
  hidden: { opacity: 0, y: 40 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.12, duration: 0.7, ease: "easeOut" as const },
  }),
};


const BASE = import.meta.env.BASE_URL || "/";

const heroSlides = [
  { image: `${BASE}hero-1.webp` },
  { image: `${BASE}hero-2.webp` },
  { image: `${BASE}hero-3.webp` },
  { image: `${BASE}hero-4.webp` },
  { image: `${BASE}hero-5.webp` }
];


// Matches the actual Supabase "products" table columns (camelCase) — same
// shape used by ProductDetail.tsx. Supabase uses "id" (uuid) as the primary key.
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
  featured?: boolean;
  stockQuantity?: number;
  price?: string;
  mrp?: string;
  longDescription?: string;
  shortDescription?: string;
  weight?: string;
  servings?: string;
  expiryDate: string | null;
};

// Raw row shape of the Supabase "keep_products" table.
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

const cleanDisplayText = (value: string | null | undefined) =>
  (value ?? "").replace(/_x000d_/gi, " ").replace(/\s+/g, " ").trim();

function toProduct(row: KeepProductRow): Product {
  // Same availability rule as the catalogue (Dashboard.tsx): the admin
  // in_stock flag AND a positive stock_quantity are both required.
  // Previously Landing trusted in_stock alone (defaulting null to true),
  // so quantity-0 featured items could still look buyable here.
  const stockQuantity = Math.max(
    0,
    Math.floor(Number(row.stock_quantity ?? 0) || 0),
  );
  return {
    id: row.productID,
    name: cleanDisplayText(row.productName),
    brand: cleanDisplayText(row.brandName),
    category: cleanDisplayText(row.categoryName),
    description: row.description ?? row.shortDescription ?? "",
    longDescription: row.longDescription ?? "",
    shortDescription: row.shortDescription ?? "",
    sku: row.sku ?? "",
    inStock: row.in_stock === true && stockQuantity > 0,
    imageUrl: row.all_images_url?.match(/https?:\/\/[^\s,|;"'[\]]+/)?.[0],
    tags: [],
    stockQuantity,
    featured: row.featured ?? false,
    price: row["100475-The Diet Store-Price"] ?? undefined,
    mrp: row["100475-The Diet Store-MRP"] ?? undefined,
    weight: row.weight ?? undefined,
servings: row.servings ?? undefined,
expiryDate: row.expiry_date ?? null,
  };
}

const WHATSAPP =
  "https://wa.me/918295158184?text=Hi%20The%20Diet%20Store%20Jind%2C%20please%20share%20the%20price%20list.";

const goalTiles = [
  { label: "Build Muscle", sub: "Whey & isolate protein", category: "Protein", image: `${BASE}hero-2.webp` },
  { label: "Train Harder", sub: "Pre-workout range", category: "Pre-Workout", image: `${BASE}hero-3.webp` },
  { label: "Get Stronger", sub: "Creatine essentials", category: "Creatine", image: `${BASE}hero-4.webp` },
  { label: "Gain Size", sub: "Mass gainers", category: "Mass Gainer", image: `${BASE}other1.jpg` },
  { label: "Recover Faster", sub: "Amino acids & recovery", category: "Amino Acids", image: `${BASE}hero-5.webp` },
  { label: "Stay Well", sub: "Vitamins & daily health", category: "Multivitamin", image: `${BASE}other2.jpg` },
];


const stockedBrands = [
  "Panda", "Ghost", "Transparent Labs", "Unmatched", "Applied Nutrition",
  "Axe & Sledge", "Alpha Lion", "Barebells", "Quest", "Grenade",
  "Batch 27", "CBum Raw", "Dymatize", "Naka", "Elev8",
];

const budgetBands = [
  { label: "Under ₹1,000", value: "under-1000" },
  { label: "₹1,000 – ₹2,500", value: "1000-2500" },
  { label: "₹2,500 – ₹5,000", value: "2500-5000" },
  { label: "₹5,000+", value: "5000-plus" },
];

const authenticityChecks = [
  { icon: PackageCheck, title: "Sealed pack, always", text: "Factory seal intact on every tub, jar and box we hand over." },
  { icon: ReceiptText, title: "Batch & importer check", text: "Batch number, expiry and importer details checked before it reaches the shelf." },
  { icon: QrCode, title: "Scratch / QR verification", text: "Where the brand provides a scratch code or QR, verify it in store before you pay." },
  { icon: BadgeCheck, title: "GST & FSSAI registered store", text: "A registered Jind store with two retail locations — proper bill, complete trust." },
  { icon: MessageCircle, title: "Straight answers on WhatsApp", text: "Send a photo to confirm the product, batch or price — we will reply on WhatsApp." },
];

const pillars = [
  {
    icon: ShieldCheck,
    title: "Genuine, sealed, traceable",
    text: "Imported stock with seal, batch and importer details you can check before you pay. No grey shortcuts, no look-alike tubs.",
  },
  {
    icon: BadgeCheck,
    title: "A registered Jind store",
    text: "GST and FSSAI registered, with two retail locations in Jind, Haryana. Walk in, compare, and ask us anything.",
  },
  {
    icon: MessageCircle,
    title: "Guidance on WhatsApp",
    text: "Not sure between whey, isolate or a gainer? Message us your goal and budget — we will point you to the right shelf.",
  },
];

export default function Landing() {
  const navigate = useNavigate();
  const [allProducts, setAllProducts] = useState<Product[] | undefined>(undefined);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const carouselRef = useRef<HTMLDivElement>(null);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);

  useEffect(() => {
    let isMounted = true;
    async function fetchFeatured() {
      const { data, error } = await supabase
        .from("keep_products")
        .select("*")
        .eq("featured", true)
        .eq("in_stock", true)
        .gt("stock_quantity", 0)
        .order("productName", { ascending: true });
      if (error) {
        console.error("Error fetching featured products:", error);
        if (isMounted) setAllProducts([]);
        return;
      }
      if (isMounted)
        setAllProducts((data ?? []).map(toProduct).filter((p) => p.inStock));
    }
    fetchFeatured();
    return () => { isMounted = false; };
  }, []);

  const featuredFromDB = allProducts ?? [];

  const scrollCarousel = (dir: "left" | "right") => {
    carouselRef.current?.scrollBy({
      left: dir === "left" ? -carouselRef.current.offsetWidth * 0.75 : carouselRef.current.offsetWidth * 0.75,
      behavior: "smooth",
    });
  };

  const nextSlide = useCallback(() => setCurrentSlide((p) => (p + 1) % heroSlides.length), []);
  const prevSlide = useCallback(() => setCurrentSlide((p) => (p - 1 + heroSlides.length) % heroSlides.length), []);

  useEffect(() => {
    if (!isAutoPlaying) return;
    const interval = setInterval(nextSlide, 5000);
    return () => clearInterval(interval);
  }, [isAutoPlaying, nextSlide]);

  return (
    <div className="w-full max-w-full bg-black text-white" style={{ overflowX: "hidden" }}>
      {selectedProduct && (
        <ProductDetail product={selectedProduct} onClose={() => setSelectedProduct(null)} />
      )}

      {/* ── Hero ── */}
      <section className="relative -mt-[104px] flex min-h-[92svh] w-full items-end overflow-hidden lg:-mt-[112px]">
        <AnimatePresence mode="wait">
          <motion.img
            key={currentSlide}
            src={heroSlides[currentSlide].image}
            alt="The Diet Store Jind — genuine imported supplements"
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7 }}
            className="absolute inset-0 h-full w-full object-cover"
            style={{ objectPosition: "center 20%" }}
          />
        </AnimatePresence>
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-black/25" />
        <div className="relative z-10 mx-auto w-full max-w-[1440px] px-4 pb-14 pt-40 sm:px-6 sm:pb-20 lg:px-10">
          <motion.div initial="hidden" animate="visible" variants={fadeUp} custom={0}>
            <p className="eyebrow max-w-full !tracking-[0.18em] sm:!tracking-[0.28em]">The Diet Store · Jind, Haryana</p>
            <h1 className="font-display mt-3 max-w-full text-[clamp(2.1rem,9.6vw,3.4rem)] font-extrabold uppercase leading-[0.95] tracking-tight [overflow-wrap:break-word] sm:max-w-3xl sm:text-7xl lg:text-8xl">
              Stay away from fake.
              <br />
              Stay close to <span className="text-[#c2202f]">real performance.</span>
            </h1>
            <p className="mt-4 max-w-md text-base text-white/85 sm:text-lg">
              100% genuine imported supplements — sealed, traceable and priced
              honestly, now in Jind.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button
                onClick={() => navigate("/catalogue")}
                className="btn-store w-full px-5 py-4 text-white bg-[#c2202f] hover:bg-[#a81b29] min-[480px]:w-auto sm:px-8"
              >
                Shop the catalogue <ArrowRight className="h-4 w-4" />
              </button>
              <a
                href={WHATSAPP}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-store w-full border border-white/50 bg-black/40 px-5 py-4 text-white backdrop-blur-sm hover:border-white hover:bg-white hover:text-black min-[480px]:w-auto sm:px-8"
              >
                <MessageCircle className="h-4 w-4" /> WhatsApp price list
              </a>
            </div>
          </motion.div>
          <div className="mt-12 flex items-center justify-between">
            <div className="flex gap-2">
              {heroSlides.map((_, i) => (
                <button
                  key={i}
                  aria-label={`Hero slide ${i + 1}`}
                  onClick={() => { setCurrentSlide(i); setIsAutoPlaying(false); }}
                  className={`h-1 transition-all duration-500 ${i === currentSlide ? "w-10 bg-[#c2202f]" : "w-5 bg-white/35 hover:bg-white/60"}`}
                />
              ))}
            </div>
            <div className="hidden gap-2 sm:flex">
              <button aria-label="Previous slide" onClick={() => { prevSlide(); setIsAutoPlaying(false); }} className="flex h-11 w-11 items-center justify-center border border-white/30 bg-black/40 backdrop-blur-sm transition-colors hover:border-[#c2202f] hover:bg-[#c2202f]">
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button aria-label="Next slide" onClick={() => { nextSlide(); setIsAutoPlaying(false); }} className="flex h-11 w-11 items-center justify-center border border-white/30 bg-black/40 backdrop-blur-sm transition-colors hover:border-[#c2202f] hover:bg-[#c2202f]">
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      <OfferPopup />
      <FreeGiftBanner />

      {/* ── Shop by goal ── */}
      <section className="bg-black py-14 sm:py-20">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
          <div className="mb-8 flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Start with your goal</p>
              <h2 className="font-display mt-2 text-4xl font-extrabold uppercase leading-none sm:text-5xl">
                Shop by goal
              </h2>
            </div>
            <button onClick={() => navigate("/catalogue")} className="btn-store hidden shrink-0 text-white hover:text-[#c2202f] sm:inline-flex">
              View all <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:gap-4 sm:px-6 lg:px-10">
          {goalTiles.map((tile) => (
            <button
              key={tile.label}
              onClick={() => navigate(`/catalogue?category=${encodeURIComponent(tile.category)}`)}
              className="group relative aspect-[3/4] w-[72vw] max-w-[300px] shrink-0 snap-start overflow-hidden text-left sm:w-[280px]"
            >
              <img src={tile.image} alt={tile.label} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-5">
                <div>
                  <p className="eyebrow !text-[10px]">{tile.sub}</p>
                  <h3 className="font-display mt-1 text-3xl font-extrabold uppercase leading-none text-white">
                    {tile.label}
                  </h3>
                </div>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-[#c2202f] text-white transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1">
                  <ArrowUpRight className="h-5 w-5" />
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      <HomepageCoupons />

      {/* ── Hot Selling (white) ── */}
      <section id="featured" className="bg-white py-14 text-neutral-950 sm:py-20">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
          <div className="mb-8 flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Most loved at the store</p>
              <h2 className="font-display mt-2 text-4xl font-extrabold uppercase leading-none sm:text-5xl">
                Hot selling
              </h2>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button onClick={() => navigate("/catalogue")} className="btn-store mr-1 hidden text-neutral-950 hover:text-[#c2202f] sm:inline-flex">
                View all <ArrowRight className="h-4 w-4" />
              </button>
              <button aria-label="Scroll products left" onClick={() => scrollCarousel("left")} className="hidden h-11 w-11 items-center justify-center border border-neutral-300 transition-colors hover:border-neutral-950 sm:flex">
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button aria-label="Scroll products right" onClick={() => scrollCarousel("right")} className="hidden h-11 w-11 items-center justify-center border border-neutral-300 transition-colors hover:border-neutral-950 sm:flex">
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>

          {allProducts === undefined ? (
            <p className="py-16 text-center text-neutral-500">Loading products from catalogue…</p>
          ) : featuredFromDB.length === 0 ? (
            <p className="py-16 text-center text-neutral-500">Hot selling products are being restocked — browse the full catalogue meanwhile.</p>
          ) : (
            <div
              ref={carouselRef}
              className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:gap-4 sm:px-6 lg:-mx-10 lg:px-10"
            >
              {featuredFromDB.slice(0, 12).map((product) => (
                <div key={product.id} className="w-[72vw] max-w-[300px] shrink-0 snap-start sm:w-[280px]">
                  <ProductCard product={product} onSelect={(p) => setSelectedProduct(p as Product)} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>


      {/* ── Brands we stock ── */}
      <section className="border-t border-neutral-200 bg-[#f6f6f4] py-14 text-neutral-950 sm:py-20">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
          <p className="eyebrow">International brands, now in Jind</p>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-display max-w-full text-4xl font-extrabold uppercase leading-none sm:text-5xl">
              Brands we stock
            </h2>
            <button onClick={() => navigate("/catalogue")} className="btn-store shrink-0 text-neutral-950 hover:text-[#c2202f]">
              View all <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-9 grid grid-cols-2 gap-2.5 min-[480px]:grid-cols-3 sm:gap-3 lg:grid-cols-5">
            {stockedBrands.map((brand) => (
              <button
                key={brand}
                onClick={() => navigate(`/catalogue?search=${encodeURIComponent(brand)}`)}
                className="font-display flex min-h-[64px] items-center justify-center border border-neutral-200 bg-white px-3 py-4 text-center text-lg font-bold uppercase leading-tight tracking-wide transition-colors hover:border-[#c2202f] hover:text-[#c2202f] sm:text-xl"
              >
                {brand}
              </button>
            ))}
          </div>

          {/* Shop by budget */}
          <div className="mt-12">
            <p className="eyebrow">Find your fit</p>
            <h3 className="font-display mt-2 text-3xl font-extrabold uppercase leading-none sm:text-4xl">
              Shop by budget
            </h3>
            <div className="no-scrollbar -mx-4 mt-6 flex gap-2.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
              {budgetBands.map((band) => (
                <button
                  key={band.value}
                  onClick={() => navigate(`/catalogue?budget=${band.value}`)}
                  className="shrink-0 rounded-full border border-neutral-950 bg-neutral-950 px-5 py-3 text-[13px] font-bold uppercase tracking-[0.1em] text-white transition-colors hover:border-[#c2202f] hover:bg-[#c2202f]"
                >
                  {band.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Trust pillars (white) ── */}
      <section id="features" className="border-t border-neutral-200 bg-white py-14 text-neutral-950 sm:py-20">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
          <p className="eyebrow">Why The Diet Store Jind</p>
          <h2 className="font-display mt-2 max-w-2xl text-4xl font-extrabold uppercase leading-none sm:text-5xl">
            Authenticity is the whole point
          </h2>
          <div className="mt-12 grid gap-10 sm:grid-cols-3 sm:gap-8">
            {pillars.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div key={pillar.title}>
                  <Icon className="h-9 w-9 text-[#c2202f]" strokeWidth={1.5} />
                  <h3 className="font-display mt-4 text-2xl font-bold uppercase leading-tight">{pillar.title}</h3>
                  <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-neutral-600">{pillar.text}</p>
                </div>
              );
            })}
          </div>

          {/* Authenticity checklist */}
          <div className="mt-14 bg-neutral-950 p-5 text-white sm:p-8 lg:p-10">
            <p className="eyebrow">How to spot the genuine</p>
            <h3 className="font-display mt-2 max-w-full text-3xl font-extrabold uppercase leading-none sm:text-4xl">
              Every product, checked
            </h3>
            <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {authenticityChecks.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.title} className="flex gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#c2202f]/60">
                      <Icon className="h-5 w-5 text-[#e04455]" strokeWidth={1.8} />
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-start gap-1.5 font-bold leading-snug">
                        {item.title}
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#c2202f]" strokeWidth={3} />
                      </span>
                      <span className="mt-1 block text-sm leading-relaxed text-white/70">{item.text}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      {/* ── Store story (black) ── */}
      <section className="bg-black">
        <div className="mx-auto grid max-w-[1440px] lg:grid-cols-2">
          <div className="relative min-h-[320px] overflow-hidden lg:min-h-[560px]">
            <img src={`${BASE}other4.jpg`} alt="Inside The Diet Store Jind" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-r from-transparent to-black/30" />
          </div>
          <div className="flex flex-col justify-center px-4 py-14 sm:px-6 lg:px-14 lg:py-20">
            <p className="eyebrow">Our store</p>
            <h2 className="font-display mt-2 text-4xl font-extrabold uppercase leading-[0.95] sm:text-5xl">
              Jind&apos;s own
              <br />
              supplement store
            </h2>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-white/75">
              The Diet Store Jind brings premium international nutrition brands
              to Haryana — 500+ products across protein, pre-workout, creatine,
              vitamins and everyday health. Every tub on our shelf is there
              because we would sell it to our own family: genuine, sealed and
              traceable.
            </p>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-white/75">
              Visit us near Dalamwala Hotel, Rajwaha Road, Jind — or order from
              the catalogue and confirm availability on WhatsApp.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button onClick={() => navigate("/catalogue")} className="btn-store bg-[#c2202f] px-8 py-4 text-white hover:bg-[#a81b29]">
                Browse 500+ products <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ── Build your stack banner ── */}
      <section className="border-t border-[#2b2a27] bg-[#0a0a0a] py-14 sm:py-20">
        <div className="mx-auto max-w-[1440px] px-4 text-center sm:px-6 lg:px-10">
          <p className="eyebrow">Build your stack</p>
          <h2 className="font-display mx-auto mt-2 max-w-3xl text-4xl font-extrabold uppercase leading-[0.95] sm:text-6xl">
            Tell us your goal.
            <br />
            We will build the stack.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-white/70">
            Muscle, strength, fat loss or everyday health — send us your goal
            and budget on WhatsApp and get a straight, honest recommendation
            with today's price list.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="btn-store bg-[#c2202f] px-8 py-4 text-white hover:bg-[#a81b29]">
              <MessageCircle className="h-4 w-4" /> WhatsApp price list
            </a>
            <button onClick={() => navigate("/catalogue")} className="btn-store border border-white/40 px-8 py-4 text-white hover:border-white hover:bg-white hover:text-black">
              View catalogue
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
