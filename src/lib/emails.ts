// The emails that tell someone about a new task or an invite. DevLog doesn't send them:
// it opens the finished email in the sender's own Gmail, which costs nothing.
import { format, parseISO } from "date-fns";
import type { Project, Task, TeamMember } from "@/data/mockData";

export interface Email {
    to: string;
    subject: string;
    body: string;
}

const firstName = (person: TeamMember) => person.name.split(" ")[0];
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/** Never put a password, or the task's details, in here: email is not private. */
export function assignmentEmail(task: Task, project: Project, to: TeamMember, from: TeamMember, link: string): Email {
    const title = oneLine(task.title);
    return {
        to: to.email,
        subject: `New task for you: ${title} (${oneLine(project.name)})`,
        body: [
            `Hi ${firstName(to)},`,
            "",
            `${firstName(from)} gave you a task in DevLog.`,
            "",
            `Task: ${title}`,
            `Project: ${oneLine(project.name)}`,
            ...(task.dueDate ? [`Due: ${format(parseISO(task.dueDate), "EEEE d MMMM yyyy")}`] : []),
            ...(task.steps.length > 0 ? [`Steps: ${task.steps.length}`] : []),
            "",
            `Open it here: ${link}`,
            "",
            "Sign in to see the steps and files.",
        ].join("\n"),
    };
}

/** The sender adds the addresses in Gmail. */
export function inviteEmail(office: string, from: TeamMember, link: string, until: Date): Email {
    return {
        to: "",
        subject: `Join ${oneLine(office)} on DevLog`,
        body: [
            "Hi,",
            "",
            `${firstName(from)} invited you to ${oneLine(office)} on DevLog. Our projects, tasks, files and notes are there.`,
            "",
            `Open this link and create your account: ${link}`,
            "",
            `The link works until ${format(until, "EEEE d MMMM yyyy")}. Please don't pass it on.`,
        ].join("\n"),
    };
}

/** Opens Gmail with the email written. The sender still has to press Send. */
export const gmailUrl = ({ to, subject, body }: Email): string =>
    `https://mail.google.com/mail/?${new URLSearchParams({ view: "cm", fs: "1", to, su: subject, body })}`;

/** The same email in whatever mail app the computer or phone uses. */
export const mailAppUrl = ({ to, subject, body }: Email): string =>
    `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, "\r\n"))}`;
