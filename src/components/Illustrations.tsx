/**
 * Flat scene illustrations in the site's single blue palette.
 * Colours come from CSS classes defined under `.il` in globals.css, so every
 * scene follows the light/dark theme:
 *   m  blue            m2 lighter blue     s / s2 soft blue tints
 *   p  paper (card)    g / g2 neutral greys  n navy (trousers)
 *   k  skin            h  hair
 * Stroke classes: ol (blue line), ol2 (grey line), dash (dashed tint), arm-* (sleeves).
 */
import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

type SceneProps = { className?: string };

const Svg = ({ viewBox, className, children }: { viewBox: string; className?: string; children: ReactNode }) => (
  <svg viewBox={viewBox} className={cx("il", className)} aria-hidden focusable="false">
    {children}
  </svg>
);

/* ── Building blocks ─────────────────────────────────────── */

type Pose = "point" | "down" | "hold" | "cheer";

/** A person standing with feet at (x, y). ~112 units tall. */
function Person({ x, y, shirt = "m", pose = "down", flip, scale = 1 }: { x: number; y: number; shirt?: "m" | "m2" | "g2"; pose?: Pose; flip?: boolean; scale?: number }) {
  const arm = `arm arm-${shirt}`;
  const arms: Record<Pose, [string, [number, number]][]> = {
    point: [
      ["M13 -82 L31 -104", [32, -106]],
      ["M-13 -80 L-18 -56", [-18, -54]],
    ],
    down: [
      ["M13 -80 L18 -56", [18, -54]],
      ["M-13 -80 L-18 -56", [-18, -54]],
    ],
    hold: [
      ["M12 -80 L8 -63", [7, -62]],
      ["M-12 -80 L-6 -63", [-5, -62]],
    ],
    cheer: [
      ["M13 -82 L28 -108", [29, -110]],
      ["M-13 -82 L-28 -108", [-29, -110]],
    ],
  };
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})`}>
      {/* legs + shoes */}
      <rect className="n" x="-11" y="-50" width="9.5" height="47" rx="4" />
      <rect className="n" x="1.5" y="-50" width="9.5" height="47" rx="4" />
      <rect className="h" x="-15" y="-6" width="14" height="6" rx="3" />
      <rect className="h" x="1" y="-6" width="14" height="6" rx="3" />
      {/* torso */}
      <path className={shirt} d="M-17 -48 L-15 -82 Q0 -92 15 -82 L17 -48 Q0 -44 -17 -48Z" />
      {/* neck + head + hair */}
      <rect className="k" x="-3.5" y="-93" width="7" height="9" rx="2" />
      <circle className="k" cx="0" cy="-101" r="11" />
      <path className="h" d="M-11.5 -101 A11.5 11.5 0 0 1 11.5 -103 Q6 -110 -1 -110 Q-9 -110 -11.5 -101Z" />
      {/* arms */}
      {arms[pose].map(([d, [hx, hy]], i) => (
        <g key={i}>
          <path className={arm} d={d} />
          <circle className="k" cx={hx} cy={hy} r="4.2" />
        </g>
      ))}
      {pose === "hold" && <rect className="m" x="-13" y="-75" width="24" height="17" rx="2.5" />}
    </g>
  );
}

function Sparkle({ x, y, r, c = "m2" }: { x: number; y: number; r: number; c?: string }) {
  const k = r * 0.28;
  return (
    <path className={c} d={`M${x} ${y - r} Q${x + k} ${y - k} ${x + r} ${y} Q${x + k} ${y + k} ${x} ${y + r} Q${x - k} ${y + k} ${x - r} ${y} Q${x - k} ${y - k} ${x} ${y - r}Z`} />
  );
}

function Cloud({ x, y, s = 1, c = "p" }: { x: number; y: number; s?: number; c?: string }) {
  return (
    <g className={c} transform={`translate(${x} ${y}) scale(${s})`}>
      <circle cx="16" cy="10" r="12" />
      <circle cx="34" cy="4" r="16" />
      <circle cx="52" cy="12" r="10" />
      <rect x="4" y="8" width="58" height="16" rx="8" />
    </g>
  );
}

function Plant({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path className="ol2" d="M0 -30 Q-1 -48 4 -62" />
      <path className="m2" d="M0 -30 C-8 -52 -22 -58 -32 -56 C-30 -42 -18 -32 0 -30Z" />
      <path className="s" d="M1 -34 C6 -60 20 -68 32 -68 C30 -50 18 -38 1 -34Z" />
      <path className="m" d="M2 -50 C0 -70 8 -82 16 -86 C18 -72 12 -58 2 -50Z" />
      <path className="m" d="M-15 -30 H15 L11 0 H-11Z" />
      <rect className="m2" x="-17" y="-34" width="34" height="6" rx="3" />
    </g>
  );
}

/* ── Scenes ───────────────────────────────────────────────── */





/** Sign-ups pouring into a phone. */
export function SignupScene({ className }: SceneProps) {
  return (
    <Svg viewBox="0 0 300 240" className={className}>
      <ellipse className="s2" cx="150" cy="230" rx="120" ry="8" />
      <circle className="s2" cx="150" cy="116" r="96" />
      <rect className="m" x="104" y="20" width="96" height="196" rx="16" />
      <rect className="p" x="111" y="30" width="82" height="176" rx="10" />
      <rect className="m" x="139" y="30" width="26" height="7" rx="3.5" />
      <rect className="m2" x="121" y="46" width="36" height="6" rx="3" />
      {[0, 1, 2, 3].map((i) => {
        const y = 72 + i * 33;
        return (
          <g key={i}>
            <circle className={i % 2 ? "s" : "m2"} cx="128" cy={y} r="9" />
            <rect className="g" x="142" y={y - 6} width="38" height="5" rx="2.5" />
            <rect className="g" x="142" y={y + 3} width="24" height="4" rx="2" />
          </g>
        );
      })}
      <rect className="m" x="186" y="52" width="66" height="30" rx="15" />
      <circle className="p" cx="203" cy="63" r="4.5" />
      <path className="p" d="M195 75 Q203 66 211 75Z" />
      <text x="232" y="72" textAnchor="middle" className="il-text">
        +1
      </text>
      <circle className="s" cx="70" cy="150" r="24" />
      <circle className="p" cx="70" cy="143" r="7" />
      <path className="p" d="M56 164 Q70 150 84 164Z" />
      <Sparkle x={250} y={130} r={8} />
      <Sparkle x={58} y={70} r={7} c="s" />
      <rect className="m2" x="236" y="170" width="8" height="8" rx="1.5" transform="rotate(25 240 174)" />
      <rect className="s" x="46" y="200" width="8" height="8" rx="1.5" transform="rotate(-20 50 204)" />
    </Svg>
  );
}

/** An open folder with papers: the empty state. */
export function FolderScene({ className }: SceneProps) {
  return (
    <Svg viewBox="0 0 200 160" className={className}>
      <ellipse className="s2" cx="100" cy="150" rx="74" ry="6" />
      <circle className="s2" cx="100" cy="80" r="66" />
      <path className="m2" d="M40 50 H78 L88 60 H158 A6 6 0 0 1 164 66 V128 A6 6 0 0 1 158 134 H40 A6 6 0 0 1 34 128 V56 A6 6 0 0 1 40 50Z" />
      <g transform="rotate(-6 88 70)">
        <rect className="p" x="52" y="40" width="70" height="62" rx="4" />
        <rect className="g" x="62" y="52" width="40" height="4" rx="2" />
        <rect className="g" x="62" y="61" width="28" height="4" rx="2" />
      </g>
      <g transform="rotate(6 112 64)">
        <rect className="p" x="78" y="34" width="70" height="62" rx="4" />
        <rect className="s" x="88" y="46" width="22" height="18" rx="3" />
        <rect className="g" x="114" y="48" width="24" height="4" rx="2" />
        <rect className="g" x="114" y="57" width="16" height="4" rx="2" />
      </g>
      <path className="m" d="M30 92 H170 A6 6 0 0 1 175.9 99 L169 132 A6 6 0 0 1 163 137 H37 A6 6 0 0 1 31 132 L24.1 99 A6 6 0 0 1 30 92Z" />
      <rect className="m2" x="84" y="104" width="32" height="5" rx="2.5" opacity="0.9" />
      <Sparkle x={170} y={34} r={8} />
      <Sparkle x={30} y={44} r={5} c="s" />
    </Svg>
  );
}

/* ── Hero backdrop ────────────────────────────────────────── */

type Bldg = [x: number, w: number, h: number];

/** Buildings edge to edge from repeating width/height patterns (deterministic).
 *  Kept low on the left, where the headline sits, and taller to the right. */
function skyline(ws: number[], hs: number[], gap: number, x0 = -20, x1 = 1480): Bldg[] {
  const out: Bldg[] = [];
  for (let x = x0, i = 0; x < x1; i++) {
    const w = ws[i % ws.length];
    const f = Math.min(1, Math.max(0.32, (x - 420) / 640));
    out.push([x, w, Math.round(hs[i % hs.length] * f)]);
    x += w + gap;
  }
  return out;
}

const GROUND = 600;
const BACK = skyline([84, 60, 110, 72, 96, 64, 120], [250, 330, 210, 380, 290, 240, 420, 310, 270], 6);
const FRONT = skyline([70, 52, 88, 60, 104, 66, 80], [150, 210, 120, 250, 170, 130, 280, 190, 160], 14, 10);
const BOARD = FRONT.reduce((best, b) => (Math.abs(b[0] - 600) < Math.abs(best[0] - 600) ? b : best));

function Windows({ b: [x, w, h], seed }: { b: Bldg; seed: number }) {
  const cells: ReactNode[] = [];
  const cols = Math.max(1, Math.floor((w - 16) / 18));
  const pad = (w - cols * 18 + 8) / 2;
  for (let r = 0, y = GROUND - h + 20; y < GROUND - 30; r++, y += 24) {
    for (let c = 0; c < cols; c++) {
      const lit = (r * 7 + c * 3 + seed) % 5 === 0;
      cells.push(<rect key={`${r}-${c}`} className={lit ? "m2" : "p"} x={x + pad + c * 18} y={y} width="10" height="13" rx="2" opacity={lit ? 0.55 : 0.75} />);
    }
  }
  return <>{cells}</>;
}

/** Rocket pointing up, nose at (0,0), ~160 units long including the flame. */
function Rocket() {
  return (
    <g>
      <path className="m2" d="M-15 96 Q0 166 15 96Z" />
      <path className="s" d="M-8 96 Q0 136 8 96Z" />
      <path className="m" d="M-18 58 L-40 92 L-36 110 L-15 96Z" />
      <path className="m" d="M18 58 L40 92 L36 110 L15 96Z" />
      <path className="p" d="M0 0 C24 22 29 62 19 100 H-19 C-29 62 -24 22 0 0Z" />
      <path className="ol" d="M0 0 C24 22 29 62 19 100 H-19 C-29 62 -24 22 0 0Z" />
      <path className="m" d="M0 0 C12 11 18 24 21 34 H-21 C-18 24 -12 11 0 0Z" />
      <rect className="s" x="-22" y="76" width="44" height="6" />
      <circle className="m2" cx="0" cy="54" r="12" />
      <circle className="s2" cx="0" cy="54" r="7" />
      <path className="m" d="M-4 100 H4 V112 H-4Z" />
    </g>
  );
}

/**
 * Wide, quiet backdrop for the hero: a city at dawn with a startup lifting off.
 * Drawn in pale tints (`il-bg`) so text on top stays readable. Anchored to the
 * bottom-right so the rocket and crowd sit beside the ticket on wide screens.
 */
export function HeroBackdrop({ className }: SceneProps) {
  return (
    <svg viewBox="0 0 1440 640" preserveAspectRatio="xMaxYMax slice" className={cx("il il-bg", className)} aria-hidden focusable="false">
      {/* sky: sun with rings behind the rocket */}
      <circle className="s2" cx="1330" cy="250" r="190" />
      <circle className="s" cx="1330" cy="250" r="120" opacity="0.45" />
      <ellipse className="dash" cx="1330" cy="250" rx="250" ry="80" transform="rotate(-18 1330 250)" />
      <Cloud x={110} y={140} s={1.4} />
      <Cloud x={1100} y={110} s={1} c="s2" />
      <Cloud x={1250} y={420} s={1.1} />
      <Sparkle x={470} y={150} r={11} />
      <Sparkle x={900} y={560} r={8} c="s" />
      <Sparkle x={1410} y={120} r={9} />
      <Sparkle x={1010} y={70} r={7} c="s" />
      <Sparkle x={300} y={70} r={6} c="s" />

      {/* paper plane looping above the ticket */}
      <path className="dash" d="M760 176 C810 130 840 120 880 150 C920 180 960 160 990 130" />
      <g transform="translate(996 126) rotate(-24)">
        <path className="p" d="M0 0 L46 -16 L18 12Z" />
        <path className="s" d="M18 12 L46 -16 L22 22Z" />
        <path className="ol" d="M0 0 L46 -16 L22 22 L18 12Z" />
      </g>

      {/* back skyline */}
      {BACK.map(([x, w, h], i) => (
        <g key={`b${i}`}>
          <rect className="s2" x={x} y={GROUND - h} width={w} height={h} rx="4" />
          {i % 4 === 1 && <path className="ol2" d={`M${x + w / 2} ${GROUND - h} V${GROUND - h - 34}`} />}
          {i % 4 === 1 && <circle className="m2" cx={x + w / 2} cy={GROUND - h - 36} r="4" />}
        </g>
      ))}

      {/* launch trail and smoke */}
      <path className="dash" d="M1210 560 C1240 470 1270 400 1296 330" style={{ strokeWidth: 5 }} />
      <Cloud x={1150} y={520} s={1.3} />
      <Cloud x={1250} y={548} s={0.9} c="s2" />

      {/* rocket */}
      <g transform="translate(1330 120) rotate(22) scale(1.45)">
        <Rocket />
      </g>

      {/* front skyline with windows */}
      {FRONT.map((b, i) => {
        const [x, w, h] = b;
        return (
          <g key={`f${i}`}>
            <rect className="s" x={x} y={GROUND - h} width={w} height={h} rx="5" />
            <rect className="s2" x={x - 3} y={GROUND - h - 6} width={w + 6} height="8" rx="3" />
            <Windows b={b} seed={i} />
            {i % 5 === 2 && <rect className="p" x={x + w / 2 - 12} y={GROUND - 40} width="24" height="40" rx="3" opacity="0.85" />}
          </g>
        );
      })}

      {/* rooftop billboard: growth chart */}
      <g transform={`translate(${BOARD[0] + BOARD[1] / 2 - 40} ${GROUND - BOARD[2] - 80}) scale(0.84)`}>
        <path className="ol2" d="M30 74 V92 M68 74 V92" />
        <rect className="p" x="0" y="0" width="96" height="74" rx="6" />
        {[18, 30, 44, 58].map((bh, i) => (
          <rect key={i} className="s" x={14 + i * 18} y={62 - bh} width="11" height={bh} rx="2" />
        ))}
        <path className="ol" d="M12 52 L32 42 L50 34 L68 20 L84 12" />
        <circle className="m" cx="84" cy="12" r="4" />
      </g>

      {/* ground, street and the crowd watching the launch */}
      <rect className="s2" x="-20" y={GROUND} width="1480" height="60" />
      <path className="dash" d={`M-20 ${GROUND + 22} H1460`} />
      <Plant x={60} y={GROUND + 6} s={0.9} />
      <Plant x={1100} y={GROUND + 6} s={0.8} />
      <Person x={1310} y={GROUND + 8} shirt="m2" pose="cheer" scale={0.9} />
      <Person x={1356} y={GROUND + 10} shirt="m" pose="point" scale={0.94} />
      <Person x={1404} y={GROUND + 8} shirt="g2" pose="hold" scale={0.86} flip />
    </svg>
  );
}
