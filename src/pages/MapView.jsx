import { useEffect, useRef, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { date, name, url } from "../lib/engine";
import { Poster } from "../components/ui";
const colors = {
  Franchise: "#fbbf24",
  Director: "#a78bfa",
  Cast: "#22d3ee",
  Themes: "#fb7185",
  Genre: "#4ade80",
};
export default function MapView({ seed, data }) {
  const [filter, choose] = useState("All"),
    [page, go] = useState(0);
  const [focus, select] = useState(1),
    [flat, set] = useState(false),
    [spin, rotate] = useState(false);
  const root = useRef(),
    motion = useRef(false);
  motion.current = spin;
  const { edges, partial } = data;
  const matches = useMemo(
    () => edges.filter((x) => filter === "All" || x.types.includes(filter)),
    [edges, filter],
  );
  const visible = useMemo(
    () => matches.slice(page * 6, page * 6 + 6),
    [matches, page],
  );
  const list = useMemo(
    () => [seed, ...visible.map((x) => x.movie)],
    [seed, visible],
  );
  const active = list[focus] || seed,
    edge = visible[focus - 1];
  const change = (i) => {
    select(i);
    rotate(false);
  };
  const tint = (i) =>
    i ? colors[filter === "All" ? visible[i - 1].types[0] : filter] : "#8b5cf6";
  useEffect(() => {
    if (flat || !visible.length) return;
    const el = root.current,
      labels = el.querySelectorAll("button");
    let renderer;
    try {
      renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      set(true);
      return;
    }
    el.prepend(renderer.domElement);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(50, 1, 0.1, 100);
    camera.position.z = 12;
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.addEventListener("start", () => rotate(false));
    controls.autoRotateSpeed = 0.55;
    controls.enablePan = false;
    controls.minDistance = 6;
    controls.maxDistance = 40;
    const ray = new T.Raycaster();
    function hit(e) {
      const r = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera(
        new T.Vector2(
          ((e.clientX - r.left) / r.width) * 2 - 1,
          1 - ((e.clientY - r.top) / r.height) * 2,
        ),
        camera,
      );
      const target = ray.intersectObjects(
        scene.children.filter((o) => o.isMesh),
      )[0];
      if (target)
        change(points.findIndex((p) => p.equals(target.object.position)));
    }
    renderer.domElement.addEventListener("click", hit);
    let lastFit = 12;
    const resize = new ResizeObserver(() => {
      camera.aspect = el.clientWidth / el.clientHeight;
      const fit = Math.min(38, Math.max(12, 13 / camera.aspect));
      camera.position.setLength(
        Math.min(40, (camera.position.length * fit) / lastFit),
      );
      lastFit = fit;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    });
    resize.observe(el);
    scene.add(new T.AmbientLight(0xd6caff, 1.1));
    const sun = new T.DirectionalLight(0xffffff, 3);
    sun.position.set(3, 6, 4);
    scene.add(sun);
    const points = list.map((m, i) => {
      const theta = (2 * Math.PI * (i - 1)) / (list.length - 1) - Math.PI / 2;
      const p = i
        ? new T.Vector3(
            Math.cos(theta) * 4,
            Math.sin(theta) * 3.45,
            Math.cos(theta * 3) * 1.7,
          )
        : new T.Vector3();
      const ball = new T.Mesh(
        new T.IcosahedronGeometry(i ? 0.21 : 0.48, 3),
        new T.MeshStandardMaterial({
          color: tint(i),
          metalness: 0.25,
          roughness: 0.23,
        }),
      );
      ball.position.copy(p);
      scene.add(ball);
      return p;
    });
    const lines = points.slice(1).map((p, i) => {
      const line = new T.Line(
        new T.BufferGeometry().setFromPoints([points[0], p]),
        new T.LineBasicMaterial({
          color: tint(i + 1),
          transparent: true,
          opacity: 0.5,
        }),
      );
      scene.add(line);
      return line;
    });
    const balls = scene.children.filter((x) => x.isMesh);
    const stars = Array.from({ length: 1800 }, () =>
      new T.Vector3().random().subScalar(0.5).multiplyScalar(38),
    );
    scene.add(
      new T.Points(
        new T.BufferGeometry().setFromPoints(stars),
        new T.PointsMaterial({ size: 0.018, color: 0xc6b5ff }),
      ),
    );
    renderer.setAnimationLoop(() => {
      controls.autoRotate = motion.current;
      labels.forEach((label, i) => {
        const active = label.getAttribute("aria-pressed") === "true";
        balls[i].scale.setScalar(active ? 1.32 : 1);
        if (i) lines[i - 1].material.opacity = active ? 1 : 0.37;
      });
      controls.update();
      renderer.render(scene, camera);
      points.forEach((p, i) => {
        const v = p.clone().project(camera);
        labels[i].style.transform =
          "translate(-50%,0) translate(" +
          ((1 + v.x) * el.clientWidth) / 2 +
          "px," +
          (((1 - v.y) * el.clientHeight) / 2 + 13) +
          "px)";
        labels[i].style.zIndex =
          labels[i].getAttribute("aria-pressed") === "true"
            ? 500
            : Math.round(10000 * (1 - v.z));
      });
    });
    return () => {
      renderer.domElement.removeEventListener("click", hit);
      resize.disconnect();
      renderer.setAnimationLoop(null);
      controls.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [list, flat, filter]);
  const order = seed.belongs_to_collection && (
    <Link className="accent" to={"/watch-order?id=" + seed.id}>
      Watch order ↗
    </Link>
  );
  return (
    <>
      {partial && (
        <p role="status" className="note">
          Some TMDB data was unavailable. Showing verified connections only.
        </p>
      )}
      {!edges.length ? (
        <div className="panel">
          <h2>{name(seed)}</h2>
          <p className="my-4">
            No close matches found with the available credits and story details.
          </p>
          {order}
          <Link to={url(seed)}>Open details ↗</Link>
        </div>
      ) : (
        <>
          <div className="line flex-wrap">
            <h2>Connected to {name(seed)}</h2>
            {order}
          </div>
          <div className="chips">
            {["All", ...Object.keys(colors)].map((k) => {
              const count =
                k === "All"
                  ? edges.length
                  : edges.filter((x) => x.types.includes(k)).length;
              return (
                count > 0 && (
                  <button
                    key={k}
                    aria-pressed={filter === k}
                    onClick={() => {
                      choose(k);
                      go(0);
                      change(1);
                    }}
                  >
                    {k !== "All" && <span style={{ color: colors[k] }}>●</span>}
                    {k} · {count}
                  </button>
                )
              );
            })}
          </div>
          <div className="line mb-3">
            <p className="text-sm">
              {flat ? "Choose a connection" : "Drag to orbit · Tap a movie"}
            </p>
            {!flat && (
              <button onClick={() => rotate(!spin)}>
                {spin ? "Pause" : "Rotate"}
              </button>
            )}
            {matches.length > 6 && (
              <button
                onClick={() => {
                  go(page ? 0 : 1);
                  change(1);
                }}
              >
                {page ? "← First six" : "More →"}
              </button>
            )}
          </div>
          <div className="mapLayout">
            {!flat && (
              <div className="space" ref={root}>
                {list.map((m, i) => (
                  <button
                    style={{ borderColor: tint(i) }}
                    tabIndex={-1}
                    title={name(m)}
                    key={m.id}
                    onClick={() => change(i)}
                    aria-pressed={i === focus}
                  >
                    {name(m)}
                  </button>
                ))}
              </div>
            )}
            <div className="panel matchPanel" aria-live="polite">
              <div className="flex gap-4 items-center">
                <Poster key={active.id} m={active} w={154} />
                <div>
                  <small>
                    {date(active).slice(0, 4)} ·{" "}
                    {edge ? "Movie connection" : "Map center"}
                  </small>
                  <h2>{name(active)}</h2>
                </div>
              </div>
              {edge ? (
                <>
                  <h3>Why this movie?</h3>
                  {edge.reasons.map((reason) => (
                    <p key={reason}>{reason}</p>
                  ))}
                  <Link className="btn" to={"/movie-map?id=" + active.id}>
                    Explore from here →
                  </Link>
                </>
              ) : (
                <p>Select a film to see what connects it to {name(seed)}.</p>
              )}
              <Link to={url(active)}>Open details ↗</Link>
            </div>
          </div>
          <div className="chips">
            {list.map((m, i) => (
              <button
                key={m.id}
                aria-pressed={focus === i}
                onClick={() => change(i)}
              >
                {name(m)}
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}
