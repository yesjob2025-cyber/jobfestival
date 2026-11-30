// ─────────────────────────────────────────────────────────────
// 이력서 사진 — 배경을 지운 사진에 그림 정장을 입히고, 증명사진 비율(3:4)로 맞춥니다.
//
// 얼굴 위치(FaceGeom)로 정수리 · 턱을 어림해 머리 길이가 사진 높이의 약 52%가 되게 맞추고,
// 정장은 목 아래에 얼굴 폭 기준 크기로 그립니다.
// ─────────────────────────────────────────────────────────────

import { applyFilter, type FaceGeom } from "@/lib/future-card/faces";
import type { Ctx } from "@/lib/future-card/draw";

export const ID_W = 900;
export const ID_H = 1200;

export const OUTFITS = [
  { id: "suitTie", name: "정장 + 넥타이" },
  { id: "suit", name: "정장 (노타이)" },
  { id: "suitW", name: "여성 정장" },
  { id: "shirtTie", name: "셔츠 + 넥타이" },
] as const;
export type OutfitId = (typeof OUTFITS)[number]["id"];

export const SUIT_COLORS = [
  { id: "navy", name: "네이비", base: "#1F2C4A" },
  { id: "charcoal", name: "차콜", base: "#383B42" },
  { id: "black", name: "블랙", base: "#16171B" },
  { id: "beige", name: "베이지", base: "#B49E80" },
] as const;
export type SuitColorId = (typeof SUIT_COLORS)[number]["id"];

export const TIE_COLORS = [
  { id: "navy", name: "네이비", base: "#1B3770", stripe: "#8FB4E8" },
  { id: "burgundy", name: "버건디", base: "#7A1E33", stripe: "#C9737F" },
  { id: "sky", name: "스카이", base: "#3E8FD8", stripe: "#D6EBFB" },
] as const;
export type TieColorId = (typeof TIE_COLORS)[number]["id"];

export const BACKGROUNDS = [
  { id: "white", name: "흰색", top: "#FFFFFF", bottom: "#FFFFFF" },
  { id: "sky", name: "연하늘", top: "#DCEBF7", bottom: "#C9DFF2" },
  { id: "gray", name: "연회색", top: "#ECEEF1", bottom: "#DADDE2" },
  { id: "studio", name: "스튜디오 블루", top: "#A9C8E8", bottom: "#5F8CBF" },
] as const;
export type BackgroundId = (typeof BACKGROUNDS)[number]["id"];

export interface IdOptions {
  outfit: OutfitId;
  suit: SuitColorId;
  tie: TieColorId;
  bg: BackgroundId;
  bright: boolean;
}

/** 사용자가 버튼으로 조정하는 값 */
export interface IdAdjust {
  /** 얼굴 크기 배율 */
  zoom: number;
  /** 옷 위치 (사진 폭 · 높이 대비) · 크기 */
  outfitX: number;
  outfitY: number;
  outfitScale: number;
}

export const DEFAULT_ID_OPTIONS: IdOptions = { outfit: "suitTie", suit: "navy", tie: "navy", bg: "sky", bright: false };
export const DEFAULT_ADJUST: IdAdjust = { zoom: 1, outfitX: 0, outfitY: 0, outfitScale: 1 };

/**
 * 실사 정장 사진 템플릿 (public/fun/suits/suits.json 에 등록 — 규격은 public/fun/suits/README.md)
 * neck: 그림 속 목 가운데(셔츠 깃이 만나는 곳) 픽셀 좌표, shoulder: 양 어깨 끝 사이 픽셀 폭
 */
export interface SuitTemplate {
  id: string;
  name: string;
  /** public/fun/suits/ 안의 파일 (url 이 없을 때) */
  file?: string;
  /** 그림 주소 (운영자 콘솔에서 만든 정장) */
  url?: string;
  /** m 남성 · f 여성 (없으면 남성) */
  gender?: "m" | "f";
  neck: [number, number];
  shoulder: number;
}

