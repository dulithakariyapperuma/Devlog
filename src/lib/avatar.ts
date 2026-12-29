const AVATAR_COLORS = [
    "from-violet-500 to-indigo-500",
    "from-emerald-500 to-teal-500",
    "from-rose-500 to-pink-500",
    "from-amber-500 to-orange-500",
    "from-sky-500 to-blue-500",
];

/** The same person always gets the same colour. Works for any id, including UUIDs. */
export function avatarColor(id: string): string {
    let sum = 0;
    for (const char of id) sum += char.charCodeAt(0);
    return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}
