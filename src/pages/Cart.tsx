
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  ArrowLeft,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Tag,
  X,
} from "lucide-react";

import { useCart } from "../context/CartContext";
import CartCheckoutForm from "../components/CartCheckoutForm";
import OrderSuccessModal from "../components/OrderSuccessModal";
import PaymentWhatsAppFallback, {
  type PaymentIssue,
  type PaymentIssueReason,
} from "../components/PaymentWhatsAppFallback";
import type { CustomerDetails } from "../components/CheckoutForm";
import { FreeGiftProgress } from "../components/FreeGiftOffer";
import { FREE_GIFT_IMAGE, FREE_GIFT_MRP, FREE_GIFT_NAME, isFreeGiftEligible } from "../lib/offer";

const FUNCTIONS_URL =
  "https://dkzwzmfdialcmurnagfs.supabase.co/functions/v1";

const ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

const MAX_QTY = 10;

type CouponResult = {
  valid: boolean;
  couponCode: string;
  subtotal_paise: number;
  discount_paise: number;
  payable_paise: number;
  message?: string;
  description?: string | null;
};
type AvailableCoupon = {
  id: string;
  code: string;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  min_order_value_paise: number;
  min_item_count: number;
  max_discount_paise: number | null;
  starts_at: string | null;
  expires_at: string | null;
  homepage_message: string | null;
};

type RazorpayPaymentResponse = {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
};

function getMaxQuantity(item: {
  inStock: boolean;
  stockQuantity?: number | null;
}) {
  if (!item.inStock) return 0;

  if (
    item.stockQuantity !== null &&
    item.stockQuantity !== undefined &&
    Number.isFinite(Number(item.stockQuantity))
  ) {
    return Math.max(
      0,
      Math.min(MAX_QTY, Math.floor(Number(item.stockQuantity)))
    );
  }

  // Fallback for older cart entries without saved stock information.
  return MAX_QTY;
}

export default function Cart() {
  const navigate = useNavigate();

  const {
    items,
    subtotal,
    itemCount,
    updateQuantity,
    removeFromCart,
    clearCart,
  } = useCart();

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [discount, setDiscount] = useState(0);
  const [couponMessage, setCouponMessage] = useState("");
  const [couponDescription, setCouponDescription] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);

  const [showCheckout, setShowCheckout] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [paymentIssue, setPaymentIssue] = useState<PaymentIssue | null>(null);
  // Razorpay can fire ondismiss after a successful payment too; this guard
  // keeps the WhatsApp fallback from appearing once payment has gone through.
  const paymentCompletedRef = useRef(false);

  const [availableCoupons, setAvailableCoupons] = useState<AvailableCoupon[]>([]);
