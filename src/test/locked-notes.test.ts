// @vitest-environment node
//
// A locked note belongs to the person who wrote it, and to nobody else.
import { ANA, BEN, CAM, ZOE, as, db, fillOffices, saveProject, startDatabase, uuid } from "./database";

const PORTAL = uuid(200);

const write = (who: string, title: string) =>
    as(who, "insert into locked_notes (project_id, title, salt, iv, body) values ($1, $2, 'c2FsdA==', 'aXY=', 'Ym9keQ==') returning id",
        [PORTAL, title]);

const mine = async (who: string) => (await as(who, "select title from locked_notes order by title")).map((r) => r.title);

describe("locked notes", () => {
    beforeAll(() => startDatabase());
    afterAll(() => db.close());

    beforeEach(async () => {
        await fillOffices();
        await saveProject(ANA, PORTAL, { leads: [BEN], people: [BEN, CAM] });
    });

    it("comes back to the person who wrote it", async () => {
        await write(BEN, "My own thinking");
        expect(await mine(BEN)).toEqual(["My own thinking"]);
    });

    it("is invisible to everyone else on the project", async () => {
        await write(BEN, "My own thinking");
        expect(await mine(CAM)).toEqual([]);
    });

    it("is invisible to the office admin", async () => {
        await write(BEN, "My own thinking");
        expect(await mine(ANA)).toEqual([]);
    });

    it("is invisible to another office", async () => {
        await write(BEN, "My own thinking");
        expect(await mine(ZOE)).toEqual([]);
    });

    it("cannot be written in somebody else's name", async () => {
        await expect(as(BEN,
            "insert into locked_notes (project_id, author_id, title, salt, iv, body) values ($1, $2, $3, 'c2FsdA==', 'aXY=', 'Ym9keQ==')",
            [PORTAL, CAM, "Not mine"]))
            .rejects.toThrow(/row-level security|violates/i);
    });

    it("cannot be written on a project you are not on", async () => {
        await expect(write(ZOE, "Sneaking in")).rejects.toThrow(/row-level security|violates/i);
    });

    it("cannot be changed by anyone else", async () => {
        await write(BEN, "My own thinking");
        const changed = await as(CAM, "update locked_notes set body = 'aGFjaw==' returning id");
        expect(changed).toHaveLength(0);
    });

    it("cannot be deleted by anyone else", async () => {
        await write(BEN, "My own thinking");
        await as(CAM, "delete from locked_notes");
        expect(await mine(BEN)).toEqual(["My own thinking"]);
    });

    // Turned away twice over: the rule refuses it, and the column is not
    // granted either, so neither alone has to be right.
    it("cannot be handed to somebody else", async () => {
        await write(BEN, "My own thinking");
        await expect(as(BEN, "update locked_notes set author_id = $1", [CAM]))
            .rejects.toThrow(/row-level security|permission denied/i);
    });

    it("lets its writer rewrite and delete it", async () => {
        await write(BEN, "My own thinking");
        await as(BEN, "update locked_notes set title = 'Second thoughts', body = 'bmV3'");
        expect(await mine(BEN)).toEqual(["Second thoughts"]);
        await as(BEN, "delete from locked_notes");
        expect(await mine(BEN)).toEqual([]);
    });

    it("goes when the project goes", async () => {
        await write(BEN, "My own thinking");
        await as(ANA, "delete from projects where id = $1", [PORTAL]);
        expect(await mine(BEN)).toEqual([]);
    });

    it("notes when it was last changed", async () => {
        await write(BEN, "My own thinking");
        const [before] = await as(BEN, "select updated_at from locked_notes");
        await as(BEN, "update locked_notes set body = 'bmV3'");
        const [after] = await as(BEN, "select updated_at from locked_notes");
        const when = (row: { updated_at: unknown }) => new Date(String(row.updated_at)).getTime();
        expect(when(after as { updated_at: unknown })).toBeGreaterThanOrEqual(when(before as { updated_at: unknown }));
    });
});

describe("what the old database held", () => {
    beforeAll(() => startDatabase());
    afterAll(() => db.close());

    it("no longer has a place for passwords or one-to-one chat", async () => {
        const left = await as(ANA,
            "select table_name from information_schema.tables where table_schema = 'public' and table_name in ('logins', 'login_access', 'login_history', 'direct_messages')");
        expect(left).toEqual([]);
    });
});
