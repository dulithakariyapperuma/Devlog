// @vitest-environment node
//
// Checks the rules for a link hung off an issue.
import { ANA, BEN, CAM, as, db, fillOffices, saveProject, startDatabase, uuid } from "./database";

const PORTAL = uuid(100), OTHER = uuid(101);
const ISSUE = uuid(500), OTHER_ISSUE = uuid(501), LINK = uuid(300);

const addIssue = (user: string, project: string, id = ISSUE) =>
    as(user, `insert into bug_reports (id, project_id, title, description, module, reported_by_id)
              values ($1, $2, 'Checkout fails', 'It returns a 500', 'Checkout', $3) returning id`,
        [id, project, user]);

const attach = (user: string, project: string, issue: string | null, id = LINK) =>
    as(user, `insert into links (id, project_id, title, url, issue_id, added_by_id)
              values ($1, $2, 'The failing log', 'https://docs.google.com/document/d/1', $3, $4) returning id`,
        [id, project, issue, user]);

describe("links on an issue", () => {
    beforeAll(() => startDatabase());
    afterAll(() => db.close());

    // Ana is the office admin. Ben leads the portal. Cam is on neither project.
    beforeEach(async () => {
        await fillOffices();
        await saveProject(ANA, PORTAL, { leads: [BEN] });
        await saveProject(ANA, OTHER);
        await addIssue(BEN, PORTAL);
        await addIssue(ANA, OTHER, OTHER_ISSUE);
    });

    it("keeps a link that belongs to an issue in the project's files", async () => {
        await attach(BEN, PORTAL, ISSUE);
        // It is an ordinary link, so it is in Files like any other.
        expect(await as(BEN, "select issue_id from links")).toEqual([{ issue_id: ISSUE }]);
        expect(await as(ANA, "select count(*)::int as n from links")).toEqual([{ n: 1 }]);
    });

    it("lets a link belong to no issue at all", async () => {
        await attach(BEN, PORTAL, null);
        expect(await as(BEN, "select issue_id from links")).toEqual([{ issue_id: null }]);
    });

    it("refuses to hang a link off an issue in another project", async () => {
        await expect(attach(BEN, PORTAL, OTHER_ISSUE)).rejects.toThrow(/another project/);
    });

    it("refuses to move a link onto an issue in another project", async () => {
        await attach(BEN, PORTAL, ISSUE);
        await expect(as(BEN, "update links set issue_id = $1 where id = $2", [OTHER_ISSUE, LINK]))
            .rejects.toThrow(/another project/);
    });

    it("refuses an issue that does not exist", async () => {
        await expect(attach(BEN, PORTAL, uuid(999))).rejects.toThrow(/another project/);
    });

    it("hides the link from someone who is not on the project", async () => {
        await attach(BEN, PORTAL, ISSUE);
        expect(await as(CAM, "select * from links")).toHaveLength(0);
    });

    it("keeps the link when its issue is deleted, and lets it go of the issue", async () => {
        await attach(BEN, PORTAL, ISSUE);
        await as(BEN, "delete from bug_reports where id = $1", [ISSUE]);
        expect(await as(BEN, "select issue_id from links")).toEqual([{ issue_id: null }]);
    });
});
