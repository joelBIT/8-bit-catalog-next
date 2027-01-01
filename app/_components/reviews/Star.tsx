import type { ReactElement } from "react";

/**
 * The supplied width parameter decides how much the star is filled, from 0 to 1.
 */
export function Star({ width }: { width: number }): ReactElement {
    return (
        <span className="star-rating">
            <span className="empty">☆</span>
            <span className="filled" style={{ width: `${width * 100}%` }}>★</span>
        </span>
    );
}
