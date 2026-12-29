import { describe, expect, it } from "vitest";
import {
  STARTER_PACKAGES,
  blankEvent,
  calcTotals,
  eventConflicts,
  eventDays,
  finalizeQuote,
  formatEventTime,
  quotePackageFrom,
  validateQuote,
  type Platform,
  type Quote,
  type QuotePackage,
  type ShootEvent,
} from "@/lib/platform";

const pkg = (price: number, countInTotal: boolean): QuotePackage => ({
  id: String(price),
  sourceId: "",
  title: "P",
  price,
  countInTotal,
  team: [],
  materials: [],
  gift: "",
});

describe("package quotation totals", () => {
  it("counts only ticked packages and subtracts a rupee discount", () => {
    const t = calcTotals({ packages: [pkg(50000, true), pkg(20000, true), pkg(85000, false)], discount: 5000, advance: 80000 });
    expect(t).toEqual({ subtotal: 70000, discount: 5000, total: 65000, balance: -15000 });
  });

  it("caps the discount at the subtotal and validates it", () => {
    const input = { packages: [pkg(1000, true)], discount: 5000 };
    expect(calcTotals(input).total).toBe(0);
    const errors = validateQuote({ clientName: "A", phone: "9876543210", events: [blankEvent("Wedding")], ...input });
    expect(errors.discount).toBeTruthy();
    expect(validateQuote({ clientName: "A", phone: "123", events: [], packages: [] })).toEqual({
      events: expect.any(String),
      phone: expect.any(String),
      packages: expect.any(String),
    });
  });

  it("copies a catalogue package so later catalogue edits do not reach the quotation", () => {
    const master = { ...STARTER_PACKAGES[2]!, id: "m", description: "", serviceIds: [], active: true };
    const copy = quotePackageFrom(master);
    master.price = 1;
    master.team.push("Extra");
    expect(copy.price).toBe(85000);
    expect(copy.team).toHaveLength(5);
    expect(copy.team[0]).toEqual({ qty: 1, role: "Traditional Photographer" });
  });
});

describe("shoot events", () => {
  const ev = (name: string, over: Partial<ShootEvent> = {}): ShootEvent => ({ ...blankEvent(name), id: name, ...over });
  const quote = (id: string, over: Partial<Quote>): Quote => ({
    id, number: id, enquiryId: "", clientId: "c1", packageId: "", event: "Wedding", date: "", location: "",
    items: [], packages: [], discount: 0, advance: 0, terms: "", status: "Pending", createdAt: "", ...over,
  });

  it("sorts events, derives the overall dates and adds event prices to the total", () => {
    const q = finalizeQuote(
      quote("q", {
        events: [
          ev("Pre-wedding"),
          ev("Wedding", { date: "2027-02-12", location: "Pune", price: 40000 }),
          ev("Haldi", { date: "2027-02-10", location: "Home", price: 15000 }),
        ],
        packages: [pkg(20000, true)],
      }),
    );
    expect(q.events!.map((e) => e.name)).toEqual(["Haldi", "Wedding", "Pre-wedding"]);
    expect(q).toMatchObject({ date: "2027-02-10", endDate: "2027-02-12", location: "Home, Pune" });
    expect(q.items).toEqual([
      { name: "Haldi", price: 15000 },
      { name: "Wedding", price: 40000 },
      { name: "P", price: 20000 },
    ]);
    expect(calcTotals({ ...q, packages: q.packages! }).total).toBe(75000);
  });

  it("formats times, including events that end after midnight", () => {
    expect(formatEventTime(ev("a", { startTime: "18:00", endTime: "01:30" }))).toBe("6:00 PM – 1:30 AM (next day)");
    expect(formatEventTime(ev("a", { startTime: "00:05" }))).toBe("from 12:05 AM");
    expect(formatEventTime(ev("a"))).toBe("");
  });

  it("lists only real event days, not the gap between them", () => {
    const days = eventDays([
      ev("Pre-wedding", { date: "2027-01-05" }),
      ev("Haldi", { date: "2027-02-10" }),
      ev("Mehndi", { date: "2027-02-10" }),
    ]);
    expect(days).toEqual([
      { date: "2027-01-05", names: "Pre-wedding" },
      { date: "2027-02-10", names: "Haldi + Mehndi" },
    ]);
  });

  it("warns about other work on the same day only", () => {
    const other = quote("q1", { events: [ev("Reception", { date: "2027-02-10" }), ev("Haldi", { date: "2027-02-01" })] });
    const data = {
      clients: [{ id: "c1", name: "Sneha" }],
      quotes: [other, quote("q2", { status: "Rejected", date: "2027-02-10" })],
      bookings: [],
      assists: [{ photographer: "Ravi", event: "Birthday", date: "2027-02-09", endDate: "2027-02-10" }],
    } as unknown as Platform;
    expect(eventConflicts(data, ev("Wedding", { date: "2027-02-10" }))).toEqual([
      "Reception for Sneha (quotation sent, not confirmed)",
      "Assisting Ravi: Birthday",
    ]);
    // The gap between two events of one shoot is free.
    expect(eventConflicts(data, ev("Wedding", { date: "2027-02-05" }))).toEqual([]);
    expect(eventConflicts(data, ev("Wedding", { date: "" }))).toEqual([]);
    // A new version of a quotation does not clash with itself.
    data.quotes.push(quote("q3", { rootId: "q1", status: "Draft" }));
    expect(eventConflicts(data, ev("Wedding", { date: "2027-02-01" }), { quoteId: "q3" })).toEqual([]);
  });
});
