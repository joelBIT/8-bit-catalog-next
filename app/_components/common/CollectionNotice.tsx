'use client';

import { ReactElement } from "react";
import { useCollection } from "@/app/_hooks";

import "./CollectionNotice.css";

/**
 * Tells the user when their collection could not be loaded or a change to it could not be saved. It is shown on every
 * page, since games are added and removed from many of them.
 */
export function CollectionNotice(): ReactElement | null {
    const { loadError, saveError, reloadFavourites, dismissSaveError } = useCollection();

    if (!loadError && !saveError) {
        return null;
    }

    return (
        <aside id="collectionNotice">
            {loadError &&
                <div role="alert" className="collection-notice">
                    <p className="message-failure"> Could not load your collection. </p>
                    <button type="button" className="button__link" onClick={reloadFavourites}> Try again </button>
                </div>
            }

            {saveError &&
                <div role="alert" className="collection-notice">
                    <p className="message-failure"> {saveError} </p>
                    <button type="button" className="button__link" onClick={dismissSaveError}> Dismiss </button>
                </div>
            }
        </aside>
    );
}
