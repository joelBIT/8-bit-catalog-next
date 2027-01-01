'use client';

import { ReactElement, useEffect, useState } from "react";

import "./ScrollTopButton.css";

/**
 * This component only appear on screen after a certain y position and when scrolling upwards. When a user clicks on this
 * component the window scrolls to top.
 */
export function ScrollTopButton(): ReactElement {
    const [isVisible, setIsVisible] = useState<boolean>(false);

    useEffect(() => {
        let position = 0;                   // where the previous scroll event was

        function scroll(): void {
            setIsVisible(position > 1500 && window.scrollY >= 1500 && window.scrollY < position);
            position = window.scrollY;
        }

        window.addEventListener("scroll", scroll, false);

        return () => {
            window.removeEventListener("scroll", scroll, false);
        };
    }, []);

    function scrollToTop(): void {
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    }

    return (
        <>
            {
                isVisible ?
                    <section id="scrollTopButton-wrapper" onClick={scrollToTop}>
                        <span className="material-symbols-outlined"> keyboard_arrow_up </span>
                    </section>
                    : <></>

            }
        </>
    );
}