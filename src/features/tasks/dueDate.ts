import { differenceInCalendarDays, format, isSameYear, parseISO } from "date-fns";
import type { Task } from "@/data/mockData";

/** "Today", "Tomorrow", "8 Jan", or "8 Jan 2027" in another year. */
export function dueLabel(dueDate: string, now = new Date()): string {
    const day = parseISO(dueDate);
    const daysLeft = differenceInCalendarDays(day, now);
    if (daysLeft === 0) return "Today";
    if (daysLeft === 1) return "Tomorrow";
    return format(day, isSameYear(day, now) ? "d MMM" : "d MMM yyyy");
}

/** True once the day itself is over and the task is still open. */
export const isLate = (task: Pick<Task, "dueDate" | "status">, now = new Date()): boolean =>
    Boolean(task.dueDate) && task.status !== "done" && differenceInCalendarDays(parseISO(task.dueDate!), now) < 0;

/** Soonest first. Tasks without a date come last. */
export const byDueDate = (a: Task, b: Task): number =>
    (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") || b.createdAt.getTime() - a.createdAt.getTime();
