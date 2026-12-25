import { useEffect } from "react";
import { createPortal } from "react-dom";
import { MessageCircle, X } from "lucide-react";

export type PaymentIssueReason =
  | "failed"
  | "dismissed"
  | "error"
  | "verification";

export type PaymentIssueItem = {
  name: string;
  quantity: number;
  price: number;
};

/** Snapshot of the order at the moment payment did not complete. */
export type PaymentIssue = {
  reason: PaymentIssueReason;
  items: PaymentIssueItem[];
  total: number;
  discount?: number;
  couponCode?: string;
  freeGift?: boolean;
  customerName?: string;
  customerPhone?: string;
  deliveryLabel?: string;
  paymentId?: string;
  errorMessage?: string;
};

const WHATSAPP_NUMBER = "918295158184";

const formatPrice = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);

const HEADINGS: Record<PaymentIssueReason, string> = {
  failed: "Payment Failed",
  dismissed: "Payment Not Completed",
  error: "Checkout Issue",
  verification: "Payment Needs Checking",
};

function buildWhatsAppMessage(issue: PaymentIssue): string {
  const lines: string[] = [];

  if (issue.reason === "verification") {
    lines.push(
      "Hello The Diet Store Jind, I made a payment on your website but it could not be verified. Please check it before I pay again."
    );
    if (issue.paymentId) {
      lines.push(`Payment ID: ${issue.paymentId}`);
    }
  } else {
    lines.push(
      "Hello The Diet Store Jind, I tried to place an order on your website but my payment could not be completed. I would like to order on WhatsApp:"
    );
  }

  lines.push("");
  for (const item of issue.items) {
    lines.push(
      `- ${item.name} x ${item.quantity} — ${formatPrice(
        item.price * item.quantity
      )}`
    );
  }

  if (issue.couponCode && issue.discount && issue.discount > 0) {
    lines.push(
      `Coupon (${issue.couponCode}): -${formatPrice(issue.discount)}`
    );
  }

  if (issue.freeGift) {
    lines.push("FREE TruNativ Everyday Protein 400g (free gift offer)");
  }

  lines.push(`Total: ${formatPrice(issue.total)}`);

  if (issue.customerName) lines.push(`Name: ${issue.customerName}`);
  if (issue.customerPhone) lines.push(`Phone: ${issue.customerPhone}`);
  if (issue.deliveryLabel) lines.push(`Delivery: ${issue.deliveryLabel}`);

  lines.push("");
  lines.push(
    issue.reason === "verification"
      ? "Please confirm my payment and order status. Thank you."
      : "Please help me complete this order. Thank you."
  );

  return lines.join("\n");
}

type Props = {
  issue: PaymentIssue;
  /** Return the customer to the payment form to try again. */
  onRetry: () => void;
  onClose: () => void;
};

export default function PaymentWhatsAppFallback({
  issue,
  onRetry,
  onClose,
}: Props) {
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    buildWhatsAppMessage(issue)
  )}`;

  return createPortal(
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/85 p-3 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={HEADINGS[issue.reason]}
    >
      <div
        className="w-full max-w-md border border-[#2b2a27] bg-[#101010] p-5 text-white sm:p-7"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="font-['Orbitron'] text-base uppercase tracking-wider">
            {HEADINGS[issue.reason]}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center text-[#999] transition hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        <p className="text-sm leading-relaxed text-[#ccc]">
          {issue.reason === "verification"
            ? "Your payment could not be verified. Please do not pay again — message us on WhatsApp and we will check it for you."
            : "No problem — you can complete this order on WhatsApp instead. Your items and total are already filled in, just tap send."}
        </p>

        {issue.errorMessage && issue.reason !== "verification" && (
          <p className="mt-3 border border-red-900/50 bg-red-950/30 p-3 text-xs text-[#de3746]">
            {issue.errorMessage}
          </p>
        )}

        <div className="mt-5 space-y-2 border border-[#2b2a27] bg-black p-4 text-sm">
          {issue.items.map((item, index) => (
            <div
              key={`${item.name}-${index}`}
              className="flex justify-between gap-3"
            >
              <span className="text-[#ccc]">
                {item.name} × {item.quantity}
              </span>
              <span className="shrink-0">
                {formatPrice(item.price * item.quantity)}
              </span>
            </div>
          ))}
          {issue.couponCode && issue.discount && issue.discount > 0 ? (
            <div className="flex justify-between gap-3 text-green-500">
              <span>Coupon ({issue.couponCode})</span>
              <span>-{formatPrice(issue.discount)}</span>
            </div>
          ) : null}
          {issue.freeGift && (
            <div className="flex justify-between gap-3">
              <span className="text-[#ccc]">
                FREE TruNativ Everyday Protein 400g
              </span>
              <span className="shrink-0 font-bold text-[#e04455]">FREE</span>
            </div>
          )}
          <div className="flex justify-between border-t border-[#2b2a27] pt-2 font-semibold">
            <span>Total</span>
            <span>{formatPrice(issue.total)}</span>
          </div>
        </div>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 flex w-full items-center justify-center gap-2 bg-[#c2202f] py-3.5 font-['Orbitron'] text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#de3746]"
        >
          <MessageCircle size={17} />
          Payment issue? Order on WhatsApp
        </a>

        {issue.reason !== "verification" && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 w-full cursor-pointer border border-white/25 py-3 font-['Orbitron'] text-xs uppercase tracking-wider text-white transition hover:border-white hover:bg-white hover:text-black"
          >
            Try Payment Again
          </button>
        )}

        <p className="mt-3 text-center text-[10px] text-[#777]">
          100% genuine, sealed pack with GST bill · Pan India delivery
        </p>
      </div>
    </div>,
    document.body
  );
}
