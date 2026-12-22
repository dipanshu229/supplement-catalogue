const BASE = import.meta.env.BASE_URL || "/";

export const FREE_GIFT_THRESHOLD = 9999;
export const FREE_GIFT_NAME = "TruNativ Everyday Protein 400g";
export const FREE_GIFT_MRP = 1499;
export const FREE_GIFT_IMAGE = `${BASE}products/trunativ-everyday-protein.jpg`;

/** Gift unlocks on the payable amount (after any coupon discount). */
export const isFreeGiftEligible = (payableAmount: number) =>
  payableAmount >= FREE_GIFT_THRESHOLD;
