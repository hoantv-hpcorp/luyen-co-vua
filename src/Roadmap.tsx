/** 2D rotated-grid Jurassic World puzzle path: steps lock onto the 45° checkerboard tiles with dinosaurs, flora, and a hopping pawn. */
import { useEffect, useMemo, useRef, useState } from "react";
import type { Puzzle } from "./data";
import { playHop } from "./sounds";
import ankyloImg from "./assets/roadmap/ankylo.png";
import brachioImg from "./assets/roadmap/brachio.png";
import fernImg from "./assets/roadmap/fern.png";
import flowersImg from "./assets/roadmap/flowers.png";
import grassTuftImg from "./assets/roadmap/grass_tuft.png";
import parasauraImg from "./assets/roadmap/parasaura.png";
import pawnImg from "./assets/roadmap/pawn.png";
import pteroImg from "./assets/roadmap/ptero.png";
import stegoImg from "./assets/roadmap/stego.png";
import stumpImg from "./assets/roadmap/stump.png";
import trexImg from "./assets/roadmap/trex.png";
import triceraImg from "./assets/roadmap/tricera.png";

// 2D 45°-rotated checkerboard grid: each diamond tile is TILE × TILE (92px × 92px).
// Consecutive diagonal steps shift by ±HALF horizontally and -HALF vertically,
// so every stump lands dead-center on alternating light/dark diamond tiles.
const TILE = 92;
const HALF = TILE / 2; // 46px
const COL_OFFSETS = [-2, -1, 0, 1, 2, 1, 0, -1]; // in HALF-tile units from horizontal center
const BOTTOM = 96;

type PropKind = "trex" | "brachio" | "stego" | "tricera" | "ankylo" | "ptero" | "parasaura" | "fern" | "flowers" | "grass";

interface SceneryItem {
  key: string;
  kind: PropKind;
  layer: "hero" | "flora";
  xOffsetPx: number;
  top: number;
  width: number;
  flip?: boolean;
  delaySec: number;
}

// 7 Jurassic dinosaurs cycling across every wide zigzag pocket (every 4 steps).
// Side and inward-facing flip are computed from the 8-step zigzag phase so a dinosaur never collides with a step.
const HERO_DINOS: Array<{ kind: PropKind; width: number; faces: "left" | "right" }> = [
  { kind: "trex", width: 112, faces: "left" },
  { kind: "brachio", width: 128, faces: "right" },
  { kind: "tricera", width: 118, faces: "left" },
  { kind: "ptero", width: 112, faces: "right" },
  { kind: "stego", width: 120, faces: "right" },
  { kind: "ankylo", width: 122, faces: "left" },
  { kind: "parasaura", width: 118, faces: "left" },
];

// Lush grass tufts, small prehistoric palms, and tropical flowers filling open grid tiles (repeats every 8 steps)
const FLORA_CYCLE: Array<{ offset: number; kind: PropKind; xOffsetPx: number; width: number; flip?: boolean }> = [
  { offset: -0.7, kind: "fern", xOffsetPx: -130, width: 58 },
  { offset: -0.4, kind: "flowers", xOffsetPx: 14, width: 46 },
  { offset: 1.4, kind: "grass", xOffsetPx: -140, width: 42 },
  { offset: 2.0, kind: "flowers", xOffsetPx: 132, width: 46, flip: true },
  { offset: 2.8, kind: "fern", xOffsetPx: -136, width: 56, flip: true },
  { offset: 3.4, kind: "grass", xOffsetPx: 140, width: 44 },
  { offset: 5.3, kind: "flowers", xOffsetPx: -136, width: 46 },
  { offset: 5.8, kind: "grass", xOffsetPx: 138, width: 42, flip: true },
  { offset: 6.4, kind: "fern", xOffsetPx: 136, width: 58 },
  { offset: 7.2, kind: "grass", xOffsetPx: -132, width: 44, flip: true },
  { offset: 7.6, kind: "flowers", xOffsetPx: 126, width: 44 },
];

const PROP_IMAGES: Record<PropKind, string> = {
  trex: trexImg,
  brachio: brachioImg,
  stego: stegoImg,
  tricera: triceraImg,
  ankylo: ankyloImg,
  ptero: pteroImg,
  parasaura: parasauraImg,
  fern: fernImg,
  flowers: flowersImg,
  grass: grassTuftImg,
};

