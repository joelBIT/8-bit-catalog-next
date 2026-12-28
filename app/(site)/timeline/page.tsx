'use client';

import { ReactElement, useEffect, useRef, useState } from "react";
import { TimelineEvent } from "@/app/_db/schema/timeline_events";
import { getTimelineEventsRequest } from "@/app/_client/client";

import "./page.css";

// How far down the page each year reaches: a year is active while the scroll position is below its end
const YEAR_ENDS = [[150, 1983], [400, 1985], [680, 1986], [920, 1987], [1200, 1990], [1450, 1995], [1700, 1997]] as const;
const LAST_YEAR = 2025;

// The events that show that the user is scrolling on their own again
const USER_INPUT_EVENTS = ["wheel", "touchstart", "mousedown", "keydown"] as const;

function yearAt(scrollY: number): number {
    return YEAR_ENDS.find(([end]) => scrollY < end)?.[1] ?? LAST_YEAR;
}

/**
 * Show some significant events in the history of the NES. Click on a specific year in the timeline to scroll to that year.
 */
export default function TimelinePage(): ReactElement {
    const [year, setYear] = useState<number>(1983);
    const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
    const modalRef = useRef<HTMLDialogElement>(null);
    // True from a click on a year until the user scrolls, so that the smooth scroll does not change the clicked year.
    // A ref keeps its value between renders, and the listeners added on the first render see changes to it.
    const followingClickRef = useRef<boolean>(false);
    const yearPositions = {"1983": 0, "1985": 252, "1986": 452, "1987": 682, "1990": 982, "1995": 1302, "1997": 1542, "2025": 1782} as {[key: string]: number};

    useEffect(() => {
        window.addEventListener("scroll", scroll, false);
        window.addEventListener("resize", closeModal, false);
        USER_INPUT_EVENTS.forEach(type => window.addEventListener(type, stopFollowingClick));

        getTimeline();

        return () => {
            window.removeEventListener("scroll", scroll, false);
            window.removeEventListener("resize", closeModal, false);
            USER_INPUT_EVENTS.forEach(type => window.removeEventListener(type, stopFollowingClick));
        };
    }, []);

    /**
     * Retrieve the timeline for the NES.
     */
    async function getTimeline(): Promise<void> {
        setTimeline(await getTimelineEventsRequest());
    }

    /**
     * Updates the active Year when the user scrolls along the Y-axis.
     */
    function scroll(): void {
        if (modalRef.current?.open) {
            modalRef.current?.close();      // Close modal if the modal is open when the user scrolls
        }

        if (!followingClickRef.current) {
            setYear(yearAt(window.scrollY));
        }
    }

    function stopFollowingClick(): void {
        followingClickRef.current = false;
    }

    /**
     * Close modal if it is still open when the viewport is wider than 520px.
     */
    function closeModal(): void {
        if (window.innerWidth >= 520) {
            modalRef.current?.close();
        }
    }

    function updateYear(year: number): void {
        setYear(year);
        followingClickRef.current = true;
        window.scrollTo({
            top: yearPositions[year],
            behavior: 'smooth'
        });
    }

    return (
        <main id="timelinePage">
            <section id="timeline-inner">
                <section id="timeline-container">
                    {
                        timeline?.map(event => 
                            <img 
                                src={"/timeline/" + event.image}
                                className={`backgroundImage ${year === event.year ? `b${year} display-element` : "hidden-element"}`} 
                                key={event.image}
                                alt="Timeline image"
                            />
                        )
                    }
                </section>

                <section id="timeline-years">
                    { 
                        timeline?.map(event => 
                            <article className="timeline-year" onClick={() => updateYear(event.year)} key={event.year}>
                                <h2 className={year === event.year ? "timeline-year__title active" : "timeline-year__title"}> { event.year } </h2>
                                <div className="hexagon" />
                            </article>
                        )
                    }
                </section>

                <dialog id="textModal" ref={modalRef} className="modal-dialog">
                    <form method="dialog" className="modal-content">
                        <h1 className="modal__title"> {timeline?.filter(event => event.year === year).map(event => event.title)[0]} </h1>
                        <h1 className="modal__text"> {timeline?.filter(event => event.year === year).map(event => event.text)[0]} </h1>
                        <span onClick={() => modalRef.current?.close()} className="closeButton" />
                    </form>
                </dialog>

                <section id="timeline-text">
                    { 
                        timeline?.map(event => 
                            <article className={`timeline-text ${year === event.year ? "display-element" : "hidden-element"}`} key={event.title}>
                                <h2 className="timeline-text__title"> {event.title} </h2>
                                <p className="timelinePage__paragraph"> {event.text} </p>
                                <button className="button__link" onClick={() => modalRef.current?.showModal()}> Show text </button>
                            </article>
                        )
                    }
                </section>
            </section>
        </main>
    );
}