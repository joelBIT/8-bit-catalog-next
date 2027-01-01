import type { ReactElement } from "react";
import { Star } from "./Star";

import "./ReviewSummary.css";

/**
 * The average rating of a game as 5 stars, the last of them partly filled, followed by the number of reviews.
 */
export function ReviewSummary({ count, average }: { count: number, average: number }): ReactElement {
    return (
        <section className="review-summary" aria-label="Reviews">
            <span className="review-summary__stars" role="img" aria-label={`${Number(average.toFixed(1))} out of 5 stars`}>
                {Array.from({ length: 5 }, (_, index) => <Star key={index} width={Math.max(0, Math.min(1, average - index))} />)}
            </span>
            <span className="review-summary__border" />
            <p className="review-summary__text">Based on {count} {count === 1 ? "review" : "reviews"}</p>
        </section>
    );
}
