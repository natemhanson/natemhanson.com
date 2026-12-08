import { PORTRAIT_GRID, PORTRAIT_TONES } from "./portrait";

export type ShapeName =
  | "portrait"
  | "arbor"
  | "playoffsim"
  | "faith-lab"
  | "hi";

/**
 * A picture made of points in a unit square. `place` writes one point into
 * `out` as x, y, radius, and heat (0 draws in ink, 1 in the accent), with `t`
 * in seconds since the shape came up.
 */
export type Shape = {
  count: number;
  moving: boolean;
  place: (index: number, t: number, out: Float32Array) => void;
};

const STEP = 1 / 92;
const DOT = STEP * 0.4;

function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let n = Math.imul(state ^ (state >>> 15), 1 | state);
    n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value: number) {
  return Math.min(1, Math.max(0, value));
}

function ease(value: number) {
  const n = clamp(value);
  return n * n * (3 - 2 * n);
}

/** Dots travel between shapes in reading order, so every shape sorts by row. */
function byRow<T extends { x: number; y: number }>(points: T[]): T[] {
  return points.sort(
    (a, b) => Math.round(a.y / STEP) - Math.round(b.y / STEP) || a.x - b.x,
  );
}

function disc(cx: number, cy: number, radius: number) {
  const points: { x: number; y: number }[] = [];
  const rows = Math.ceil(radius / STEP);
  for (let row = -rows; row <= rows; row++) {
    for (let col = -rows - 1; col <= rows + 1; col++) {
      const x = (col + (row % 2 ? 0.5 : 0)) * STEP;
      const y = row * STEP;
      if (Math.hypot(x, y) <= radius) points.push({ x: cx + x, y: cy + y });
    }
  }
  return points;
}

/* ---- Portrait ---- */

export function portrait(dark: boolean): Shape {
  const tones = Uint8Array.from(atob(PORTRAIT_TONES), (c) => c.charCodeAt(0));
  const cell = 1 / PORTRAIT_GRID;
  const points: number[] = [];

  tones.forEach((value, index) => {
    if (!value) return;
    const row = Math.floor(index / PORTRAIT_GRID);
    const col = index % PORTRAIT_GRID;
    const tone = (value - 1) / 254;
    // Ink draws the shadows on light paper and the highlights on dark.
    const weight = dark ? tone ** 1.5 : (1 - tone) ** 1.05;
    // Shoulders thin out to nothing instead of stopping at the photo's edge.
    const edge = Math.min(col, PORTRAIT_GRID - 1 - col) * cell;
    const fade = (1 - clamp((row * cell - 0.74) / 0.26) ** 1.4) * ease(edge / 0.16);
    points.push(
      (col + 0.5 + (row % 2 ? 0.5 : 0)) * cell,
      (row + 0.5) * cell,
      (0.08 + 0.47 * weight) * cell * fade,
    );
  });

  return {
    count: points.length / 3,
    moving: false,
    place(index, _t, out) {
      out[0] = points[index * 3];
      out[1] = points[index * 3 + 1];
      out[2] = points[index * 3 + 2];
      out[3] = 0;
    },
  };
}

/* ---- Arbor: a tree that moves a little in the wind ---- */

/** Half the thickness of a limb, in dots, where each generation starts. */
const LIMB = [4.6, 2.9, 1.9, 1.2, 0.5, 0, 0, 0];

