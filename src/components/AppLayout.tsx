import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  ChevronDown,
  Menu,
  MessageCircle,
  Package,
  Phone,
  Search,
  ShoppingCart,
  Store,
  User,
  X,
} from "lucide-react";
import { useRef, useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router";
import { supabase } from "@/lib/supabase";
import { useCart } from "@/context/CartContext";


const BASE = import.meta.env.BASE_URL || "/";

const navCategories = [
  "Stacks",
  "Protein",
  "Pre-Workout",
  "Creatine",
  "Muscle Building",
  "Hydration",
  "Post-Workout",
  "Immunity & Wellness",
  "Weight Management",
  "Digestion & Gut Health",
  "Longevity",
  "Recovery",
  "Amino Acids",
  "Travel Pack",
];

type SuggestionProduct = {
  id: string;
  name: string;
  brand: string;
  category: string;
  imageUrl?: string;
  inStock: boolean;
};

export function AppLayout({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();

  // Cart
  const { itemCount } = useCart();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Search suggestions are fetched lazily the first time search is opened,
  // instead of loading every product on every page view.
  const [allProducts, setAllProducts] = useState<
    SuggestionProduct[] | undefined
  >(undefined);

  useEffect(() => {
    if (!searchOpen || allProducts !== undefined) return;
    supabase
      .from("keep_products")
      .select("productID, productName, brandName, categoryName, all_images_url, in_stock, stock_quantity")
      .then(({ data, error }) => {
        if (error) {
          console.error("Failed to fetch products:", error.message);
          setAllProducts([]);
          return;
        }

        setAllProducts(
          (data ?? []).map((row) => ({
            id: String(row.productID),
            name: (row.productName ?? "").replace(/_x000d_/gi, " ").replace(/\s+/g, " ").trim(),
            brand: (row.brandName ?? "").replace(/_x000d_/gi, " ").replace(/\s+/g, " ").trim(),
            category: row.categoryName ?? "",
            imageUrl: row.all_images_url?.match(
              /https?:\/\/[^\s,|;"'[\]]+/,
            )?.[0],
            // Same availability rule as the catalogue: flag + quantity.
            inStock:
              row.in_stock === true &&
              Math.floor(Number(row.stock_quantity ?? 0) || 0) > 0,
          })),
        );
      });
  }, [searchOpen, allProducts]);

  // Customer auth state for header Login / My Account button
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setIsLoggedIn(Boolean(data.session?.user));
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsLoggedIn(Boolean(session?.user));
    });
    return () => subscription.unsubscribe();
  }, []);

  // Search
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [drawerOpen]);

  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [searchOpen]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        !searchOpen &&
        !(e.target instanceof HTMLInputElement)
      ) {
        e.preventDefault();
        setSearchOpen(true);
      }

      if (e.key === "Escape" && searchOpen) {
        setSearchOpen(false);
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [searchOpen]);

  const searchSuggestions = (allProducts ?? [])
    .filter((p) => {
      if (!searchQuery.trim()) return false;

      const q = searchQuery.toLowerCase();

      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    })
    // In-stock suggestions first; out-of-stock ones below them.
    .sort((a, b) => Number(b.inStock) - Number(a.inStock))
    .slice(0, 6);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();

    if (searchQuery.trim()) {
      navigate(`/catalogue?search=${encodeURIComponent(searchQuery.trim())}`);
      setSearchOpen(false);
      setSearchQuery("");
    }
  };

  const selectSuggestion = (product: SuggestionProduct) => {
    navigate(`/catalogue?search=${encodeURIComponent(product.name)}`);
    setSearchOpen(false);
    setSearchQuery("");
  };

  // Supplements dropdown
  const [supplementsOpen, setSupplementsOpen] = useState(false);
  const dropdownTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleDropdownEnter = () => {
    if (dropdownTimer.current) clearTimeout(dropdownTimer.current);
    setSupplementsOpen(true);
  };

  const handleDropdownLeave = () => {
    dropdownTimer.current = setTimeout(
      () => setSupplementsOpen(false),
      200,
    );
  };

  // Admin gets a clean full-screen panel: no store header/footer
  // overlaying the login form or the dashboard.
  if (
    location.pathname.startsWith("/admin") ||
    location.pathname === "/auth"
  ) {
    return <>{children}</>;
  }

  return (
    <div className="w-full max-w-full overflow-x-hidden">
      {/* Search Overlay */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-start justify-center bg-black/80 pt-32 backdrop-blur-sm"
            onClick={() => setSearchOpen(false)}
          >
            <motion.form
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSearch}
              className="mx-6 w-full max-w-xl"
            >
              <div className="relative">
                <Search className="absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#999999]" />

                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search products, brands, categories..."
                  className="h-16 w-full border border-[#2b2a27] bg-[#111111] pl-14 pr-20 text-lg text-white placeholder:text-[#999999] focus:border-[#c2202f]/40 focus:outline-none"
                />

                <button
                  type="submit"
                  className="absolute right-3 top-1/2 h-10 -translate-y-1/2 cursor-pointer bg-[#c2202f] px-5 text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#de3746]"
                >
                  Search
                </button>
              </div>

              {searchQuery.trim() && searchSuggestions.length > 0 && (
                <div className="mt-2 max-h-[300px] w-full overflow-y-auto border border-[#2b2a27] bg-[#111111]">
                  {searchSuggestions.map((product) => (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => selectSuggestion(product)}
                      className="flex w-full cursor-pointer items-center gap-3 border-b border-[#2b2a27] px-5 py-3 text-left transition-colors last:border-0 hover:bg-white/5"
                    >
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt=""
                          className="h-10 w-10 flex-shrink-0 object-contain"
                        />
                      ) : (
                        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center bg-[#2b2a27]">
                          <Package className="h-4 w-4 text-[#999999]/30" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-white">
                          {product.name}
                        </p>
                        <p className="text-xs text-[#999999]">
                          {product.brand}
                        </p>
                      </div>

                      <Package className="h-4 w-4 flex-shrink-0 text-[#999999]/30" />
                    </button>
                  ))}
                </div>
              )}

              {searchQuery.trim() && searchSuggestions.length === 0 && (
                <p className="mt-2 text-center text-xs text-[#999999]">
                  No products found for "{searchQuery}"
                </p>
              )}

              {!searchQuery.trim() && (
                <p className="mt-3 text-center text-xs text-[#999999]">
                  Press{" "}
                  <kbd className="border border-[#2b2a27] bg-[#111111] px-1.5 py-0.5 text-[#999999]">
                    ESC
                  </kbd>{" "}
                  to close
                </p>
              )}
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Announcement bar + header */}
      <div className="fixed inset-x-0 top-0 z-50">
        <div className="overflow-hidden bg-[#c2202f] px-2 py-2 text-center text-[9px] font-bold uppercase tracking-[0.08em] text-white min-[400px]:text-[10px] sm:text-[11px] sm:tracking-[0.18em]">
          <span className="whitespace-nowrap sm:hidden">100% Genuine Supplements · Pan India Delivery</span>
          <span className="hidden whitespace-nowrap sm:inline">100% Genuine Supplements · Pan India Delivery · GST &amp; FSSAI Registered</span>
        </div>
        <div
          className={`transition-all duration-300 ${
            scrolled ? "px-3 pt-2 sm:px-5" : "px-0 pt-0"
          }`}
        >
          <nav
            className={`mx-auto max-w-[1440px] transition-all duration-300 ${
              scrolled
                ? "rounded-full bg-white text-neutral-950 shadow-[0_10px_40px_rgba(0,0,0,0.35)]"
                : "bg-gradient-to-b from-black/85 to-black/40 text-white backdrop-blur-md"
            }`}
          >
            <div className="grid h-16 min-w-0 grid-cols-[1fr_auto_1fr] items-center px-2 min-[400px]:px-3 sm:px-5 lg:h-[72px] lg:px-8">
              {/* Left: drawer (mobile) / shop links (desktop) */}
              <div className="flex items-center gap-1 lg:gap-7">
                <button
                  onClick={() => setDrawerOpen(true)}
                  aria-label="Open menu"
                  className="flex h-11 w-11 items-center justify-center transition-colors hover:text-[#c2202f] lg:hidden"
                >
                  <Menu className="h-6 w-6" />
                </button>
                <div
                  className="relative hidden lg:block"
                  onMouseEnter={handleDropdownEnter}
                  onMouseLeave={handleDropdownLeave}
                >
                  <button className="flex cursor-pointer items-center gap-1.5 py-5 text-[13px] font-bold uppercase tracking-[0.16em] transition-colors hover:text-[#c2202f]">
                    Shop
                    <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${supplementsOpen ? "rotate-180" : ""}`} />
                  </button>
                  <AnimatePresence>
                    {supplementsOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 8 }}
                        transition={{ duration: 0.2 }}
                        className="absolute left-0 top-full z-50 w-72 border border-neutral-200 bg-white py-3 text-neutral-950 shadow-[0_24px_60px_rgba(0,0,0,0.25)]"
                        onMouseEnter={handleDropdownEnter}
                        onMouseLeave={handleDropdownLeave}
                      >
                        <button
                          onClick={() => { navigate("/catalogue"); setSupplementsOpen(false); }}
                          className="eyebrow block w-full px-6 py-2 text-left hover:text-neutral-950"
                        >
                          Browse all
                        </button>
                        {navCategories.map((cat) => (
                          <button
                            key={cat}
                            onClick={() => { setSupplementsOpen(false); navigate(`/catalogue?category=${encodeURIComponent(cat)}`); }}
                            className="group/item flex w-full cursor-pointer items-center justify-between px-6 py-2.5 text-left text-[15px] text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-950"
                          >
                            <span>{cat}</span>
                            <ArrowRight className="h-3.5 w-3.5 -translate-x-2 opacity-0 transition-all duration-200 group-hover/item:translate-x-0 group-hover/item:opacity-100" />
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                <button
                  onClick={() => navigate("/catalogue")}
                  className={`hidden cursor-pointer py-5 text-[13px] font-bold uppercase tracking-[0.16em] transition-colors hover:text-[#c2202f] lg:block ${
                    location.pathname === "/catalogue" ? "text-[#c2202f]" : ""
                  }`}
                >
                  Catalogue
                </button>
                <a
                  href="/#featured"
                  onClick={(e) => { e.preventDefault(); navigate("/"); setTimeout(() => document.getElementById("featured")?.scrollIntoView({ behavior: "smooth" }), 80); }}
                  className="hidden py-5 text-[13px] font-bold uppercase tracking-[0.16em] transition-colors hover:text-[#c2202f] lg:block"
                >
                  Hot selling
                </a>
              </div>

              {/* Centre logo */}
              <button onClick={() => navigate("/")} aria-label="The Diet Store Jind — home" className="flex min-w-0 cursor-pointer items-center justify-center gap-2.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-black ring-1 ring-white/20 lg:h-12 lg:w-12">
                  <img
                    id="site-logo"
                    src={`${BASE}logoo.png`}
                    alt="The Diet Store Jind"
                    className="h-full w-full scale-[1.35] object-cover"
                  />
                </span>
                <span className="font-display hidden whitespace-nowrap text-left text-[19px] font-extrabold uppercase leading-none tracking-wide min-[480px]:block lg:text-[22px]">
                  The Diet Store
                  <span className="mt-1 block text-[11px] font-bold leading-none tracking-[0.34em] text-[#c2202f]">Jind</span>
                </span>
              </button>

              {/* Right: search + cart */}
              <div className="flex items-center justify-end gap-1 lg:gap-3">
                <button
                  onClick={() => setSearchOpen(true)}
                  aria-label="Search products"
                  className="flex h-11 w-11 cursor-pointer items-center justify-center transition-colors hover:text-[#c2202f]"
                >
                  <Search className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/cart")}
                  aria-label={`Shopping cart, ${itemCount} items`}
                  className="relative flex h-11 w-11 cursor-pointer items-center justify-center transition-colors hover:text-[#c2202f]"
                >
                  <ShoppingCart className="h-5 w-5" />
                  {itemCount > 0 && (
                    <span className="absolute right-0.5 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#c2202f] px-1 text-[10px] font-bold text-white">
                      {itemCount > 99 ? "99+" : itemCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/account")}
                  aria-label={isLoggedIn ? "My Account" : "Login"}
                  className={`ml-1 inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[11px] font-bold uppercase tracking-[0.12em] transition-colors sm:px-4 sm:text-xs lg:ml-2 ${
                    location.pathname === "/account"
                      ? "border-[#c2202f] bg-[#c2202f] text-white"
                      : scrolled
                        ? "border-neutral-300 bg-white text-neutral-950 hover:border-[#c2202f] hover:text-[#c2202f]"
                        : "border-white/40 bg-white/10 text-white backdrop-blur-md hover:border-[#c2202f] hover:bg-[#c2202f]"
                  }`}
                >
                  <User className="h-4 w-4" />
                  {isLoggedIn ? "My Account" : "Login"}
                </button>
              </div>
            </div>
          </nav>
        </div>
      </div>

      {/* Mobile drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-sm lg:hidden"
              onClick={() => setDrawerOpen(false)}
            />
            <motion.aside
              initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }}
              transition={{ type: "tween", duration: 0.28, ease: "easeOut" }}
              className="fixed inset-y-0 left-0 z-[95] flex w-[84vw] max-w-sm flex-col bg-black text-white lg:hidden"
            >
              <div className="flex items-center justify-between border-b border-[#2b2a27] px-5 py-4">
                <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-black ring-1 ring-white/20"><img src={`${BASE}logoo.png`} alt="The Diet Store Jind" className="h-full w-full scale-[1.35] object-cover" /></span>
                <button onClick={() => setDrawerOpen(false)} aria-label="Close menu" className="flex h-11 w-11 items-center justify-center hover:text-[#c2202f]">
                  <X className="h-6 w-6" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-5 py-5">
                <p className="eyebrow">Menu</p>
                <div className="mt-3 space-y-1">
                  {[
                    { label: "Home", path: "/" },
                    { label: "Catalogue", path: "/catalogue" },
                    { label: "Cart", path: "/cart" },
                    { label: "My Account", path: "/account" },
                  ].map((link) => (
                    <button
                      key={link.path}
                      onClick={() => { setDrawerOpen(false); navigate(link.path); }}
                      className={`font-display block w-full py-2 text-left text-3xl font-bold uppercase leading-none transition-colors hover:text-[#c2202f] ${location.pathname === link.path ? "text-[#c2202f]" : "text-white"}`}
                    >
                      {link.label}
                    </button>
                  ))}
                </div>
                <p className="eyebrow mt-8">Help &amp; Policies</p>
                <div className="mt-3 grid grid-cols-1">
                  {[
                    { label: "Terms & Conditions", path: "/terms" },
                    { label: "Shipping & Delivery", path: "/shipping-policy" },
                    { label: "Returns & Refunds", path: "/refund-policy" },
                    { label: "Privacy Policy", path: "/privacy-policy" },
                  ].map((link) => (
                    <button
                      key={link.path}
                      onClick={() => { setDrawerOpen(false); navigate(link.path); }}
                      className={`flex items-center justify-between border-b border-[#2b2a27]/70 py-3 text-left text-[15px] transition-colors hover:text-white ${location.pathname === link.path ? "text-[#c2202f]" : "text-white/80"}`}
                    >
                      {link.label}
                      <ArrowRight className="h-4 w-4 text-[#c2202f]" />
                    </button>
                  ))}
                </div>
                <p className="eyebrow mt-8">Shop by category</p>
                <div className="mt-3 grid grid-cols-1">
                  {navCategories.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => { setDrawerOpen(false); navigate(`/catalogue?category=${encodeURIComponent(cat)}`); }}
                      className="flex items-center justify-between border-b border-[#2b2a27]/70 py-3 text-left text-[15px] text-white/80 transition-colors hover:text-white"
                    >
                      {cat}
                      <ArrowRight className="h-4 w-4 text-[#c2202f]" />
                    </button>
                  ))}
                </div>
              </div>
              <div className="border-t border-[#2b2a27] p-5">
                <p className="mt-3 text-center text-xs uppercase tracking-wider text-white/50">
                  Near Dalamwala Hotel, Rajwaha Road, Jind
                </p>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Page content */}
      <div className="pt-[104px] lg:pt-[112px]">{children}</div>
      {/* Footer */}
      <footer className="border-t border-[#2b2a27] bg-black">
        <div className="mx-auto max-w-[1440px] px-6 py-12 lg:px-10 lg:py-20">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {/* Brand */}
            <div className="lg:col-span-1">
              <button
                onClick={() => navigate("/")}
                className="mb-5 cursor-pointer"
              >
                <span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-black ring-1 ring-white/20">
                  <img src={`${BASE}logoo.png`} alt="The Diet Store Jind" className="h-full w-full scale-[1.35] object-cover" />
                </span>
              </button>

              <p className="font-display mb-2 text-xl font-bold uppercase tracking-wide text-white">
                The Diet Store Jind
              </p>
              <p className="max-w-xs font-['Barlow'] text-[15px] leading-relaxed text-[#999999]">
                Your trusted source for genuine international supplement brands
                and premium nutrition products.
              </p>
              <p className="mt-4 max-w-xs font-['Barlow'] text-[15px] leading-relaxed text-[#999999]">
                Near Dalamwala Hotel, Rajwaha Road,
                <br />
                Jind, Haryana
              </p>
              <p className="mt-3 font-['Barlow'] text-[13px] uppercase tracking-wider text-[#999999]/70">
                GST &amp; FSSAI Registered
              </p>
            </div>

            {/* Quick Links */}
            <div>
              <h4 className="eyebrow mb-5">
                Quick Links
              </h4>

              <ul className="space-y-3">
                {[
  { label: "Home", path: "/" },
  { label: "Catalogue", path: "/catalogue" },
  { label: "Cart", path: "/cart" },
  { label: "Shipping & Delivery", path: "/shipping-policy" },
  { label: "Returns & Refunds", path: "/refund-policy" },
  { label: "Privacy Policy", path: "/privacy-policy" },
  { label: "Terms & Conditions", path: "/terms" },
].map((link) => (
  <li key={link.label}>
    <button
      onClick={() => navigate(link.path)}
      className="cursor-pointer font-['Barlow'] text-[15px] text-[#999999] transition-colors hover:text-[#c2202f]"
    >
      {link.label}
    </button>
  </li>
))}
              </ul>
            </div>

            {/* Categories */}
            <div>
              <h4 className="eyebrow mb-5">
                Categories
              </h4>

              <ul className="space-y-3">
                {[
                  "Protein",
                  "Pre-Workout",
                  "Creatine",
                  "BCAA",
                  "Mass Gainer",
                  "Fat Burner",
                ].map((cat) => (
                  <li key={cat}>
                    <button
                      onClick={() => navigate(`/catalogue?category=${encodeURIComponent(cat)}`)}
                      className="cursor-pointer font-['Barlow'] text-[15px] text-[#999999] transition-colors hover:text-[#c2202f]"
                    >
                      {cat}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Contact */}
            <div>
              <h4 className="eyebrow mb-5">
                Get in Touch
              </h4>

              <ul className="space-y-3">
                <li className="font-['Barlow'] text-[15px] text-[#999999]">
                  <span className="mb-1 block text-sm text-[#999999]/60">
                    WhatsApp
                  </span>
                  <a
                    href="https://wa.me/918295158184"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-[#c2202f]"
                  >
                    +91 82951 58184
                  </a>
                </li>

                <li className="font-['Barlow'] text-[15px] text-[#999999]">
                  <span className="mb-1 block text-sm text-[#999999]/60">
                    Email
                  </span>
                  <a
                    href="mailto:info@thedietstore.in"
                    className="transition-colors hover:text-[#c2202f]"
                  >
                    info@thedietstore.in
                  </a>
                </li>

                <li>
                  <a
                    href="https://wa.me/918295158184?text=Hi%20TheDietStore%20%F0%9F%91%8B%0A%0AI%27m%20interested%20in%20your%20supplements.%20Please%20share%20details%20about%20availability%20and%20pricing."
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-store mt-2 border border-white/30 px-5 py-3 text-white transition-colors hover:border-[#c2202f] hover:bg-[#c2202f]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Chat on WhatsApp
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="border-t border-[#2b2a27]">
          <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-3 px-6 py-5 sm:flex-row lg:px-10">
            <p className="font-['Barlow'] text-[13px] tracking-wide text-[#999999]">
              © {new Date().getFullYear()} The Diet Store Jind. All rights reserved.
            </p>

            <div className="flex items-center gap-6">
              <span className="font-['Barlow'] text-[13px] text-[#999999]/50">
                100% Authentic Products
              </span>
              <span className="font-['Barlow'] text-[13px] text-[#999999]/50">
                |
              </span>
            </div>
          </div>
        </div>
      </footer>
      {/* Sticky mobile action bar */}
      {!location.pathname.startsWith("/admin") && (
        <>
          <div className="h-[68px] lg:hidden" aria-hidden="true" />
          <nav aria-label="Quick actions" className="fixed inset-x-0 bottom-0 z-[60] grid grid-cols-4 border-t border-neutral-200 bg-white/95 pb-[env(safe-area-inset-bottom)] text-neutral-950 shadow-[0_-8px_30px_rgba(0,0,0,0.12)] backdrop-blur lg:hidden">
            <a href="tel:+918295158184" className="flex min-h-[64px] flex-col items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] active:text-[#c2202f]">
              <Phone className="h-5 w-5" /> Call
            </a>
            <a href="https://wa.me/918295158184" target="_blank" rel="noopener noreferrer" className="flex min-h-[64px] flex-col items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#1d7a3a] active:text-[#c2202f]">
              <MessageCircle className="h-5 w-5" /> WhatsApp
            </a>
            <button onClick={() => navigate("/catalogue")} className={`flex min-h-[64px] flex-col items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] active:text-[#c2202f] ${location.pathname === "/catalogue" ? "text-[#c2202f]" : ""}`}>
              <Store className="h-5 w-5" /> Shop
            </button>
            <button onClick={() => navigate("/cart")} aria-label={`Cart, ${itemCount} items`} className="relative flex min-h-[64px] flex-col items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] active:text-[#c2202f]">
              <ShoppingCart className="h-5 w-5" /> Cart
              {itemCount > 0 && (
                <span className="absolute right-[calc(50%-22px)] top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#c2202f] px-1 text-[10px] font-bold text-white">
                  {itemCount > 99 ? "99+" : itemCount}
                </span>
              )}
            </button>
          </nav>
        </>
      )}
    </div>
  );
}
