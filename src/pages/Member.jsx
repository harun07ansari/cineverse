import { Link, useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import { Grid, Loading, Select } from "../components/ui";
import { useAccount } from "../lib/account";
import { genres, languages, regions } from "../lib/engine";
function Auth({ mode }) {
  const { db, user } = useAccount(),
    loc = useLocation(),
    nav = useNavigate(),
    [message, set] = useState(""),
    [busy, wait] = useState(false);
  const title = {
    login: "Sign in",
    register: "Create account",
    forgot: "Recover password",
    reset: "Set new password",
  }[mode];
  async function submit(e) {
    e.preventDefault();
    const { email, password } = Object.fromEntries(
      new FormData(e.currentTarget),
    );
    wait(true);
    set("");
    try {
      const { data, error } = await {
        login: () => db.auth.signInWithPassword({ email, password }),
        register: () =>
          db.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: location.origin + "/profile" },
          }),
        forgot: () =>
          db.auth.resetPasswordForEmail(email, {
            redirectTo: location.origin + "/reset",
          }),
        reset: () => db.auth.updateUser({ password }),
      }[mode]();
      if (error) throw error;
      if (mode === "forgot" || (mode === "register" && !data.session))
        set("Check your email for the next step.");
      else nav(loc.state?.from || "/profile", { replace: true });
    } catch (e) {
      set(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="auth">
      <div className="panel">
        <img width="50" src="/mark.svg" alt="" />
        <h1>{title}</h1>
        {!db ? (
          <p>
            Accounts require Supabase. Add the public URL and publishable key as
            described in the README, then restart the app.{" "}
            <Link to="/discover">Continue browsing</Link>
          </p>
        ) : mode === "reset" && !user ? (
          <Link to="/forgot">Request a fresh recovery link</Link>
        ) : (
          <form onSubmit={submit} className="space-y-5">
            {mode !== "reset" && (
              <label>
                Email
                <input
                  autoComplete="email"
                  name="email"
                  type="email"
                  required
                />
              </label>
            )}
            {mode !== "forgot" && (
              <label>
                Password
                <input
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  name="password"
                  type="password"
                  required
                  minLength={mode === "login" ? 1 : 8}
                  placeholder="At least 8 characters"
                />
              </label>
            )}
            <button disabled={busy} className="btn w-full">
              {busy ? "Please wait…" : title}
            </button>
            <p role="status">{message}</p>
            {mode === "login" ? (
              <div className="line">
                <Link to="/forgot">Forgot password?</Link>
                <Link state={loc.state} to="/register">
                  Register
                </Link>
              </div>
            ) : (
              <Link to="/login">Sign in</Link>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
function Profile() {
  const { db, user, prefs, group, save, busy, notify, toggle } = useAccount(),
    nav = useNavigate();
  const [gs, set] = useState(prefs.genres || []),
    [language, lang] = useState(prefs.language || ""),
    [region, reg] = useState(prefs.region || "IN");
  const [tab, choose] = useState("watched");
  return (
    <>
      <div className="line">
        <h1>My profile</h1>
        <button
          onClick={async () => {
            const { error } = await db.auth.signOut({ scope: "local" });
            if (error) notify(error.message);
            else nav("/");
          }}
        >
          Sign out
        </button>
      </div>
      <p>{user.email}</p>
      <div className="my-5 flex gap-5">
        <Link to="/watchlist">Watchlist</Link>
        <Link to="/favorites">Favorites</Link>
      </div>
      <form
        className="panel"
        onSubmit={async (e) => {
          e.preventDefault();
          const display_name = e.target.display.value.trim();
          await save(async (db, user_id) => {
            const a = await db
              .from("profiles")
              .upsert({ user_id, display_name });
            if (a.error) return a;
            return db
              .from("preferences")
              .upsert({ user_id, language, region, genres: gs });
          }, "Profile saved");
        }}
      >
        <div className="filters">
          <label>
            Display name
            <input
              name="display"
              required
              maxLength={50}
              pattern=".*\S.*"
              defaultValue={group("profiles")[0]?.display_name || ""}
            />
          </label>
          <Select
            label="Language"
            options={languages}
            value={language}
            onChange={lang}
          />
          <Select
            label="Region"
            options={regions}
            all={false}
            value={region}
            onChange={reg}
          />
        </div>
        <h3>Preferred genres</h3>
        <div className="chips">
          {Object.entries(genres).map(([k, g]) => (
            <button
              type="button"
              key={k}
              aria-pressed={gs.includes(+k)}
              onClick={() =>
                set(gs.includes(+k) ? gs.filter((i) => i !== +k) : [...gs, +k])
              }
            >
              {g}
            </button>
          ))}
        </div>
        <button className="btn" disabled={busy}>
          Save profile
        </button>
      </form>
      <h2>Collections</h2>
      <form
        className="search my-5"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.target,
            name = form.listname.value.trim();
          if (
            name &&
            (await save((db, user_id) =>
              db.from("collections").insert({ user_id, name }),
            ))
          )
            form.reset();
        }}
      >
        <input
          aria-label="Collection name"
          name="listname"
          placeholder="New collection name"
          maxLength={60}
          required
        />
        <button>Create</button>
      </form>
      <div className="chips">
        {[
          ["watched", "History"],
          ["ratings", "My ratings"],
          ...group("collections").map((c) => [c.id, c.name]),
        ].map(([id, label]) => (
          <button key={id} aria-pressed={tab === id} onClick={() => choose(id)}>
            {label}
          </button>
        ))}
      </div>
      {tab === "watched" ? (
        <Grid items={group(tab).map((r) => r.item)} />
      ) : tab === "ratings" ? (
        group(tab).length ? (
          group(tab).map((r) => (
            <p className="panel" key={r.media_type + r.tmdb_id}>
              <Link to={"/" + r.media_type + "/" + r.tmdb_id}>
                {r.item.title}
              </Link>{" "}
              · {r.rating}/10
            </p>
          ))
        ) : (
          <p>No ratings yet.</p>
        )
      ) : (
        <>
          <button
            onClick={async () => {
              if (
                confirm("Delete collection and its entries?") &&
                (await save((db, user_id) =>
                  db.from("collections").delete().match({ id: tab, user_id }),
                ))
              )
                choose("watched");
            }}
          >
            Delete collection
          </button>
          <Grid
            items={group("collection_items")
              .filter((r) => r.collection_id === tab)
              .map((r) => r.item)}
          />
          <p className="note">
            Open a title to add or remove it from this collection.
          </p>
        </>
      )}
    </>
  );
}
export default function Member({ mode }) {
  const { loading, group } = useAccount();
  if (!["watchlist", "favorites", "profile"].includes(mode))
    return <Auth mode={mode} />;
  return (
    <div className="page">
      {loading ? (
        <Loading />
      ) : mode === "profile" ? (
        <Profile />
      ) : (
        <>
          <h1>{mode === "favorites" ? "Favorites" : "Watchlist"}</h1>
          <Grid items={group(mode).map((r) => r.item)} />
        </>
      )}
    </div>
  );
}