function arbor(): Shape {
  const random = seeded(23);
  const points: { x: number; y: number; r: number; leaf: number }[] = [];

  const grow = (x: number, y: number, angle: number, length: number, depth: number) => {
    const rows = Math.max(2, Math.round(length / (STEP * 0.87)));
    for (let row = 0; row <= rows; row++) {
      const along = (row / rows) * length;
      const half = LIMB[depth] + (LIMB[depth + 1] - LIMB[depth]) * (row / rows);
      const offset = row % 2 && half >= 1 ? 0.5 : 0;
      for (let lane = -5 + offset; lane <= 5; lane++) {
        if (Math.abs(lane) > half) continue;
        points.push({
          x: x + Math.cos(angle) * along - Math.sin(angle) * lane * STEP,
          y: y + Math.sin(angle) * along + Math.cos(angle) * lane * STEP,
          r: STEP * (depth < 3 ? 0.42 : 0.32),
          leaf: 0,
        });
      }
    }

    const endX = x + Math.cos(angle) * length;
    const endY = y + Math.sin(angle) * length;
    if (depth === 6) {
      for (let i = 0; i < 10; i++) {
        const turn = random() * Math.PI * 2;
        const reach = Math.sqrt(random()) * 0.055;
        points.push({
          x: endX + Math.cos(turn) * reach,
          y: endY + Math.sin(turn) * reach,
          r: STEP * (0.2 + random() * 0.42),
          leaf: 1,
        });
      }
      return;
    }

    const lean = (random() - 0.5) * 0.22;
    const spread = 0.3 + random() * 0.14;
    grow(endX, endY, angle - spread + lean, length * (0.74 + random() * 0.12), depth + 1);
    grow(endX, endY, angle + spread + lean, length * (0.74 + random() * 0.12), depth + 1);
  };

  grow(0, 0, -Math.PI / 2, 0.2, 0);

  // Stand the finished tree on the ground line, as large as the square allows.
  const xs = points.map((point) => point.x);
  const tall = -Math.min(...points.map((point) => point.y));
  const wide = Math.max(...xs) - Math.min(...xs);
  const middle = (Math.max(...xs) + Math.min(...xs)) / 2;
  const scale = Math.min(0.9 / tall, 0.92 / wide);
  for (const point of points) {
    point.x = 0.5 + (point.x - middle) * scale;
    point.y = 0.95 + point.y * scale;
  }
  byRow(points);

  return {
    count: points.length,
    moving: true,
    place(index, t, out) {
      const point = points[index];
      const height = 0.95 - point.y;
      out[0] =
        point.x +
        Math.sin(t * 1.1 + point.y * 4) * 0.022 * height * height * 2 +
        point.leaf * Math.sin(t * 2.3 + index) * 0.0022;
      out[1] = point.y + point.leaf * Math.cos(t * 1.9 + index * 1.7) * 0.0022;
      out[2] = point.r;
      out[3] = point.leaf;
    },
  };
}

/* ---- PlayoffSim: a bracket that plays itself out, then starts over ---- */

const SEASON = 7.5;
const ROUND_STARTS = [0.5, 1.9, 3.3];
const ROUND_LENGTH = 1.1;

function playoffSim(): Shape {
  type Point = {
    x: number;
    y: number;
    side: number;
    round: number;
    slot: number;
    along: number;
  };
  const points: Point[] = [];
  const columns = [0.03, 0.17, 0.31, 0.43];
  const rows = [
    [0.14, 0.38, 0.62, 0.86],
    [0.26, 0.74],
    [0.5],
  ];

  for (const side of [0, 1]) {
    rows.forEach((slots, round) => {
      slots.forEach((y, slot) => {
        const from = columns[round];
        const to = columns[round + 1];
        const meet = round < 2 ? rows[round + 1][slot >> 1] : y;
        const flat = to - from;
        const total = flat + Math.abs(meet - y);
        const steps = Math.round(total / (STEP * 0.95));
        for (let i = 0; i <= steps; i++) {
          const travelled = (i / steps) * total;
          const turned = travelled > flat;
          for (const lane of [-1, 0, 1]) {
            const shift = lane * STEP * 0.9;
            const x = turned ? to + shift : from + travelled;
            points.push({
              x: side ? 1 - x : x,
              y: turned ? y + Math.sign(meet - y) * (travelled - flat) : y + shift,
              side,
              round,
              slot,
              along: i / steps,
            });
          }
        }
      });
    });
  }

  for (const { x, y } of disc(0.5, 0.5, 0.062)) {
    points.push({ x, y, side: -1, round: 3, slot: 0, along: Math.hypot(x - 0.5, y - 0.5) / 0.062 });
  }
  byRow(points);

  // Each season draws its own winners: 0 for the first team in a game, 1 for the second.
  let season = -1;
  let wins: number[] = [];
  const winner = (side: number, round: number, game: number) => wins[side * 6 + round * 2 + game];

  return {
    count: points.length,
    moving: true,
    place(index, t, out) {
      const current = Math.floor(t / SEASON);
      if (current !== season) {
        season = current;
        const random = seeded(current * 97 + 5);
        wins = Array.from({ length: 13 }, () => (random() > 0.5 ? 1 : 0));
      }
      const clock = t - current * SEASON;
      const point = points[index];
      out[0] = point.x;
      out[1] = point.y;

      if (point.round === 3) {
        const crowned = clamp((clock - 4.5) / 0.5) >= point.along && clock > 4.5;
        out[2] = crowned ? STEP * 0.5 : DOT * 0.75;
        out[3] = crowned ? 1 : 0;
        return;
      }

      const won =
        point.round === 2
          ? wins[12] === point.side
          : winner(point.side, point.round, point.slot >> 1) === (point.slot & 1);
      const lit = won && (clock - ROUND_STARTS[point.round]) / ROUND_LENGTH > point.along;
      out[2] = lit ? STEP * 0.48 : DOT * 0.7;
      out[3] = lit ? 1 : 0;
    },
  };
}

