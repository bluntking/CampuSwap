import { describe, expect, it } from "vitest";
import {
  applyMarketFilters,
  BATCHES,
  buildWhatsappLink,
  isCampusEmail,
  isValidWhatsapp,
  normalizeWhatsapp,
  resolvePrice,
  sortIsoRequests,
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
    expect(isCampusEmail("Aks.Jain@GreatLakes.edu.in")).toBe(true);
  });
  it("rejects Gmail and look-alike domains", () => {
    expect(isCampusEmail("aks@gmail.com")).toBe(false);
    expect(isCampusEmail("aks@fakegreatlakes.edu.in.evil.com")).toBe(false);
    expect(isCampusEmail("aks@notgreatlakes.edu.in")).toBe(false);
  });
});

describe("WhatsApp numbers", () => {
  it("must be 10-digit Indian mobile numbers", () => {
    expect(isValidWhatsapp("9876543210")).toBe(true);
    expect(isValidWhatsapp("987654321")).toBe(false);
    expect(isValidWhatsapp("1234567890")).toBe(false);
  });
  it("strips +91 and spacing", () => {
    expect(normalizeWhatsapp("+91 98765-43210")).toBe("9876543210");
  });
  it("builds a wa.me link with the 91 country code and the encoded message", () => {
    expect(buildWhatsappLink("9876543210", "Hi there & bye")).toBe(
      "https://wa.me/919876543210?text=Hi%20there%20%26%20bye",
    );
  });
});

describe("Prices", () => {
  it("freebies are always ₹0", () => {
    expect(resolvePrice("freebie", 450)).toBe(0);
  });
  it("prices cannot be negative", () => {
    expect(resolvePrice("sell", -50)).toBe(0);
    expect(resolvePrice("sell", 300)).toBe(300);
  });
});

const L = (o: Partial<FilterableListing>): FilterableListing => ({
  title: "Item",
  description: "",
  category_slug: "misc",
  deal_type: "sell",
  price: 100,
  created_at: "2026-11-01T00:00:00Z",
  status: "active",
  ...o,
});

describe("Marketplace filters", () => {
  const items = [
    L({
      title: "Kettle",
      price: 400,
      category_slug: "appliances",
      created_at: "2026-11-03T00:00:00Z",
    }),
    L({
      title: "Blazer",
      price: 1500,
      deal_type: "rent",
      category_slug: "formals",
      created_at: "2026-11-02T00:00:00Z",
    }),
    L({ title: "Old notes", price: 0, deal_type: "freebie", created_at: "2026-11-04T00:00:00Z" }),
    L({ title: "Sold lamp", status: "sold" }),
  ];
  const base = { query: "", category: null, quick: [], sort: "newest" as const };

  it("only shows active items", () => {
    expect(applyMarketFilters(items, base).map((i) => i.title)).not.toContain("Sold lamp");
  });
  it("Under ₹500 keeps prices below 500", () => {
    expect(applyMarketFilters(items, { ...base, quick: ["under500"] }).map((i) => i.title)).toEqual(
      ["Old notes", "Kettle"],
    );
  });
  it("sorts by price low to high", () => {
    expect(applyMarketFilters(items, { ...base, sort: "price_asc" }).map((i) => i.title)).toEqual([
      "Old notes",
      "Kettle",
      "Blazer",
    ]);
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
