import { describe, expect, it } from "vitest";
import {
  applyMarketFilters,
  BATCHES,
  buildWhatsappLink,
  discountPercent,
  formatINR,
  formatPhone,
  getStaleCutoffIso,
  getLostFoundCutoffIso,
  isCampusEmail,
  isListingStale,
  isLostFoundExpired,
  isoHelpMessage,
  isValidWhatsapp,
  listingMessage,
  LOST_FOUND_EXPIRE_DAYS,
  lostFoundContactMessage,
  normalizeWhatsapp,
  priceLabel,
  resolvePrice,
  sortIsoRequests,
  STALE_LISTING_DAYS,
  type FilterableListing,
} from "./campus";

describe("Academic batches offered at signup", () => {
  it("does not offer PGPM 2025–26", () => {
    expect(BATCHES).not.toContain("PGPM 2025–26");
  });
  it("offers exactly the five current batches", () => {
    expect([...BATCHES]).toEqual([
      "PGDM 2026–28",
      "PGDM 2025–27",
      "PGPM 2026–27",
      "FPM/Executive",
      "Faculty/Staff",
    ]);
  });
});

describe("Great Lakes-only access", () => {
  it("accepts @greatlakes.edu.in accounts", () => {
    expect(isCampusEmail("aks.jain@greatlakes.edu.in")).toBe(true);
    expect(isCampusEmail("  Aks.Jain@GreatLakes.edu.in  ")).toBe(true);
  });
  it("rejects Gmail, look-alike domains, and empty values", () => {
    expect(isCampusEmail("aks@gmail.com")).toBe(false);
    expect(isCampusEmail("aks@fakegreatlakes.edu.in.evil.com")).toBe(false);
    expect(isCampusEmail("aks@notgreatlakes.edu.in")).toBe(false);
    expect(isCampusEmail("@greatlakes.edu.in")).toBe(false);
    expect(isCampusEmail("a@b@greatlakes.edu.in")).toBe(false);
    expect(isCampusEmail("")).toBe(false);
    expect(isCampusEmail(null)).toBe(false);
    expect(isCampusEmail(undefined)).toBe(false);
  });
});

describe("WhatsApp numbers", () => {
  it("must be 10-digit Indian mobile numbers", () => {
    expect(isValidWhatsapp("9876543210")).toBe(true);
    expect(isValidWhatsapp("6000000000")).toBe(true);
    expect(isValidWhatsapp("987654321")).toBe(false);
    expect(isValidWhatsapp("1234567890")).toBe(false);
    expect(isValidWhatsapp("5999999999")).toBe(false);
  });
  it("strips +91, 0091, 0, and spacing while preserving valid 910-prefix numbers", () => {
    expect(normalizeWhatsapp("+91 98765-43210")).toBe("9876543210");
    expect(normalizeWhatsapp("+91 09876543210")).toBe("9876543210");
    expect(normalizeWhatsapp("0091 9876543210")).toBe("9876543210");
    expect(normalizeWhatsapp("09876543210")).toBe("9876543210");
    expect(normalizeWhatsapp("9109876543")).toBe("9109876543");
  });
  it("formats 10-digit numbers and leaves non-10-digit strings unchanged", () => {
    expect(formatPhone("9876543210")).toBe("+91 98765 43210");
    expect(formatPhone("12345")).toBe("12345");
  });
  it("builds a wa.me link with the 91 country code and the encoded message", () => {
    expect(buildWhatsappLink("9876543210", "Hi there & bye")).toBe(
      "https://wa.me/919876543210?text=Hi%20there%20%26%20bye",
    );
  });
});