const [couponsLoading, setCouponsLoading] = useState(false);
const [couponsError, setCouponsError] = useState("");

  const [stockMessage, setStockMessage] = useState("");

  const [successDetails, setSuccessDetails] = useState<{
    paymentId: string;
    email: string;
    productName: string;
    amountLabel: string;
  } | null>(null);

  const total = Math.max(0, subtotal - discount);
  const freeGift = isFreeGiftEligible(total);

  const formatPrice = (amount: number) =>
    `₹${amount.toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;


  const callFunction = async (
    functionName: string,
    body: unknown
  ): Promise<any> => {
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
      throw new Error(
        data.error || data.message || "Something went wrong."
      );
    }

    return data;
  };

  useEffect(() => {
    let isMounted = true;

    const fetchAvailableCoupons = async () => {
      setCouponsLoading(true);
      setCouponsError("");

      try {
        const result = await callFunction("validate-cart-coupon", {
          action: "list",
        });

        if (isMounted) {
          setAvailableCoupons(result.coupons ?? []);
        }
      } catch (error) {
        if (isMounted) {
          setCouponsError(
            error instanceof Error
              ? error.message
              : "Unable to load available coupons."
          );
        }
      } finally {
        if (isMounted) {
          setCouponsLoading(false);
        }
      }
    };

    void fetchAvailableCoupons();

    return () => {
      isMounted = false;
    };
  }, []);

  const cartItemsForServer = items.map((item) => ({
    productId: item.id,
    quantity: item.quantity,
  }));


  const hasStockIssues = items.some((item) => {
    const maxQuantity = getMaxQuantity(item);

    return (
      maxQuantity <= 0 ||
      item.quantity > maxQuantity
    );
  });

  const invalidateCoupon = () => {
    setAppliedCoupon("");
   setDiscount(0);
    setCouponMessage("");
    setCouponDescription("");
  };

 const handleApplyCoupon = async (selectedCode?: string) => {
  const code = (selectedCode ?? couponInput).trim().toUpperCase();

    if (!code) {
      setCouponMessage("Please enter a coupon code.");
      return;
    }

    if (items.length === 0) {
      setCouponMessage("Your cart is empty.");
      return;
    }

    if (hasStockIssues) {
      setCouponMessage(
        "Please resolve the stock issues in your cart first."
      );
      return;
    }

    setCouponLoading(true);
    setCouponMessage("");

    try {
      const result: CouponResult = await callFunction(
        "validate-cart-coupon",
        {
          items: cartItemsForServer,
          couponCode: code,
        }
      );

      if (!result.valid) {
        throw new Error("This coupon could not be applied.");
      }

      setAppliedCoupon(result.couponCode);
      setCouponInput(result.couponCode);
      setDiscount(result.discount_paise / 100);

      setCouponMessage(
        result.message || "Coupon applied successfully."
      );
      setCouponDescription(result.description?.trim() || "");
    } catch (error) {
      invalidateCoupon();

      setCouponMessage(
        error instanceof Error
          ? error.message
          : "Unable to apply coupon."
      );
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = () => {
    invalidateCoupon();
    setCouponInput("");
  };

  const handleQuantityChange = (
    id: string,
    quantity: number
  ) => {
    const item = items.find((product) => product.id === id);

    if (!item) return;

    const maxQuantity = getMaxQuantity(item);

    if (quantity > maxQuantity) {
      setStockMessage(
        `Only ${maxQuantity} unit(s) of ${item.name} are available.`
      );
      return;
    }

    if (quantity < 1) return;

    setStockMessage("");
    invalidateCoupon();
    updateQuantity(id, quantity);
  };

  const handleRemoveItem = (id: string) => {
    setStockMessage("");
    invalidateCoupon();
    removeFromCart(id);
  };

  const handleCheckout = async (
    customer: CustomerDetails
  ) => {
    if (paymentLoading) return;

    if (hasStockIssues) {
      setPaymentError(
        "Some products exceed their available stock. Please update your cart."
      );
      return;
    }

    setPaymentLoading(true);
    setPaymentError("");
    setPaymentIssue(null);
    paymentCompletedRef.current = false;

    const showWhatsAppFallback = (
      reason: PaymentIssueReason,
      extra?: Partial<PaymentIssue>
    ) => {
      if (paymentCompletedRef.current && reason !== "verification") return;
      setPaymentIssue({
        reason,
        items: items.map((item) => ({
          name: item.name,
          quantity: item.quantity,
          price: item.price,
        })),
        total,
        discount,
        couponCode: appliedCoupon || undefined,
        freeGift,
        customerName: customer.name,
        customerPhone: customer.phone,
        deliveryLabel: `${customer.address1}${
          customer.address2 ? `, ${customer.address2}` : ""
        }, ${customer.city}, ${customer.state} - ${customer.pincode}`,
        ...extra,
      });
    };

    try {
      if (!window.Razorpay) {
        throw new Error(
          "Razorpay is not loaded. Please refresh the page and try again."
        );
      }

      // Server independently verifies prices, stock and coupon.
      const order = await callFunction(
        "create-cart-razorpay-order",
        {
          items: cartItemsForServer,
          couponCode: appliedCoupon || null,
          customer,
        }
      );

      if (
        !order.order_id ||
        !order.key_id ||
        !Number.isFinite(Number(order.amount)) ||
        Number(order.amount) <= 0
      ) {
        throw new Error(
          "Invalid payment order received from server."
        );
      }

      const options = {
        key: order.key_id,
        amount: order.amount,
        currency: order.currency || "INR",
        name: order.name || "The Diet Store",
        description: "Cart purchase",
        order_id: order.order_id,

        prefill: {
          name: customer.name,
          email: customer.email,
          contact: customer.phone,
        },

        notes: {
          coupon_code: order.coupon_code || "",
        },

        theme: {
          color: "#c2202f",
        },

        modal: {
          ondismiss: () => {
            setPaymentLoading(false);
            showWhatsAppFallback("dismissed");
          },
        },

        handler: async (
          paymentResponse: RazorpayPaymentResponse
        ) => {
          paymentCompletedRef.current = true;
          setPaymentIssue(null);
          try {
            const verification = await callFunction(
              "verify-razorpay-payment",
              {
                razorpay_payment_id:
                  paymentResponse.razorpay_payment_id,
                razorpay_order_id:
                  paymentResponse.razorpay_order_id,
                razorpay_signature:
                  paymentResponse.razorpay_signature,
              }
            );

            if (
              !verification.success &&
              !verification.verified
            ) {
              throw new Error(
                verification.error ||
                  "Payment verification failed."
              );
            }

            clearCart();
            invalidateCoupon();
            setShowCheckout(false);

            setSuccessDetails({
              paymentId: paymentResponse.razorpay_payment_id,
              email: customer.email,
              productName: `Cart order (${itemCount} units)`,
              amountLabel: formatPrice(
                Number(order.amount) / 100
              ),
            });
          } catch (error) {
            setPaymentError(
              error instanceof Error
                ? error.message
                : "Payment verification failed. Please contact support."
            );
            showWhatsAppFallback("verification", {
              paymentId: paymentResponse.razorpay_payment_id,
            });
          } finally {
            setPaymentLoading(false);
          }
        },
      };

      const razorpay = new window.Razorpay(options);

      razorpay.on("payment.failed", (failure: any) => {
        setPaymentError(
          failure?.error?.description ||
            "Payment failed. Please try again."
        );
        showWhatsAppFallback("failed", {
          errorMessage: failure?.error?.description || undefined,
        });

        setPaymentLoading(false);
      });

      razorpay.open();
    } catch (error) {
      setPaymentError(
        error instanceof Error
          ? error.message
          : "Unable to start checkout."
      );
      showWhatsAppFallback("error", {
        errorMessage:
          error instanceof Error ? error.message : undefined,
      });

      setPaymentLoading(false);
    }
  };

  if (successDetails) {
    return (
      <OrderSuccessModal
        paymentId={successDetails.paymentId}
        email={successDetails.email}
        productName={successDetails.productName}
        amountLabel={successDetails.amountLabel}
        onClose={() => {
          setSuccessDetails(null);
          navigate("/catalogue");
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-black px-4 py-8 text-white sm:px-6 lg:px-10">
      <div className="mx-auto max-w-6xl">
        <button
          onClick={() => navigate("/catalogue")}
          className="mb-8 flex items-center gap-2 text-sm text-gray-400 transition hover:text-white"
        >
          <ArrowLeft size={18} />
          Continue Shopping
        </button>

        <h1 className="mb-2 text-3xl font-bold">
          Your Cart
        </h1>

        <p className="mb-8 text-sm text-gray-400">
          {itemCount} {itemCount === 1 ? "item" : "items"} in your cart
        </p>

        {items.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#111] px-6 py-16 text-center">
            <ShoppingBag
              className="mx-auto mb-4 text-gray-500"
              size={48}
            />

            <h2 className="mb-2 text-xl font-semibold">
              Your cart is empty
            </h2>

            <p className="mb-6 text-gray-400">
              Add products to your cart to continue.
            </p>

            <button
              onClick={() => navigate("/catalogue")}
              className="rounded-lg bg-[#c2202f] px-6 py-3 font-semibold hover:bg-red-700"
            >
              Explore Products
            </button>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
            <div className="space-y-4">
              {items.map((item) => {
                const maxQuantity = getMaxQuantity(item);
                const remainingStock = Math.max(
                  0,
                  maxQuantity - item.quantity
                );

                const stockExceeded =
                  item.quantity > maxQuantity ||
                  maxQuantity === 0;

                return (
                  <div
                    key={item.id}
                    className="flex flex-col gap-4 rounded-xl border border-white/10 bg-[#111] p-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <ShoppingBag
                          className="text-gray-400"
                          size={30}
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold">
                        {item.name}
                      </h3>

                      {item.brand && (
                        <p className="mt-1 text-sm text-gray-400">
                          {item.brand}
                        </p>
                      )}

                      <p className="mt-2 font-semibold text-[#e34b59]">
                        {formatPrice(item.price)}
                      </p>

                      {stockExceeded ? (
                        <p className="mt-2 text-xs text-red-400">
                          {maxQuantity === 0
                            ? "Currently out of stock. Remove this item to continue."
                            : `Only ${maxQuantity} units are available. Reduce quantity to continue.`}
                        </p>
                      ) : (
                        <p className="mt-2 text-xs text-gray-500">
                          {remainingStock > 0
                            ? `${remainingStock} more unit(s) available`
                            : "Maximum available stock reached"}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <div className="flex items-center gap-3 rounded-lg border border-white/10 px-2 py-1">
                        <button
                          onClick={() =>
                            handleQuantityChange(
                              item.id,
                              item.quantity - 1
                            )
                          }
                          disabled={item.quantity <= 1}
                          className="p-1 text-gray-300 disabled:opacity-30"
                          aria-label="Decrease quantity"
                        >
                          <Minus size={16} />
                        </button>

                        <span className="min-w-5 text-center">
                          {item.quantity}
                        </span>

                        <button
                          onClick={() =>
                            handleQuantityChange(
                              item.id,
                              item.quantity + 1
                            )
                          }
                          disabled={
                            item.quantity >= maxQuantity ||
                            maxQuantity === 0
                          }
                          className="p-1 text-gray-300 disabled:cursor-not-allowed disabled:opacity-30"
                          aria-label="Increase quantity"
                        >
                          <Plus size={16} />
                        </button>
                      </div>

                      <button
                        onClick={() => handleRemoveItem(item.id)}
                        className="p-2 text-gray-500 transition hover:text-red-500"
                        aria-label="Remove item"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>

                    <div className="text-right font-semibold sm:w-28">
                      {formatPrice(
                        item.price * item.quantity
                      )}
                    </div>
                  </div>
                );
              })}

              {freeGift && (
                <div className="flex items-center gap-4 rounded-xl border border-white/10 bg-[#111] p-4">
                  <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white">
                    <img src={FREE_GIFT_IMAGE} alt={FREE_GIFT_NAME} className="h-full w-full object-contain" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="eyebrow !text-[10px]">Free gift unlocked</p>
                    <h3 className="mt-1 font-semibold">{FREE_GIFT_NAME}</h3>
                    <p className="mt-1 text-sm text-gray-400">27 servings · Worth ₹{FREE_GIFT_MRP.toLocaleString("en-IN")} · Added automatically</p>
                  </div>
                  <div className="font-display text-right text-2xl font-extrabold uppercase text-[#e04455]">Free</div>
                </div>
              )}

              {stockMessage && (
                <p className="rounded-lg bg-red-950/40 p-3 text-sm text-red-400">
                  {stockMessage}
                </p>
              )}
            </div>

            <aside className="h-fit rounded-xl border border-white/10 bg-[#111] p-5">
              <h2 className="mb-5 text-xl font-bold">
                Order Summary
              </h2>

              <FreeGiftProgress payableAmount={total} />

              <div className="mb-5">
                <label className="mb-2 block text-sm font-medium text-gray-300">
                  Coupon Code
                </label>

                {appliedCoupon ? (
                  <div className="flex items-center justify-between rounded-lg border border-green-700/50 bg-green-950/30 p-3">
                    <div className="flex items-center gap-2 text-sm text-green-400">
                      <Tag size={16} />
                      <span>{appliedCoupon} applied</span>
                    </div>

                    <button
                      onClick={handleRemoveCoupon}
                      className="text-gray-400 hover:text-white"
                      aria-label="Remove coupon"
                    >
                      <X size={17} />
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      value={couponInput}
                      onChange={(event) =>
                        setCouponInput(
                          event.target.value.toUpperCase()
                        )
                      }
                      placeholder="Enter coupon code"
                      className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black px-3 py-3 text-sm outline-none focus:border-[#c2202f]"
                    />

                    <button
                      onClick={() => handleApplyCoupon()}
                      disabled={
                        couponLoading || hasStockIssues
                      }
                      className="rounded-lg bg-[#c2202f] px-4 text-sm font-semibold hover:bg-red-700 disabled:opacity-50"
                    >
                      {couponLoading ? "Checking..." : "Apply"}
                    </button>
                  </div>
                )}

                {couponMessage && (
                  <p
                    className={`mt-2 text-xs ${
                      appliedCoupon
                        ? "text-green-400"
                        : "text-red-400"
                    }`}
                  >
                   {couponMessage}
                  </p>
                )}

                {appliedCoupon && couponDescription && (
                  <div className="mt-3 rounded-lg border border-green-700/50 bg-green-950/30 px-3 py-2 text-sm text-green-300">
                    {couponDescription}
                  </div>
                )}

{!appliedCoupon && (
  <div className="mt-5 border-t border-white/10 pt-4">
    <h3 className="mb-3 text-sm font-semibold text-white">
      Available Offers
    </h3>

    {couponsLoading ? (
      <p className="text-sm text-gray-400">
        Loading available offers...
      </p>
    ) : couponsError ? (
      <p className="text-sm text-red-400">
        {couponsError}
      </p>
    ) : availableCoupons.length === 0 ? (
      <p className="text-sm text-gray-500">
        No available offers right now.
      </p>
    ) : (
      <div className="space-y-3">
        {availableCoupons.map((coupon) => {
          const minimumSpend =
            Number(coupon.min_order_value_paise || 0) / 100;

          const remainingAmount = Math.max(
            0,
            minimumSpend - subtotal
          );

          const minimumItems = Number(
            coupon.min_item_count || 0
          );

          const remainingItems = Math.max(
            0,
            minimumItems - itemCount
          );

          const eligible =
            remainingAmount <= 0 && remainingItems <= 0;

          const discountLabel =
            coupon.discount_type === "percentage"
              ? `${coupon.discount_value}% OFF`
              : `₹${coupon.discount_value} OFF`;

          return (
            <div
              key={coupon.id}
              className="rounded-lg border border-white/10 bg-black p-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-[#e34b59]">
                    {discountLabel}
                  </p>

                  <p className="mt-1 text-sm font-semibold text-white">
                    {coupon.code}
                  </p>
                </div>

                <button
                  onClick={() => handleApplyCoupon(coupon.code)}
                  disabled={
                    couponLoading ||
                    hasStockIssues ||
                    !eligible
                  }
                  className="rounded-md bg-[#c2202f] px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {couponLoading ? "Checking..." : "Apply"}
                </button>
              </div>

              <div className="mt-2 text-xs text-gray-400">
                {minimumSpend > 0 && (
                  <p>
                    Minimum order: {formatPrice(minimumSpend)}
                  </p>
                )}

                {minimumItems > 0 && (
                  <p>
                    Minimum quantity: {minimumItems} units
                  </p>
                )}
              </div>

              <p
                className={`mt-2 text-xs font-medium ${
                  eligible
                    ? "text-green-400"
                    : "text-yellow-400"
                }`}
              >
                {eligible
                  ? "You're eligible for this offer!"
                  : [
                      remainingAmount > 0
                        ? `Add ${formatPrice(remainingAmount)} more`
                        : "",
                      remainingItems > 0
                        ? `Add ${remainingItems} more unit(s)`
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" • ")}
              </p>
            </div>
          );
        })}
      </div>
    )}
  </div>
)}

              </div>

              <div className="space-y-3 border-t border-white/10 pt-4 text-sm">
                <div className="flex justify-between text-gray-400">
                  <span>Subtotal</span>
                  <span>{formatPrice(subtotal)}</span>
                </div>

                {discount > 0 && (
                  <div className="flex justify-between text-green-400">
                    <span>Coupon Discount</span>
                    <span>- {formatPrice(discount)}</span>
                  </div>
                )}

                {freeGift && (
                  <div className="flex justify-between text-green-400">
                    <span>Free Gift — {FREE_GIFT_NAME}</span>
                    <span>FREE</span>
                  </div>
                )}

                <div className="flex justify-between border-t border-white/10 pt-4 text-lg font-bold">
                  <span>Total</span>
                  <span>{formatPrice(total)}</span>
                </div>
              </div>

              {paymentError && (
                <p className="mt-4 rounded-lg bg-red-950/40 p-3 text-sm text-red-400">
                  {paymentError}
                </p>
              )}

              <button
                onClick={() => {
                  setPaymentError("");
                  setShowCheckout(true);
                }}
                disabled={
                  paymentLoading ||
                  hasStockIssues ||
                  items.length === 0
                }
                className="mt-6 w-full rounded-lg bg-[#c2202f] py-3 font-semibold transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {hasStockIssues
                  ? "Resolve Stock Issues"
                  : "Proceed to Checkout"}
              </button>

              <p className="mt-3 text-center text-xs text-gray-500">
                Secure payment powered by Razorpay
              </p>
            </aside>
          </div>
        )}
      </div>

      {showCheckout && (
        <CartCheckoutForm
          items={items.map((item) => ({
            id: item.id,
            name: item.name,
            quantity: item.quantity,
            price: item.price,
          }))}
          subtotal={subtotal}
          discount={discount}
          total={total}
          couponCode={appliedCoupon}
          freeGift={freeGift}
          onSubmit={handleCheckout}
          onClose={() => {
            setShowCheckout(false);
            setPaymentError("");
           }}
        />
      )}

      {paymentIssue && (
        <PaymentWhatsAppFallback
          issue={paymentIssue}
          onRetry={() => {
            setPaymentIssue(null);
            setPaymentError("");
            setShowCheckout(true);
          }}
          onClose={() => setPaymentIssue(null)}
        />
      )}
    </div>
  );
}
