// @vitest-environment node
//
// Checks who may set the link to where a project's team talks.
import { ANA, BEN, CAM, ZOE, as, db, fillOffices, saveProject, startDatabase, uuid } from "./database";

const PORTAL = uuid(100);
const SPACE = "https://chat.google.com/room/AAAA1234";

const linkOf = async (user: string) =>
    (await as(user, "select chat_link from projects where id = $1", [PORTAL]))[0]?.chat_link;

describe("the link to where the team talks", () => {
    beforeAll(() => startDatabase());
    afterAll(() => db.close());

    beforeEach(async () => {
        await fillOffices();
        await saveProject(ANA, PORTAL, { leads: [BEN] });
    });

    it("starts empty", async () => {
        expect(await linkOf(BEN)).toBe("");
    });

    it("lets anyone on the project set it", async () => {
        await as(BEN, "select save_chat_link($1, $2)", [PORTAL, SPACE]);
        expect(await linkOf(BEN)).toBe(SPACE);
    });

    it("lets an office admin set it too", async () => {
        await as(ANA, "select save_chat_link($1, $2)", [PORTAL, SPACE]);
        expect(await linkOf(ANA)).toBe(SPACE);
    });

    it("refuses someone who is not on the project", async () => {
        await expect(as(CAM, "select save_chat_link($1, $2)", [PORTAL, SPACE]))
            .rejects.toThrow(/can't change this project/);
    });

    it("refuses someone from another office", async () => {
        await expect(as(ZOE, "select save_chat_link($1, $2)", [PORTAL, SPACE]))
            .rejects.toThrow(/can't change this project/);
    });

    it("refuses a link that is not https, so it can't be read on the way", async () => {
        await expect(as(BEN, "select save_chat_link($1, $2)", [PORTAL, "http://chat.google.com/room/A"]))
            .rejects.toThrow(/https/);
    });

    it("refuses something that could run instead of open", async () => {
        await expect(as(BEN, "select save_chat_link($1, $2)", [PORTAL, "javascript:alert(1)"]))
            .rejects.toThrow(/https/);
    });

    it("lets the link be taken away again", async () => {
        await as(BEN, "select save_chat_link($1, $2)", [PORTAL, SPACE]);
        await as(BEN, "select save_chat_link($1, $2)", [PORTAL, "  "]);
        expect(await linkOf(BEN)).toBe("");
    });

    it("cannot be set by writing to the table directly", async () => {
        await expect(as(BEN, "update projects set chat_link = $1 where id = $2", [SPACE, PORTAL]))
            .rejects.toThrow(/permission denied/);
    });
});
