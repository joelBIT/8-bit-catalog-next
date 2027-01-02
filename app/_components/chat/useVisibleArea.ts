'use client';

import type { CSSProperties} from "react";
import { useEffect, useState } from "react";

/**
 * A phone's keyboard is drawn over the page without resizing it, so anything fixed to the bottom ends up behind it. This
 * measures what is still visible and returns it as CSS variables, for as long as it is active.
 */
export function useVisibleArea(isActive: boolean): CSSProperties | undefined {
    const [style, setStyle] = useState<CSSProperties>();

    useEffect(() => {
        const viewport = window.visualViewport;
        if (!isActive || !viewport) {
            return;
        }

        function measure(): void {
            const covered = Math.max(0, window.innerHeight - viewport!.height - viewport!.offsetTop);
            // A zoomed in page also has a smaller visible area, which the chat should not follow
            setStyle(viewport!.scale > 1.01 ? undefined : {
                "--visible-height": `${viewport!.height}px`,
                "--covered-height": `${covered}px`
            } as CSSProperties);
        }

        measure();
        viewport.addEventListener("resize", measure);
        viewport.addEventListener("scroll", measure);

        return () => {
            viewport.removeEventListener("resize", measure);
            viewport.removeEventListener("scroll", measure);
        };
    }, [isActive]);

    return style;
}
