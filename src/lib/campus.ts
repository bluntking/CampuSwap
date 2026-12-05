// Pure CampuSwap business rules and helpers (no network). Tested in src/lib/campus.test.ts.

export const ALLOWED_EMAIL_DOMAIN = "greatlakes.edu.in";

export function isCampusEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const parts = email.trim().toLowerCase().split("@");
  return parts.length === 2 && (parts[0]?.length ?? 0) > 0 && parts[1] === ALLOWED_EMAIL_DOMAIN;
}

export const BATCHES = [
  "PGDM 2026–28",
  "PGDM 2025–27",
  "PGPM 2026–27",
  "FPM/Executive",
  "Faculty/Staff",
] as const;
export type Batch = (typeof BATCHES)[number];

export type DealType = "sell" | "rent" | "freebie";
export const DEAL_TYPES: { value: DealType; label: string; hint: string }[] = [
  { value: "sell", label: "Sell", hint: "Set your price" },
  { value: "rent", label: "Rent / Lend", hint: "Temporary use" },
  { value: "freebie", label: "Freebie", hint: "Give it away · ₹0" },
];
export const DEAL_LABEL: Record<DealType, string> = {
  sell: "Sell",
  rent: "Rent / Lend",
  freebie: "Freebie",
};

export type Condition = "like_new" | "gently_used" | "well_used";
export const CONDITIONS: { value: Condition; label: string }[] = [
  { value: "like_new", label: "Like New" },
  { value: "gently_used", label: "Gently Used" },
  { value: "well_used", label: "Well Used (Works Great)" },
];
export const CONDITION_LABEL: Record<Condition, string> = {
  like_new: "Like New",
  gently_used: "Gently Used",
  well_used: "Well Used (Works Great)",
};

export type Urgency = "urgent_today" | "this_week" | "flexible";
export const URGENCIES: { value: Urgency; label: string; short: string }[] = [
  { value: "urgent_today", label: "Needed Urgent Today", short: "Urgent · Today" },
  { value: "this_week", label: "Needed This Week", short: "This Week" },
  { value: "flexible", label: "Flexible / Anytime", short: "Flexible" },
];
export const URGENCY_LABEL: Record<Urgency, string> = {
  urgent_today: "Needed Urgent Today",
  this_week: "Needed This Week",
  flexible: "Flexible / Anytime",
};
export const URGENCY_RANK: Record<Urgency, number> = { urgent_today: 0, this_week: 1, flexible: 2 };

/** A valid Indian mobile number: exactly 10 digits, starting 6–9. */
export function isValidWhatsapp(value: string): boolean {
  return /^[6-9]\d{9}$/.test(value);
}

/** Strips spaces, dashes, +91 / 91 / 0 prefixes so "+91 98765-43210" or "+91 09876543210" becomes "9876543210". */
export function normalizeWhatsapp(input: string): string {
  let digits = input.replace(/\D/g, "");
  while (digits.length > 10 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length >= 12 && digits.startsWith("91")) digits = digits.slice(2);
  while (digits.length > 10 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 10);
}

export function formatPhone(value: string): string {
  return value.length === 10 ? `+91 ${value.slice(0, 5)} ${value.slice(5)}` : value;
}

/** Freebies are always ₹0; prices can never be negative. */
export function resolvePrice(dealType: DealType, price: number): number {
  if (dealType === "freebie") return 0;
  if (!Number.isFinite(price) || price < 0) return 0;
  return Math.round(price * 100) / 100;
}

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
export function formatINR(value: number | string | null | undefined): string {
  const n = Number(value ?? 0);
  return inr.format(Number.isFinite(n) ? n : 0);
}

export function priceLabel(dealType: DealType, price: number | string): string {
  if (dealType === "freebie" || Number(price) === 0) return "Free";
  return formatINR(price);
}

export function discountPercent(
  price: number | string,
  mrp: number | string | null | undefined,
): number | null {
  const p = Number(price);
  const m = Number(mrp ?? 0);
  if (!Number.isFinite(p) || !Number.isFinite(m) || p < 0 || m <= 0 || m <= p) return null;
  return Math.round(((m - p) / m) * 100);
}

// ---------- WhatsApp ----------

export function buildWhatsappLink(phone: string, message: string): string {
  return `https://wa.me/91${phone}?text=${encodeURIComponent(message)}`;
}

export type InquiryTemplate = "availability" | "negotiate" | "claim_freebie" | "custom";

export const INQUIRY_TEMPLATES: { value: InquiryTemplate; label: string }[] = [
  { value: "availability", label: "Check availability" },
  { value: "negotiate", label: "Negotiate / bargain price" },
  { value: "claim_freebie", label: "Claim freebie" },
  { value: "custom", label: "Custom inquiry" },
];

