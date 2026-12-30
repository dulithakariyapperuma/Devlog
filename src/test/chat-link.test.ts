import { chatPlace, cleanChatLink } from "@/features/chat/chatLink";

describe("knowing where the team talks", () => {
    it("names the places a team is likely to use", () => {
        expect(chatPlace("https://chat.google.com/room/AAAA1234").label).toBe("Google Chat");
        expect(chatPlace("https://chat.whatsapp.com/ABCdef123").label).toBe("WhatsApp");
        expect(chatPlace("https://wa.me/94771234567").label).toBe("WhatsApp");
        expect(chatPlace("https://ifinity.slack.com/archives/C01").label).toBe("Slack");
        expect(chatPlace("https://teams.microsoft.com/l/channel/19:abc").label).toBe("Microsoft Teams");
        expect(chatPlace("https://t.me/joinchat/abc").label).toBe("Telegram");
    });

    it("falls back to the site's name when it doesn't know it", () => {
        const place = chatPlace("https://chat.example.com/room/1");
        expect(place.known).toBe(false);
        expect(place.label).toBe("chat.example.com");
    });

    it("doesn't mistake a lookalike host for the real one", () => {
        expect(chatPlace("https://whatsapp.com.evil.test/group").known).toBe(false);
        expect(chatPlace("https://notslack.com/x").known).toBe(false);
    });
});

describe("tidying a pasted chat link", () => {
    it("adds https when someone leaves it off", () => {
        expect(cleanChatLink("chat.google.com/room/AAAA")).toBe("https://chat.google.com/room/AAAA");
    });

    it("keeps a link that is already right", () => {
        expect(cleanChatLink(" https://chat.whatsapp.com/ABC ")).toBe("https://chat.whatsapp.com/ABC");
    });

    it("treats an empty box as removing the link", () => {
        expect(cleanChatLink("")).toBe("");
        expect(cleanChatLink("   ")).toBe("");
    });

    it("refuses plain http, so the link can't be read on the way", () => {
        expect(cleanChatLink("http://chat.google.com/room/AAAA")).toBeNull();
    });

    it("refuses anything that could run instead of open", () => {
        expect(cleanChatLink("javascript:alert(1)")).toBeNull();
        expect(cleanChatLink("data:text/html,<script>")).toBeNull();
    });

    it("refuses a link carrying a name and password", () => {
        expect(cleanChatLink("https://user:secret@chat.google.com/room/A")).toBeNull();
    });

    it("refuses something that isn't a link", () => {
        expect(cleanChatLink("ask Iman on WhatsApp")).toBeNull();
        expect(cleanChatLink("whatsapp")).toBeNull();
    });
});
