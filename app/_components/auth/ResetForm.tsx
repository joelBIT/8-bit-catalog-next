'use client';

import { ReactElement, useState } from "react";
import Link from "next/link";
import { useSearchParams } from 'next/navigation';
import { authClient } from "@/app/auth-client";
import { URL_FORGOT_PAGE } from "@/app/_utils/utils";

/**
 * True if the error from Better Auth says the reset token is the problem (wrong, already used or expired), as opposed to
 * for example a password that is not accepted. Matches on the error code and, as a fallback, on the message.
 */
function isTokenError(error: { code?: string; message?: string }): boolean {
    return error.code === 'INVALID_TOKEN' || /token/i.test(error.message ?? '');
}

/**
 * Change an account password that has been reset. The old password is the password sent to the supplied email address when
 * performing a reset of an account password.
 *
 * This is the component that calls useSearchParams(), so the page must render it inside a Suspense boundary.
 */
export default function ResetForm(): ReactElement {
    const [isVisible, setVisible] = useState<boolean>(false);
    const [isVisibleRepeat, setVisibleRepeat] = useState<boolean>(false);
    const [newPassword, setNewPassword] = useState<string>('');
    const [confirmNewPassword, setConfirmNewPassword] = useState<string>('');
    const [success, setSuccess] = useState<boolean>(false);
    const [message, setMessage] = useState<string>('');
    const [showMessage, setShowMessage] = useState<boolean>(false);
    const [tokenRejected, setTokenRejected] = useState<boolean>(false);
    const searchParams = useSearchParams();
    const token = searchParams.get('token');

    if (!token) {
        return (
            <main id="resetPasswordPage">
                <h1 className="no-token__text"> No token found </h1>
            </main>
        );
    }

    // The server refused the token: the link is wrong, has already been used or has expired. Typing the password again cannot help,
    // so the form is replaced by an explanation and a way to get a new link.
    if (tokenRejected) {
        return (
            <main id="resetPasswordPage">
                <h1 className="no-token__text"> This link is invalid or has expired </h1>
                <h2 className="message-failure">Reset links can only be used once and stop working after a short time.</h2>
                <Link className="authButton" href={URL_FORGOT_PAGE}>
                    <span className="authButton__text"> Request a new link </span>
                </Link>
            </main>
        );
    }

    async function resetPassword() {
        if (!token) {
            return;
        }

        const { error } = await authClient.resetPassword({
            newPassword,
            token
        });

        if (error && isTokenError(error)) {
            setTokenRejected(true);
            return;
        }

        if (error) {
            setSuccess(false);
            setMessage("Could not update password");
        } else {
            setSuccess(true);
            setMessage("Password updated. You can close the window.");
        }

        setShowMessage(true);
        setTimeout(() => {
            setShowMessage(false);
            setMessage('');
        }, 5000);
    }

    let messageContent = <></>;

    if (showMessage) {
        messageContent =
            <>
                <h2 className={success ? "message-success message-fade" : "message-failure message-fade"}>
                    {message}
                </h2>
            </>
    }

    return (
        <main id="resetPasswordPage">
            <form id="resetPasswordForm" action={resetPassword}>               
                <h1 className="resetPasswordForm__title"> Change Password </h1>
                <section id="password-inputs">
    
                    <span id="password-requirements"> Passwords must </span>
                    <ul id="requirements-list">
                        <li> be at least 8 characters long </li>
                        <li> contain at least 1 number </li>
                    </ul>
                    <section className="input">
                        <input 
                            id="password"
                            name="password"
                            type={isVisible ? "text" : "password"}
                            placeholder="SET NEW PASSWORD"
                            className="form__field"
                            value={newPassword}
                            onChange={event => setNewPassword(event.target.value)}
                            autoComplete="none" 
                            required 
                        />
    
                        <span className="form__field-label">
                            New Password
                        </span>
    
                        <button 
                            type="button" 
                            className="material-symbols-outlined password-show" 
                            aria-label={isVisible ? "Hide password" : "Show password"}
                            onClick={() => setVisible(!isVisible)}
                        >
                            {isVisible ? "visibility_off" : "visibility"}
                        </button>
                    </section>
    
                    <section className="input">
                        <input 
                            id="passwordRepeat"
                            name="passwordRepeat"
                            type={isVisibleRepeat ? "text" : "password"}
                            placeholder="CONFIRM PASSWORD"
                            className="form__field"
                            value={confirmNewPassword}
                            onChange={event => setConfirmNewPassword(event.target.value)}
                            autoComplete="none" 
                            required 
                        />
    
                        <span className="form__field-label">
                            Confirm New Password
                        </span>
    
                        <button 
                            type="button" 
                            className="material-symbols-outlined password-show" 
                            aria-label={isVisibleRepeat ? "Hide password" : "Show password"}
                            onClick={() => setVisibleRepeat(!isVisibleRepeat)}
                        >
                            {isVisibleRepeat ? "visibility_off" : "visibility"}
                        </button>
                    </section>
                </section>
    
                <button className="authButton" type="submit" disabled={!token || confirmNewPassword !== newPassword || newPassword.length < 8}>
                    <span className="authButton__text"> Update </span>
                </button>
    
                {messageContent}
            </form>
        </main>
    );
}
