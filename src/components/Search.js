import React, { useState, useEffect } from "react";
import axios from "../axios";
import Carousel from "./Carousel";


const Search = ({ searchQuery, onReset }) => {
    const [searchResults, setSearchResults] = useState([]);

    useEffect(() => {
        let active = true;
        if (!searchQuery) {
            setSearchResults([]);
            return () => { active = false; };
        }
        const fetchSearchResults = async () => {
            try {
                const [moviesResponse, tvResponse] = await Promise.all([
                    axios.get("search/movie", { params: { query: searchQuery } }),
                    axios.get("search/tv", { params: { query: searchQuery } }),
                ]);
                const movies = moviesResponse.data.results.map(movie => ({ ...movie, media_type: "movie" }));
                const tvShows = tvResponse.data.results.map(tv => ({ ...tv, media_type: "tv" }));
                if (active) setSearchResults([...movies, ...tvShows]);
            } catch (error) {
                if (active) setSearchResults([]);
            }
        };
        fetchSearchResults();
        return () => { active = false; };
    }, [searchQuery]);

    return (
        <div className="p-8 bg-gray-900">
            {searchResults.length > 0 ? (
                <Carousel title="Search Results" items={searchResults} />
            ) : (
                <div className="text-center text-white">
                    {searchQuery ? "No results found." : "Start typing to search..."}
                </div>
            )}
            <button onClick={onReset} className="mt-4 text-yellow-500 underline">
                Clear Search
            </button>
        </div>
    );
};

export default Search;
