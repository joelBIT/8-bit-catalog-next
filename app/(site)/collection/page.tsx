'use client';

import { ReactElement } from "react";
import { useCollection, useOptions } from "@/app/_hooks";
import { ScrollTopButton } from "@/app/_components/common";
import { SearchResultOptions } from "@/app/_components/search";
import { sortGames } from "@/app/_utils/utils";
import { GameCard } from "@/app/_components/games";
import { GameListEntry } from "@/app/_components/lists";

import "./page.css";

/**
 * Renders the current user's game collection as game cards either in Grid view or List view.
 */
export default function CollectionPage(): ReactElement {
    const { favouritesList, isLoading, loadError } = useCollection();
    const { sortOrder, gridView, numberGamesShowing } = useOptions();
    const collection = sortGames(favouritesList, sortOrder);

    if (collection.length < 1) {
        return (
            <main id="collectionPage">
                <CollectionHeading />

                {
                    isLoading
                        ? <p role="status" className="no-collection__text"> Loading collection... </p>
                        : <h1 className="no-collection__text"> {loadError ? "Could not load your collection" : "Collection is empty"} </h1>
                }

                <div className="darken-image-bottom" />
            </main>
        );
    }

    return (
        <main id="collectionPage">
            <CollectionHeading />

            {/* Choosing an order changes sortOrder, which sorts the collection above */}
            <SearchResultOptions searchResult={collection} setSortedGames={() => {}} />

            <section className={gridView ? "grid" : "list"}>
                {
                    collection.slice(0, numberGamesShowing).map(game =>
                        gridView ? <GameCard key={game.id} game={game} /> : <GameListEntry key={game.id} game={game} />
                    )
                }
            </section>

            <ScrollTopButton />
            <div className="darken-image-bottom" />
        </main>
    );
}

function CollectionHeading(): ReactElement {
    return (
        <section className="collection-heading">
            <div className="collection-title">
                Game Collection
            </div>
        </section>
    );
}