export function listingMessage(
  template: InquiryTemplate,
  item: { title: string; deal_type: DealType; price: number | string },
  senderName: string,
): string {
  const intro = `Hi! I'm ${senderName} from Great Lakes (via CampuSwap).`;
  const what = `"${item.title}" (${DEAL_LABEL[item.deal_type]} · ${priceLabel(item.deal_type, item.price)})`;
  switch (template) {
    case "availability":
      return `${intro} Is your ${what} still available?`;
    case "negotiate":
      return `${intro} I'm interested in your ${what}. Would you be open to a slightly lower price?`;
    case "claim_freebie":
      return `${intro} I'd love to claim your freebie ${what}. When can I pick it up on campus?`;
    case "custom":
      return `${intro} About your ${what}: `;
  }
}

export function isoHelpMessage(
  iso: { item_name: string; max_budget: number | string | null },
  senderName: string,
): string {
  const budget = iso.max_budget != null ? ` (budget ${formatINR(iso.max_budget)})` : "";
  return `Hi! I'm ${senderName} from Great Lakes (via CampuSwap). I saw your ISO request for "${iso.item_name}"${budget} — I think I can help out!`;
}

// ---------- Lost & Found ----------

export type LostFoundKind = "lost" | "found";

export const LOST_FOUND_EXPIRE_DAYS = 7;
const LOST_FOUND_EXPIRE_MS = LOST_FOUND_EXPIRE_DAYS * 86_400_000;

export function isLostFoundExpired(
  post: { status: string; updated_at?: string | null; created_at: string },
  nowMs = Date.now(),
): boolean {
  if (post.status !== "open") return false;
  const lastTouchMs = Date.parse(post.updated_at ?? post.created_at);
  return nowMs - lastTouchMs > LOST_FOUND_EXPIRE_MS;
}

export function getLostFoundCutoffIso(nowMs = Date.now()): string {
  return new Date(nowMs - LOST_FOUND_EXPIRE_MS).toISOString();
}

export function lostFoundContactMessage(
  post: { kind: LostFoundKind; title: string },
  senderName: string,
): string {
  const label = post.kind === "lost" ? "lost" : "found";
  return `Hi! I'm ${senderName} from Great Lakes (via CampuSwap). I saw your ${label} item post for "${post.title}".`;
}

// ---------- Marketplace filtering & staleness ----------

export const STALE_LISTING_DAYS = 14;
const STALE_LISTING_MS = STALE_LISTING_DAYS * 86_400_000;

export function isListingStale(
  listing: { status: string; updated_at?: string | null; created_at: string },
  nowMs = Date.now(),
): boolean {
  if (listing.status !== "active") return false;
  const lastTouchMs = Date.parse(listing.updated_at ?? listing.created_at);
  return nowMs - lastTouchMs > STALE_LISTING_MS;
}

export function getStaleCutoffIso(nowMs = Date.now()): string {
  return new Date(nowMs - STALE_LISTING_MS).toISOString();
}

export type SortKey = "newest" | "price_asc" | "price_desc";
export type QuickFilter = "freebies" | "under500" | "rent";

export interface FilterableListing {
  title: string;
  description: string;
  category_slug: string;
  deal_type: DealType;
  price: number | string;
  created_at: string;
  updated_at?: string | null;
  status: string;
}

export interface MarketFilters {
  query: string;
  category: string | null;
  quick: QuickFilter[];
  sort: SortKey;
}

export function applyMarketFilters<T extends FilterableListing>(
  items: T[],
  f: MarketFilters,
  nowMs = Date.now(),
): T[] {
  const q = f.query.trim().toLowerCase();
  const out = items.filter((l) => {
    if (l.status !== "active") return false;
    if (isListingStale(l, nowMs)) return false;
    if (f.category && l.category_slug !== f.category) return false;
    if (f.quick.includes("freebies") && l.deal_type !== "freebie") return false;
    if (f.quick.includes("rent") && l.deal_type !== "rent") return false;
    if (f.quick.includes("under500") && Number(l.price) >= 500) return false;
    if (q && !`${l.title} ${l.description}`.toLowerCase().includes(q)) return false;
    return true;
  });
  return out.sort((a, b) => {
    if (f.sort === "price_asc") return Number(a.price) - Number(b.price);
    if (f.sort === "price_desc") return Number(b.price) - Number(a.price);
    return Date.parse(b.created_at) - Date.parse(a.created_at);
  });
}

export function sortIsoRequests<T extends { urgency: Urgency; created_at: string }>(
  items: T[],
): T[] {
  return [...items].sort(
    (a, b) =>
      URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency] ||
      Date.parse(b.created_at) - Date.parse(a.created_at),
  );
}
