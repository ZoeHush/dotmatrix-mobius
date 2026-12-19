import { DOT_ROWS } from "./mobius-dots";
import { paintGrid } from "./grid";

const IMAGE_SIZE = 1024;
const COLUMN_STEP = 12.754;
const ROW_STEP = 12.796;
const DOT_SIZE = 11.5;
const LETTERS = "MOBIUS";
const EDGE_REACH = 20;
const EDGE_MIN_Y = 100;
const EDGE_MAX_Y = 900;
const EDGE_PEAK_OPACITY = 0.28;
const EDGE_SPARKS = 200;
const SWEEP_SECONDS = 12;
const RESET_SECONDS = 0.9;
const HIGHLIGHT_WIDTH = 0.21;
const GRAYS = Array.from({ length: 256 }, (_, value) => `rgb(${value}, ${value}, ${value})`);

function randomOpacity() {
  // Favor both ends equally while keeping the same opacity bounds.
  return (1 - Math.cos(Math.PI * Math.random())) / 2;
}

function randomGlow() {
  return Math.random() < 0.035 ? 0.12 + Math.random() * 0.14 : 0;
}

function randomDuration() {
  return 0.45 + Math.random() * 1.2;
}

const dots = DOT_ROWS.flatMap(([row, firstCol, grayscale]) => {
  const points = [];
  for (let i = 0; i < grayscale.length; i += 2) {
    const gray = Number.parseInt(grayscale.slice(i, i + 2), 16);
    if (gray === 0) continue;
    points.push({
      x: 4.444 + (firstCol + i / 2) * COLUMN_STEP,
      y: 6.889 + row * ROW_STEP,
      gray,
      from: 1,
      to: randomOpacity(),
      letter: LETTERS[Math.floor(Math.random() * LETTERS.length)],
      glowFrom: 0,
      glowTo: randomGlow(),
      start: 0,
      duration: randomDuration(),
    });
  }
  return points;
});

const diagonal = dots.map(({ x, y }) => x - y);
const sweepStart = Math.min(...diagonal);
const sweepLength = Math.max(...diagonal) - sweepStart;
const sweepDots = dots.map((dot, index) => ({
  ...dot,
  sweepPosition: (diagonal[index] - sweepStart) / sweepLength,
}));

function makeEdgeCandidates() {
  const occupied = new Set(dots.map(({ x, y }) => `${Math.round((x - 4.444) / COLUMN_STEP)},${Math.round((y - 6.889) / ROW_STEP)}`));
  const candidates = new Map<string, { x: number; y: number; distance: number }>();

  for (const { x, y } of dots) {
    const col = Math.round((x - 4.444) / COLUMN_STEP);
    const row = Math.round((y - 6.889) / ROW_STEP);
    for (let dy = -EDGE_REACH; dy <= EDGE_REACH; dy++) {
      const candidateY = y + dy * ROW_STEP;
      if (candidateY < EDGE_MIN_Y || candidateY > EDGE_MAX_Y) continue;
      for (let dx = -EDGE_REACH; dx <= EDGE_REACH; dx++) {
        const distance = Math.hypot(dx, dy);
        if (distance > EDGE_REACH) continue;
        const key = `${col + dx},${row + dy}`;
        if (occupied.has(key) || (candidates.get(key)?.distance ?? Infinity) <= distance) continue;
        candidates.set(key, { x: x + dx * COLUMN_STEP, y: candidateY, distance });
      }
    }
  }
  return [...candidates.values()];
}

function highlightAt(distance: number) {
  const offset = distance / HIGHLIGHT_WIDTH;
  return Math.exp(-0.5 * offset * offset);
}

