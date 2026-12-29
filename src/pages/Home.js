import React, { useEffect, useState } from "react";
import Navbar from "../components/Navbar";
import Carousel from "../components/Carousel";
import request from "../request";
import tmdb from "../axios";
import backend from "../backend";
import { useAuth } from "../AuthProvider";

const Home = () => {
    const { user } = useAuth();
    const [watchList, setWatchList] = useState([]);
    const [details, setDetails] = useState([]);
    const [trending, setTrending] = useState([]);
    const [comedy, setComedy] = useState([]);
    const [romance, setRomance] = useState([]);
    const [thriller, setThriller] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;
        setLoading(true);
        Promise.allSettled([
            tmdb.get(request.fetchTrending),
            tmdb.get(request.fetchComedyMovies),
            tmdb.get(request.fetchRomanceMovies),
            tmdb.get(request.fetchThrillerMovies),
        ]).then((results) => {
            if (!active) return;
            const setResults = (result, setter) => {
                setter(result.status === "fulfilled" ? result.value.data.results || [] : []);
            };
            setResults(results[0], setTrending);
            setResults(results[1], setComedy);
            setResults(results[2], setRomance);
            setResults(results[3], setThriller);
        }).finally(() => { if (active) setLoading(false); });

        // A backend wake-up or outage should not hide the public movie rows.
        backend.get("/user/get")
            .then(({ data }) => { if (active) setWatchList(data.arr || []); })
            .catch(() => { if (active) setWatchList([]); });
        return () => { active = false; };
    }, [user]);

    useEffect(() => {
        let active = true;
        if (!watchList.length) {
            setDetails([]);
            return () => { active = false; };
        }
        Promise.all(watchList.map(item => tmdb.get(`${item.type}/${item.id}`)))
            .then(responses => {
                if (active) setDetails(responses.map((response, index) => ({
                    ...response.data, media_type: watchList[index].type,
                })));
            }).catch(() => { if (active) setDetails([]); });
        return () => { active = false; };
    }, [watchList]);

    return (
        <>
            <Navbar />
            {loading ? <div className="flex justify-center items-center min-h-screen bg-gray-900 text-white">Loading...</div> : (
                <>
                    {details.length > 0 && <Carousel title="Watch List" items={details} />}
                    <Carousel title="Trending Movies & Shows" items={trending} />
                    <Carousel title="Comedy Movies" items={comedy} type="movie" />
                    <Carousel title="Romance Movies" items={romance} type="movie" />
                    <Carousel title="Thriller Movies" items={thriller} type="movie" />
                </>
            )}
        </>
    );
};

export default Home;