describe("Prices, formatting, and discounts", () => {
  it("freebies are always ₹0 and non-finite or negative prices clamp to 0", () => {
    expect(resolvePrice("freebie", 450)).toBe(0);
    expect(resolvePrice("sell", -50)).toBe(0);
    expect(resolvePrice("sell", Infinity)).toBe(0);
    expect(resolvePrice("sell", -Infinity)).toBe(0);
    expect(resolvePrice("sell", Number.NaN)).toBe(0);
    expect(resolvePrice("sell", 299.996)).toBe(300);
  });
  it("formats INR and handles null/non-finite inputs", () => {
    expect(formatINR(1500)).toBe("₹1,500");
    expect(formatINR(null)).toBe("₹0");
    expect(formatINR(undefined)).toBe("₹0");
    expect(formatINR(Infinity)).toBe("₹0");
    expect(priceLabel("freebie", 500)).toBe("Free");
    expect(priceLabel("sell", 0)).toBe("Free");
    expect(priceLabel("rent", 250)).toBe("₹250");
  });
  it("computes discount percentage only when MRP exceeds price", () => {
    expect(discountPercent(500, 1000)).toBe(50);
    expect(discountPercent(1000, 1000)).toBeNull();
    expect(discountPercent(1200, 1000)).toBeNull();
    expect(discountPercent(500, null)).toBeNull();
    expect(discountPercent(500, 0)).toBeNull();
    expect(discountPercent(Number.NaN, 1000)).toBeNull();
  });
});

describe("WhatsApp message templates", () => {
  const item = { title: "Kotler 16e", deal_type: "sell" as const, price: 350 };
  it("generates all listing inquiry templates", () => {
    expect(listingMessage("availability", item, "Aarav")).toContain("still available");
    expect(listingMessage("negotiate", item, "Aarav")).toContain("slightly lower price");
    expect(
      listingMessage("claim_freebie", { title: "Lamp", deal_type: "freebie", price: 0 }, "Aarav"),
    ).toContain("Free");
    expect(listingMessage("custom", item, "Aarav")).toContain("About your");
  });
  it("formats ISO help messages with and without max budget", () => {
    expect(isoHelpMessage({ item_name: "Calculator", max_budget: 600 }, "Diya")).toContain(
      "budget ₹600",
    );
    expect(isoHelpMessage({ item_name: "Calculator", max_budget: null }, "Diya")).not.toContain(
      "budget",
    );
  });
});

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

const L = (o: Partial<FilterableListing>): FilterableListing => ({
  title: "Item",
  description: "",
  category_slug: "misc",
  deal_type: "sell",
  price: 100,
  created_at: hoursAgo(96),
  status: "active",
  ...o,
});

describe("Marketplace filters", () => {
  const items = [
    L({
      title: "Kettle",
      description: "Electric 1.5L stainless",
      price: 400,
      category_slug: "appliances",
      created_at: hoursAgo(48),
    }),
    L({
      title: "Blazer",
      description: "Navy formal",
      price: 1500,
      deal_type: "rent",
      category_slug: "formals",
      created_at: hoursAgo(72),
    }),
    L({ title: "Old notes", price: 0, deal_type: "freebie", created_at: hoursAgo(24) }),
    L({ title: "Sold lamp", status: "sold" }),
    L({ title: "Stale chair", created_at: hoursAgo(15 * 24) }),
  ];
  const base = { query: "", category: null, quick: [], sort: "newest" as const };

  it("only shows active, non-stale items", () => {
    const titles = applyMarketFilters(items, base).map((i) => i.title);
    expect(titles).not.toContain("Sold lamp");
    expect(titles).not.toContain("Stale chair");
  });
  it("filters by query across title and description, category, freebies, and rent", () => {
    expect(
      applyMarketFilters(items, { ...base, query: "  stainless " }).map((i) => i.title),
    ).toEqual(["Kettle"]);
    expect(applyMarketFilters(items, { ...base, category: "formals" }).map((i) => i.title)).toEqual(
      ["Blazer"],
    );
    expect(applyMarketFilters(items, { ...base, quick: ["freebies"] }).map((i) => i.title)).toEqual(
      ["Old notes"],
    );
    expect(applyMarketFilters(items, { ...base, quick: ["rent"] }).map((i) => i.title)).toEqual([
      "Blazer",
    ]);
  });
  it("Under ₹500 keeps prices below 500", () => {
    expect(applyMarketFilters(items, { ...base, quick: ["under500"] }).map((i) => i.title)).toEqual(
      ["Old notes", "Kettle"],
    );
  });
  it("sorts by price low-to-high, high-to-low, and newest", () => {
    expect(applyMarketFilters(items, { ...base, sort: "price_asc" }).map((i) => i.title)).toEqual([
      "Old notes",
      "Kettle",
      "Blazer",
    ]);
    expect(applyMarketFilters(items, { ...base, sort: "price_desc" }).map((i) => i.title)).toEqual([
      "Blazer",
      "Kettle",
      "Old notes",
    ]);
    expect(applyMarketFilters(items, base).map((i) => i.title)).toEqual([
      "Old notes",
      "Kettle",
      "Blazer",
    ]);
  });
});

