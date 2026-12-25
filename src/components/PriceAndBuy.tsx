
import { useRef, useState } from "react";
import { ShoppingCart, Minus, Plus } from "lucide-react";
import CheckoutForm, {
  type CustomerDetails,
} from "@/components/CheckoutForm";
import OrderSuccessModal from "@/components/OrderSuccessModal";
import PaymentWhatsAppFallback, {
  type PaymentIssue,
  type PaymentIssueReason,
} from "@/components/PaymentWhatsAppFallback";
import { useCart } from "@/context/CartContext";

declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    Razorpay: any;
  }
}

const FUNCTIONS_URL =
  "https://dkzwzmfdialcmurnagfs.supabase.co/functions/v1";

const ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

const MAX_QTY = 10;

type PriceProduct = {
  name: string;
  brand: string;
  sku?: string | null;
  productId?: string | number | null;
  inStock: boolean;
  stockQuantity?: number | null;
  price?: string | number | null;
  mrp?: string | number | null;
  imageUrl?: string;
};

type RazorpayPaymentResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayOrderResponse = {
  key_id: string;
  order_id: string;
  amount: number;
  currency: string;
  name?: string;
};

type FunctionError = {
  error?: string;
  message?: string;
};

const callFunction = async <T,>(
  functionName: string,
  body: unknown
): Promise<T> => {
  const response = await fetch(`${FUNCTIONS_URL}/${functionName}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${ANON_KEY}`,
      apikey: ANON_KEY,
    },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorData = data as FunctionError;

    throw new Error(
      errorData.error ||
        errorData.message ||
        `Request failed (${response.status})`
    );
  }

  return data as T;
};

export const formatPrice = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);

