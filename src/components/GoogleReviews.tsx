import { Star, ArrowUpRight } from "lucide-react";

// Real Google Business Profile reviews for THE DIET STORE JIND,
// taken from Google's review-notification emails.
// Text is shown exactly as Google sent it (long reviews arrive
// truncated with "…" in the email — nothing has been completed
// or invented). Update this list from newer Google review emails.
const reviews = [
  {
    name: "Rishabh Tiwari",
    date: "Dec 2026",
    stars: 5,
    text: "THE place to order imported supplements from. They have a good range and they deliver pan India. I…",
  },
  {
    name: "Viraj Pawar",
    date: "Dec 2026",
    stars: 5,
    text: "Excellent experience! The protein I purchased was 100% genuine and authentic. The product quality…",
  },
  {
    name: "Amit Bhardwaj",
    date: "Dec 2026",
    stars: 5,
    text: "Had a great experience with The Diet Store Jind! I just received my order, and the delivery service…",
  },
  {
    name: "Nikhil Malhotra",
    date: "Oct 2026",
    stars: 5,
    text: "Best supplement store in Jind! Genuine products, premium international brands and excellent...",
  },
  {
    name: "nikhil_goutam_8077",
    date: "Dec 2026",
    stars: 5,
    text: null, // rating only, no written review
  },
];

const GOOGLE_REVIEWS_URL =
  "https://www.google.com/maps/search/?api=1&query=THE+DIET+STORE+JIND+Rajwaha+Road+Jind+Haryana";

function Stars({ count }: { count: number }) {
  return (
    <span className="flex gap-0.5" aria-label={`${count} out of 5 stars`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={`h-4 w-4 ${i < count ? "fill-[#f5a623] text-[#f5a623]" : "text-neutral-300"}`}
        />
      ))}
    </span>
  );
}

export default function GoogleReviews() {
  return (
    <section className="border-t border-neutral-200 bg-[#f6f6f4] py-14 text-neutral-950 sm:py-20">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <p className="eyebrow">Rated by our customers</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-display max-w-full text-4xl font-extrabold uppercase leading-none sm:text-5xl">
            Google reviews
          </h2>
          <a
            href={GOOGLE_REVIEWS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-store shrink-0 text-neutral-950 hover:text-[#c2202f]"
          >
            Read on Google <ArrowUpRight className="h-4 w-4" />
          </a>
        </div>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-neutral-600">
          Real reviews from our Google Business Profile — straight from
          customers who bought from The Diet Store Jind.
        </p>

        <div className="no-scrollbar -mx-4 mt-9 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:gap-4 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
          {reviews.map((review) => (
            <article
              key={review.name}
              className="flex w-[78vw] max-w-[320px] shrink-0 snap-start flex-col border border-neutral-200 bg-white p-5 lg:w-auto lg:max-w-none"
            >
              <Stars count={review.stars} />
              {review.text ? (
                <p className="mt-3 flex-1 text-[15px] leading-relaxed text-neutral-700">
                  “{review.text}”
                </p>
              ) : (
                <p className="mt-3 flex-1 text-[15px] italic leading-relaxed text-neutral-500">
                  Rated us 5 stars on Google.
                </p>
              )}
              <footer className="mt-5 border-t border-neutral-100 pt-3">
                <p className="truncate text-sm font-bold text-neutral-950">
                  {review.name}
                </p>
                <p className="mt-0.5 text-xs uppercase tracking-wider text-neutral-500">
                  Google review · {review.date}
                </p>
              </footer>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
