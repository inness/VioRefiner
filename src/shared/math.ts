/** Rounds to an integer and limits it to min…max. */
export const clampInt = (v: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(v)));
