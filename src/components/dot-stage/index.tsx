"use client";

import { useEffect, useRef } from "react";
import { buildShape, type Shape, type ShapeName } from "./shapes";
import styles from "./dot-stage.module.css";

/** Must match the single-column breakpoint in page.module.css. */
const STACKED = "(max-width: 900px)";
const FRAME = 1 / 60;

/* Shares of the picture's width. On the portrait the pointer opens a window
   onto the photo underneath; on everything else it nudges the dots aside. */
const WINDOW = 0.25;
const NUDGE = 0.06;
const NUDGE_REACH = 0.16;

/**
 * One field of dots that draws Nate, then rearranges into whatever the reader
 * is pointing at. Anything on the page with a `data-shape` attribute can call
 * up a shape: by hover or focus, or by scroll position on a stacked layout.
 */
export function DotStage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    return runStage(canvas);
  }, []);

  return (
    <div className={styles.stage}>
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        role="img"
        aria-label="Portrait of Nate Hanson, drawn in dots"
      />
    </div>
  );
}

function runStage(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  const lensCanvas = document.createElement("canvas");
  const lensCtx = lensCanvas.getContext("2d");
  if (!ctx || !lensCtx) return;

  const root = document.documentElement;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const stacked = window.matchMedia(STACKED);
  const cleanup = new AbortController();
  const { signal } = cleanup;

  /* ---- Shapes ---- */

  const font = getComputedStyle(document.body).fontFamily;
  let dark = root.dataset.theme === "dark";
  let cache = new Map<ShapeName, Shape>();
  const shapeFor = (name: ShapeName) => {
    let shape = cache.get(name);
    if (!shape) {
      shape = buildShape(name, dark, font);
      cache.set(name, shape);
    }
    return shape;
  };

  let name: ShapeName = "portrait";
  let shape = shapeFor(name);
  let shapeAge = 0;

  /* ---- Dots: x, y, velocity, radius, heat, and how quick each one is ---- */

  const count = shape.count;
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const vx = new Float32Array(count);
  const vy = new Float32Array(count);
  const radius = new Float32Array(count);
  const heat = new Float32Array(count);
  const pull = new Float32Array(count);
  const out = new Float32Array(4);

  for (let i = 0; i < count; i++) {
    shape.place(i, 0, out);
    pull[i] = 0.035 + Math.random() * 0.05;
    if (still) {
      x[i] = out[0];
      y[i] = out[1];
      radius[i] = out[2];
    } else {
      // The portrait gathers itself out of a loose cloud when the page opens.
      const turn = Math.random() * Math.PI * 2;
      const reach = 0.25 + Math.random() * 0.45;
      x[i] = 0.5 + Math.cos(turn) * reach;
      y[i] = 0.5 + Math.sin(turn) * reach;
    }
  }

  /* ---- Pointer lens ---- */

  const photo = new Image();
  photo.src = "/nate-cutout.webp";
  photo.onload = () => wake();
  const lens = { x: 0.5, y: 0.5, open: 0, wanted: false };

  /* ---- Canvas ---- */

  let width = 0;
  let height = 0;
  let size = 0;
  let left = 0;
  let top = 0;
  let ink = "";
  let accent = "";

  const readColors = () => {
    const css = getComputedStyle(root);
    ink = css.getPropertyValue("--ink").trim();
    accent = css.getPropertyValue("--accent").trim();
  };

  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    size = Math.min(width, height);
    left = (width - size) / 2;
    top = (height - size) / 2;

    const lensSize = Math.ceil(size * WINDOW * 2.1);
    lensCanvas.width = lensSize * ratio;
    lensCanvas.height = lensSize * ratio;
    lensCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
    wake();
  };

  /* ---- Motion ---- */

  const step = () => {
    let energy = 0;
    lens.open += ((lens.wanted ? 1 : 0) - lens.open) * 0.14;
    const onPortrait = name === "portrait";
    const opening = WINDOW * lens.open;
    const hole = NUDGE * lens.open;
    const reach = NUDGE_REACH * lens.open;

    for (let i = 0; i < count; i++) {
      // Shapes with fewer points than there are dots stack dots on a point.
      shape.place(Math.floor((i * shape.count) / count), shapeAge, out);
      let tx = out[0];
      let ty = out[1];

      let tr = out[2];

      if (lens.open > 0.01) {
        const dx = tx - lens.x;
        const dy = ty - lens.y;
        const distance = Math.hypot(dx, dy) || 0.0001;
        if (onPortrait) {
          tr *= Math.min(1, Math.max(0, distance / opening - 0.62) / 0.38);
        } else if (distance < reach) {
          const pushed = hole + distance * ((reach - hole) / reach);
          tx = lens.x + (dx / distance) * pushed;
          ty = lens.y + (dy / distance) * pushed;
        }
      }

      vx[i] = (vx[i] + (tx - x[i]) * pull[i]) * 0.8;
      vy[i] = (vy[i] + (ty - y[i]) * pull[i]) * 0.8;
      x[i] += vx[i];
      y[i] += vy[i];
      radius[i] += (tr - radius[i]) * 0.12;
      heat[i] += (out[3] - heat[i]) * 0.2;
      energy += Math.abs(vx[i]) + Math.abs(vy[i]) + Math.abs(tr - radius[i]);
    }
    shapeAge += FRAME;
    return energy / count;
  };

  /** Reduced motion: jump straight to a settled frame of the shape. */
  const settle = () => {
    for (let i = 0; i < count; i++) {
      shape.place(Math.floor((i * shape.count) / count), 5.5, out);
      x[i] = out[0];
      y[i] = out[1];
      radius[i] = out[2];
      heat[i] = out[3];
    }
  };

  const drawLens = () => {
    if (name !== "portrait" || lens.open < 0.02 || !photo.complete || !photo.naturalWidth) return;
    const r = size * WINDOW * lens.open;
    const span = Math.ceil(size * WINDOW * 2.1);
    const cx = lens.x * size;
    const cy = lens.y * size;

    lensCtx.globalCompositeOperation = "source-over";
    lensCtx.clearRect(0, 0, span, span);
    lensCtx.drawImage(photo, span / 2 - cx, span / 2 - cy, size, size);
    lensCtx.globalCompositeOperation = "destination-in";
    const edge = lensCtx.createRadialGradient(span / 2, span / 2, r * 0.58, span / 2, span / 2, r);
    edge.addColorStop(0, "rgba(0,0,0,1)");
    edge.addColorStop(1, "rgba(0,0,0,0)");
    lensCtx.fillStyle = edge;
    lensCtx.fillRect(0, 0, span, span);
    ctx.drawImage(lensCanvas, left + cx - span / 2, top + cy - span / 2, span, span);
  };

  const draw = () => {
    ctx.clearRect(0, 0, width, height);
    drawLens();
    for (const hot of [false, true]) {
      ctx.fillStyle = hot ? accent : ink;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        if (heat[i] > 0.5 !== hot) continue;
        const r = radius[i] * size;
        if (r < 0.12) continue;
        const px = left + x[i] * size;
        const py = top + y[i] * size;
        ctx.moveTo(px + r, py);
        ctx.arc(px, py, r, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  };

  let raf = 0;
  let last = 0;
  let owed = 0;
  let onScreen = true;

  const tick = (now: number) => {
    raf = 0;
    owed = Math.min(owed + (last ? (now - last) / 1000 : FRAME), FRAME * 3);
    last = now;

    let energy = 1;
    while (owed >= FRAME) {
      energy = step();
      owed -= FRAME;
    }
    draw();

    // Once a still picture has come to rest there is nothing left to redraw.
    const resting = !shape.moving && energy < 0.00002 && Math.abs((lens.wanted ? 1 : 0) - lens.open) < 0.01;
    if (onScreen && !resting) raf = requestAnimationFrame(tick);
    else last = 0;
  };

  const wake = () => {
    if (!size) return;
    if (still) {
      settle();
      draw();
    } else if (!raf && onScreen) {
      raf = requestAnimationFrame(tick);
    }
  };

  /* ---- Choosing a shape ---- */

  let source: Element | null = null;
  let leaving = 0;

  const show = (element: Element | null) => {
    window.clearTimeout(leaving);
    const next = (element?.getAttribute("data-shape") as ShapeName | null) ?? "portrait";
    if (element !== source) {
      source?.removeAttribute("data-active");
      element?.setAttribute("data-active", "");
      source = element;
    }
    if (next === name) return;
    name = next;
    shape = shapeFor(next);
    shapeAge = 0;
    if (!still) {
      for (let i = 0; i < count; i++) {
        vx[i] += (Math.random() - 0.5) * 0.03;
        vy[i] += (Math.random() - 0.5) * 0.03;
      }
    }
    wake();
  };

  const closestShape = (target: EventTarget | null) =>
    target instanceof Element ? target.closest("[data-shape]") : null;

  document.addEventListener(
    "pointerover",
    (event) => {
      if (event.pointerType !== "mouse" || stacked.matches) return;
      const element = closestShape(event.target);
      window.clearTimeout(leaving);
      if (element) show(element);
      else leaving = window.setTimeout(() => show(closestShape(document.activeElement)), 140);
    },
    { signal, passive: true },
  );
  document.addEventListener(
    "focusin",
    (event) => {
      if (!stacked.matches) show(closestShape(event.target));
    },
    { signal },
  );

  // On a phone the picture stays pinned while the list scrolls beneath it, and
  // the row just under the picture is the one it draws.
  const stage = canvas.parentElement;
  const followScroll = () => {
    if (!stacked.matches || !stage) return;
    const pinned = stage.getBoundingClientRect();
    const line = pinned.bottom + 56;
    let match: Element | null = null;
    if (pinned.top <= 1) {
      for (const row of stage.parentElement?.querySelectorAll("[data-shape]") ?? []) {
        if (row.getBoundingClientRect().top <= line) match = row;
      }
    }
    show(match);
  };
  window.addEventListener("scroll", followScroll, { signal, passive: true });
  stacked.addEventListener("change", () => show(null), { signal });

  /* ---- Pointer on the picture ---- */

  const aim = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    lens.x = (event.clientX - box.left - left) / size;
    lens.y = (event.clientY - box.top - top) / size;
    lens.wanted = !still;
    wake();
  };
  const close = () => {
    lens.wanted = false;
    wake();
  };
  canvas.addEventListener("pointermove", aim, { signal, passive: true });
  canvas.addEventListener("pointerdown", aim, { signal, passive: true });
  for (const type of ["pointerleave", "pointercancel"] as const) {
    canvas.addEventListener(type, close, { signal, passive: true });
  }

  /* ---- Page changes ---- */

  const themeObserver = new MutationObserver(() => {
    dark = root.dataset.theme === "dark";
    cache = new Map();
    shape = shapeFor(name);
    readColors();
    wake();
  });
  themeObserver.observe(root, { attributes: true, attributeFilter: ["data-theme"] });

  const sizeObserver = new ResizeObserver(resize);
  sizeObserver.observe(canvas);

  const viewObserver = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen) wake();
  });
  viewObserver.observe(canvas);

  readColors();
  resize();
  // The greeting is sampled from the real typeface, once that has arrived.
  document.fonts.ready.then(() => cache.delete("hi"));

  return () => {
    cleanup.abort();
    cancelAnimationFrame(raf);
    window.clearTimeout(leaving);
    themeObserver.disconnect();
    sizeObserver.disconnect();
    viewObserver.disconnect();
  };
}
