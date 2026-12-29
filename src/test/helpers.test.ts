import { patchToRow } from "@/features/bugs/bugService";
import { captureInvite, codeFromInput, pendingInvite } from "@/lib/invite";
import { avatarColor } from "@/lib/avatar";

describe("changing a bug report", () => {
    it("sends only the field that changed", () => {
        expect(patchToRow({ status: "resolved" })).toEqual({ status: "resolved" });
    });

    it("clears a field that was emptied", () => {
        expect(patchToRow({ assigneeId: undefined })).toEqual({ assignee_id: null });
    });
});

describe("invite links", () => {
    it("accepts a whole link or just the code", () => {
        expect(codeFromInput(" https://app.example.com/?invite=abc123 ")).toBe("abc123");
        expect(codeFromInput("https://app.example.com/?a=1&invite=abc123#top")).toBe("abc123");
        expect(codeFromInput("abc123")).toBe("abc123");
    });

    it("remembers the invite and removes it from the address bar", () => {
        window.history.replaceState(null, "", "/?invite=abc123&tab=team");
        captureInvite();
        expect(pendingInvite()).toBe("abc123");
        expect(window.location.search).toBe("?tab=team");
    });
});

it("gives every kind of id an avatar colour", () => {
    expect(avatarColor("f3b1c9d2-0000-4000-8000-000000000000")).toMatch(/^from-/);
    expect(avatarColor("")).toMatch(/^from-/);
});
