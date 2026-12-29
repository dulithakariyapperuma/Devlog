import type { TaskStep } from "@/data/mockData";

/** The longest step the database accepts. */
export const STEP_LENGTH = 500;

/**
 * One step per line. Copied lists often come with their own numbers, bullets or
 * tick boxes, so those are taken off.
 */
export const linesToSteps = (text: string): string[] =>
    text
        .split("\n")
        .map((line) => line.replace(/^\s*(?:(?:[-*•]|\d{1,3}[.)])\s+)?(?:\[[ xX]?\]\s+)?/, "").trim().slice(0, STEP_LENGTH))
        .filter(Boolean);

/** Makes steps that come after the given position. */
export const newSteps = (texts: string[], after = 0): TaskStep[] =>
    texts.map((text, i) => ({ id: crypto.randomUUID(), position: after + i + 1, text, done: false }));
