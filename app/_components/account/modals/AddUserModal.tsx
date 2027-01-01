'use client';

import { ReactElement, useActionState, useEffect, useRef, useState } from "react";
import { createMember } from "@/app/_actions/members";
import { StateMessage } from "@/app/_components/common";

import "./AddUserModal.css";

/**
 * This modal is used by admin in admin pages when creating a new member. Creating a new account and user this way bypasses the email
 * verification process.
 */
export function AddUserModal({ close }: { close: () => void }): ReactElement {
    const [state, formAction, isPending] = useActionState(createMember, { message: '', success: false });
    const [isVisible, setVisible] = useState<boolean>(false);
    const [name, setName] = useState<string>('');
    const [email, setEmail] = useState<string>('');
    const [password, setPassword] = useState<string>('');
    const modalRef = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        if (!modalRef.current?.open) {
            modalRef.current?.showModal();
        }
    }, [])

    // The fields are controlled so what the admin typed is kept when adding the member fails. They are emptied when it worked.
    const [handledState, setHandledState] = useState(state);
    if (state !== handledState) {           // a new result from the action. React renders again with the fields below
        setHandledState(state);
        if (state.success) {
            setName('');
            setEmail('');
            setPassword('');
        }
    }
    
    // Only closes the dialog. Its close event then tells the parent, the same way as when it is closed with Escape.
    function closeModal(): void {
        modalRef.current?.close();
    }

    return (
        <dialog id="addUserModal" ref={modalRef} className="modal-dialog" onClose={close}>
            <form action={formAction} className="modal-content">
                <h1 className="modal__text"> Add member </h1>

                <section className="input">
                    <input 
                        id="name"
                        name="name" 
                        type="text"
                        value={name}
                        onChange={event => setName(event.target.value)}
                        placeholder="SET NAME"
                        className="form__field"
                        autoComplete="off" 
                        maxLength={100}
                        required 
                    />

                    <span className="form__field-label">
                        Name
                    </span>
                </section>

                <section className="input">
                    <input 
                        id="email"
                        name="email" 
                        type="email"
                        value={email}
                        onChange={event => setEmail(event.target.value)}
                        placeholder="SET EMAIL"
                        className="form__field"
                        autoComplete="off" 
                        required 
                    />

                    <span className="form__field-label">
                        Email
                    </span>
                </section>

                <section className="input">
                    <input 
                        id="password"
                        name="password"
                        type={isVisible ? "text" : "password"}
                        value={password}
                        onChange={event => setPassword(event.target.value)}
                        placeholder="SET PASSWORD"
                        className="form__field"
                        autoComplete="new-password" 
                        minLength={8}
                        required 
                    />

                    <span className="form__field-label">
                        Password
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

                <StateMessage state={state} />
                
                <span onClick={closeModal} className="closeButton" />
                <button type="submit" className="button__link" disabled={isPending}> {isPending ? 'Adding...' : 'Confirm'} </button>
            </form>
        </dialog>
    );
}
