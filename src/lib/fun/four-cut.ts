// ─────────────────────────────────────────────────────────────
// 펀펀 네컷 — 2×2 네 컷 사진 (1200×1800, 4×6 사진 비율)
// ─────────────────────────────────────────────────────────────

import { confetti, K, readyImage, roundRect, starburst, text, type Ctx } from "@/lib/future-card/draw";
import { applyFilter, type FilterId } from "@/lib/future-card/faces";
import { FUN } from "./config";
import { drawStickers, type Placed } from "./stickers";

export const FOUR_W = 1200;
export const FOUR_H = 1800;

export const FRAMES = [
  { id: "xmas", name: "🎄 메리 크리스마스" },
  { id: "xgreen", name: "🎄 그린 트리" },
  { id: "xwhite", name: "❄️ 화이트 크리스마스" },
  { id: "sky", name: "펀펀 스카이" },
  { id: "navy", name: "네이비 옐로" },
  { id: "pink", name: "핑크 하트" },
  { id: "film", name: "블랙 필름" },
] as const;
export type FrameId = (typeof FRAMES)[number]["id"];

/** 배경 꾸미기 — 촬영 화면에서 고르고 실시간으로 미리 봐요 (찍은 뒤에도 바꿀 수 있음) */
export const BACKS = [
  { id: "original", name: "원본 그대로", emoji: "📷" },
  { id: "xtree", name: "크리스마스 트리", emoji: "🎄" },
  { id: "snownight", name: "눈 오는 밤", emoji: "❄️" },
  { id: "santa", name: "산타 레드", emoji: "🎅" },
  { id: "sky", name: "구름 하늘", emoji: "☁️" },
  { id: "pink", name: "러블리 하트", emoji: "💖" },
  { id: "stars", name: "별빛 밤하늘", emoji: "🌙" },
  { id: "party", name: "축하 파티", emoji: "🎉" },
  { id: "blossom", name: "벚꽃", emoji: "🌸" },
  { id: "studio", name: "화이트 스튜디오", emoji: "🤍" },
] as const;
export type BackId = (typeof BACKS)[number]["id"];

export const FOUR_FILTERS: { id: FilterId; name: string }[] = [
  { id: "natural", name: "내추럴" },
  { id: "glow", name: "뽀샤시" },
  { id: "mono", name: "흑백" },
  { id: "film", name: "필름" },
  { id: "webtoon", name: "웹툰" },
  { id: "duotone", name: "블루" },
];

/** 크리스마스 프레임인지 — 제목이 'Merry Christmas' 로 바뀌어요 */
export const isXmasFrame = (f: FrameId) => f === "xmas" || f === "xgreen" || f === "xwhite";
export const fourCutTitle = (f: FrameId) => (isXmasFrame(f) ? "Merry Christmas" : "Fun Fun 네컷");
/** 미리 받아 둘 제목 글자 */
export const FOUR_TITLE_TEXT = "Fun Fun 네컷Merry Christmas";

/** 글씨 · 장식 보이기와 크기 (size: 1 이 기본, 작을수록 작게) */
export interface Deco {
  text: boolean;
  deco: boolean;
  size: number;
}
export const DEFAULT_DECO: Deco = { text: true, deco: true, size: 1 };
export const DECO_SIZES = [
  { id: "0.5", name: "아주 작게" },
  { id: "0.7", name: "작게" },
  { id: "0.85", name: "조금 작게" },
  { id: "1", name: "보통" },
] as const;

export interface Shot {
  original: HTMLCanvasElement;
  /** 배경을 지운 사진 (아직 처리 중이면 null) */
  cutout: HTMLCanvasElement | null;
}

const CELL = { w: 520, h: 640, gap: 40, top: 200, left: 60 };