/** 성별에 맞는 그림 정장 */
export const DRAWN_BY_GENDER: Record<"m" | "f", OutfitId[]> = { m: ["suitTie", "suit", "shirtTie"], f: ["suitW"] };

/** 등록된 정장 템플릿과 그림을 받아 둡니다 — public/fun/suits/suits.json + 운영자 콘솔에서 만든 정장 (없으면 빈 목록) */
export async function loadSuitTemplates(): Promise<{ tpl: SuitTemplate; img: HTMLImageElement }[]> {
  const read = async (url: string) => {
    try {
      const res = await fetch(url, { cache: "no-store" });
      return res.ok ? ((await res.json()) as SuitTemplate[]) : [];
    } catch {
      return [];
    }
  };
  const list = [...(await read("/fun/suits/suits.json")), ...(await read("/api/fun/suits"))];
  const out = await Promise.all(
    list.map(async (tpl): Promise<{ tpl: SuitTemplate; img: HTMLImageElement } | null> => {
      const img = new Image();
      img.src = tpl.url ?? `/fun/suits/${tpl.file}`;
      try {
        await img.decode();
        return { tpl: { ...tpl, gender: tpl.gender ?? "m" }, img };
      } catch {
        return null;
      }
    }),
  );
  return out.filter((x): x is { tpl: SuitTemplate; img: HTMLImageElement } => !!x);
}

/** 촬영 화면에 겹쳐 보여 줄 옷 그림 (정사각형, 아래쪽에 옷) */
export function outfitOverlay(size: number, layer: OutfitLayer, o: IdOptions): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  // 촬영 가이드(상반신)의 목 위치 · 얼굴 폭에 맞춤
  const neckX = size / 2;
  const neckY = size * 0.66;
  const faceW = size * 0.24;
  if (layer.kind === "template") {
    const k2 = (faceW * 3.9) / layer.tpl.shoulder;
    drawSuitImage(ctx, layer.img, neckX - layer.tpl.neck[0] * k2, neckY - faceW * 0.1 - layer.tpl.neck[1] * k2, k2, size);
  } else if (layer.kind === "drawn") {
    const s = size / ID_W;
    ctx.save();
    ctx.scale(s, s);
    drawOutfit(ctx, neckX / s, neckY / s, faceW / s, o);
    ctx.restore();
  }
  return c;
}

/** 옷 그리기 방식 — 기본은 그림 정장, 템플릿 사진 정장, 또는 AI 가 이미 입혀 둔 사진이면 그리지 않음 */
export type OutfitLayer = { kind: "drawn" } | { kind: "template"; tpl: SuitTemplate; img: HTMLImageElement } | { kind: "none" };

