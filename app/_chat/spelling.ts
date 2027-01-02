/**
 * The number of edits between two words, where an edit adds, removes or replaces a letter, or swaps two letters that are
 * next to each other, which is a common typing mistake ("maroi").
 */
function editDistance(a: string, b: string): number {
    const rows = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => i === 0 ? j : j === 0 ? i : 0));

    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
                rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
            }
        }
    }

    return rows[a.length][b.length];
}

const wordsIn = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/**
 * Replaces words that are not in any title with the closest word that is. The most common word wins a tie.
 * Short words are left alone, since too many words are one letter apart. Returns null if nothing was changed.
 */
export function correctSpelling(text: string, titles: string[]): string | null {
    const counts = new Map<string, number>();
    titles.flatMap(wordsIn).forEach(word => counts.set(word, (counts.get(word) ?? 0) + 1));

    let changed = false;
    const corrected = wordsIn(text).map(word => {
        const allowed = word.length >= 7 ? 2 : word.length >= 4 ? 1 : 0;
        if (allowed === 0 || counts.has(word)) {
            return word;
        }

        const [closest] = [...counts]
            .map(([candidate, count]) => ({ candidate, count, distance: editDistance(word, candidate) }))
            .filter(match => match.distance <= allowed)
            .sort((a, b) => a.distance - b.distance || b.count - a.count);
        changed ||= !!closest;
        return closest?.candidate ?? word;
    });

    return changed ? corrected.join(' ') : null;
}
