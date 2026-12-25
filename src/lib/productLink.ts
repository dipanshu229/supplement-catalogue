// Shareable product links: /product/<slug>--<productID>
// The slug is for humans/search; the id after the last "--" is what the
// product page looks up, so renaming a product never breaks old links.
// Plain /product/<productID> (no slug) also works.

export function slugifyProductName(name: string): string {
  const slug = (name || "product")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
  return slug || "product";
}

export function productPath(product: { id: string; name: string }): string {
  return `/product/${slugifyProductName(product.name)}--${product.id}`;
}

export function productUrl(product: { id: string; name: string }): string {
  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://thedietstorejind.in";
  return `${origin}${productPath(product)}`;
}

export function parseProductId(param: string | undefined): string {
  const value = decodeURIComponent(param ?? "").trim();
  const sep = value.lastIndexOf("--");
  return sep >= 0 ? value.slice(sep + 2) : value;
}
