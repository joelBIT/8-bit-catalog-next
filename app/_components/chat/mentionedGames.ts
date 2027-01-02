import type { ChatGame } from "@/app/_chat/types";

const ROMAN_NUMERALS: Record<string, string> = { ii: "2", iii: "3", iv: "4", vi: "6", vii: "7", viii: "8", ix: "9" };

/** The words of a text, written so that a title and the ways it is usually shortened or respelled look the same. */
function normalize(text: string): string {
    const words = text.toLowerCase()
        .replace(/[-‐‑'’.]/g, "")               // "Pac-Man" and "Pacman", "Mario's" and "Marios", "Bros." and "Bros"
        .match(/[\p{L}\p{N}]+/gu) ?? [];
    return words.filter(word => word !== "the").map(word => ROMAN_NUMERALS[word] ?? word).join(" ");
}

/** The part of a title before its subtitle, or nothing if it has no subtitle. */
function withoutSubtitle(title: string): string | undefined {
    const [main, subtitle] = title.split(/:| - |\(/, 2);
    return subtitle === undefined ? undefined : main;
}

/** Replaces every place where the name stands as whole words, so that a shorter name cannot be found inside it. */
function take(text: string, name: string): string {
    return text.split(` ${name} `).join(" | ");
}

/**
 * The games that the answer names, with their whole title or without the subtitle. Longer names are looked for first, so
 * that "Double Dragon 2" does not also count as "Double Dragon". A shortened title that fits several games is not linked,
 * since there is no telling which one is meant.
 */
export function mentionedGames(answer: string, games: ChatGame[]): ChatGame[] {
    const unique = [...new Map(games.map(game => [game.id, game])).values()];
    const fullNames = unique.map(game => ({ id: game.id, name: normalize(game.title) }));
    const shortNames = unique.flatMap(game => {
        const short = withoutSubtitle(game.title);
        return short ? [{ id: game.id, name: normalize(short) }] : [];
    });
    // A shortened title is only used if no other game has it, as its whole title or shortened
    const names = [
        ...fullNames,
        ...shortNames.filter(short => short.name && ![...fullNames, ...shortNames].some(other => other.id !== short.id && other.name === short.name))
    ].filter(({ name }) => name).sort((a, b) => b.name.length - a.name.length);

    // Doubled spaces let two names that follow each other both be found
    let remaining = `  ${normalize(answer).split(" ").join("  ")}  `;
    const found = new Set<number>();
    for (const { id, name } of names) {
        const rest = take(remaining, name.split(" ").join("  "));
        if (rest !== remaining) {
            found.add(id);
            remaining = rest;
        }
    }

    return unique.filter(game => found.has(game.id));
}
