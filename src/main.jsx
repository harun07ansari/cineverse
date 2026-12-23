import React, { lazy, Suspense, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  NavLink,
  useLocation,
  Navigate,
} from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig, motion } from "framer-motion";
import {
  Menu,
  Search,
  Bookmark,
  ChevronDown,
  Sparkles,
  UserRound,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "@fontsource/bebas-neue";
import "./style.css";
import { Account, useAccount } from "./lib/account";
import { Modal, SearchBox, Loading } from "./components/ui";
import Home from "./pages/Home";
const Discover = lazy(() => import("./pages/Discover")),
  Details = lazy(() => import("./pages/Details")),
  Tools = lazy(() => import("./pages/Tools")),
  Member = lazy(() => import("./pages/Member"));
export const labs = {
  "mood-match": "Mood Match AI",
  "pick-for-me": "Pick For Me",
  "movies-like": "Movies Like This",
  blend: "Blend AI",
  "movie-map": "Movie Map",
  "watch-order": "Watch Order",
  compare: "Compare",
  ott: "Streaming Guide",
};
const main = {
  "": "Home",
  discover: "Discover",
  movies: "Movies",
  "web-series": "Web Series",
  tv: "TV Shows",
};
function Logo() {
  return (
    <Link to="/" className="logo">
      <img src="/mark.svg" width="37" alt="" />
      CINEVERSE
    </Link>
  );
}
function Shell() {
  const { user, ready } = useAccount(),
    loc = useLocation(),
    [popup, set] = useState("");
  React.useEffect(() => {
    set("");
    window.scrollTo(0, 0);
  }, [loc.key]);
  const links = (obj) =>
    Object.entries(obj).map(([k, v]) => (
      <NavLink onClick={() => set("")} key={k} to={"/" + k}>
        {v}
      </NavLink>
    ));
  return (
    <>
      <a className="sr-only focus:not-sr-only" href="#main">
        Skip to content
      </a>
      <header>
        <button
          aria-label="Navigation"
          className="lg:hidden"
          onClick={() => set("Menu")}
        >
          <Menu />
        </button>
        <Logo />
        <nav>
          {links(main)}
          <button onClick={() => set("Cine tools")}>
            <Sparkles size={16} color="#ac89ff" /> Cine Tools{" "}
            <ChevronDown size={15} />
          </button>
        </nav>
        <div className="flex items-center gap-3 sm:gap-6 ml-auto">
          <button aria-label="Search" onClick={() => set("Search")}>
            <Search />
          </button>
          <Link
            className="hidden sm:block"
            aria-label="Watchlist"
            to="/watchlist"
          >
            <Bookmark />
          </Link>
          <Link className="btn small" to={user ? "/profile" : "/login"}>
            <UserRound size={16} />
            {user ? "Profile" : "Sign in"}
          </Link>
        </div>
      </header>
      {popup && (
        <Modal title={popup} close={() => set("")}>
          {popup === "Search" ? (
            <SearchBox />
          ) : (
            <div className="menu">
              {popup === "Menu" && links(main)}
              {links({
                ...labs,
                watchlist: "Watchlist",
                favorites: "Favorites",
                profile: "Profile",
              })}
            </div>
          )}
        </Modal>
      )}
      <main id="main">
        <Suspense fallback={<Loading />}>
          <motion.div
            key={loc.pathname}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <Routes>
              <Route path="/" element={<Home />} />
              {["discover", "movies", "tv", "web-series", "ott"].map((p) => (
                <Route key={p} path={p} element={<Discover mode={p} />} />
              ))}
              {["movie", "tv"].map((p) => (
                <Route
                  key={p}
                  path={p + "/:id"}
                  element={<Details type={p} />}
                />
              ))}
              {Object.entries(labs)
                .filter(([p]) => p !== "ott")
                .map(([p, v]) => (
                  <Route
                    key={p}
                    path={p}
                    element={<Tools mode={p} title={v} />}
                  />
                ))}
              {[
                "profile",
                "watchlist",
                "favorites",
                "login",
                "register",
                "forgot",
                "reset",
              ].map((p, i) => (
                <Route
                  key={p}
                  path={p}
                  element={
                    !ready ? (
                      <Loading />
                    ) : i < 3 && !user ? (
                      <Navigate
                        to="/login"
                        state={{ from: loc.pathname }}
                        replace
                      />
                    ) : (
                      <Member mode={p} />
                    )
                  }
                />
              ))}
              <Route
                path="*"
                element={
                  <div className="page">
                    <h1>Page missing</h1>
                    <Link to="/">Return home</Link>
                  </div>
                }
              />
            </Routes>
          </motion.div>
        </Suspense>
      </main>
      <footer>
        <Logo />
        <p>Discover. Explore. Experience.</p>
        <div className="flex gap-5 flex-wrap my-6">{links(labs)}</div>
        <h3 className="font-bold mb-3">Credits</h3>
        <a href="https://www.themoviedb.org">
          <img src="/tmdb.svg" width="108" alt="TMDB" />
        </a>
        <p>
          This product uses the TMDB API but is not endorsed or certified by
          TMDB. Streaming availability provided by JustWatch.
        </p>
      </footer>
    </>
  );
}
class Boundary extends React.Component {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <div className="page">
        This view couldn't load. <a href="/">Restart CINEVERSE</a>
      </div>
    ) : (
      this.props.children
    );
  }
}
const client = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 300000, retry: 1, refetchOnWindowFocus: false },
  },
});
createRoot(document.querySelector("#root")).render(
  <Boundary>
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <QueryClientProvider client={client}>
          <Account>
            <Shell />
          </Account>
        </QueryClientProvider>
      </BrowserRouter>
    </MotionConfig>
  </Boundary>,
);
