// @vitest-environment node
import { lock, pinProblem, unlock, type Locked } from "@/features/locked/lock";

const PIN = "839214";

describe("locking a note with a PIN", () => {
    it("gives back exactly what was locked", async () => {
        const text = "The client's own wording: ship by the 12th, no exceptions.";
        expect(await unlock(await lock(text, PIN), PIN)).toBe(text);
    });

    it("keeps accents, emoji and newlines intact", async () => {
        const text = "Résumé ✅\nSecond line\tand a tab";
        expect(await unlock(await lock(text, PIN), PIN)).toBe(text);
    });

    it("handles a long note without choking", async () => {
        const text = "x".repeat(200_000);
        expect(await unlock(await lock(text, PIN), PIN)).toBe(text);
    });

    it("refuses the wrong PIN instead of returning nonsense", async () => {
        const locked = await lock("secret", PIN);
        await expect(unlock(locked, "839215")).rejects.toThrow(/doesn't open this note/);
    });

    it("stores nothing that reveals the words", async () => {
        const locked = await lock("staging password is Lantern", PIN);
        const all = `${locked.salt}${locked.iv}${locked.body}`;
        expect(all).not.toContain("Lantern");
        expect(all).not.toContain("staging");
        expect(all).not.toContain(PIN);
    });

    it("locks the same words differently every time", async () => {
        const a = await lock("same words", PIN);
        const b = await lock("same words", PIN);
        expect(a.body).not.toBe(b.body);
        expect(a.salt).not.toBe(b.salt);
        expect(a.iv).not.toBe(b.iv);
    });

    it("notices if the locked text was tampered with", async () => {
        const locked = await lock("pay the invoice", PIN);
        const bytes = atob(locked.body).split("");
        bytes[0] = bytes[0] === "A" ? "B" : "A";
        const changed: Locked = { ...locked, body: btoa(bytes.join("")) };
        await expect(unlock(changed, PIN)).rejects.toThrow(/doesn't open this note/);
    });
});

describe("choosing a PIN", () => {
    it("accepts a reasonable one", () => {
        expect(pinProblem("839214")).toBeNull();
        expect(pinProblem("a longer passphrase")).toBeNull();
    });

    it("turns away ones that are quick to guess", () => {
        expect(pinProblem("")).toMatch(/Choose a PIN/);
        expect(pinProblem("1234")).toMatch(/6 characters at least/);
        expect(pinProblem("000000")).toMatch(/same character/);
        expect(pinProblem("123456")).toMatch(/too easy/);
        expect(pinProblem("654321")).toMatch(/too easy/);
    });
});
