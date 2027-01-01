'use client';

import { ReactElement, Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { LoginForm } from "@/app/_components/auth/LoginForm";
import { SignInError } from "@/app/_components/auth/SignInError";
import { URL_HOME } from "@/app/_utils/utils";
import { signInWithGoogle } from "@/app/_auth/client-functions";

import "./page.css";

/**
 * Page for signing in to an account.
 */
export default function LoginPage(): ReactElement {

    return (
        <main id="loginPage">
            <section id="loginPage-modal">
                <section id="loginPage-modal-back">
                    <Link href={URL_HOME} className="loginPage-link"> 
                        <span className="material-symbols-outlined"> arrow_back </span> 
                        <h2 className="loginPage-link__text"> Back to catalog </h2>
                    </Link>
                </section>

                <section id="loginPage-alternatives">
                    <article className="provider-login" onClick={() => void signInWithGoogle()}>
                        <Image src="/auth/google.png" alt="Google logo" width={40} height={40} className="provider-image" />
                        <h2 className="provider-text">Sign in with Google</h2>
                    </article>

                    {/* useSearchParams needs a Suspense boundary */}
                    <Suspense fallback={null}>
                        <SignInError />
                    </Suspense>

                    <p className="alternatives-text"> OR </p>

                    <LoginForm />
                </section>
            </section>
        </main>
    );
}