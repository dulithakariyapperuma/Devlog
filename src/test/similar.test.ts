import { findSimilar, words, type PastItem } from "@/features/search/similar";

const past = (over: Partial<PastItem> & { id: string; title: string }): PastItem => ({
    kind: "Bug", area: "Checkout", text: "", solved: false, statusLabel: "Open",
    when: new Date("2026-06-01"), to: "/x", ...over,
});

/** A handful of old reports, the way a real project accumulates them. */
const HISTORY: PastItem[] = [
    past({
        id: "a", title: "Stripe webhook times out on refunds",
        text: "The refund webhook returns 504 after 30 seconds and Stripe retries it.",
        solved: true, statusLabel: "Fixed",
    }),
    past({
        id: "b", title: "Cart total wrong with a discount code",
        text: "The discount is taken off twice on the cart page.", area: "Cart",
    }),
    past({
        id: "c", title: "Logo is blurry on the login page",
        text: "The logo image is not retina on the login page.", area: "Branding",
    }),
];

describe("picking out the words that matter", () => {
    it("drops everyday words and keeps the telling ones", () => {
        expect(words("The button on the page does not work")).toEqual(["button", "page", "work"]);
    });

    it("keeps error codes and numbers", () => {
        expect(words("fails with a 504 and a 429")).toContain("504");
        expect(words("fails with a 504 and a 429")).toContain("429");
    });

    it("counts one word written two ways as the same word", () => {
        expect(words("refreshes")).toEqual(words("refresh"));
        expect(words("flickers")).toEqual(words("flicker"));
        expect(words("retrying")).toEqual(words("retry"));
    });
});

describe("finding what the team already wrote", () => {
    it("finds the old report behind a differently worded one", () => {
        const found = findSimilar(
            { title: "Refund webhook timing out", area: "Checkout", text: "Stripe keeps retrying, we get a 504." },
            HISTORY
        );
        expect(found[0]?.item.id).toBe("a");
    });

    it("says which words made it match", () => {
        const found = findSimilar(
            { title: "Stripe webhook timeout", area: "Checkout", text: "" },
            HISTORY
        );
        expect(found[0]?.shared).toContain("webhook");
    });

    it("stays quiet when nothing written before is close", () => {
        expect(findSimilar(
            { title: "Add a dark theme to the dashboard", area: "Design", text: "People want a dark theme." },
            HISTORY
        )).toEqual([]);
    });

    it("says nothing until there is enough to go on", () => {
        expect(findSimilar({ title: "Stripe", area: "", text: "" }, HISTORY)).toEqual([]);
        expect(findSimilar({ title: "", area: "", text: "" }, HISTORY)).toEqual([]);
    });

    it("has nothing to say about an empty history", () => {
        expect(findSimilar({ title: "Stripe webhook timeout", area: "Checkout", text: "" }, [])).toEqual([]);
    });

    it("never matches the item being edited against itself", () => {
        const draft = { title: "Stripe webhook times out on refunds", area: "Checkout", text: "" };
        expect(findSimilar(draft, HISTORY)[0]?.item.id).toBe("a");
        expect(findSimilar(draft, HISTORY.filter((p) => p.id !== "a"))).toEqual([]);
    });

    it("puts the already-answered one first when two match alike", () => {
        const two: PastItem[] = [
            past({ id: "open", title: "Webhook retry storm", text: "retry storm on refunds", solved: false }),
            past({ id: "fixed", title: "Webhook retry storm", text: "retry storm on refunds", solved: true, statusLabel: "Fixed" }),
        ];
        expect(findSimilar({ title: "Webhook retry storm on refunds", area: "Checkout", text: "" }, two)[0]?.item.id)
            .toBe("fixed");
    });

    it("gives back no more than it was asked for", () => {
        const many = Array.from({ length: 9 }, (_, i) =>
            past({ id: `n${i}`, title: "Stripe webhook times out on refunds", text: "504 retry" })
        );
        expect(findSimilar({ title: "Stripe webhook refund timeout 504", area: "Checkout", text: "" }, many, 3))
            .toHaveLength(3);
    });

    it("does not pull up a note that only shares one ordinary word", () => {
        const history: PastItem[] = [
            past({ id: "unrelated", title: "Token refresh loop in auth", text: "the auth token refresh loops", area: "Backend" }),
        ];
        expect(findSimilar({ title: "Chart redraws on every refresh", area: "Dashboard", text: "" }, history)).toEqual([]);
    });

    it("still pulls up a match on one rare word, such as an error code", () => {
        const history: PastItem[] = [
            past({ id: "rare", title: "Upload dies with ECONNRESET", text: "ECONNRESET from the storage host", solved: true }),
            ...HISTORY,
        ];
        const found = findSimilar({ title: "ECONNRESET", area: "", text: "seeing econnreset again" }, history);
        expect(found[0]?.item.id).toBe("rare");
    });

    it("counts a word every old report uses for less than a rare one", () => {
        // "page" is in all three; "webhook" is in one. A draft about pages
        // alone should not drag up the webhook report.
        const found = findSimilar({ title: "Something on the page", area: "", text: "page page" }, HISTORY);
        expect(found.map((m) => m.item.id)).not.toContain("a");
    });
});