/** 한 칸 그림 — 배경 + 사진(필터 적용) */
function drawCell(ctx: Ctx, shot: Shot, x: number, y: number, back: BackId, filter: FilterId, snow: boolean, seed: number, deco: Deco) {
  const { w, h } = CELL;
  ctx.save();
  roundRect(ctx, x, y, w, h, 18);
  ctx.clip();
  const useCutout = back !== "original" && shot.cutout;
  if (useCutout) paintBack(ctx, back, x, y, w, h, deco);
  const src = applyFilter(useCutout ? shot.cutout! : shot.original, filter, 720);
  // 정사각형 사진을 칸 비율(세로가 긴)로 가운데 맞춰 채움
  const s = src.width;
  const ratio = w / h;
  const sw = s * ratio;
  ctx.drawImage(src, (s - sw) / 2, 0, sw, s, x, y, w, h);
  if (snow) snowfall(ctx, x, y, w, h, seed);
  ctx.restore();
}

/** 사진 위로 내리는 눈 — 칸마다 다른 무늬 */
export function snowfall(ctx: Ctx, x: number, y: number, w: number, h: number, seed = 0) {
  const u = Math.min(w, h) / 100;
  const rnd = (n: number) => {
    const v = Math.sin((n + seed * 101) * 91.7) * 43758.5453;
    return v - Math.floor(v);
  };
  ctx.save();
  for (let i = 0; i < 46; i++) {
    const px = x + rnd(i) * w;
    const py = y + rnd(i + 300) * h;
    const r = (0.5 + rnd(i + 600) * 1.4) * u;
    ctx.globalAlpha = 0.55 + rnd(i + 900) * 0.4;
    if (i % 6 === 0) flake(ctx, px, py, r * 2.2, "#ffffff");
    else {
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "rgba(255,255,255,0.9)";
      ctx.shadowBlur = r * 1.5;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
  ctx.restore();
}

/** 눈송이 (여섯 갈래) */
export function flake(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(1, r * 0.16);
  for (let k = 0; k < 6; k++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(-r * 0.28, -r * 0.8);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(r * 0.28, -r * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

/** 전구 줄 — 늘어진 전선에 알록달록 전구 */
export function lights(ctx: Ctx, x0: number, x1: number, y: number, sag: number, bulb: number, seed = 0) {
  const colors = ["#FF3B3B", "#FFD21E", "#3BD16F", "#3EA8FF", "#FF7AD9"];
  const spans = Math.max(1, Math.round((x1 - x0) / (bulb * 14)));
  const sw = (x1 - x0) / spans;
  ctx.save();
  ctx.strokeStyle = "#1E3B22";
  ctx.lineWidth = Math.max(1.5, bulb * 0.18);
  ctx.beginPath();
  for (let i = 0; i < spans; i++) {
    const a = x0 + i * sw;
    ctx.moveTo(a, y);
    ctx.quadraticCurveTo(a + sw / 2, y + sag * 2, a + sw, y);
  }
  ctx.stroke();
  let n = 0;
  for (let i = 0; i < spans; i++) {
    for (const t of [0.2, 0.5, 0.8]) {
      const px = x0 + i * sw + sw * t;
      const py = y + sag * 2 * 2 * t * (1 - t);
      const c = colors[(n++ + seed) % colors.length];
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate((t - 0.5) * 0.6);
      ctx.fillStyle = "#3A3A3A";
      ctx.fillRect(-bulb * 0.28, 0, bulb * 0.56, bulb * 0.45);
      ctx.shadowColor = c;
      ctx.shadowBlur = bulb * 1.6;
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.ellipse(0, bulb * 1.05, bulb * 0.5, bulb * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.beginPath();
      ctx.ellipse(-bulb * 0.16, bulb * 0.85, bulb * 0.12, bulb * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

/** 호랑가시 잎 두 장 + 빨간 열매 */
export function holly(ctx: Ctx, x: number, y: number, r: number, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  for (const a of [-0.55, 0.55]) {
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = "#1F8A4C";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    // 톱니 잎
    const L = r * 2.1;
    for (let k = 1; k <= 4; k++) ctx.quadraticCurveTo(-r * 0.75, -(L * (k - 0.5)) / 4, -r * (k % 2 ? 0.45 : 0.62), -(L * k) / 4);
    ctx.lineTo(0, -L);
    for (let k = 4; k >= 1; k--) ctx.quadraticCurveTo(r * 0.75, -(L * (k - 0.5)) / 4, r * (k % 2 ? 0.45 : 0.62), -(L * (k - 1)) / 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#0F5A30";
    ctx.lineWidth = r * 0.08;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -L * 0.9);
    ctx.stroke();
    ctx.restore();
  }
  for (const [bx, by] of [
    [0, -r * 0.1],
    [-r * 0.42, r * 0.22],
    [r * 0.42, r * 0.22],
  ]) {
    ctx.fillStyle = "#D7192F";
    ctx.beginPath();
    ctx.arc(bx, by, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath();
    ctx.arc(bx - r * 0.1, by - r * 0.1, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** 트리 (세 단 + 장식 + 별) */
function tree(ctx: Ctx, x: number, base: number, h: number, seed: number) {
  const w = h * 0.62;
  ctx.fillStyle = "#6B3E26";
  ctx.fillRect(x - w * 0.08, base - h * 0.1, w * 0.16, h * 0.1);
  const tiers = [
    [0.1, 0.42, 1],
    [0.36, 0.66, 0.8],
    [0.6, 0.92, 0.58],
  ];
  for (const [i, [low, top, k]] of tiers.entries()) {
    void i;
    ctx.fillStyle = "#1E7F45";
    ctx.beginPath();
    ctx.moveTo(x - (w / 2) * k, base - h * low);
    ctx.lineTo(x + (w / 2) * k, base - h * low);
    ctx.lineTo(x, base - h * top - h * 0.08);
    ctx.closePath();
    ctx.fill();
  }
  const colors = ["#FF3B3B", "#FFD21E", "#3EA8FF", "#FF7AD9", "#ffffff"];
  const rnd = (n: number) => {
    const v = Math.sin((n + seed) * 57.3) * 43758.5453;
    return v - Math.floor(v);
  };
  for (let i = 0; i < 14; i++) {
    const t = 0.15 + rnd(i) * 0.72;
    const half = (w / 2) * (1 - t) * 0.95;
    const px = x + (rnd(i + 20) * 2 - 1) * half * 0.8;
    const py = base - h * t;
    ctx.fillStyle = colors[i % colors.length];
    ctx.shadowColor = colors[i % colors.length];
    ctx.shadowBlur = h * 0.03;
    ctx.beginPath();
    ctx.arc(px, py, h * 0.022, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  starburst(ctx, x, base - h * 1.0, h * 0.07, 5, "#FFD21E");
}

/** 선물 상자 */
function gift(ctx: Ctx, x: number, y: number, w: number, h: number, box: string, ribbon: string) {
  ctx.fillStyle = box;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  ctx.fillRect(x, y, w, h * 0.22);
  ctx.fillStyle = ribbon;
  ctx.fillRect(x + w / 2 - w * 0.08, y, w * 0.16, h);
  ctx.fillRect(x, y + h * 0.18, w, h * 0.12);
  ctx.beginPath();
  ctx.ellipse(x + w / 2 - w * 0.16, y - h * 0.06, w * 0.16, h * 0.1, -0.5, 0, Math.PI * 2);
  ctx.ellipse(x + w / 2 + w * 0.16, y - h * 0.06, w * 0.16, h * 0.1, 0.5, 0, Math.PI * 2);
  ctx.fill();
}

/** 배경 그리기 (네컷 칸 · 촬영 미리 보기 같이 씀) — 같은 배경은 늘 같은 무늬 */
export function paintBack(ctx: Ctx, back: BackId, x: number, y: number, w: number, h: number, deco: Deco = DEFAULT_DECO) {
  if (back === "original") return;
  const ds = deco.size;
  const u = (Math.min(w, h) / 100) * ds; // 무늬 크기 단위 (장식 크기에 맞춰)
  const rnd = (n: number) => {
    const v = Math.sin(n * 127.1 + back.length * 31.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  const stops: Record<Exclude<BackId, "original">, [string, string]> = {
    sky: ["#5EC8FF", "#DDF4FF"],
    pink: ["#FF9FC0", "#FFE4EE"],
    stars: ["#08133D", "#2B3D8F"],
    party: ["#FFF4C2", "#FFD3E2"],
    blossom: ["#FFE7EF", "#FFF8FA"],
    studio: ["#FFFFFF", "#E6EBF2"],
    xtree: ["#0B3D24", "#1B6B3E"],
    snownight: ["#0A1A45", "#3B5BA0"],
    santa: ["#C8102E", "#8E0B22"],
  };
  const [c0, c1] = stops[back];
  g.addColorStop(0, c0);
  g.addColorStop(1, c1);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  // 장식 끄기 — 바탕색만
  if (!deco.deco) {
    ctx.restore();
    return;
  }

  if (back === "sky") {
    // 해 + 뭉게구름
    const sun = ctx.createRadialGradient(x + w * 0.82, y + h * 0.16, 0, x + w * 0.82, y + h * 0.16, 18 * u);
    sun.addColorStop(0, "rgba(255,240,150,0.95)");
    sun.addColorStop(1, "rgba(255,240,150,0)");
    ctx.fillStyle = sun;
    ctx.fillRect(x, y, w, h);
    for (let i = 0; i < 6; i++) cloud(ctx, x + rnd(i) * w, y + h * (0.08 + rnd(i + 9) * 0.5), (7 + rnd(i + 3) * 7) * u);
  } else if (back === "pink") {
    for (let i = 0; i < 22; i++) {
      ctx.globalAlpha = 0.35 + rnd(i + 5) * 0.5;
      heart(ctx, x + rnd(i) * w, y + rnd(i + 40) * h, (2.5 + rnd(i + 2) * 5) * u, i % 3 ? "#FFFFFF" : K.pink);
    }
    ctx.globalAlpha = 1;
  } else if (back === "stars") {
    ctx.fillStyle = "#FFF3B0";
    ctx.beginPath();
    ctx.arc(x + w * 0.8, y + h * 0.18, 9 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c0;
    ctx.beginPath();
    ctx.arc(x + w * 0.8 + 4 * u, y + h * 0.18 - 3 * u, 8 * u, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 40; i++) {
      const r = (0.6 + rnd(i + 7) * 1.8) * u;
      starburst(ctx, x + rnd(i) * w, y + rnd(i + 70) * h * 0.85, r, 4, `rgba(255,255,255,${0.5 + rnd(i + 3) * 0.5})`);
    }
  } else if (back === "party") {
    // 깃발 줄 두 줄 + 색종이
    const colors = [K.pink, K.sky, K.yellow, "#9BE15D", "#B18CFF"];
    for (const [row, sag] of [
      [0.06, 0.07],
      [0.2, 0.06],
    ]) {
      ctx.strokeStyle = "rgba(0,0,0,0.25)";
      ctx.lineWidth = 0.4 * u;
      ctx.beginPath();
      ctx.moveTo(x, y + h * row);
      ctx.quadraticCurveTo(x + w / 2, y + h * (row + sag * 2), x + w, y + h * row);
      ctx.stroke();
      const n = 9;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const px = x + w * t;
        const py = y + h * (row + sag * 2 * 2 * t * (1 - t));
        ctx.fillStyle = colors[(i + Math.round(row * 10)) % colors.length];
        ctx.beginPath();
        ctx.moveTo(px - 3.5 * u, py);
        ctx.lineTo(px + 3.5 * u, py);
        ctx.lineTo(px, py + 8 * u);
        ctx.closePath();
        ctx.fill();
      }
    }
    for (let i = 0; i < 40; i++) {
      ctx.save();
      ctx.translate(x + rnd(i) * w, y + h * (0.3 + rnd(i + 11) * 0.7));
      ctx.rotate(rnd(i + 5) * Math.PI);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(-1.4 * u, -0.6 * u, 2.8 * u, 1.2 * u);
      ctx.restore();
    }
  } else if (back === "blossom") {
    // 위쪽 가지 + 꽃 + 흩날리는 꽃잎
    ctx.strokeStyle = "#8A5A44";
    ctx.lineCap = "round";
    ctx.lineWidth = 2.4 * u;
    ctx.beginPath();
    ctx.moveTo(x - 2 * u, y + 10 * u);
    ctx.quadraticCurveTo(x + w * 0.35, y + 4 * u, x + w * 0.7, y + 16 * u);
    ctx.moveTo(x + w * 0.4, y + 7 * u);
    ctx.quadraticCurveTo(x + w * 0.48, y + 14 * u, x + w * 0.45, y + 22 * u);
    ctx.stroke();
    for (let i = 0; i < 14; i++) flower(ctx, x + rnd(i) * w * 0.85, y + (4 + rnd(i + 20) * 22) * u, (2.8 + rnd(i + 4) * 2) * u);
    for (let i = 0; i < 26; i++) {
      ctx.save();
      ctx.translate(x + rnd(i + 50) * w, y + h * (0.3 + rnd(i + 60) * 0.7));
      ctx.rotate(rnd(i + 70) * Math.PI * 2);
      ctx.fillStyle = `rgba(255,160,190,${0.5 + rnd(i) * 0.4})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, 1.6 * u, 0.9 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (back === "xtree") {
    // 따뜻한 불빛 보케 + 양옆 트리 + 눈 쌓인 바닥 + 위쪽 전구 줄
    for (let i = 0; i < 26; i++) {
      const r = (3 + rnd(i + 3) * 6) * u;
      const px = x + rnd(i) * w;
      const py = y + rnd(i + 40) * h * 0.8;
      const c = ["255,214,120", "255,120,120", "255,255,255", "140,255,170"][i % 4];
      const b = ctx.createRadialGradient(px, py, 0, px, py, r);
      b.addColorStop(0, `rgba(${c},0.55)`);
      b.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = b;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
    }
    tree(ctx, x + w * 0.1, y + h * 0.9, h * 0.62 * ds, 3);
    tree(ctx, x + w * 0.92, y + h * 0.92, h * 0.5 * ds, 7);
    ctx.fillStyle = "#F4F8FF";
    ctx.beginPath();
    ctx.moveTo(x, y + h * 0.88);
    ctx.quadraticCurveTo(x + w * 0.5, y + h * 0.82, x + w, y + h * 0.9);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.fill();
    gift(ctx, x + w * 0.22, y + h * 0.84, 12 * u, 10 * u, "#D7192F", "#FFD21E");
    gift(ctx, x + w * 0.68, y + h * 0.86, 10 * u, 9 * u, "#3EA8FF", "#ffffff");
    lights(ctx, x, x + w, y + 2 * u, 4 * u, 2.2 * u, 1);
  } else if (back === "snownight") {
    ctx.fillStyle = "#FFF6D0";
    ctx.shadowColor = "rgba(255,246,208,0.8)";
    ctx.shadowBlur = 10 * u;
    ctx.beginPath();
    ctx.arc(x + w * 0.8, y + h * 0.16, 8 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    // 먼 언덕 · 소나무 실루엣 · 가까운 눈 언덕
    ctx.fillStyle = "#C9D8F2";
    ctx.beginPath();
    ctx.moveTo(x, y + h * 0.78);
    ctx.quadraticCurveTo(x + w * 0.3, y + h * 0.7, x + w * 0.6, y + h * 0.78);
    ctx.quadraticCurveTo(x + w * 0.85, y + h * 0.72, x + w, y + h * 0.76);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.fill();
    ctx.fillStyle = "#1A3A5A";
    for (let i = 0; i < 7; i++) {
      const px = x + w * (0.05 + i * 0.15 + rnd(i) * 0.05);
      const ph = (10 + rnd(i + 8) * 9) * u;
      const pb = y + h * 0.8;
      ctx.beginPath();
      ctx.moveTo(px - ph * 0.3, pb);
      ctx.lineTo(px + ph * 0.3, pb);
      ctx.lineTo(px, pb - ph);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.moveTo(x, y + h * 0.88);
    ctx.quadraticCurveTo(x + w * 0.45, y + h * 0.8, x + w, y + h * 0.9);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.fill();
    for (let i = 0; i < 18; i++) flake(ctx, x + rnd(i + 30) * w, y + rnd(i + 60) * h * 0.75, (1.5 + rnd(i + 90) * 2.5) * u, `rgba(255,255,255,${0.6 + rnd(i) * 0.4})`);
    for (let i = 0; i < 50; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.5 + rnd(i + 120) * 0.5})`;
      ctx.beginPath();
      ctx.arc(x + rnd(i + 150) * w, y + rnd(i + 180) * h * 0.85, (0.4 + rnd(i + 210) * 0.9) * u, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (back === "santa") {
    // 위에 전구 줄 · 아래 선물 더미 · 흰 눈 점
    lights(ctx, x, x + w, y + 2 * u, 5 * u, 2.6 * u, 2);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.35 + rnd(i + 5) * 0.5})`;
      ctx.beginPath();
      ctx.arc(x + rnd(i) * w, y + h * (0.15 + rnd(i + 40) * 0.7), (0.5 + rnd(i + 70) * 1.2) * u, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 8; i++) flake(ctx, x + rnd(i + 200) * w, y + h * (0.15 + rnd(i + 230) * 0.6), (2 + rnd(i + 260) * 2) * u, "rgba(255,255,255,0.7)");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(x, y + h * 0.93, w, h * 0.07);
    gift(ctx, x + 2 * u, y + h * 0.8, 16 * u, 14 * u, "#1F8A4C", "#FFD21E");
    gift(ctx, x + 16 * u, y + h * 0.86, 11 * u, 9 * u, "#FFD21E", "#D7192F");
    gift(ctx, x + w - 18 * u, y + h * 0.79, 16 * u, 15 * u, "#ffffff", "#1F8A4C");
    gift(ctx, x + w - 29 * u, y + h * 0.87, 10 * u, 8 * u, "#3EA8FF", "#ffffff");
    holly(ctx, x + w * 0.12, y + h * 0.2, 4 * u, -0.4);
    holly(ctx, x + w * 0.88, y + h * 0.22, 4 * u, 0.4);
  } else if (back === "studio") {
    const r = ctx.createRadialGradient(x + w / 2, y + h * 0.4, 0, x + w / 2, y + h * 0.4, w * 0.7);
    r.addColorStop(0, "rgba(255,255,255,0.9)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = r;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}

function cloud(ctx: Ctx, x: number, y: number, r: number) {
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.beginPath();
  for (const [dx, dy, k] of [
    [0, 0, 1],
    [0.9, 0.15, 0.8],
    [-0.9, 0.2, 0.75],
    [0.4, -0.45, 0.8],
    [-0.35, -0.35, 0.7],
  ]) {
    ctx.moveTo(x + dx * r + r * k, y + dy * r);
    ctx.arc(x + dx * r, y + dy * r, r * k, 0, Math.PI * 2);
  }
  ctx.fill();
}

function flower(ctx: Ctx, x: number, y: number, r: number) {
  ctx.fillStyle = "#FFB7CD";
  for (let p = 0; p < 5; p++) {
    const a = (p * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#FF7FA6";
  ctx.beginPath();
  ctx.arc(x, y, r * 0.35, 0, Math.PI * 2);
  ctx.fill();
}

export function renderFourCut(
  shots: Shot[],
  frame: FrameId,
  back: BackId,
  filter: FilterId,
  scale = 1,
  stickers: Placed[] = [],
  snow = false,
  deco: Deco = DEFAULT_DECO,
): HTMLCanvasElement {
  const ds = deco.size;
  const canvas = document.createElement("canvas");
  canvas.width = FOUR_W * scale;
  canvas.height = FOUR_H * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.textBaseline = "alphabetic";

  const theme = {
    sky: { bg: [K.sky, K.skyLight], title: "#fff", sub: K.navyDeep },
    navy: { bg: [K.navyDeep, K.navy], title: K.yellow, sub: "#fff" },
    pink: { bg: ["#FFC2D6", K.pinkPale], title: K.pink, sub: K.navyDeep },
    film: { bg: ["#111114", "#1d1d22"], title: "#fff", sub: "rgba(255,255,255,0.7)" },
    xmas: { bg: ["#D62839", "#9E1B2C"], title: "#fff", sub: "#FFE7A0" },
    xgreen: { bg: ["#1F7A45", "#0C4A2A"], title: "#FFD95A", sub: "#fff" },
    xwhite: { bg: ["#E8F3FF", "#FFFFFF"], title: "#C8102E", sub: "#1F7A45" },
  }[frame];
  const g = ctx.createLinearGradient(0, 0, 0, FOUR_H);
  g.addColorStop(0, theme.bg[0]);
  g.addColorStop(1, theme.bg[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FOUR_W, FOUR_H);

  if (deco.deco && (frame === "sky" || frame === "navy")) confetti(ctx, "fourcut" + frame, 26, [K.yellow, "#ffffff", K.pink, "#9BE15D"], { x: 0, y: 0, w: FOUR_W, h: 180 });
  if (deco.deco && frame === "pink") {
    for (const [x, y] of [[90, 90], [1110, 110], [600, 70], [1100, 1650]]) heart(ctx, x, y, 26 * ds, K.pink);
  }
  if (frame === "film") {
    ctx.fillStyle = "#2c2c33";
    for (let y = 30; y < FOUR_H; y += 70) {
      roundRect(ctx, 14, y, 26, 40, 6);
      ctx.fill();
      roundRect(ctx, FOUR_W - 40, y, 26, 40, 6);
      ctx.fill();
    }
  }

  if (deco.deco && isXmasFrame(frame)) {
    // 가장자리 눈송이 · 위쪽 전구 줄 · 네 귀퉁이 호랑가시
    const flakeColor = frame === "xwhite" ? "rgba(120,170,230,0.55)" : "rgba(255,255,255,0.5)";
    const rnd = (n: number) => {
      const v = Math.sin(n * 78.233 + frame.length) * 43758.5453;
      return v - Math.floor(v);
    };
    for (let i = 0; i < 40; i++) {
      const px = rnd(i) * FOUR_W;
      const py = rnd(i + 50) * FOUR_H;
      flake(ctx, px, py, (10 + rnd(i + 100) * 18) * ds, flakeColor);
    }
    lights(ctx, -20, FOUR_W + 20, 14, 18 * ds, 15 * ds, frame.length);
    holly(ctx, 70, 175, 26 * ds, -0.5);
    holly(ctx, FOUR_W - 70, 175, 26 * ds, 0.5);
    holly(ctx, 70, 1560, 22 * ds, -2.4);
  }

  // 글씨는 아래쪽 줄을 그대로 두고 크기만 줄여요
  if (deco.text) text(ctx, fourCutTitle(frame), FOUR_W / 2, 140, { size: 92 * ds, weight: 700, color: theme.title, align: "center", family: "fun" });

  shots.slice(0, 4).forEach((shot, i) => {
    const x = CELL.left + (i % 2) * (CELL.w + CELL.gap);
    const y = CELL.top + Math.floor(i / 2) * (CELL.h + CELL.gap);
    drawCell(ctx, shot, x, y, back, filter, snow, i, deco);
  });

  const d = new Date();
  const date = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
  if (deco.text) {
    text(ctx, FUN.festival, 80, 1640, { size: 56 * ds, weight: 700, color: theme.title, family: "fun" });
    text(ctx, `${FUN.school} · ${date}`, 80, 1640 + 72 * ds, { size: 38 * ds, weight: 700, color: theme.sub });
  }
  const lion = deco.deco ? readyImage(FUN.mascot) : null;
  if (lion) ctx.drawImage(lion, FOUR_W - 80 - 170 * ds, 1555, 170 * ds, (170 * ds * lion.naturalHeight) / lion.naturalWidth);
  drawStickers(ctx, stickers);
  return canvas;
}

function heart(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.9);
  ctx.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.6, y - r * 1.3, x, y - r * 0.4);
  ctx.bezierCurveTo(x + r * 0.6, y - r * 1.3, x + r * 1.6, y - r * 0.2, x, y + r * 0.9);
  ctx.fill();
  ctx.restore();
}
