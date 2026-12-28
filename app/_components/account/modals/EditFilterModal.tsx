'use client';

import { FormEvent, ReactElement, useEffect, useRef, useState } from "react";

import "./EditFilterModal.css";

export function EditFilterModal({ filterValue, confirm, close }: { filterValue: string, confirm: (value: string) => void, close: (toggle: boolean) => void }): ReactElement {
    const [showMessage, setShowMessage] = useState<boolean>();
    const [value, setValue] = useState<string>(filterValue);
    const modalRef = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        if (!modalRef.current?.open) {
            modalRef.current?.showModal();
        }
    }, [])
    
    // Only closes the dialog. Its close event then tells the parent, the same way as when it is closed with Escape.
    function closeModal(): void {
        modalRef.current?.close();
    }

    /** Runs for both the Update button and Enter in the text field. */
    function confirmAdd(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        if (value.length > 2) {
            setShowMessage(false);
            confirm(value);
            closeModal();
        } else {
            setShowMessage(true);
        }
    }
    
    return (
        <dialog id="editFilterModal" ref={modalRef} className="modal-dialog" onClose={() => close(true)}>
            <form onSubmit={confirmAdd} noValidate className="modal-content">
                <h1 className="modal__text"> Update filter value </h1>
                
                { 
                    showMessage ? 
                        <h2 className="message-failure">
                            Value must be at least 3 characters
                        </h2> : <></> 
                }

                <input 
                    id="filterValueInput" 
                    className="input-field"
                    type="text" 
                    required
                    value={value}
                    onChange={e => setValue(e.target.value)}
                    placeholder="Filter value" 
                />
                
                <span onClick={closeModal} className="closeButton" />
                <button type="submit" className="authButton"> Update </button>
            </form>
        </dialog>
    );
}