export function renderIdPhoto(
  cutout: HTMLCanvasElement,
  geom: FaceGeom,
  o: IdOptions,
  adj: IdAdjust,
  scale = 1,
  layer: OutfitLayer = { kind: "drawn" },
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = ID_W * scale;
  canvas.height = ID_H * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);

  const bg = BACKGROUNDS.find((b) => b.id === o.bg)!;
  const g = ctx.createLinearGradient(0, 0, 0, ID_H);
  g.addColorStop(0, bg.top);
  g.addColorStop(1, bg.bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ID_W, ID_H);
  if (o.bg === "studio") {
    const r = ctx.createRadialGradient(ID_W / 2, ID_H * 0.35, 50, ID_W / 2, ID_H * 0.35, ID_W * 0.75);
    r.addColorStop(0, "rgba(255,255,255,0.45)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = r;
    ctx.fillRect(0, 0, ID_W, ID_H);
  }

  // 얼굴 기준 배치 — 정수리 ≈ 얼굴 상자 위 0.45폭, 턱 ≈ 얼굴 상자 위 + 1.05폭
  const src = applyFilter(cutout, "natural", cutout.width);
  if (o.bright) brighten(src);
  const S = src.width;
  const hairTop = geom.top - geom.width * 0.45;
  const chin = geom.top + geom.width * 1.05;
  const k = ((ID_H * 0.52) / ((chin - hairTop) * S)) * adj.zoom;
  const dx = ID_W / 2 - geom.cx * S * k;
  const dy = ID_H * 0.1 - hairTop * S * k;
  ctx.drawImage(src, dx, dy, S * k, S * k);

  // 정장 — 목 아래 (얼굴 폭 기준)
  const faceW = geom.width * S * k * adj.outfitScale;
  const neckX = dx + geom.cx * S * k + adj.outfitX * ID_W;
  const neckY = dy + chin * S * k + faceW * 0.1 + adj.outfitY * ID_H;
  if (layer.kind === "drawn") drawOutfit(ctx, neckX, neckY, faceW, o);
  if (layer.kind === "template") {
    // 어깨 폭 ≈ 얼굴 폭 3.9배 (그림 정장과 같은 비율), 목 가운데를 맞춰 붙입니다.
    const k2 = (faceW * 3.9) / layer.tpl.shoulder;
    drawSuitImage(ctx, layer.img, neckX - layer.tpl.neck[0] * k2, neckY - faceW * 0.1 - layer.tpl.neck[1] * k2, k2, ID_H);
  }
  return canvas;
}

/**
 * 실사 정장 그림 붙이기 — 견본 사진이 가슴께에서 끝나므로, 사진 아래 끝까지 맨 아랫줄을 이어 늘려 채웁니다.
 */
function drawSuitImage(ctx: Ctx, img: HTMLImageElement, x: number, y: number, k: number, bottom: number) {
  const w = img.naturalWidth * k;
  const h = img.naturalHeight * k;
  ctx.drawImage(img, x, y, w, h);
  if (y + h < bottom) ctx.drawImage(img, 0, img.naturalHeight - 2, img.naturalWidth, 2, x, y + h - 1, w, bottom - (y + h) + 1);
}

/** 화사하게 — 사람 부분만 살짝 밝고 따뜻하게 (흐림 없이) */
function brighten(c: HTMLCanvasElement) {
  const ctx = c.getContext("2d")!;
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = "rgba(255,236,226,0.16)";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = "soft-light";
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(c, 0, 0);
  ctx.globalCompositeOperation = "source-over";
}

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v + amt))));
  return `rgb(${c.join(",")})`;
}