interface Props {
  puzzles: Puzzle[];
  solved: Set<number>;
  currentId: number;
  /** puzzles up to this index may be opened */
  unlocked: number;
  onSelect: (id: number) => void;
}

export default function Roadmap({ puzzles, solved, currentId, unlocked, onSelect }: Props) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const pawnRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);

  const openedRef = useRef(false);
  const prevIndexRef = useRef<number | null>(null);
  const [landedId, setLandedId] = useState<number | null>(null);

  // Choose baseRow parity so (col + row) is always even, locking every step to a diamond tile center
  const baseRow = puzzles.length % 2 === 1 ? 2 : 1;
  const topY = HALF + baseRow * HALF; // 138px (odd count) or 92px (even count)
  const height = topY + Math.max(0, puzzles.length - 1) * HALF + BOTTOM;

  const colOf = (index: number) => COL_OFFSETS[index % COL_OFFSETS.length];
  const xOffsetOf = (index: number) => colOf(index) * HALF;
  const yOf = (index: number) => topY + (puzzles.length - 1 - index) * HALF;
  const currentIndex = Math.max(
    0,
    puzzles.findIndex((p) => p.id === currentId),
  );

  // Populate background flora and hero Jurassic dinosaurs along the scrollable map
  const scenery = useMemo<SceneryItem[]>(() => {
    const items: SceneryItem[] = [];
    const total = puzzles.length;

    for (let base = 0; base < total; base += 8) {
      FLORA_CYCLE.forEach((slot, i) => {
        const idx = base + slot.offset;
        if (idx < -0.9 || idx > total + 0.4) return;
        items.push({
          key: `flora-${slot.kind}-${base}-${i}`,
          kind: slot.kind,
          layer: "flora",
          xOffsetPx: slot.xOffsetPx,
          top: topY + (total - 1 - idx) * HALF,
          width: slot.width,
          flip: slot.flip,
          delaySec: ((base + i) * 0.7) % 4,
        });
      });
    }

    // Place one dinosaur in every alternating wide pocket (steps 0, 4, 8, 12, ...).
    // Even pockets bend left (col = -2) -> open clearing on the RIGHT (+94px).
    // Odd pockets bend right (col = +2) -> open clearing on the LEFT (-94px).
    for (let pocket = 0; pocket * 4 < total; pocket++) {
      const idx = pocket * 4 + 0.2;
      if (idx > total - 0.2) break;
      const dino = HERO_DINOS[pocket % HERO_DINOS.length];
      const onRight = pocket % 2 === 0;
      items.push({
        key: `hero-${dino.kind}-${pocket}`,
        kind: dino.kind,
        layer: "hero",
        xOffsetPx: onRight ? 94 : -94,
        top: topY + (total - 1 - idx) * HALF,
        width: dino.width,
        flip: onRight ? dino.faces === "right" : dino.faces === "left",
        delaySec: (pocket * 0.9) % 3.5,
      });
    }

    return items;
  }, [puzzles.length, topY]);

  // Smoothly scroll the active node into view
  useEffect(() => {
    const box = scrollerRef.current;
    if (!box) return;
    const behavior = openedRef.current ? "smooth" : "instant";
    box.scrollTo({ top: yOf(currentIndex) - box.clientHeight * 0.58, behavior });
    openedRef.current = true;
  }, [currentId, currentIndex, puzzles.length, topY]);

  // Animate the pawn hopping in a parabolic arc whenever currentIndex changes
  useEffect(() => {
    const prev = prevIndexRef.current;
    prevIndexRef.current = currentIndex;

    if (prev === null || prev === currentIndex) return;
    playHop();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const pawn = pawnRef.current;
    const shadow = shadowRef.current;
    if (!pawn) return;

    const dx = xOffsetOf(prev) - xOffsetOf(currentIndex);
    const dy = yOf(prev) - yOf(currentIndex);
    const dist = Math.hypot(dx, dy);
    const arcLift = Math.min(68, Math.max(36, dist * 0.5));
    const midX = dx / 2;
    const midY = Math.min(0, dy) - arcLift;
    const leanDeg = dx > 0 ? -8 : dx < 0 ? 8 : 0;
    const duration = Math.min(640, Math.max(420, 340 + dist * 1.1));

    pawn.getAnimations().forEach((a) => a.cancel());
    const anim = pawn.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(1, 1)`, offset: 0 },
        { transform: `translate(${dx}px, ${dy + 3}px) scale(1.16, 0.82)`, offset: 0.14 },
        { transform: `translate(${midX}px, ${midY}px) rotate(${leanDeg}deg) scale(0.92, 1.12)`, offset: 0.52 },
        { transform: `translate(0px, 3px) scale(1.18, 0.80)`, offset: 0.86 },
        { transform: `translate(0px, 0px) scale(1, 1)`, offset: 1 },
      ],
      { duration, easing: "cubic-bezier(0.28, 0.84, 0.42, 1)" },
    );

    if (shadow) {
      shadow.getAnimations().forEach((a) => a.cancel());
      shadow.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(1)`, opacity: 0.55, offset: 0 },
          { transform: `translate(${dx}px, ${dy}px) scale(1.15)`, opacity: 0.65, offset: 0.14 },
          { transform: `translate(${dx / 2}px, ${dy / 2}px) scale(0.55)`, opacity: 0.2, offset: 0.52 },
          { transform: `translate(0px, 0px) scale(1.15)`, opacity: 0.65, offset: 0.86 },
          { transform: `translate(0px, 0px) scale(1)`, opacity: 0.55, offset: 1 },
        ],
        { duration, easing: "cubic-bezier(0.28, 0.84, 0.42, 1)" },
      );
    }

    let timer: number | undefined;
    anim.onfinish = () => {
      setLandedId(currentId);
      timer = window.setTimeout(() => setLandedId(null), 320);
    };

    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [currentIndex, currentId, puzzles.length, topY]);

  const currentPuzzle = puzzles[currentIndex];
  const currentDone = currentPuzzle ? solved.has(currentPuzzle.id) : false;

  return (
    <div className="roadmap" ref={scrollerRef}>
      <div className="roadmap-world" style={{ minHeight: "100%", height }}>
        <div className="path" style={{ height }}>
          {/* Jurassic flora & dinosaur scenery layer */}
          {scenery.map((item) => (
            <div
              key={item.key}
              className={`scenery scenery-${item.layer} scenery-${item.kind}${item.flip ? " is-flipped" : ""}`}
              style={{
                left: `calc(50% + ${item.xOffsetPx}px)`,
                top: item.top,
                width: item.width,
              }}
              aria-hidden="true"
            >
              <img
                src={PROP_IMAGES[item.kind]}
                alt=""
                draggable={false}
                style={{ animationDelay: `${item.delaySec}s` }}
              />
            </div>
          ))}

          {/* Stump stepping-stone nodes locked to the 2D diamond grid */}
          {puzzles.map((puzzle, index) => {
            const done = solved.has(puzzle.id);
            const locked = index > unlocked;
            const current = puzzle.id === currentId;
            const state = current ? "current" : done ? "done" : locked ? "locked" : "open";
            const bounced = landedId === puzzle.id;

            return (
              <button
                key={puzzle.id}
                className={`node ${state}${bounced ? " landed" : ""}`}
                style={{ left: `calc(50% + ${xOffsetOf(index)}px)`, top: yOf(index) }}
                disabled={locked}
                onClick={() => onSelect(puzzle.id)}
                aria-label={`Bài ${index + 1}${done ? ", đã giải" : locked ? ", đang khóa" : ""}`}
                aria-current={current || undefined}
              >
                <img className="stump-img" src={stumpImg} alt="" draggable={false} aria-hidden="true" />
                <span className="label">{index + 1}</span>
              </button>
            );
          })}

          {/* Animated player pawn + ground shadow anchored to the stump top */}
          {currentPuzzle && (
            <>
              <div
                className="pawn-shadow-anchor"
                style={{ left: `calc(50% + ${xOffsetOf(currentIndex)}px)`, top: yOf(currentIndex) - 2 }}
                aria-hidden="true"
              >
                <div ref={shadowRef} className="pawn-shadow" />
              </div>
              <div
                className="roadmap-pawn-anchor"
                style={{ left: `calc(50% + ${xOffsetOf(currentIndex)}px)`, top: yOf(currentIndex) }}
                aria-hidden="true"
              >
                <div ref={pawnRef} className="roadmap-pawn">
                  <span className="pawn-bubble">{currentDone ? "Đã giải" : "Đang giải"}</span>
                  <img src={pawnImg} alt="" draggable={false} />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
