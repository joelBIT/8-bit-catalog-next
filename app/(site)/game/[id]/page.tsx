import { ReactElement } from "react";
import { notFound } from "next/navigation";
import Image from 'next/image';
import Link from "next/link";
import { convertDateToString, coverUrl } from "@/app/_utils/utils";
import { parseRecordId } from "@/app/_utils/ids";
import { getGameById } from "@/app/_db/games-db";
import { getReviewSummary } from "@/app/_db/reviews-db";
import { ReviewSummary } from "@/app/_components/reviews/ReviewSummary";
import { Game } from "@/app/_db/schema/games";
import { FavouriteButton, PlayButton } from "@/app/_components/games";
import ErrorPage from "@/app/_components/common/ErrorPage";

import "./page.css";

/**
 * Page containing information about a specific game.
 */
export default async function GamePage({params}: {params: Promise<{ id: string }>}): Promise<ReactElement> {
    const { id } = await params;
    const gameId = parseRecordId(id);
    if (gameId === null) {
        notFound();         // not a possible id, so there is nothing to look up
    }
    let game: Game | undefined;
    
    try {
        game = await getGameById(gameId);
    } catch (error) {
        console.log(error);
        return ( <ErrorPage text={`Could not load game with id ${id}`} /> )
    }

    if (!game) {
        notFound();
    }

    // The page is useful without the reviews, so a failure only leaves them out
    const reviews = await getReviewSummary(gameId).catch(error => {
        console.log(error);
        return null;
    });

    return (
        <main id="gamePage">
            <figure className="gamePage-figure">
                <Image 
                    src={coverUrl(game.cover)}
                    unoptimized
                    className="gamePage-image"
                    alt="Game Cover"
                    width={100}
                    height={300}
                />

                <section className="game-heading">
                    <h2 className="game-released"> {convertDateToString(game.releaseDate)} </h2>
                    <h2 className="game-title"> {game.title} </h2>
                    {reviews && <ReviewSummary count={reviews.count} average={reviews.average} />}
                </section>
            </figure>

            <section className="game-content">
                <section className="game-overview">
                    <h1 className="overview-title">Overview</h1>

                    <p className="game-description">
                        {game.description}
                    </p>
                </section>

                <section className="game-metadata">
                    <ul className="metadata-list">
                        <FavouriteButton game={game} />

                        <li className="list-item">
                            <h3 className="item-heading"> COVER </h3>
                            <span className="item-text">
                                <Link 
                                    href={coverUrl(game.cover)} 
                                    target="_blank" 
                                    className="item-text item-link" 
                                    title="Open cover in new tab"
                                >
                                    {game.cover.slice(0, 30)}
                                </Link>
                            </span>
                            
                        </li>
                        
                        <li className="list-item">
                            <h3 className="item-heading"> RELEASE DATE </h3>
                            <h3 className="item-text published"> {convertDateToString(game.releaseDate)} </h3>
                        </li>
                                    
                        <li className="list-item">
                            <h3 className="item-heading"> MAX PLAYERS </h3>
                            <h3 className="item-text"> {game.players} </h3>
                        </li>

                        <li className="list-item">
                            <h3 className="item-heading"> GENRE </h3>
                            <h3 className="item-text"> {game.category} </h3>
                        </li>

                        <li className="list-item">
                            <h3 className="item-heading"> PUBLISHER </h3>
                            <h3 className="item-text"> {game.publisher} </h3>
                        </li>

                        <li className="list-item">
                            <h3 className="item-heading"> DEVELOPER </h3>
                            <h3 className="item-text"> {game.developer} </h3>
                        </li>

                        <PlayButton game={game} />
                    </ul>
                </section>
            </section>

            <div className="darken-image-bottom" />
        </main>
    )
}