/* ---- Faith Lab: a waveform with a playhead ---- */

function faithLab(): Shape {
  const bars = 41;
  const perBar = 31;
  const points: { x: number; y: number; bar: number; level: number }[] = [];
  for (let level = 0; level < perBar; level++) {
    for (let bar = 0; bar < bars; bar++) {
      points.push({ x: 0.04 + (bar / (bars - 1)) * 0.92, y: 0, bar, level: (level / (perBar - 1)) * 2 - 1 });
    }
  }

  return {
    count: points.length,
    moving: true,
    place(index, t, out) {
      const { x, bar, level } = points[index];
      const envelope = 0.3 + 0.7 * Math.sin((bar / (bars - 1)) * Math.PI) ** 0.8;
      const voice =
        Math.abs(Math.sin(bar * 0.9 + t * 2.1) * 0.55 + Math.sin(bar * 2.3 - t * 3.4) * 0.45) * 0.85 + 0.08;
      out[0] = x;
      out[1] = 0.5 + level * envelope * voice * 0.4;
      out[2] = STEP * 0.5;
      out[3] = (t * 0.09) % 1.12 > x ? 1 : 0;
    },
  };
}

/* ---- Say hi: sampled from the page's own typeface ---- */

function glyphs(text: string, size: number, font: string) {
  const resolution = 460;
  const canvas = document.createElement("canvas");
  canvas.width = resolution;
  canvas.height = resolution;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];
  ctx.font = `700 ${size * resolution}px ${font}`;
  const box = ctx.measureText(text);
  ctx.fillText(
    text,
    (resolution - box.actualBoundingBoxRight + box.actualBoundingBoxLeft) / 2,
    (resolution + box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2,
  );
  const { data } = ctx.getImageData(0, 0, resolution, resolution);

  const points: { x: number; y: number }[] = [];
  const cells = Math.round(1 / STEP);
  for (let row = 0; row < cells; row++) {
    for (let col = 0; col < cells; col++) {
      const x = (col + 0.5 + (row % 2 ? 0.5 : 0)) * STEP;
      const y = (row + 0.5) * STEP;
      const at = (Math.floor(y * resolution) * resolution + Math.floor(x * resolution)) * 4 + 3;
      if (data[at] > 120) points.push({ x, y });
    }
  }
  return points;
}

function hi(font: string): Shape {
  const points = glyphs("hi", 0.82, font);
  return {
    count: points.length,
    moving: true,
    place(index, t, out) {
      const { x, y } = points[index];
      out[0] = x;
      out[1] = y + Math.sin(t * 2.4 - x * 7) * 0.016;
      out[2] = STEP * 0.42;
      out[3] = 1;
    },
  };
}

export function buildShape(name: ShapeName, dark: boolean, font: string): Shape {
  switch (name) {
    case "portrait":
      return portrait(dark);
    case "arbor":
      return arbor();
    case "playoffsim":
      return playoffSim();
    case "faith-lab":
      return faithLab();
    case "hi":
      return hi(font);
  }
}