export function mountMobius(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  const grid = document.createElement("canvas");
  const gridCtx = grid.getContext("2d")!;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");

  const edgeCandidates = makeEdgeCandidates();
  function newSpark(start: number) {
    const point = edgeCandidates[Math.floor(Math.random() * edgeCandidates.length)];
    return { ...point, start, duration: 1.2 + Math.random() * 2 };
  }

  const sparks = Array.from({ length: edgeCandidates.length ? EDGE_SPARKS : 0 }, () => newSpark(-Math.random() * 1.2));
  let dpr = 1;
  let scale = 1;
  let left = 0;
  let top = 0;
  let frame = 0;
  let elapsed = 0;
  let previous: number | undefined;

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(grid, 0, 0);
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, left * dpr, top * dpr);

    ctx.font = "bold 9px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const phase = elapsed % (SWEEP_SECONDS + RESET_SECONDS);
    const sweepProgress = Math.min(1, phase / SWEEP_SECONDS);
    const reset = Math.max(0, (phase - SWEEP_SECONDS) / RESET_SECONDS);
    const resetBlend = reset * reset * (3 - 2 * reset);

    for (const dot of sweepDots) {
      if (elapsed >= dot.start + dot.duration) {
        dot.from = dot.to;
        dot.to = randomOpacity();
        dot.glowFrom = dot.glowTo;
        dot.glowTo = randomGlow();
        dot.start += dot.duration;
        dot.duration = randomDuration();
      }
      const progress = Math.min(1, (elapsed - dot.start) / dot.duration);
      const blend = progress * progress * (3 - 2 * progress);
      const localOpacity = dot.from + (dot.to - dot.from) * blend;
      const position = dot.sweepPosition;
      // Fade the finished upper-right highlight into the next sweep at the lower left.
      const highlight = highlightAt(position - sweepProgress) * (1 - resetBlend)
        + highlightAt(position) * resetBlend;
      const minimum = 0.06 + 0.84 * highlight;
      const maximum = 0.18 + 0.82 * highlight;
      const glow = dot.glowFrom + (dot.glowTo - dot.glowFrom) * blend;
      const sweptOpacity = minimum + (maximum - minimum) * localOpacity;
      ctx.globalAlpha = motion.matches ? 1 : sweptOpacity + glow * (1 - highlight);
      ctx.fillStyle = GRAYS[dot.gray];
      ctx.fillRect(dot.x - DOT_SIZE / 2, dot.y - DOT_SIZE / 2, DOT_SIZE, DOT_SIZE);

      if (glow > 0 && !motion.matches) {
        ctx.globalAlpha *= Math.min(1, glow / 0.14);
        ctx.fillStyle = "#000";
        ctx.fillText(dot.letter, dot.x, dot.y + 0.3);
      }
    }
    if (!motion.matches) {
      ctx.fillStyle = "#ddd";
      for (let i = 0; i < sparks.length; i++) {
        let spark = sparks[i];
        if (elapsed >= spark.start + spark.duration) spark = sparks[i] = newSpark(elapsed);
        const progress = (elapsed - spark.start) / spark.duration;
        const falloff = 1 - spark.distance / (EDGE_REACH + 1);
        ctx.globalAlpha = EDGE_PEAK_OPACITY * falloff * Math.sin(Math.PI * progress) ** 2;
        ctx.fillRect(spark.x - DOT_SIZE / 2, spark.y - DOT_SIZE / 2, DOT_SIZE, DOT_SIZE);
      }
    }
    ctx.globalAlpha = 1;
  }

  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    dpr = window.devicePixelRatio || 1;
    scale = Math.min(width, height) / IMAGE_SIZE;
    left = (width - IMAGE_SIZE * scale) / 2;
    top = (height - IMAGE_SIZE * scale) / 2;

    grid.width = canvas.width = Math.max(1, Math.round(width * dpr));
    grid.height = canvas.height = Math.max(1, Math.round(height * dpr));
    gridCtx.fillStyle = "#000";
    gridCtx.fillRect(0, 0, grid.width, grid.height);
    paintGrid(gridCtx, width, height, COLUMN_STEP * scale, ROW_STEP * scale, dpr, "rgba(255,255,255,0.025)");
    render();
  }

  function animate(now: number) {
    if (previous !== undefined) elapsed += Math.min(0.05, (now - previous) / 1000);
    previous = now;
    render();
    frame = requestAnimationFrame(animate);
  }

  function updatePlayback() {
    cancelAnimationFrame(frame);
    previous = undefined;
    if (!motion.matches && !document.hidden) frame = requestAnimationFrame(animate);
    else render();
  }

  new ResizeObserver(resize).observe(canvas);
  motion.addEventListener("change", updatePlayback);
  document.addEventListener("visibilitychange", updatePlayback);
  resize();
  updatePlayback();
}
