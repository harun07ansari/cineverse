import { createContext, useContext, useEffect, useState, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { kind, name, date, ids } from "./engine";
const { VITE_SUPABASE_URL: endpoint, VITE_SUPABASE_PUBLISHABLE_KEY: key } =
  import.meta.env;
const Context = createContext(null);
export const useAccount = () => useContext(Context);
const tables = [
  "profiles",
  "preferences",
  "watchlist",
  "favorites",
  "watched",
  "ratings",
  "collections",
  "collection_items",
];
async function read(db, user) {
  return (
    await Promise.all(
      tables.map(async (table) => {
        let all = [];
        for (;;) {
          const { data, error } = await db
            .from(table)
            .select("*")
            .eq("user_id", user.id)
            .order(
              table === "collections"
                ? "name"
                : table === "profiles" || table === "preferences"
                  ? "user_id"
                  : "created_at",
              { ascending: false },
            )
            .range(all.length, all.length + 499);
          if (error) throw error;
          all.push(...data.map((r) => ({ ...r, table })));
          if (data.length < 500) return all;
        }
      }),
    )
  ).flat();
}
export function Account({ children }) {
  const [db, setDb] = useState(),
    [user, setUser] = useState(null),
    [ready, done] = useState(false),
    [msg, notify] = useState(""),
    [busy, lock] = useState(false),
    guard = useRef(false);
  const nav = useNavigate(),
    loc = useLocation(),
    client = useQueryClient();
  useEffect(() => {
    if (!endpoint || !key) {
      done(true);
      return;
    }
    let subscription,
      active = true;
    import("@supabase/supabase-js")
      .then(({ createClient }) => {
        if (!active) return;
        const db = createClient(endpoint, key);
        setDb(db);
        subscription = db.auth.onAuthStateChange((event, s) => {
          setUser(s?.user || null);
          done(true);
          if (event === "PASSWORD_RECOVERY") nav("/reset", { replace: true });
          if (event === "SIGNED_OUT")
            client.removeQueries({ queryKey: ["private"] });
        }).data.subscription;
      })
      .catch(() => {
        notify("Check Supabase configuration");
        done(true);
      });
    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (msg) {
      const t = setTimeout(() => notify(""), 4500);
      return () => clearTimeout(t);
    }
  }, [msg]);
  const queryKey = ["private", user?.id],
    q = useQuery({
      queryKey,
      queryFn: () => read(db, user),
      enabled: !!user,
      staleTime: 30000,
    });
  const rows = q.data || [],
    group = (table) => rows.filter((r) => r.table === table);
  async function save(fn, success = "Library updated") {
    if (!user) {
      nav("/login", { state: { from: loc.pathname + loc.search } });
      return false;
    }
    if (guard.current || !q.isSuccess) {
      notify("Wait for your library to load.");
      return false;
    }
    guard.current = true;
    lock(true);
    try {
      const { error } = await fn(db, user.id);
      if (error) throw error;
      await client.invalidateQueries({ queryKey });
      notify(success);
      return true;
    } catch (e) {
      notify(
        e.code === "23505" ? "Already exists." : e.message || "Save failed",
      );
      return false;
    } finally {
      guard.current = false;
      lock(false);
    }
  }
  function has(t, m, c) {
    return group(t).find(
      (r) =>
        r.tmdb_id === m.id &&
        r.media_type === kind(m) &&
        (!c || r.collection_id === c),
    );
  }
  function toggle(table, m, c, rating) {
    return save((db, user_id) => {
      const match = {
        user_id,
        media_type: kind(m),
        tmdb_id: m.id,
        ...(c ? { collection_id: c } : {}),
      };
      if (has(table, m, c) && !rating)
        return db.from(table).delete().match(match);
      const item = {
        id: m.id,
        media_type: kind(m),
        title: name(m),
        release_date: date(m),
        poster_path: m.poster_path,
        genre_ids: ids(m),
        original_language: m.original_language,
        vote_average: m.vote_average,
      };
      return db
        .from(table)
        .upsert({ ...match, item, ...(rating ? { rating } : {}) });
    });
  }
  return (
    <Context.Provider
      value={{
        db,
        user,
        ready,
        rows,
        group,
        prefs: group("preferences")[0] || {},
        has,
        toggle,
        save,
        busy,
        notify,
        loading: user && q.isPending,
      }}
    >
      {children}
      {q.isError && (
        <div className="toast">
          Library unavailable. Check database setup.{" "}
          <button onClick={() => q.refetch()}>Retry</button>
        </div>
      )}
      {msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
    </Context.Provider>
  );
}