export default function PriceAndBuy({
  product,
  variant = "dark",
  layout = "stack",
  showPrice = true,
  showPackagingNote = false,
}: {
  product: PriceProduct;
  variant?: "dark" | "light";
  /** "row" puts Add to Cart + Buy Now side by side (product modal footer). */
  layout?: "stack" | "row";
  showPrice?: boolean;
  showPackagingNote?: boolean;
}) {
  const light = variant === "light";
  const row = layout === "row";
  const { addToCart, items, updateQuantity } = useCart();

  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [stockMessage, setStockMessage] = useState("");
  const [paymentIssue, setPaymentIssue] = useState<PaymentIssue | null>(null);
  // Razorpay can fire ondismiss after a successful payment too; this guard
  // keeps the WhatsApp fallback from appearing once payment has gone through.
  const paymentCompletedRef = useRef(false);

  const [success, setSuccess] = useState<{
    paymentId: string;
    email: string;
    quantity: number;
    total: number;
  } | null>(null);

  const price = Number(product.price);
  const mrp = Number(product.mrp);

  const hasPrice = Number.isFinite(price) && price > 0;
  const hasMrp = Number.isFinite(mrp) && mrp > price;

  // Stock is expected to come from keep_products.stock_quantity.
  // Missing or invalid stock is treated as unavailable.
  const availableStock =
    product.stockQuantity !== null &&
    product.stockQuantity !== undefined &&
    Number.isFinite(Number(product.stockQuantity))
      ? Math.max(0, Math.floor(Number(product.stockQuantity)))
      : 0;

  const maxQuantity = Math.min(MAX_QTY, availableStock);

  const canBuy =
    hasPrice && product.inStock && maxQuantity > 0;

  const productId =
    String(product.productId ?? "").trim() ||
    String(product.sku ?? "").trim();

  const cartItem = items.find((item) => item.id === productId);

  const currentCartQuantity = cartItem?.quantity ?? 0;

  const remainingStock = Math.max(
    0,
    availableStock - currentCartQuantity
  );

  const handleAddToCart = (
    event: React.MouseEvent<HTMLButtonElement>
  ) => {
    event.stopPropagation();
    setStockMessage("");

    if (!canBuy) {
      setStockMessage("This product is currently out of stock.");
      return;
    }

    if (!productId) {
      setStockMessage("Product ID is missing.");
      return;
    }

    if (currentCartQuantity >= maxQuantity) {
      setStockMessage(
        `Only ${maxQuantity} unit(s) can be added to your cart.`
      );
      return;
    }

    addToCart({
      id: productId,
      name: product.name,
      brand: product.brand,
      sku: product.sku,
      price,
      mrp: hasMrp ? mrp : undefined,
      imageUrl: product.imageUrl,
      inStock: product.inStock,
      stockQuantity: availableStock,
    });

    setStockMessage("");
  };

  const changeQuantity = (
    event: React.MouseEvent<HTMLButtonElement>,
    nextQuantity: number
  ) => {
    event.stopPropagation();

    if (!cartItem) return;

    if (nextQuantity > maxQuantity) {
      setStockMessage(
        `Only ${maxQuantity} unit(s) are available.`
      );
      return;
    }

    setStockMessage("");
    updateQuantity(productId, nextQuantity);
  };

  const handleBuy = (
    event: React.MouseEvent<HTMLButtonElement>
  ) => {
    event.stopPropagation();

    if (loading) return;

    if (!canBuy) {
      setStockMessage("This product is currently out of stock.");
      return;
    }

    if (!window.Razorpay) {
      alert(
        "Razorpay checkout has not loaded. Please refresh the page and try again."
      );
      return;
    }

    if (!productId) {
      alert(
        "This product has no product ID or SKU. Please contact the store."
      );
      return;
    }

    setStockMessage("");
    setShowForm(true);
  };

  const startPayment = async (
    customer: CustomerDetails,
    quantity: number
  ) => {
    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > maxQuantity
    ) {
      setStockMessage(
        `You can purchase a maximum of ${maxQuantity} unit(s).`
      );
      setShowForm(false);
      return;
    }

    setShowForm(false);
    setLoading(true);
    setPaymentIssue(null);
    paymentCompletedRef.current = false;

    const showWhatsAppFallback = (
      reason: PaymentIssueReason,
      extra?: Partial<PaymentIssue>
    ) => {
      if (paymentCompletedRef.current && reason !== "verification") return;
      setPaymentIssue({
        reason,
        items: [{ name: product.name, quantity, price }],
        total: price * quantity,
        customerName: customer.name,
        customerPhone: customer.phone,
        deliveryLabel: `${customer.address1}${
          customer.address2 ? `, ${customer.address2}` : ""
        }, ${customer.city}, ${customer.state} - ${customer.pincode}`,
        ...extra,
      });
    };

    try {
      const order = await callFunction<RazorpayOrderResponse>(
        "create-razorpay-order",
        {
          productId,
          quantity,
          customer,
        }
      );

      if (
        !order.order_id ||
        !order.key_id ||
        !Number.isFinite(order.amount) ||
        order.amount <= 0
      ) {
        throw new Error(
          "The server returned an invalid payment order."
        );
      }

      if (
        order.amount !==
        Math.round(price * 100) * quantity
      ) {
        throw new Error(
          "The product price has changed. Please refresh the catalogue and try again."
        );
      }

      const razorpay = new window.Razorpay({
        key: order.key_id,
        amount: order.amount,
        currency: order.currency || "INR",
        order_id: order.order_id,
        name: "TheDietStore",
        description: order.name || product.name,

        prefill: {
          name: customer.name,
          email: customer.email,
          contact: `+91${customer.phone}`,
        },

        theme: {
          color: "#c2202f",
        },

        modal: {
          ondismiss: () => {
            setLoading(false);
            showWhatsAppFallback("dismissed");
          },
        },

        handler: async (payment: RazorpayPaymentResponse) => {
          paymentCompletedRef.current = true;
          setPaymentIssue(null);
          try {
            const result = await callFunction<{
              verified: boolean;
            }>("verify-razorpay-payment", payment);

            if (result.verified) {
              setSuccess({
                paymentId: payment.razorpay_payment_id,
                email: customer.email,
                quantity,
                total: price * quantity,
              });
            } else {
              showWhatsAppFallback("verification", {
                paymentId: payment.razorpay_payment_id,
              });
            }
          } catch (error) {
            console.error(
              "Payment verification error:",
              error
            );

            showWhatsAppFallback("verification", {
              paymentId: payment.razorpay_payment_id,
            });
          } finally {
            setLoading(false);
          }
        },
      });

      razorpay.on("payment.failed", (failure: any) => {
        setLoading(false);
        showWhatsAppFallback("failed", {
          errorMessage: failure?.error?.description || undefined,
        });
      });

      razorpay.open();
    } catch (error) {
      console.error("Create payment order error:", error);

      showWhatsAppFallback("error", {
        errorMessage:
          error instanceof Error
            ? error.message
            : "Unable to start checkout. Please try again.",
      });

      setLoading(false);
    }
  };

  return (
    <div className={row ? "min-w-0 flex-1" : "mb-2"}>
      {showPrice && (hasPrice ? (
        <div className="mb-2 flex items-baseline gap-2">
          <span className={`text-lg font-bold ${light ? "text-neutral-950" : "text-white"}`}>
            {formatPrice(price)}
          </span>

          {hasMrp && (
            <>
              <span className={`text-xs line-through ${light ? "text-neutral-400" : "text-[#999999]"}`}>
                {formatPrice(mrp)}
              </span>

              <span className="text-[10px] font-bold uppercase tracking-wide text-[#c2202f]">
                {Math.round((1 - price / mrp) * 100)}% off
              </span>
            </>
          )}
        </div>
      ) : (
        <p className={`mb-2 text-xs ${light ? "text-neutral-500" : "text-[#999999]"}`}>
          Price on request
        </p>
      ))}

      {showPackagingNote && (
        <p className="mb-2 border border-amber-200 bg-amber-50 px-2 py-1.5 text-[10px] italic leading-snug text-amber-800">
          Note: Product packaging may differ slightly from the photo shown.
        </p>
      )}

      {canBuy ? (
        <div className={row ? "flex items-stretch gap-2" : undefined}>
          {cartItem ? (
            <>
              <div className={`${row ? "flex-1 px-1 py-0" : "mb-2 w-full px-3 py-1.5"} flex items-center justify-between border border-[#c2202f] ${light ? "bg-red-50" : "bg-[#171010]"}`}>
                <button
                  type="button"
                  onClick={(event) =>
                    changeQuantity(
                      event,
                      cartItem.quantity - 1
                    )
                  }
                  aria-label="Decrease quantity"
                  className={`flex h-8 w-8 cursor-pointer items-center justify-center transition-colors hover:text-[#c2202f] ${light ? "text-neutral-950" : "text-white"}`}
                >
                  <Minus size={16} />
                </button>

                <span className={`flex items-center gap-2 text-xs font-semibold ${light ? "text-neutral-950" : "text-white"}`}>
                  <ShoppingCart
                    size={14}
                    className="text-[#c2202f]"
                  />
                  {cartItem.quantity}
                </span>

                <button
                  type="button"
                  onClick={(event) =>
                    changeQuantity(
                      event,
                      cartItem.quantity + 1
                    )
                  }
                  disabled={
                    cartItem.quantity >= maxQuantity
                  }
                  aria-label="Increase quantity"
                  className={`flex h-8 w-8 cursor-pointer items-center justify-center transition-colors hover:text-[#c2202f] disabled:cursor-not-allowed disabled:opacity-30 ${light ? "text-neutral-950" : "text-white"}`}
                >
                  <Plus size={16} />
                </button>
              </div>

              <p className={`${row ? "hidden" : "mb-2"} text-center text-xs ${light ? "text-neutral-500" : "text-gray-400"}`}>
                {remainingStock > 0
                  ? `${remainingStock} unit(s) remaining`
                  : "Maximum available quantity reached"}
              </p>
            </>
          ) : (
            <button
              type="button"
              onClick={handleAddToCart}
              className={`${row ? "min-h-[48px] flex-1 px-2" : "mb-2 w-full"} flex cursor-pointer items-center justify-center gap-2 border py-2.5 text-center text-xs font-bold uppercase tracking-[0.14em] transition-colors ${light ? "border-neutral-950 text-neutral-950 hover:bg-neutral-950 hover:text-white" : "border-[#c2202f] text-white hover:bg-[#c2202f]/15"}`}
            >
              <ShoppingCart size={15} />
              Add to Cart
            </button>
          )}

          <button
            type="button"
            onClick={handleBuy}
            disabled={loading}
            className={`${row ? "min-h-[48px] flex-1 px-2" : "mb-2 block w-full"} cursor-pointer bg-[#c2202f] py-2.5 text-center text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#de3746] disabled:cursor-wait disabled:opacity-60`}
          >
            {loading ? "Please wait..." : "Buy Now"}
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled
          className={`${row ? "min-h-[48px] w-full" : "mb-2 block w-full"} cursor-not-allowed py-2.5 text-center text-xs font-bold uppercase tracking-[0.14em] ${light ? "bg-neutral-200 text-neutral-500" : "bg-[#2b2a27] text-[#999999]"}`}
        >
          {!product.inStock || availableStock === 0
            ? "Sold Out"
            : "Unavailable"}
        </button>
      )}

      {stockMessage && (
        <p className="mb-2 text-xs text-red-400">
          {stockMessage}
        </p>
      )}

      {showForm && (
        <CheckoutForm
          productName={product.name}
          unitPrice={price}
          initialQuantity={cartItem?.quantity ?? 1}
          maxQuantity={maxQuantity}
          onSubmit={startPayment}
          onClose={() => setShowForm(false)}
        />
      )}

      {paymentIssue && (
        <PaymentWhatsAppFallback
          issue={paymentIssue}
          onRetry={() => {
            setPaymentIssue(null);
            setShowForm(true);
          }}
          onClose={() => setPaymentIssue(null)}
        />
      )}

      {success && (
        <OrderSuccessModal
          paymentId={success.paymentId}
          email={success.email}
          productName={
            success.quantity > 1
              ? `${product.name} × ${success.quantity}`
              : product.name
          }
          amountLabel={formatPrice(success.total)}
          onClose={() => setSuccess(null)}
        />
      )}
    </div>
  );
}
