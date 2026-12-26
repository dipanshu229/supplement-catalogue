import { useEffect } from "react";
import { Link } from "react-router";
import { MessageCircle } from "lucide-react";

// Store policies — plain-English pages replacing the old policies PDF.
// Owner policy (Dipanshu, 2026-12-26): Pan India delivery; damaged
// product replacement is valid; no change/exchange for taste dislike;
// no refunds; if a product is changed/exchanged, delivery charges are
// payable by the customer.

export type PolicySection = "shipping" | "returns" | "privacy" | "terms";

const WHATSAPP = "https://wa.me/918295158184";

const sections: {
  id: PolicySection;
  title: string;
  intro: string;
  points: { heading: string; text?: string; bullets?: string[] }[];
}[] = [
  {
    id: "shipping",
    title: "Shipping & Delivery",
    intro:
      "Pan India delivery — we deliver all over India from our Jind store. Every order is packed sealed, with a GST bill inside.",
    points: [
      {
        heading: "Order confirmation",
        text: "Your order is confirmed once payment is successfully completed on the website, or confirmed with us on WhatsApp. If a payment fails or is left incomplete, the order is not confirmed — message us on WhatsApp and we will help you complete it.",
      },
      {
        heading: "Dispatch",
        text: "Confirmed orders are packed and dispatched from Jind at the earliest working opportunity. We work with multiple courier partners and choose the one that serves your pin code best.",
      },
      {
        heading: "Tracking",
        text: "Once your parcel is dispatched, we share the courier name and tracking ID with you on WhatsApp, so you can follow your delivery until it reaches you.",
      },
      {
        heading: "Delivery time",
        text: "Delivery time depends on your location and the courier serving your area. Haryana and nearby states are usually quicker; distant pin codes take longer. If your parcel is delayed, message us on WhatsApp with your order details and we will check with the courier.",
      },
      {
        heading: "Delivery charges & offers",
        text: "Any delivery charge, free-delivery condition or free-gift offer applicable to your order is shown at checkout or announced on the website at the time you order. Offers apply only while stocks last and only on qualifying paid orders.",
      },
      {
        heading: "Address accuracy",
        text: "Please enter your complete address and a reachable mobile number at checkout. We are not responsible for delays or failed delivery caused by an incomplete or incorrect address or an unreachable phone number.",
      },
    ],
  },
  {
    id: "returns",
    title: "Returns & Refunds",
    intro:
      "Please read this before ordering: damaged products are replaced, but there are no refunds, and taste is not a reason for change.",
    points: [
      {
        heading: "Damaged product — replacement valid",
        text: "If your product arrives damaged, replacement is valid. Contact us on WhatsApp within 24 hours of delivery with clear photos (and an unboxing video if possible). After verification, we will replace the damaged product.",
      },
      {
        heading: "No change for taste dislike",
        text: "Taste is personal and differs from person to person. If you do not like the taste or flavour of a product, it will not be changed or exchanged. Please choose your flavour carefully, or ask us on WhatsApp before ordering — we will guide you honestly.",
      },
      {
        heading: "No refunds",
        text: "We do not offer refunds. Where a replacement is valid (for example, a damaged product), the product is replaced — money is not refunded.",
      },
      {
        heading: "Exchange delivery charges",
        text: "If a product is changed or exchanged, the delivery charges for the exchange are payable by the customer.",
      },
      {
        heading: "Opened products",
        text: "Opened or used supplements cannot be returned or exchanged, for hygiene and safety reasons. Please check the product name, flavour, size and expiry before opening the seal.",
      },
      {
        heading: "Authenticity concerns",
        text: "Every product we sell is genuine, sealed and traceable, with batch and importer details you can check. If you ever have a doubt about a product bought from us, bring it to the store or message us — we will verify it with you.",
      },
    ],
  },
  {
    id: "privacy",
    title: "Privacy Policy",
    intro:
      "We collect only what we need to take your order, deliver it, and stay in touch about it.",
    points: [
      {
        heading: "What we collect",
        text: "When you order, we collect your name, mobile number, delivery address and email (if you create an account or check out with one). When you message us on WhatsApp, we see the details you share in that conversation.",
      },
      {
        heading: "How we use it",
        text: "Your details are used to process and deliver your order, share tracking updates, provide support, and maintain billing records as required by law. We do not sell your personal information to anyone.",
      },
      {
        heading: "Payments",
        text: "Online payments are processed by our payment gateway (Razorpay). We do not store your card, UPI or banking credentials on our website.",
      },
      {
        heading: "Accounts",
        text: "If you create a customer account, your saved address and order history are linked to your email so checkout is faster next time. You can ask us to update or delete your saved details at any time.",
      },
      {
        heading: "Contact",
        text: "For any privacy question, message us on WhatsApp at +91 82951 58184 or visit the store near Dalamwala Hotel, Rajwaha Road, Jind, Haryana.",
      },
    ],
  },
  {
    id: "terms",
    title: "Terms & Conditions",
    intro:
      "THE DIET STORE – JIND. Welcome to The Diet Store. By placing an order through our website, you agree to the following Terms & Conditions. Please read them carefully before making a purchase.",
    points: [
      {
        heading: "1. Pan India Delivery",
        bullets: [
          "We offer PAN India delivery through our shipping partners.",
          "Delivery timelines may vary depending on the customer’s location, courier service and other logistical factors.",
          "Shipping charges, if applicable, will be communicated or displayed at checkout.",
          "Once an order has been dispatched, the customer is responsible for providing accurate delivery details and ensuring availability to receive the parcel.",
        ],
      },
      {
        heading: "2. No Return & No Refund Policy",
        bullets: [
          "All sales are considered final.",
          "We do not offer refunds on purchased products.",
          "Once the product seal or packaging has been opened, no return, refund or exchange will be accepted.",
          "Products that have been opened, used, partially consumed or tampered with are not eligible for exchange.",
          "Refunds are not applicable for change of mind, incorrect product selection or personal preferences, subject to applicable consumer protection laws.",
        ],
      },
      {
        heading: "3. Taste & Personal Preference",
        bullets: [
          "Taste is subjective and varies from person to person.",
          "We do not offer returns, refunds or replacements if a customer does not like the taste, flavour, texture or mixing experience of a product.",
          "Flavour preferences and personal satisfaction with a product do not qualify for an exchange or replacement.",
        ],
      },
      {
        heading: "4. Exchange Policy",
        bullets: [
          "Exchanges may be considered only for products that are returned in their original, unopened and completely sealed condition.",
          "The product must be unused, untampered with and returned with its original packaging.",
          "The returned product must pass our inspection and verification process before an exchange is approved.",
          "Exchanges are subject to product availability and approval by The Diet Store.",
          "No exchange will be accepted for products with broken seals, damaged packaging caused after delivery, or signs of use.",
        ],
      },
      {
        heading: "5. Shipping Charges for Exchanges",
        bullets: [
          "If an exchange is requested for any customer-related reason, all shipping and transportation charges will be borne by the customer.",
          "The customer will be responsible for paying the shipping charges for returning the original product as well as receiving the exchanged product.",
          "The Diet Store will not bear any shipping expenses for exchanges requested due to personal preference, flavour preference or incorrect product selection by the customer.",
        ],
      },
      {
        heading: "6. Damaged or Incorrect Products",
        text: "Customer satisfaction and product quality matter to us.",
        bullets: [
          "If a product arrives damaged due to transit or is received in a damaged condition, The Diet Store will take responsibility.",
          "If an incorrect product is delivered due to an error on our end, we will arrange a replacement at no additional cost to the customer.",
          "In such cases, the customer must notify us within 24 hours of receiving the order.",
          "Clear photographs and an unboxing video may be requested for verification.",
          "After verification and approval, the replacement will be arranged free of cost, including applicable shipping charges.",
        ],
      },
      {
        heading: "7. Order Cancellation",
        bullets: [
          "Orders cannot be cancelled once they have been dispatched.",
          "Cancellation requests before dispatch may be considered at the sole discretion of The Diet Store.",
          "Special orders or products arranged specifically for a customer may not be eligible for cancellation.",
        ],
      },
      {
        heading: "8. Product Information & Authenticity",
        bullets: [
          "We strive to provide accurate product descriptions, ingredient information, images and specifications.",
          "Actual packaging, labels or designs may occasionally vary due to manufacturer updates.",
          "All products are sold in their original manufacturer packaging.",
          "Customers are advised to check product details, serving sizes, ingredients and flavour preferences before placing an order.",
        ],
      },
      {
        heading: "9. Delivery & Parcel Verification",
        bullets: [
          "Customers are advised to inspect their parcel immediately upon delivery.",
          "Any visible damage, leakage, missing items or incorrect products should be reported within 24 hours of delivery.",
          "Unboxing videos are strongly recommended as supporting evidence in case of transit damage or missing products.",
        ],
      },
      {
        heading: "10. Right to Reject an Exchange",
        text: "The Diet Store reserves the right to reject an exchange request if:",
        bullets: [
          "The product seal has been broken.",
          "The product has been opened, used or partially consumed.",
          "The original packaging is missing or tampered with.",
          "The returned product does not meet our exchange eligibility requirements.",
          "The request is based solely on taste, personal preference or change of mind.",
        ],
      },
      {
        heading: "11. Policy Compliance",
        bullets: [
          "These Terms & Conditions apply to all purchases made through The Diet Store’s website and other applicable sales channels.",
          "The Diet Store reserves the right to update or modify these policies when necessary. Any updated policy will be published on our website.",
          "Nothing in these terms is intended to restrict any consumer rights or remedies available under applicable Indian laws.",
        ],
      },
      {
        heading: "12. Contact Us",
        bullets: [
          "For any order-related queries, damaged product reports or exchange requests, please contact us through our official customer support channels.",
          "THE DIET STORE – JIND",
          "Website: https://thedietstorejind.in/",
          "Where Quality Matters.",
        ],
      },
    ],
  },
];

