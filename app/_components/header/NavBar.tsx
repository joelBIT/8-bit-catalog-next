'use client';

import { ReactElement, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCollection } from "@/app/_hooks";
import { URL_TIMELINE_PAGE, URL_DASHBOARD_PAGE, URL_COLLECTION_PAGE, URL_HOME, URL_LOGIN_PAGE, URL_SEARCH_PAGE } from "@/app/_utils/utils";
import { DashboardDropdown } from "./DashboardDropdown";
import { Hamburger } from "./Hamburger";
import { signOut } from "@/app/_auth/client-functions";

import "./NavBar.css";

/**
 * Different NavBar options will be available depending on if the user is authenticated or not. Links for Search Page and
 * Favourites Page are always rendered. The remaining links are rendered depending on if the user is authenticated or not.
 */
export function NavBar({ authenticated, isAdmin } : { authenticated: boolean, isAdmin: boolean }): ReactElement {
    const { favouritesList } = useCollection();
    const [showDashboardDropdown, setShowDashboardDropdown] = useState<boolean>(false);
    const [isChecked, setIsChecked] = useState<boolean>(false);
    const [scrollPosition, setScrollPosition] = useState<number>(0);
    const pathname = usePathname();
    const router = useRouter();

    /**
     * Increase/reduce opacity when scrolling up/down at the top of the page. Should not be used when screen width is below 500px.
     */
    useEffect(() => {
        const headerElement = document.getElementById("header");
        if (headerElement && window.scrollY < 10 && window.screen.width > 500) {
            headerElement.style.setProperty('background-color', `rgba(0,0,0,0)`);
        }
        if (scrollPosition <= 700 && headerElement && window.screen.width > 500) {
            headerElement.style.setProperty('background-color', `rgba(0,0,0,${scrollPosition / 700})`);
        } else if (headerElement) {
            headerElement.style.setProperty('background-color', `rgba(0,0,0,1)`);
        }
    })

    useEffect(() => {
        window.addEventListener("scroll", trackVerticalScroll, false);

        return () => {
            window.removeEventListener("scroll", trackVerticalScroll, false);
        };
    }, []);

    /**
     * The hamburger menu only exists below 700px (see NavBar.css). When the window becomes wider the menu is closed, so it
     * is not open again when the window is made narrow again.
     */
    useEffect(() => {
        const wideScreen = window.matchMedia("(min-width: 701px)");
        const closeWhenWide = (event: MediaQueryListEvent) => {
            if (event.matches) {
                setIsChecked(false);
                setShowDashboardDropdown(false);
            }
        };

        wideScreen.addEventListener("change", closeWhenWide);
        return () => wideScreen.removeEventListener("change", closeWhenWide);
    }, []);

    /**
     * Keep track of vertical scroll in order to increase/decrease header opacity.
     */
    function trackVerticalScroll(): void {
        setScrollPosition(window.scrollY);
    }

    /**
     * Log out and update header to only show navbar links that are available to unauthenticated users. The user is sent to the
     * login page once, and only if the log out worked.
     */
    async function logout(): Promise<void> {
        await signOut(() => router.push(URL_LOGIN_PAGE));
        setIsChecked(false);
        router.refresh();
    }

    /**
     * Close Hamburger menu when choosing a menu alternative. It is always closed, never toggled: a click on a link can then
     * not leave the menu open, also when the menu is not visible (wide screens).
     */
    function closeMenu(): void  {
        setShowDashboardDropdown(false);
        setIsChecked(false);
    }

    const LINKS_FIRST = [
        {url: URL_HOME, render: true, title: "Home"},
        {url: URL_SEARCH_PAGE, render: true, title: "Games"}
    ];

    const LINKS_LAST = [
        {url: URL_TIMELINE_PAGE, render: true, title: "Timeline"},
        {url: URL_LOGIN_PAGE, render: !authenticated, title: "Sign In"},
        {url: URL_DASHBOARD_PAGE, render: authenticated, title: "Dashboard"}
    ];

    let logoutOption = <></>

    if (authenticated) {
        // The click is handled on the link only, and its normal navigation is cancelled: logging out sends the user to the login
        // page itself, so following the link as well would navigate twice (home and login) and also when the log out fails.
        logoutOption = 
            <li className="navbar__list-element">
                <Link
                    href={URL_LOGIN_PAGE}
                    className="navbar__list-element-link"
                    onClick={event => {
                        event.preventDefault();
                        void logout();
                    }}
                >
                    <h2 className="navbar__list-element-title"> 
                        Sign Out
                        <span className="material-symbols-outlined logout-icon"> logout </span>
                    </h2>
                </Link>
            </li>
    }
    
    return (
        <nav className="navbar">
            <ul className="navbar__list">
                {
                    LINKS_FIRST.filter(link => link.render).map(link =>
                        <li className="navbar__list-element" key={link.url} onClick={closeMenu}>
                            <Link 
                                href={link.url}
                                className={pathname === link.url ? `active navbar__list-element-link` : `navbar__list-element-link`}
                            >
                                <h2 className="navbar__list-element-title"> {link.title} </h2>
                            </Link>
                        </li>
                    )
                }

                <li className="navbar__list-element" key={URL_COLLECTION_PAGE} onClick={closeMenu}>
                    <Link 
                        href={URL_COLLECTION_PAGE}
                        className={pathname === URL_COLLECTION_PAGE ? `active navbar__list-element-link` : `navbar__list-element-link`}
                    >
                        <h2 id="favourite-link" className="navbar__list-element-title"> 
                            Collection
                            { 
                                favouritesList?.length > 0 ? 
                                    <p id="favourites-amount" className="material-symbols-outlined"> 
                                        {favouritesList?.length} 
                                    </p> : <></> 
                            }
                        </h2>
                    </Link>
                </li>

                {
                    LINKS_LAST.filter(link => link.render).map(link =>
                        link.url === URL_DASHBOARD_PAGE 
                            ?
                                <li className="navbar__list-element" key={link.url}>
                                    <div className="navbar__list-element-link">
                                        <h2 
                                            id="dashboard-title" 
                                            className="navbar__list-element-title"
                                            onClick={() => setShowDashboardDropdown(!showDashboardDropdown)}
                                        > 
                                            {link.title} 
                                            <span className={`material-symbols-outlined ${showDashboardDropdown ? "rotate-down" : "rotate-up"}`}>
                                                keyboard_arrow_down 
                                            </span>
                                        </h2>
                                        <DashboardDropdown show={showDashboardDropdown} isAdmin={isAdmin} closeMenu={closeMenu} />
                                    </div>
                                </li>
                            :
                                <li className="navbar__list-element" key={link.url} onClick={closeMenu}>
                                    <Link 
                                        href={link.url}
                                        className={pathname === link.url ? `active navbar__list-element-link` : `navbar__list-element-link`}
                                    >
                                        <h2 className="navbar__list-element-title"> 
                                            {link.title}
                                            {link.url === URL_LOGIN_PAGE ? <span className="material-symbols-outlined login-icon"> login </span> : ""}
                                        </h2>
                                    </Link>
                                </li>
                    )
                }

                { logoutOption }
            </ul>

            <Hamburger checked={isChecked} setCheck={setIsChecked}/>
        </nav>
    );
}