/** 원점 = 목 가운데, 단위 = 얼굴 폭 */
function drawOutfit(ctx: Ctx, x: number, y: number, u: number, o: IdOptions) {
  const suit = SUIT_COLORS.find((s) => s.id === o.suit)!.base;
  const tie = TIE_COLORS.find((t) => t.id === o.tie)!;
  const isShirt = o.outfit === "shirtTie";
  const hasTie = o.outfit === "suitTie" || o.outfit === "shirtTie";
  const isW = o.outfit === "suitW";
  const bottom = (ID_H - y) / u + 0.2;
  const vBottom = isW ? 2.1 : 1.9;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(u, u);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // 셔츠 (V 부분)
  const shirt = ctx.createLinearGradient(0, 0, 0, vBottom);
  shirt.addColorStop(0, "#FFFFFF");
  shirt.addColorStop(1, "#E4E8EE");
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.moveTo(-0.36, -0.08);
  ctx.lineTo(0.36, -0.08);
  ctx.lineTo(0.2, vBottom);
  ctx.lineTo(-0.2, vBottom);
  ctx.closePath();
  ctx.fill();

  // 넥타이
  if (hasTie) {
    ctx.fillStyle = tie.base;
    ctx.beginPath();
    ctx.moveTo(-0.075, 0.28);
    ctx.lineTo(-0.15, 1.45);
    ctx.lineTo(0, 1.66);
    ctx.lineTo(0.15, 1.45);
    ctx.lineTo(0.075, 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = tie.stripe;
    ctx.lineWidth = 0.035;
    for (let k = -1; k < 9; k++) {
      ctx.beginPath();
      ctx.moveTo(-0.3, 0.2 + k * 0.2);
      ctx.lineTo(0.3, 0.45 + k * 0.2);
      ctx.stroke();
    }
    ctx.restore();
    // 매듭
    ctx.fillStyle = shade(tie.base, -12);
    ctx.beginPath();
    ctx.moveTo(-0.11, 0.1);
    ctx.lineTo(0.11, 0.1);
    ctx.lineTo(0.075, 0.3);
    ctx.lineTo(-0.075, 0.3);
    ctx.closePath();
    ctx.fill();
  }

  // 셔츠 깃 (여성은 둥근 블라우스 깃)
  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = "#C8CFD9";
  ctx.lineWidth = 0.012;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    if (isW) {
      ctx.moveTo(s * 0.34, -0.08);
      ctx.quadraticCurveTo(s * 0.4, 0.3, s * 0.05, 0.36);
      ctx.quadraticCurveTo(s * 0.12, 0.1, s * 0.34, -0.08);
    } else {
      ctx.moveTo(s * 0.36, -0.1);
      ctx.lineTo(s * 0.03, 0.18);
      ctx.lineTo(s * 0.26, 0.36);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
  }

  // 재킷 (셔츠만이면 흰 셔츠 몸판)
  const body = isShirt ? "#F4F6F9" : suit;
  for (const s of [-1, 1]) {
    const grad = ctx.createLinearGradient(s * 2.1, 0, 0, 0);
    grad.addColorStop(0, shade(body, -28));
    grad.addColorStop(0.6, body);
    grad.addColorStop(1, shade(body, 14));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(s * 0.34, -0.06);
    ctx.quadraticCurveTo(s * 0.9, 0.08, s * 1.55, 0.3);
    ctx.quadraticCurveTo(s * 1.95, 0.45, s * 2.0, 0.95);
    ctx.lineTo(s * 2.2, bottom);
    ctx.lineTo(0, bottom);
    if (isShirt) {
      ctx.lineTo(0, 0.4);
      ctx.lineTo(s * 0.26, 0.36);
    } else {
      ctx.lineTo(0, vBottom);
      ctx.lineTo(s * 0.22, vBottom - 0.15);
    }
    ctx.closePath();
    ctx.fill();
    // 소매 솔기
    ctx.strokeStyle = shade(body, -40);
    ctx.lineWidth = 0.02;
    ctx.beginPath();
    ctx.moveTo(s * 1.6, 0.8);
    ctx.quadraticCurveTo(s * 1.68, 1.6, s * 1.74, bottom);
    ctx.stroke();
  }

  if (isShirt) {
    // 단추 줄
    ctx.strokeStyle = "#D5DBE3";
    ctx.lineWidth = 0.02;
    ctx.beginPath();
    ctx.moveTo(0.02, 0.4);
    ctx.lineTo(0.02, bottom);
    ctx.stroke();
  } else {
    // 라펠 (깃)
    for (const s of [-1, 1]) {
      ctx.fillStyle = shade(suit, 8);
      ctx.strokeStyle = shade(suit, -45);
      ctx.lineWidth = 0.018;
      ctx.beginPath();
      ctx.moveTo(s * 0.33, -0.04);
      if (isW) {
        ctx.quadraticCurveTo(s * 0.72, 0.5, s * 0.62, 0.9);
      } else {
        ctx.lineTo(s * 0.6, 0.28);
        ctx.lineTo(s * 0.52, 0.4);
        ctx.lineTo(s * 0.78, 0.55);
      }
      ctx.lineTo(s * 0.06, vBottom);
      ctx.lineTo(s * 0.2, vBottom - 0.05);
      ctx.lineTo(s * 0.36, 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // 단추
    ctx.fillStyle = shade(suit, -50);
    ctx.beginPath();
    ctx.arc(0.04, vBottom + 0.25, 0.05, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
