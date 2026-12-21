'use client';

import { ReactElement } from "react";
import { SiteLinks } from "./SiteLinks";
import { FooterLogo } from "./FooterLogo";

import "./Footer.css";

export function Footer(): ReactElement {

    return (
        <footer>
            <section id="footerComponents">
                <FooterLogo />
                <SiteLinks />
            </section>
            
            <article id="copyright">
                <h4 className="copyright__text"> &#169; {new Date().getFullYear()} Joel Rollny </h4>
            </article>
        </footer>
    );
}