export default function Policies({
  initialSection,
}: {
  initialSection?: PolicySection;
}) {
  useEffect(() => {
    document.title = "Policies — The Diet Store Jind";
    if (initialSection) {
      document
        .getElementById(initialSection)
        ?.scrollIntoView({ behavior: "instant" as ScrollBehavior, block: "start" });
    } else {
      window.scrollTo(0, 0);
    }
  }, [initialSection]);

  return (
    <div className="min-h-screen bg-white text-neutral-950">
      <div className="mx-auto max-w-4xl px-4 pb-20 pt-10 sm:px-6 sm:pt-14">
        <p className="eyebrow">The Diet Store Jind</p>
        <h1 className="font-display mt-2 text-[clamp(2.2rem,10vw,3.2rem)] font-extrabold uppercase leading-none sm:text-6xl">
          Policies
        </h1>
        <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-neutral-600">
          Delivery, returns, privacy and terms — in plain words. Anything
          unclear, ask us on WhatsApp before you order.
        </p>

        {/* Section jump links */}
        <nav aria-label="Policy sections" className="no-scrollbar -mx-4 mt-7 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {sections.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className={`shrink-0 rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] transition-colors ${
                initialSection === section.id
                  ? "border-neutral-950 bg-neutral-950 text-white"
                  : "border-neutral-300 bg-white text-neutral-600 hover:border-neutral-950 hover:text-neutral-950"
              }`}
            >
              {section.title}
            </a>
          ))}
        </nav>

        {sections.map((section) => (
          <section
            key={section.id}
            id={section.id}
            className="mt-12 scroll-mt-32 border-t border-neutral-200 pt-10"
          >
            <h2 className="font-display text-3xl font-extrabold uppercase leading-none sm:text-4xl">
              {section.title}
            </h2>
            <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-neutral-600">
              {section.intro}
            </p>
            <div className="mt-7 space-y-6">
              {section.points.map((point) => (
                <div key={point.heading}>
                  <h3 className="text-sm font-bold uppercase tracking-[0.12em] text-neutral-950">
                    {point.heading}
                  </h3>
                  {point.text ? (
                    <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-neutral-600">
                      {point.text}
                    </p>
                  ) : null}
                  {point.bullets ? (
                    <ul className="mt-1.5 max-w-2xl list-disc space-y-1 pl-5 text-[15px] leading-relaxed text-neutral-600">
                      {point.bullets.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        ))}

        <div className="mt-14 bg-neutral-950 p-6 text-white sm:p-8">
          <h2 className="font-display text-2xl font-extrabold uppercase leading-tight sm:text-3xl">
            Still have a question?
          </h2>
          <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-white/70">
            Message us on WhatsApp — product, delivery, return, anything. We
            reply with a straight answer.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href={WHATSAPP}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-store bg-[#c2202f] px-6 py-3.5 text-white hover:bg-[#a81b29]"
            >
              <MessageCircle className="h-4 w-4" /> Chat on WhatsApp
            </a>
            <Link
              to="/catalogue"
              className="btn-store border border-white/40 px-6 py-3.5 text-white hover:border-white hover:bg-white hover:text-black"
            >
              View catalogue
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