describe("Stale listings (14-day auto-hide)", () => {
  const now = Date.parse("2026-12-05T12:00:00.000Z");
  const fourteenDaysMs = STALE_LISTING_DAYS * 86_400_000;

  it("computes 14-day cutoff ISO timestamp", () => {
    expect(STALE_LISTING_DAYS).toBe(14);
    expect(getStaleCutoffIso(now)).toBe(new Date(now - fourteenDaysMs).toISOString());
  });

  it("marks active listings strictly older than 14 days since updated_at/created_at as stale", () => {
    const exactBoundary = new Date(now - fourteenDaysMs).toISOString();
    const oneMsPast = new Date(now - fourteenDaysMs - 1).toISOString();

    expect(isListingStale({ status: "active", created_at: exactBoundary }, now)).toBe(false);
    expect(isListingStale({ status: "active", created_at: oneMsPast }, now)).toBe(true);
    expect(
      isListingStale(
        {
          status: "active",
          created_at: "2026-10-01T00:00:00.000Z",
          updated_at: new Date(now - 2 * 86_400_000).toISOString(),
        },
        now,
      ),
    ).toBe(false);
    expect(isListingStale({ status: "sold", created_at: oneMsPast }, now)).toBe(false);
    expect(isListingStale({ status: "removed", created_at: oneMsPast }, now)).toBe(false);
  });

  it("hides stale listings in applyMarketFilters while keeping relisted items", () => {
    const stale = L({
      title: "Expired desk",
      created_at: new Date(now - 20 * 86_400_000).toISOString(),
      updated_at: new Date(now - 15 * 86_400_000).toISOString(),
    });
    const relisted = L({
      title: "Relisted fan",
      created_at: new Date(now - 25 * 86_400_000).toISOString(),
      updated_at: new Date(now - 1 * 86_400_000).toISOString(),
    });
    const result = applyMarketFilters(
      [stale, relisted],
      { query: "", category: null, quick: [], sort: "newest" },
      now,
    );
    expect(result.map((i) => i.title)).toEqual(["Relisted fan"]);
  });
});

describe("ISO wishboard", () => {
  it("puts urgent requests first", () => {
    const sorted = sortIsoRequests([
      { urgency: "flexible" as const, created_at: "2026-11-05T00:00:00Z" },
      { urgency: "urgent_today" as const, created_at: "2026-11-01T00:00:00Z" },
      { urgency: "this_week" as const, created_at: "2026-11-04T00:00:00Z" },
    ]);
    expect(sorted.map((s) => s.urgency)).toEqual(["urgent_today", "this_week", "flexible"]);
  });
});

describe("Lost & Found expiry and messaging", () => {
  it("marks open posts older than 7 days as expired and ignores resolved posts", () => {
    const now = Date.parse("2026-12-05T12:00:00Z");
    const sixDaysAgo = new Date(now - 6 * 86_400_000).toISOString();
    const eightDaysAgo = new Date(now - 8 * 86_400_000).toISOString();

    expect(LOST_FOUND_EXPIRE_DAYS).toBe(7);
    expect(isLostFoundExpired({ status: "open", created_at: sixDaysAgo }, now)).toBe(false);
    expect(isLostFoundExpired({ status: "open", created_at: eightDaysAgo }, now)).toBe(true);
    expect(
      isLostFoundExpired({ status: "open", created_at: eightDaysAgo, updated_at: sixDaysAgo }, now),
    ).toBe(false);
    expect(isLostFoundExpired({ status: "resolved", created_at: eightDaysAgo }, now)).toBe(false);
    expect(Date.parse(getLostFoundCutoffIso(now))).toBe(now - 7 * 86_400_000);
  });

  it("formats Lost & Found WhatsApp contact messages", () => {
    expect(lostFoundContactMessage({ kind: "lost", title: "Blue Hydroflask" }, "Meera")).toContain(
      'lost item post for "Blue Hydroflask"',
    );
    expect(lostFoundContactMessage({ kind: "found", title: "Room Keys" }, "Rohan")).toContain(
      'found item post for "Room Keys"',
    );
  });
});
