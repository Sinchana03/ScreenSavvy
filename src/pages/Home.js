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
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;
        setLoading(true);
        Promise.all([
            tmdb.get(request.fetchTrending),
            tmdb.get(request.fetchComedyMovies),
            backend.get("/user/get"),
        ]).then(([trendingResponse, comedyResponse, userResponse]) => {
            if (!active) return;
            setTrending(trendingResponse.data.results);
            setComedy(comedyResponse.data.results);
            setWatchList(userResponse.data.arr);
        }).catch(() => {
            if (active) {
                setTrending([]);
                setComedy([]);
                setWatchList([]);
            }
        }).finally(() => { if (active) setLoading(false); });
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
                </>
            )}
        </>
    );
};

export default Home;
