import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { relations, name, url } from "../lib/engine";
export default function MapView({ list }) {
  const root = useRef(),
    [focus, select] = useState(1),
    [flat, set] = useState(false),
    [spin, rotate] = useState(
      !matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
  const active = list[focus] || list[0];
  useEffect(() => {
    if (flat) return;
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
    controls.autoRotate = spin;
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
        select(points.findIndex((p) => p.equals(target.object.position)));
    }
    renderer.domElement.addEventListener("click", hit);
    let initial = true;
    const resize = new ResizeObserver(() => {
      camera.aspect = el.clientWidth / el.clientHeight;
      if (initial) {
        camera.position.z = Math.max(12, 12 / camera.aspect);
        initial = false;
      }
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    });
    resize.observe(el);
    scene.add(new T.AmbientLight(0xd6caff, 1.1));
    const sun = new T.DirectionalLight(0xffffff, 3);
    sun.position.set(3, 6, 4);
    scene.add(sun);
    const points = list.map((m, i) => {
      const theta = (2 * Math.PI * (i - 1)) / (list.length - 1);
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
          color: i ? 0x22d3ee : 0x8b5cf6,
          metalness: 0.25,
          roughness: 0.23,
        }),
      );
      ball.position.copy(p);
      scene.add(ball);
      return p;
    });
    points.forEach((p, i) =>
      points.slice(0, i).forEach((b, j) => {
        if (j && relations(list[i], list[j]).length < 2) return;
        scene.add(
          new T.Line(
            new T.BufferGeometry().setFromPoints([p, b]),
            new T.LineBasicMaterial({
              color: j ? 0x8b5cf6 : 0x22d3ee,
              transparent: true,
              opacity: j ? 0.3 : 0.7,
            }),
          ),
        );
      }),
    );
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
        labels[i].style.zIndex = Math.round(10000 * (1 - v.z));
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
  }, [list, spin, flat]);
  return (
    <>
      <div className="line mb-3">
        <p>
          {flat
            ? "Connection list"
            : "Drag to orbit · Scroll or pinch to zoom · Select a title"}
        </p>
        {!flat && (
          <button onClick={() => rotate(!spin)}>
            {spin ? "Pause" : "Rotate"}
          </button>
        )}
      </div>
      {!flat && (
        <div className="space" ref={root}>
          {list.map((m, i) => (
            <button
              tabIndex={-1}
              key={m.id}
              onClick={() => select(i)}
              aria-pressed={i === focus}
            >
              {name(m)}
            </button>
          ))}
        </div>
      )}
      <div className="panel">
        <h2>{name(active)}</h2>
        <p className="my-3">
          {focus
            ? relations(list[0], active).join(" · ") || "Related by TMDB"
            : "Center of the map"}
        </p>
        <Link to={url(active)}>Open details ↗</Link>
      </div>
      <div className="chips">
        {list.map((m, i) => (
          <button
            key={m.id}
            aria-pressed={focus === i}
            onClick={() => select(i)}
          >
            {name(m)}
          </button>
        ))}
      </div>
    </>
  );
}
