import { useEffect, useState } from "react";
import { ArrowRight, Check, X } from "lucide-react";
import { useNavigate } from "react-router";
import {
  FREE_GIFT_IMAGE,
  FREE_GIFT_MRP,
  FREE_GIFT_NAME,
  FREE_GIFT_THRESHOLD,
} from "@/lib/offer";

const inr = (value: number) =>
  `₹${Math.ceil(value).toLocaleString("en-IN")}`;

/**
 * Homepage offer banner — styled exactly like the other Landing sections:
 * white section, eyebrow label, Barlow Condensed uppercase heading,
 * neutral copy, crimson (#c2202f) accents and sharp corners.
 */
export function FreeGiftBanner() {
  const navigate = useNavigate();
  return (
    <section className="bg-white py-14 text-neutral-950 sm:py-20">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <div className="grid items-stretch gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
          <div className="flex flex-col justify-center">
            <p className="eyebrow">Limited offer</p>
            <h2 className="font-display mt-2 text-4xl font-extrabold uppercase leading-[0.95] sm:text-6xl">
              Shop above {inr(FREE_GIFT_THRESHOLD)}
              <br />
              Get <span className="text-[#c2202f]">free protein.</span>
            </h2>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-neutral-600">
              Every order above {inr(FREE_GIFT_THRESHOLD)} gets a{" "}
              <strong className="text-neutral-950">{FREE_GIFT_NAME}</strong>{" "}
              absolutely free — added to your order automatically, no coupon
              needed.
            </p>

            <dl className="mt-8 grid max-w-lg grid-cols-3 border-t border-neutral-200">
              {[
                { label: "Worth", value: inr(FREE_GIFT_MRP) },
                { label: "Servings", value: "27" },
                { label: "You pay", value: "₹0" },
              ].map((fact) => (
                <div
                  key={fact.label}
                  className="border-r border-neutral-200 py-4 pr-4 last:border-r-0"
                >
                  <dt className="text-[11px] font-bold uppercase tracking-[0.18em] text-neutral-500">
                    {fact.label}
                  </dt>
                  <dd className="font-display mt-1 text-3xl font-extrabold uppercase leading-none">
                    {fact.value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-8">
              <button
                onClick={() => navigate("/catalogue")}
                className="btn-store w-full bg-[#c2202f] px-8 py-4 text-white hover:bg-[#a81b29] min-[480px]:w-auto"
              >
                Shop &amp; claim free gift <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="relative flex items-center justify-center bg-[#f6f6f4] px-6 py-10 sm:py-12">
            <span className="font-display absolute left-0 top-0 bg-[#c2202f] px-3 py-1.5 text-xl font-extrabold uppercase leading-none text-white">
              Free
            </span>
            <img
              src={FREE_GIFT_IMAGE}
              alt={`${FREE_GIFT_NAME} — free gift`}
              className="h-72 w-auto object-contain sm:h-96"
              loading="lazy"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Cart progress towards the free gift — matches the cart theme:
 * #111 summary card, white/10 borders, crimson progress.
 */
export function FreeGiftProgress({ payableAmount }: { payableAmount: number }) {
  const remaining = Math.max(0, FREE_GIFT_THRESHOLD - payableAmount);
  const percent = Math.min(
    100,
    Math.round((payableAmount / FREE_GIFT_THRESHOLD) * 100),
  );
  const unlocked = remaining <= 0;
  return (
    <div className="mb-5 rounded-xl border border-white/10 bg-black p-4">
      <div className="flex items-center gap-3">
        <div className="flex h-14 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white">
          <img
            src={FREE_GIFT_IMAGE}
            alt={FREE_GIFT_NAME}
            className="h-full w-full object-contain"
          />
        </div>
        <div className="min-w-0">
          <p className="eyebrow !text-[10px]">
            {unlocked ? "Free gift unlocked" : "Free gift offer"}
          </p>
          <p className="mt-1 text-sm leading-snug text-white">
            {unlocked ? (
              <>
                <strong>{FREE_GIFT_NAME}</strong> (worth {inr(FREE_GIFT_MRP)})
                will be added to your order.
              </>
            ) : (
              <>
                Add <strong className="text-[#e04455]">{inr(remaining)}</strong>{" "}
                more to get <strong>FREE {FREE_GIFT_NAME}</strong> worth{" "}
                {inr(FREE_GIFT_MRP)}
              </>
            )}
          </p>
        </div>
        {unlocked && (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-[#c2202f] text-white">
            <Check className="h-4 w-4" strokeWidth={3} />
          </span>
        )}
      </div>
      <div className="mt-3 h-1 overflow-hidden bg-white/10">
        <div
          className="h-full bg-[#c2202f] transition-all duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

const POPUP_SESSION_KEY = "tds-offer-popup-seen";

/**
 * Offer popup overlay shown when the homepage opens.
 * Mounted only on Landing, so it never appears on admin/account/cart.
 * Once per browser session (sessionStorage), with a clear Cancel / X.
 */
export function OfferPopup() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(POPUP_SESSION_KEY) === "1";
    } catch {
      seen = false;
    }
    if (seen) return;
    const timer = window.setTimeout(() => setOpen(true), 700);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const close = () => {
    try {
      sessionStorage.setItem(POPUP_SESSION_KEY, "1");
    } catch {
      /* private mode — popup simply shows again next visit */
    }
    setOpen(false);
  };

  const shopNow = () => {
    close();
    navigate("/catalogue");
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Free protein offer"
      onClick={close}
    >
      <div
        className="relative grid max-h-[92dvh] w-full max-w-2xl overflow-y-auto bg-white text-neutral-950 shadow-2xl sm:grid-cols-[1fr_1.15fr]"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Clear close / cancel X */}
        <button
          type="button"
          onClick={close}
          aria-label="Cancel — close offer"
          className="absolute right-0 top-0 z-10 flex h-11 w-11 items-center justify-center bg-black text-white transition-colors hover:bg-[#c2202f]"
        >
          <X className="h-6 w-6" strokeWidth={2.5} />
        </button>

        <div className="relative flex items-center justify-center bg-[#f6f6f4] px-6 py-8 sm:py-10">
          <span className="font-display absolute left-0 top-0 bg-[#c2202f] px-3 py-1.5 text-xl font-extrabold uppercase leading-none text-white">
            Free
          </span>
          <img
            src={FREE_GIFT_IMAGE}
            alt={`${FREE_GIFT_NAME} — free gift`}
            className="h-52 w-auto object-contain sm:h-72"
          />
        </div>

        <div className="flex flex-col justify-center p-6 sm:p-8">
          <p className="eyebrow">Limited offer</p>
          <h2 className="font-display mt-2 text-4xl font-extrabold uppercase leading-[0.95] sm:text-5xl">
            Shop above {inr(FREE_GIFT_THRESHOLD)}
            <br />
            Get <span className="text-[#c2202f]">free protein.</span>
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-neutral-600">
            Every order above {inr(FREE_GIFT_THRESHOLD)} gets a{" "}
            <strong className="text-neutral-950">{FREE_GIFT_NAME}</strong>{" "}
            worth {inr(FREE_GIFT_MRP)} absolutely free — added automatically,
            no coupon needed.
          </p>

          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              onClick={shopNow}
              className="btn-store w-full bg-[#c2202f] px-8 py-4 text-white hover:bg-[#a81b29]"
            >
              Shop now <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={close}
              className="btn-store w-full border border-neutral-300 bg-white px-8 py-3.5 text-neutral-950 hover:border-black hover:bg-black hover:text-white"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
