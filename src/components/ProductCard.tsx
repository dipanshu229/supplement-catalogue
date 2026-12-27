import { memo, useState, type MouseEvent } from "react"; import { Link } from "react-router"; import { productPath } from "../lib/productLink";
import { Check } from "lucide-react";
import PriceAndBuy from "@/components/PriceAndBuy";

export type CardProduct = {
  id: string;
  name: string;
  brand: string;
  category: string;
  description?: string;
  sku?: string;
  inStock: boolean;
  imageUrl?: string;
  stockQuantity?: number;
  price?: string;
  mrp?: string;
  weight?: string;
  servings?: string;
};

/**
 * Storefront product card — white, sharp corners, thin border.
 * Price bottom-left, compact actions below via PriceAndBuy (light variant).
 */
function ProductCard({
  product,
  onSelect,
}: {
  product: CardProduct;
  onSelect: (product: CardProduct) => void;
}) {
  const href = productPath(product); const openQuickView = (event: MouseEvent) => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return; event.preventDefault(); event.stopPropagation(); onSelect(product); }; const price = Number(product.price);
  const mrp = Number(product.mrp);
  const discount =
    product.inStock && price > 0 && mrp > price
      ? Math.round((1 - price / mrp) * 100)
      : 0;

  const [imageFailed, setImageFailed] = useState(false);
  const showImage = Boolean(product.imageUrl) && !imageFailed;
  const brandInitial = (product.brand || product.name || "D").trim().charAt(0).toUpperCase() || "D";

  const ticks = [
    product.weight ? `Size: ${product.weight}` : null,
    product.servings ? `${product.servings} servings` : null,
    product.inStock ? "In stock at Jind store" : null,
  ].filter(Boolean) as string[];

  return (
    <article
      className={`group flex h-full flex-col border border-neutral-200 bg-white text-neutral-950 transition-colors hover:border-neutral-950 ${
        !product.inStock ? "opacity-75" : ""
      }`}
    >
      <div
        onClick={() => onSelect(product)}
        className="relative aspect-[4/5] cursor-pointer overflow-hidden bg-[#f6f6f4]"
      >
        <Link to={href} onClick={openQuickView} aria-label={product.name} className="absolute inset-0 z-10" />{showImage ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className={`absolute inset-0 h-full w-full object-contain p-5 transition-transform duration-500 group-hover:scale-[1.04] sm:p-6 ${
              !product.inStock ? "grayscale" : ""
            }`}
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#f6f6f4] p-5 text-center">
            <span className="font-display flex h-16 w-16 items-center justify-center rounded-full border-2 border-neutral-300 text-3xl font-extrabold text-neutral-400">
              {brandInitial}
            </span>
            <span className="max-w-full truncate text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-400">
              {product.brand || "The Diet Store"}
            </span>
          </div>
        )}
        {!product.inStock ? (
          <span className="absolute left-0 top-3 bg-neutral-950 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white">
            Sold out
          </span>
        ) : discount > 0 ? (
          <span className="absolute left-0 top-3 bg-[#c2202f] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white">
            {discount}% off
          </span>
        ) : null}
        <div className="absolute inset-x-0 bottom-0 translate-y-full transition-transform duration-300 group-hover:translate-y-0">
          <div className="bg-neutral-950 py-2.5 text-center text-xs font-bold uppercase tracking-[0.18em] text-white">
            Quick view
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <p className="eyebrow max-w-full truncate !text-[10px] !tracking-[0.18em]">{product.brand || product.category}</p>
        <h3
          onClick={() => onSelect(product)}
          className="mt-1.5 line-clamp-2 min-h-[2.6em] cursor-pointer text-[15px] font-bold leading-snug hover:text-[#c2202f]"
        >
          <Link to={href} onClick={openQuickView}>{product.name}</Link>
        </h3>
        <p className="mt-1 max-w-full truncate text-xs uppercase tracking-wider text-neutral-500">
          {product.category}
        </p>
        {ticks.length > 0 && (
          <ul className="mt-2.5 space-y-1">
            {ticks.slice(0, 2).map((tick) => (
              <li
                key={tick}
                className="flex min-w-0 items-center gap-1.5 text-xs text-neutral-600"
              >
                <Check className="h-3.5 w-3.5 shrink-0 text-[#c2202f]" strokeWidth={3} />
                <span className="truncate">{tick}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-auto pt-3">
          <PriceAndBuy
            variant="light"
            showPackagingNote
            product={{ ...product, productId: product.id }}
          />
        </div>
      </div>
    </article>
  );
}

export default memo(ProductCard);
