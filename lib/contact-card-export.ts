import {
  CARD_ASPECT_RATIO,
  CONTACT_CARD_INFO,
  getExportFilename,
  triggerBlobDownload,
  type ExportFace,
  type ResolvedCardTheme,
} from "@/lib/contact-card-data";

const CONTACT_QR_SRC = "/contact-qr.png";
const PDF_QR_IMAGE_SIZE = 1152;
let cachedQrImage: HTMLImageElement | null = null;

async function loadContactQrImage(): Promise<HTMLImageElement> {
  if (cachedQrImage && cachedQrImage.complete && cachedQrImage.naturalWidth > 0) {
    return cachedQrImage;
  }
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new window.Image();
    el.decoding = "async";
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Failed to load contact QR image."));
    el.src = CONTACT_QR_SRC;
  });
  cachedQrImage = img;
  return img;
}

const PNG_CARD_WIDTH = 2400;
const PNG_CARD_HEIGHT = Math.round(PNG_CARD_WIDTH / CARD_ASPECT_RATIO); // 1513 px
const PNG_DUAL_GAP = 120;

const PDF_PLATE_WIDTH = 1500;
const PDF_PLATE_HEIGHT = Math.round(PDF_PLATE_WIDTH / CARD_ASPECT_RATIO);

// Logical card canvas space matching desktop card (560 x 353.09 px)
const LOGICAL_W = 560;
const LOGICAL_H = LOGICAL_W / CARD_ASPECT_RATIO;
const CARD_RADIUS = 26;

// Balanced static neutral lighting matching rest state
const LIGHT_X_PCT = 0.35;
const LIGHT_Y_PCT = 0.28;

interface CardPalette {
  baseStops: readonly [number, string][];
  grooveColor: string;
  grainAlpha: number;
  specularAlpha: number;
  bandAlpha: number;
  border: string;
  insetTop: string;
  insetBottom: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  monogramBg: string;
  monogramBorder: string;
  availabilityDot: string;
  orbFill: string;
  orbStroke: string;
  orbEye: string;
  chipStops: readonly [number, string][];
  chipBorder: string;
  chipTrace: string;
  chipCode: string;
  divider: string;
  backStripBg: string;
  backStripBorder: string;
  tileBg: string;
  tileBorder: string;
}

const PALETTES: Record<ResolvedCardTheme, CardPalette> = {
  silver: {
    baseStops: [
      [0, "#eef0f3"],
      [0.22, "#d4d8df"],
      [0.46, "#f6f7f9"],
      [0.7, "#c7ccd5"],
      [1, "#e3e6ec"],
    ],
    grooveColor: "rgba(255, 255, 255, 0.08)",
    grainAlpha: 0.045,
    specularAlpha: 0.4,
    bandAlpha: 0.2,
    border: "rgba(15, 23, 42, 0.2)",
    insetTop: "rgba(255, 255, 255, 0.85)",
    insetBottom: "rgba(15, 23, 42, 0.14)",
    textPrimary: "#0a0a0a",
    textSecondary: "#262626",
    textMuted: "#525252",
    monogramBg: "rgba(0, 0, 0, 0.045)",
    monogramBorder: "rgba(0, 0, 0, 0.16)",
    availabilityDot: "#059669",
    orbFill: "rgba(23, 23, 23, 0.92)",
    orbStroke: "rgba(255, 255, 255, 0.45)",
    orbEye: "#f5f5f5",
    chipStops: [
      [0, "#f2f4f8"],
      [0.45, "#c4cad4"],
      [0.75, "#ebeef2"],
      [1, "#b0b7c2"],
    ],
    chipBorder: "rgba(15, 23, 42, 0.24)",
    chipTrace: "rgba(64, 64, 64, 0.36)",
    chipCode: "rgba(38, 38, 38, 0.82)",
    divider: "rgba(0, 0, 0, 0.11)",
    backStripBg: "rgba(0, 0, 0, 0.07)",
    backStripBorder: "rgba(0, 0, 0, 0.11)",
    tileBg: "rgba(0, 0, 0, 0.045)",
    tileBorder: "rgba(0, 0, 0, 0.15)",
  },
  black: {
    baseStops: [
      [0, "#1e2025"],
      [0.26, "#101114"],
      [0.48, "#272a31"],
      [0.74, "#0c0d10"],
      [1, "#191b20"],
    ],
    grooveColor: "rgba(255, 255, 255, 0.025)",
    grainAlpha: 0.032,
    specularAlpha: 0.17,
    bandAlpha: 0.1,
    border: "rgba(255, 255, 255, 0.18)",
    insetTop: "rgba(255, 255, 255, 0.18)",
    insetBottom: "rgba(0, 0, 0, 0.7)",
    textPrimary: "#fafafa",
    textSecondary: "#e5e5e5",
    textMuted: "#a3a3a3",
    monogramBg: "rgba(255, 255, 255, 0.06)",
    monogramBorder: "rgba(255, 255, 255, 0.22)",
    availabilityDot: "#34d399",
    orbFill: "rgba(245, 245, 245, 0.92)",
    orbStroke: "rgba(0, 0, 0, 0.4)",
    orbEye: "#171717",
    chipStops: [
      [0, "#3e424b"],
      [0.45, "#22252b"],
      [0.75, "#4a4f59"],
      [1, "#1c1e23"],
    ],
    chipBorder: "rgba(255, 255, 255, 0.22)",
    chipTrace: "rgba(255, 255, 255, 0.22)",
    chipCode: "rgba(229, 229, 229, 0.88)",
    divider: "rgba(255, 255, 255, 0.13)",
    backStripBg: "rgba(0, 0, 0, 0.46)",
    backStripBorder: "rgba(255, 255, 255, 0.12)",
    tileBg: "rgba(255, 255, 255, 0.055)",
    tileBorder: "rgba(255, 255, 255, 0.17)",
  },
};

// Pure M / L / C / Z SVG paths (24x24 viewport) so Canvas Path2D and PDF vector streams match identically
const ICON_PATHS = {
  github:
    "M12 2C6.48 2 2 6.59 2 12.25C2 16.78 4.87 20.62 8.84 21.97C9.34 22.07 9.52 21.75 9.52 21.48C9.52 21.24 9.51 20.43 9.51 19.58C7 20.05 6.35 18.95 6.15 18.37C6.04 18.08 5.55 17.18 5.12 16.94C4.77 16.75 4.27 16.28 5.11 16.27C5.9 16.26 6.47 17.02 6.66 17.33C7.57 18.89 9.02 18.45 9.6 18.18C9.69 17.51 9.95 17.06 10.24 16.8C8.02 16.54 5.7 15.66 5.7 11.75C5.7 10.64 6.09 9.72 6.73 9C6.63 8.74 6.28 7.68 6.83 6.26C6.83 6.26 7.67 5.99 9.58 7.31C10.38 7.08 11.23 6.97 12.08 6.97C12.93 6.97 13.78 7.08 14.58 7.31C16.49 5.98 17.33 6.26 17.33 6.26C17.88 7.68 17.53 8.74 17.43 9C18.07 9.72 18.46 10.63 18.46 11.75C18.46 15.67 16.13 16.54 13.91 16.8C14.28 17.12 14.6 17.74 14.6 18.71C14.6 20.09 14.59 21.2 14.59 21.48C14.59 21.75 14.77 22.08 15.27 21.97C19.14 20.62 22 16.78 22 12.25C22 6.59 17.52 2 12 2Z",
  linkedinGlyph:
    "M8.1 9.7L5.1 9.7L5.1 19L8.1 19L8.1 9.7ZM6.6 4.9C5.64 4.9 4.9 5.65 4.9 6.6C4.9 7.55 5.64 8.3 6.6 8.3C7.56 8.3 8.3 7.55 8.3 6.6C8.3 5.65 7.56 4.9 6.6 4.9ZM19 19L19 13.5C19 10.65 17.42 9.35 15.25 9.35C13.68 9.35 12.88 10.22 12.5 10.85L12.5 9.7L9.6 9.7L9.6 19L12.5 19L12.5 14.1C12.5 12.8 12.95 11.8 14.28 11.8C15.58 11.8 16.05 12.75 16.05 14.12L16.05 19L19 19Z",
  mailOuter:
    "M4 5L20 5C21.1 5 22 5.9 22 7L22 17C22 18.1 21.1 19 20 19L4 19C2.9 19 2 18.1 2 17L2 7C2 5.9 2.9 5 4 5Z",
  mailFlap: "M22 7L12 13.5L2 7",
  extBox:
    "M18 13L18 19C18 20.1 17.1 21 16 21L5 21C3.9 21 3 20.1 3 19L3 8C3 6.9 3.9 6 5 6L11 6",
  extArrow: "M15 3L21 3L21 9M10 14L21 3",
  resumeOutline:
    "M14 2L6 2C4.9 2 4 2.9 4 4L4 20C4 21.1 4.9 22 6 22L18 22C19.1 22 20 21.1 20 20L20 8L14 2Z",
  resumeDetails: "M14 2L14 8L20 8M8 13L16 13M8 17L16 17M8 9L10 9",
} as const;

function resolveCanvasFontFamilies(): { sans: string; mono: string } {
  const bodyStyle = getComputedStyle(document.body);
  const sansVar = bodyStyle.getPropertyValue("--font-geist-sans").trim();
  const monoVar = bodyStyle.getPropertyValue("--font-geist-mono").trim();
  const bodyFont = bodyStyle.fontFamily?.trim();

  const sans = sansVar
    ? `${sansVar}, system-ui, -apple-system, sans-serif`
    : bodyFont || "system-ui, -apple-system, sans-serif";
  const mono = monoVar
    ? `${monoVar}, ui-monospace, SFMono-Regular, Menlo, monospace`
    : "ui-monospace, SFMono-Regular, Menlo, monospace";
  return { sans, mono };
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  trackingPx: number,
  align: "left" | "right" | "center" = "left"
): void {
  if (!trackingPx) {
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
    return;
  }

  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth =
    widths.reduce((acc, w) => acc + w, 0) +
    Math.max(0, chars.length - 1) * trackingPx;

  let cursor =
    align === "right" ? x - totalWidth : align === "center" ? x - totalWidth / 2 : x;

  ctx.textAlign = "left";
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursor, y);
    cursor += widths[i] + trackingPx;
  }
}

function drawIconPath(
  ctx: CanvasRenderingContext2D,
  pathStr: string,
  x: number,
  y: number,
  size: number,
  mode: "fill" | "stroke",
  color: string,
  strokeWidth = 1.9
): void {
  ctx.save();
  ctx.translate(x, y);
  const scale = size / 24;
  ctx.scale(scale, scale);
  const path = new Path2D(pathStr);
  if (mode === "fill") {
    ctx.fillStyle = color;
    ctx.fill(path);
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = strokeWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke(path);
  }
  ctx.restore();
}

function createNoiseTileCanvas(alpha: number): HTMLCanvasElement {
  const tile = document.createElement("canvas");
  tile.width = 160;
  tile.height = 160;
  const nctx = tile.getContext("2d");
  if (!nctx) return tile;

  const img = nctx.createImageData(tile.width, tile.height);
  const data = img.data;
  // Deterministic linear congruential generator for subtle brushed titanium grain
  let seed = 0x517cc1b7;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = seed & 255;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = Math.round(255 * alpha);
  }
  nctx.putImageData(img, 0, 0);
  return tile;
}

function renderMetallicPlateToCanvas(
  ctx: CanvasRenderingContext2D,
  palette: CardPalette,
  side: "front" | "back",
  clipRadius: number
): void {
  ctx.save();
  if (clipRadius > 0) {
    traceRoundedRect(ctx, 0, 0, LOGICAL_W, LOGICAL_H, clipRadius);
    ctx.clip();
  }

  // 135deg metallic base gradient
  const rad135 = (135 * Math.PI) / 180;
  const cx = LOGICAL_W / 2;
  const cy = LOGICAL_H / 2;
  const halfLen = (Math.abs(Math.cos(rad135)) * LOGICAL_W + Math.abs(Math.sin(rad135)) * LOGICAL_H) / 2;
  const dx = Math.sin(rad135) * halfLen;
  const dy = -Math.cos(rad135) * halfLen;

  const baseGrad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
  for (const [stop, color] of palette.baseStops) {
    baseGrad.addColorStop(stop, color);
  }
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  // Subtle brushed 98deg micro-grooves
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((8 * Math.PI) / 180);
  ctx.fillStyle = palette.grooveColor;
  for (let gx = -LOGICAL_W; gx < LOGICAL_W; gx += 3) {
    ctx.fillRect(gx, -LOGICAL_H, 1, LOGICAL_H * 2);
  }
  ctx.restore();

  // Subtle metallic micro grain
  const noiseCanvas = createNoiseTileCanvas(palette.grainAlpha);
  const pattern = ctx.createPattern(noiseCanvas, "repeat");
  if (pattern) {
    ctx.save();
    ctx.globalCompositeOperation = "overlay";
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.restore();
  }

  // Balanced radial specular reflection matching neutral front-facing state
  const lx = LOGICAL_W * LIGHT_X_PCT;
  const ly = LOGICAL_H * LIGHT_Y_PCT;
  const radial = ctx.createRadialGradient(lx, ly, 0, lx, ly, 360);
  radial.addColorStop(0, `rgba(255, 255, 255, ${palette.specularAlpha})`);
  radial.addColorStop(0.58, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  // Diagonal 115deg satin band reflection
  const bandGrad = ctx.createLinearGradient(70, 0, LOGICAL_W - 70, LOGICAL_H * 0.85);
  bandGrad.addColorStop(0.18, "rgba(255, 255, 255, 0)");
  bandGrad.addColorStop(0.42, `rgba(255, 255, 255, ${palette.bandAlpha})`);
  bandGrad.addColorStop(0.66, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = bandGrad;
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  // Back side machined top band
  if (side === "back") {
    ctx.fillStyle = palette.backStripBg;
    ctx.fillRect(0, 24, LOGICAL_W, 30);
    ctx.fillStyle = palette.backStripBorder;
    ctx.fillRect(0, 24, LOGICAL_W, 0.85);
    ctx.fillRect(0, 53.2, LOGICAL_W, 0.85);
  }

  // Machined inner highlight + outer card border
  if (clipRadius > 0) {
    traceRoundedRect(ctx, 0.75, 0.75, LOGICAL_W - 1.5, LOGICAL_H - 1.5, clipRadius - 0.75);
    ctx.strokeStyle = palette.insetTop;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    traceRoundedRect(ctx, 0.5, 0.5, LOGICAL_W - 1, LOGICAL_H - 1, clipRadius - 0.5);
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.restore();
}

function drawCodeChipCanvas(
  ctx: CanvasRenderingContext2D,
  palette: CardPalette,
  x: number,
  y: number
): void {
  const w = 48;
  const h = 36;
  ctx.save();
  ctx.translate(x, y);

  traceRoundedRect(ctx, 0, 0, w, h, 6);
  const chipGrad = ctx.createLinearGradient(0, 0, w * 0.85, h);
  for (const [stop, color] of palette.chipStops) {
    chipGrad.addColorStop(stop, color);
  }
  ctx.fillStyle = chipGrad;
  ctx.fill();
  ctx.strokeStyle = palette.chipBorder;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Circuit traces
  ctx.strokeStyle = palette.chipTrace;
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.lineTo(11, 12);
  ctx.moveTo(37, 12);
  ctx.lineTo(48, 12);
  ctx.moveTo(0, 24);
  ctx.lineTo(11, 24);
  ctx.moveTo(37, 24);
  ctx.lineTo(48, 24);
  ctx.moveTo(16, 0);
  ctx.lineTo(16, 7);
  ctx.moveTo(32, 0);
  ctx.lineTo(32, 7);
  ctx.moveTo(16, 29);
  ctx.lineTo(16, 36);
  ctx.moveTo(32, 29);
  ctx.lineTo(32, 36);
  ctx.stroke();

  // Inner die rounded frame
  traceRoundedRect(ctx, 11, 7, 26, 22, 3);
  ctx.stroke();

  // Engraved </> code symbol
  ctx.strokeStyle = palette.chipCode;
  ctx.lineWidth = 1.45;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(19.5, 14.5);
  ctx.lineTo(16, 18);
  ctx.lineTo(19.5, 21.5);
  ctx.moveTo(28.5, 14.5);
  ctx.lineTo(32, 18);
  ctx.lineTo(28.5, 21.5);
  ctx.moveTo(25.2, 13.5);
  ctx.lineTo(22.8, 22.5);
  ctx.stroke();

  ctx.restore();
}

function drawOrbMarkCanvas(
  ctx: CanvasRenderingContext2D,
  palette: CardPalette,
  x: number,
  y: number,
  size: number
): void {
  ctx.save();
  ctx.translate(x, y);
  const scale = size / 32;
  ctx.scale(scale, scale);

  ctx.beginPath();
  ctx.arc(16, 16, 14, 0, Math.PI * 2);
  ctx.fillStyle = palette.orbFill;
  ctx.fill();
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = palette.orbStroke;
  ctx.stroke();

  ctx.fillStyle = palette.orbEye;
  traceRoundedRect(ctx, 11, 12.5, 2.6, 7, 1.3);
  ctx.fill();
  traceRoundedRect(ctx, 18.4, 12.5, 2.6, 7, 1.3);
  ctx.fill();

  ctx.restore();
}

function renderFrontCardToCanvas(
  ctx: CanvasRenderingContext2D,
  palette: CardPalette,
  fonts: { sans: string; mono: string }
): void {
  renderMetallicPlateToCanvas(ctx, palette, "front", CARD_RADIUS);

  ctx.textBaseline = "alphabetic";

  // Top row: MS badge + availability + Orb mark
  traceRoundedRect(ctx, 28, 28, 42, 26, 8);
  ctx.fillStyle = palette.monogramBg;
  ctx.fill();
  ctx.strokeStyle = palette.monogramBorder;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.font = `700 13.5px ${fonts.mono}`;
  ctx.fillStyle = palette.textPrimary;
  drawTrackedText(ctx, CONTACT_CARD_INFO.monogram, 49.5, 45.5, 2.2, "center");

  // Availability dot + label
  ctx.beginPath();
  ctx.arc(85, 41, 3.1, 0, Math.PI * 2);
  ctx.fillStyle = palette.availabilityDot;
  ctx.fill();

  ctx.font = `500 10.8px ${fonts.mono}`;
  ctx.fillStyle = palette.textSecondary;
  drawTrackedText(
    ctx,
    CONTACT_CARD_INFO.availability.toUpperCase(),
    95,
    44.5,
    1.15,
    "left"
  );

  drawOrbMarkCanvas(ctx, palette, 504, 27, 28);

  // Middle row: engraved code chip + Dev ID tag
  drawCodeChipCanvas(ctx, palette, 28, 102);

  ctx.font = `500 10px ${fonts.mono}`;
  ctx.fillStyle = palette.textMuted;
  drawTrackedText(ctx, CONTACT_CARD_INFO.devTag.toUpperCase(), 532, 123, 1.8, "right");

  // Primary identity block
  ctx.font = `700 26.5px ${fonts.sans}`;
  ctx.fillStyle = palette.textPrimary;
  ctx.textAlign = "left";
  ctx.fillText(CONTACT_CARD_INFO.name, 28, 190);

  ctx.font = `600 14px ${fonts.sans}`;
  ctx.fillStyle = palette.textSecondary;
  ctx.fillText(CONTACT_CARD_INFO.role, 28, 214);

  ctx.font = `400 12px ${fonts.mono}`;
  ctx.fillStyle = palette.textMuted;
  ctx.fillText(CONTACT_CARD_INFO.education, 28, 236);

  // Bottom contact hairline + email + domain
  ctx.fillStyle = palette.divider;
  ctx.fillRect(28, 288, LOGICAL_W - 56, 1);

  drawIconPath(ctx, ICON_PATHS.mailOuter, 28, 306.5, 14, "stroke", palette.textPrimary, 1.8);
  drawIconPath(ctx, ICON_PATHS.mailFlap, 28, 306.5, 14, "stroke", palette.textPrimary, 1.8);

  ctx.font = `500 12px ${fonts.mono}`;
  ctx.fillStyle = palette.textPrimary;
  ctx.textAlign = "left";
  ctx.fillText(CONTACT_CARD_INFO.email, 48, 317.5);

  ctx.font = `600 12px ${fonts.mono}`;
  ctx.fillStyle = palette.textSecondary;
  drawTrackedText(ctx, CONTACT_CARD_INFO.portfolioDomain, 514, 317.5, 0.5, "right");

  drawIconPath(ctx, ICON_PATHS.extBox, 519, 307, 13, "stroke", palette.textSecondary, 1.9);
  drawIconPath(ctx, ICON_PATHS.extArrow, 519, 307, 13, "stroke", palette.textSecondary, 1.9);
}

function renderBackCardToCanvas(
  ctx: CanvasRenderingContext2D,
  palette: CardPalette,
  fonts: { sans: string; mono: string },
  qrImage: HTMLImageElement
): void {
  renderMetallicPlateToCanvas(ctx, palette, "back", CARD_RADIUS);

  ctx.textBaseline = "alphabetic";

  // Top banner text inside machined strip (y=24..54)
  ctx.font = `600 11px ${fonts.mono}`;
  ctx.fillStyle = palette.textSecondary;
  drawTrackedText(ctx, CONTACT_CARD_INFO.backBanner, 24, 42.8, 2.4, "left");

  ctx.font = `500 10px ${fonts.mono}`;
  ctx.fillStyle = palette.textMuted;
  drawTrackedText(ctx, CONTACT_CARD_INFO.backStamp, 536, 42.5, 1.5, "right");

  // Left body: callout + 2x2 contact tiles (clean export layout without copy/web buttons)
  ctx.font = `700 11.8px ${fonts.mono}`;
  ctx.fillStyle = palette.textPrimary;
  drawTrackedText(ctx, CONTACT_CARD_INFO.backCallout, 24, 120, 1.35, "left");

  const tiles: Array<{ label: string; kind: "github" | "linkedin" | "mail" | "resume" }> = [
    { label: "GitHub", kind: "github" },
    { label: "LinkedIn", kind: "linkedin" },
    { label: "Send Email", kind: "mail" },
    { label: "Resume", kind: "resume" },
  ];

  const tileW = 178;
  const tileH = 42;
  const gap = 10;
  const startX = 24;
  const startY = 142;

  tiles.forEach((tile, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const tx = startX + col * (tileW + gap);
    const ty = startY + row * (tileH + gap);

    traceRoundedRect(ctx, tx, ty, tileW, tileH, 9);
    ctx.fillStyle = palette.tileBg;
    ctx.fill();
    ctx.strokeStyle = palette.tileBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    const ix = tx + 13;
    const iy = ty + 14;
    if (tile.kind === "github") {
      drawIconPath(ctx, ICON_PATHS.github, ix, iy, 14, "fill", palette.textPrimary);
    } else if (tile.kind === "linkedin") {
      drawIconPath(ctx, ICON_PATHS.linkedinGlyph, ix, iy, 14, "fill", palette.textPrimary);
    } else if (tile.kind === "mail") {
      drawIconPath(ctx, ICON_PATHS.mailOuter, ix, iy, 14, "stroke", palette.textPrimary, 1.9);
      drawIconPath(ctx, ICON_PATHS.mailFlap, ix, iy, 14, "stroke", palette.textPrimary, 1.9);
    } else {
      drawIconPath(ctx, ICON_PATHS.resumeOutline, ix, iy, 14, "stroke", palette.textPrimary, 1.9);
      drawIconPath(ctx, ICON_PATHS.resumeDetails, ix, iy, 14, "stroke", palette.textPrimary, 1.9);
    }

    ctx.font = `500 12.2px ${fonts.sans}`;
    ctx.fillStyle = palette.textPrimary;
    ctx.textAlign = "left";
    ctx.fillText(tile.label, tx + 35, ty + 25.5);
  });

  // Clean monochrome subtle handle strip under 2x2 tiles for quick human scanning
  ctx.font = `400 10.5px ${fonts.mono}`;
  ctx.fillStyle = palette.textMuted;
  ctx.textAlign = "left";
  ctx.fillText(
    "github.com/MusthabaSM  ·  in/mohamed-musthaba",
    24,
    startY + 2 * tileH + gap + 22
  );

  // Right body: Crisp full-color QR module matching on-card image
  const qrBoxSize = 116;
  const qrX = 420;
  const qrY = 112;
  ctx.save();
  traceRoundedRect(ctx, qrX, qrY, qrBoxSize, qrBoxSize, 8);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(qrImage, qrX, qrY, qrBoxSize, qrBoxSize);
  ctx.restore();

  ctx.font = `400 10px ${fonts.mono}`;
  ctx.fillStyle = palette.textMuted;
  drawTrackedText(
    ctx,
    `Scan · ${CONTACT_CARD_INFO.portfolioDomain}`,
    qrX + qrBoxSize / 2,
    qrY + qrBoxSize + 16,
    0.55,
    "center"
  );

  // Subtle back footer
  ctx.font = `400 10.5px ${fonts.mono}`;
  ctx.fillStyle = palette.textMuted;
  ctx.textAlign = "left";
  ctx.fillText(CONTACT_CARD_INFO.email, 24, 326);
  ctx.textAlign = "right";
  ctx.fillText(CONTACT_CARD_INFO.githubHandle, 536, 326);
}

export async function exportContactCardPng(options: {
  face: ExportFace;
  theme: ResolvedCardTheme;
}): Promise<string> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const palette = PALETTES[options.theme];
  const fonts = resolveCanvasFontFamilies();
  const scale = PNG_CARD_WIDTH / LOGICAL_W;
  const isDual = options.face === "both";

  const canvas = document.createElement("canvas");
  canvas.width = PNG_CARD_WIDTH;
  canvas.height = isDual ? PNG_CARD_HEIGHT * 2 + PNG_DUAL_GAP : PNG_CARD_HEIGHT;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context is unavailable in this browser.");
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const needBack = options.face === "back" || isDual;
  const qrImage = needBack ? await loadContactQrImage() : null;

  if (options.face === "front" || isDual) {
    ctx.save();
    ctx.scale(scale, scale);
    renderFrontCardToCanvas(ctx, palette, fonts);
    ctx.restore();
  }

  if (needBack && qrImage) {
    ctx.save();
    ctx.translate(0, isDual ? PNG_CARD_HEIGHT + PNG_DUAL_GAP : 0);
    ctx.scale(scale, scale);
    renderBackCardToCanvas(ctx, palette, fonts, qrImage);
    ctx.restore();
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error("Failed to encode business card PNG image."));
      },
      "image/png",
      1
    );
  });

  const filename = getExportFilename("png", options.face);
  triggerBlobDownload(blob, filename);
  return filename;
}

// ================= PURE HYBRID VECTOR + METALLIC PDF 1.4 WRITER =================

function base64ToBytes(base64: string): Uint8Array {
  const bin = atob(base64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function renderMetallicPlateJpegBytes(
  palette: CardPalette,
  side: "front" | "back"
): { bytes: Uint8Array; width: number; height: number } {
  const canvas = document.createElement("canvas");
  canvas.width = PDF_PLATE_WIDTH;
  canvas.height = PDF_PLATE_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable for PDF metallic plate.");
  }
  ctx.scale(PDF_PLATE_WIDTH / LOGICAL_W, PDF_PLATE_HEIGHT / LOGICAL_H);
  // Zero clip radius inside JPEG because the PDF stream applies an exact vector rounded-rect clip path
  renderMetallicPlateToCanvas(ctx, palette, side, 0);

  const dataUrl = canvas.toDataURL("image/jpeg", 0.94);
  const base64 = dataUrl.split(",")[1] ?? "";
  return {
    bytes: base64ToBytes(base64),
    width: PDF_PLATE_WIDTH,
    height: PDF_PLATE_HEIGHT,
  };
}

function renderQrJpegBytes(
  qrImage: HTMLImageElement
): { bytes: Uint8Array; width: number; height: number } {
  const canvas = document.createElement("canvas");
  canvas.width = PDF_QR_IMAGE_SIZE;
  canvas.height = PDF_QR_IMAGE_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable for PDF QR image.");
  }
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, PDF_QR_IMAGE_SIZE, PDF_QR_IMAGE_SIZE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(qrImage, 0, 0, PDF_QR_IMAGE_SIZE, PDF_QR_IMAGE_SIZE);

  const dataUrl = canvas.toDataURL("image/jpeg", 0.96);
  const base64 = dataUrl.split(",")[1] ?? "";
  return {
    bytes: base64ToBytes(base64),
    width: PDF_QR_IMAGE_SIZE,
    height: PDF_QR_IMAGE_SIZE,
  };
}

function encodePdfWinAnsiLiteral(text: string): string {
  let out = "(";
  for (const ch of text) {
    if (ch === "(" || ch === ")" || ch === "\\") {
      out += `\\${ch}`;
      continue;
    }
    const code = ch.charCodeAt(0);
    if (code >= 0x20 && code <= 0x7e) {
      out += ch;
    } else if (code === 0x00b7) {
      out += "\\267"; // middle dot '·' in WinAnsiEncoding
    } else if (code === 0x2019 || code === 0x2018) {
      out += "'";
    } else if (code === 0x2013 || code === 0x2014) {
      out += "-";
    } else {
      out += " ";
    }
  }
  return `${out})`;
}

// Parse rgba()/hex colors into PDF RGB floats [r, g, b] (and optional alpha)
function parseColorRgb(color: string): [number, number, number] {
  if (color.startsWith("#")) {
    const hex = color.slice(1);
    const full =
      hex.length === 3
        ? hex
            .split("")
            .map((c) => c + c)
            .join("")
        : hex;
    const n = parseInt(full, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  const m = color.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/);
  if (m) {
    return [Number(m[1]) / 255, Number(m[2]) / 255, Number(m[3]) / 255];
  }
  return [0.1, 0.1, 0.1];
}

function pdfRgb(color: string, stroke = false): string {
  const [r, g, b] = parseColorRgb(color);
  return `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} ${stroke ? "RG" : "rg"}`;
}

// Exact cubic Bezier rounded rect in card or PDF coordinates
function pdfRoundedRectPath(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): string {
  const k = 0.55228475;
  const kr = r * k;
  return [
    `${(x + r).toFixed(2)} ${y.toFixed(2)} m`,
    `${(x + w - r).toFixed(2)} ${y.toFixed(2)} l`,
    `${(x + w - r + kr).toFixed(2)} ${y.toFixed(2)} ${(x + w).toFixed(2)} ${(y + r - kr).toFixed(2)} ${(x + w).toFixed(2)} ${(y + r).toFixed(2)} c`,
    `${(x + w).toFixed(2)} ${(y + h - r).toFixed(2)} l`,
    `${(x + w).toFixed(2)} ${(y + h - r + kr).toFixed(2)} ${(x + w - r + kr).toFixed(2)} ${(y + h).toFixed(2)} ${(x + w - r).toFixed(2)} ${(y + h).toFixed(2)} c`,
    `${(x + r).toFixed(2)} ${(y + h).toFixed(2)} l`,
    `${(x + r - kr).toFixed(2)} ${(y + h).toFixed(2)} ${x.toFixed(2)} ${(y + h - r + kr).toFixed(2)} ${x.toFixed(2)} ${(y + h - r).toFixed(2)} c`,
    `${x.toFixed(2)} ${(y + r).toFixed(2)} l`,
    `${x.toFixed(2)} ${(y + r - kr).toFixed(2)} ${(x + r - kr).toFixed(2)} ${y.toFixed(2)} ${(x + r).toFixed(2)} ${y.toFixed(2)} c`,
    "h",
  ].join("\n");
}

function svgPathToPdfOps(
  pathStr: string,
  ox: number,
  oy: number,
  size: number
): string {
  const s = size / 24;
  const tokens = pathStr.match(/[MLCZ]|-?[\d.]+/g) ?? [];
  const ops: string[] = [];
  let i = 0;
  let cmd = "";
  const num = () => Number(tokens[i++]);

  while (i < tokens.length) {
    const tk = tokens[i];
    if (tk === "M" || tk === "L" || tk === "C" || tk === "Z") {
      cmd = tk;
      i++;
      if (cmd === "Z") {
        ops.push("h");
        continue;
      }
    }
    if (cmd === "M" || cmd === "L") {
      const x = ox + num() * s;
      const y = oy + num() * s;
      ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${cmd === "M" ? "m" : "l"}`);
    } else if (cmd === "C") {
      const x1 = ox + num() * s;
      const y1 = oy + num() * s;
      const x2 = ox + num() * s;
      const y2 = oy + num() * s;
      const x3 = ox + num() * s;
      const y3 = oy + num() * s;
      ops.push(
        `${x1.toFixed(2)} ${y1.toFixed(2)} ${x2.toFixed(2)} ${y2.toFixed(2)} ${x3.toFixed(2)} ${y3.toFixed(2)} c`
      );
    }
  }
  return ops.join("\n");
}

function estimateHelveticaWidth(text: string, size: number, bold: boolean): number {
  let units = 0;
  for (const ch of text) {
    if ("ilIjft.,·:;!'| ".includes(ch)) units += 280;
    else if ("mwMW@".includes(ch)) units += 820;
    else if (ch >= "A" && ch <= "Z") units += bold ? 700 : 667;
    else units += bold ? 570 : 540;
  }
  return (units / 1000) * size;
}

type PdfFontId = "/F1" | "/F2" | "/F3" | "/F4"; // Sans, SansBold, Mono, MonoBold

interface PdfLinkRect {
  rect: [number, number, number, number];
  uri: string;
}

function buildPdfCardOps(
  side: "front" | "back",
  imageName: "/ImFront" | "/ImBack",
  cardX: number,
  cardBottomY: number,
  cardW: number,
  cardH: number,
  palette: CardPalette
): { content: string; links: PdfLinkRect[] } {
  const k = cardW / LOGICAL_W;
  const rPt = CARD_RADIUS * k;
  const links: PdfLinkRect[] = [];
  const ops: string[] = [];

  const toPdfX = (cx: number) => cardX + cx * k;
  const toPdfY = (cy: number) => cardBottomY + cardH - cy * k;

  const pushLink = (cx: number, cy: number, cw: number, ch: number, uri: string) => {
    links.push({
      uri,
      rect: [
        Number(toPdfX(cx).toFixed(2)),
        Number(toPdfY(cy + ch).toFixed(2)),
        Number(toPdfX(cx + cw).toFixed(2)),
        Number(toPdfY(cy).toFixed(2)),
      ],
    });
  };

  const pushText = (
    font: PdfFontId,
    sizeLogical: number,
    color: string,
    text: string,
    cx: number,
    cy: number,
    options?: {
      align?: "left" | "right" | "center";
      trackingLogical?: number;
    }
  ) => {
    const fontSize = sizeLogical * k;
    const tc = (options?.trackingLogical ?? 0) * k;
    const align = options?.align ?? "left";
    const isMono = font === "/F3" || font === "/F4";
    const isBold = font === "/F2" || font === "/F4";
    const baseW = isMono
      ? text.length * 0.6 * fontSize
      : estimateHelveticaWidth(text, fontSize, isBold);
    const totalW = baseW + Math.max(0, text.length - 1) * tc;

    let xPt = toPdfX(cx);
    if (align === "right") xPt -= totalW;
    else if (align === "center") xPt -= totalW / 2;
    const yPt = toPdfY(cy);

    ops.push(
      "BT",
      `${font} ${fontSize.toFixed(2)} Tf`,
      `${tc.toFixed(3)} Tc`,
      pdfRgb(color),
      `1 0 0 1 ${xPt.toFixed(2)} ${yPt.toFixed(2)} Tm`,
      `${encodePdfWinAnsiLiteral(text)} Tj`,
      "ET"
    );
  };

  // Subtle ambient ground shadow under each card in light mode so Silver card separates cleanly on white A4
  ops.push(
    "q",
    "0.91 0.92 0.94 rg",
    pdfRoundedRectPath(cardX + 1.5, cardBottomY - 2.2, cardW, cardH, rPt),
    "f",
    "Q"
  );

  // Clip metallic plate image strictly inside exact Bezier rounded corners
  ops.push(
    "q",
    pdfRoundedRectPath(cardX, cardBottomY, cardW, cardH, rPt),
    "W n",
    `q ${cardW.toFixed(2)} 0 0 ${cardH.toFixed(2)} ${cardX.toFixed(2)} ${cardBottomY.toFixed(2)} cm ${imageName} Do Q`,
    "Q"
  );

  // Sharp vector border stroke around rounded card
  ops.push(
    "q",
    pdfRgb(palette.border, true),
    "0.75 w",
    pdfRoundedRectPath(cardX, cardBottomY, cardW, cardH, rPt),
    "S",
    "Q"
  );

  // Enter top-left card vector coordinate space
  ops.push(
    "q",
    `${k.toFixed(5)} 0 0 ${(-k).toFixed(5)} ${cardX.toFixed(2)} ${(cardBottomY + cardH).toFixed(2)} cm`
  );

  if (side === "front") {
    // MS badge
    ops.push(
      pdfRgb(palette.monogramBorder, true),
      "1 w",
      pdfRoundedRectPath(28, 28, 42, 26, 8),
      "S"
    );

    // Availability dot
    ops.push(
      pdfRgb(palette.availabilityDot),
      pdfRoundedRectPath(81.9, 37.9, 6.2, 6.2, 3.1),
      "f"
    );

    // Orb brand mark
    ops.push(
      pdfRgb(palette.orbFill),
      pdfRoundedRectPath(505.75, 28.75, 24.5, 24.5, 12.25),
      "f",
      pdfRgb(palette.orbEye),
      pdfRoundedRectPath(513.6, 37.9, 2.28, 6.13, 1.14),
      "f",
      pdfRoundedRectPath(520.1, 37.9, 2.28, 6.13, 1.14),
      "f"
    );

    // Vector Engraved Code Chip (48x36 at x=28, y=102)
    ops.push(
      pdfRgb(palette.chipStops[1][1]),
      pdfRoundedRectPath(28, 102, 48, 36, 6),
      "f",
      pdfRgb(palette.chipBorder, true),
      "1 w",
      pdfRoundedRectPath(28, 102, 48, 36, 6),
      "S",
      pdfRgb(palette.chipTrace, true),
      "0.75 w",
      "28 114 m 39 114 l 65 114 m 76 114 l 28 126 m 39 126 l 65 126 m 76 126 l",
      "44 102 m 44 109 l 60 102 m 60 109 l 44 131 m 44 138 l 60 131 m 60 138 l",
      "S",
      pdfRoundedRectPath(39, 109, 26, 22, 3),
      "S",
      pdfRgb(palette.chipCode, true),
      "1.45 w 1 J 1 j",
      "47.5 116.5 m 44 120 l 47.5 123.5 l",
      "56.5 116.5 m 60 120 l 56.5 123.5 l",
      "53.2 115.5 m 50.8 124.5 l",
      "S"
    );

    // Footer divider hairline & mail / external-link vector icons
    ops.push(
      pdfRgb(palette.divider),
      "28 288 504 0.9 re f",
      pdfRgb(palette.textPrimary, true),
      "1.1 w 1 J 1 j",
      svgPathToPdfOps(ICON_PATHS.mailOuter, 28, 306.5, 14),
      "S",
      svgPathToPdfOps(ICON_PATHS.mailFlap, 28, 306.5, 14),
      "S",
      pdfRgb(palette.textSecondary, true),
      "1.1 w 1 J 1 j",
      svgPathToPdfOps(ICON_PATHS.extBox, 519, 307, 13),
      "S",
      svgPathToPdfOps(ICON_PATHS.extArrow, 519, 307, 13),
      "S"
    );

    ops.push("Q"); // Exit vector space before upright PDF text

    // Crisp vector text on Front Side
    pushText("/F4", 13.5, palette.textPrimary, CONTACT_CARD_INFO.monogram, 49, 45.5, {
      align: "center",
      trackingLogical: 2.1,
    });
    pushText(
      "/F3",
      10.4,
      palette.textSecondary,
      CONTACT_CARD_INFO.availability.toUpperCase(),
      95,
      44.5,
      { trackingLogical: 0.7 }
    );
    pushText("/F3", 9.6, palette.textMuted, CONTACT_CARD_INFO.devTag.toUpperCase(), 532, 123, {
      align: "right",
      trackingLogical: 1.4,
    });
    pushText("/F2", 26, palette.textPrimary, CONTACT_CARD_INFO.name, 28, 190);
    pushText("/F2", 14, palette.textSecondary, CONTACT_CARD_INFO.role, 28, 214);
    pushText("/F3", 11.6, palette.textMuted, CONTACT_CARD_INFO.education, 28, 236);
    pushText("/F3", 11.6, palette.textPrimary, CONTACT_CARD_INFO.email, 48, 317.5);
    pushText(
      "/F4",
      11.6,
      palette.textSecondary,
      CONTACT_CARD_INFO.portfolioDomain,
      514,
      317.5,
      { align: "right", trackingLogical: 0.3 }
    );

    // Clickable email + portfolio URI links on Front Side
    pushLink(26, 298, 230, 32, `mailto:${CONTACT_CARD_INFO.email}`);
    pushLink(395, 298, 140, 32, CONTACT_CARD_INFO.portfolioUrl);
  } else {
    // 2x2 action tiles + icons
    const tiles: Array<{
      label: string;
      kind: "github" | "linkedin" | "mail" | "resume";
      uri: string;
    }> = [
      { label: "GitHub", kind: "github", uri: CONTACT_CARD_INFO.githubUrl },
      { label: "LinkedIn", kind: "linkedin", uri: CONTACT_CARD_INFO.linkedinUrl },
      { label: "Send Email", kind: "mail", uri: `mailto:${CONTACT_CARD_INFO.email}` },
      { label: "Resume", kind: "resume", uri: CONTACT_CARD_INFO.resumeUrl },
    ];

    const tileW = 178;
    const tileH = 42;
    const gap = 10;
    const startX = 24;
    const startY = 142;

    tiles.forEach((tile, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const tx = startX + col * (tileW + gap);
      const ty = startY + row * (tileH + gap);

      ops.push(
        pdfRgb(palette.tileBorder, true),
        "0.9 w",
        pdfRoundedRectPath(tx, ty, tileW, tileH, 9),
        "S"
      );

      const ix = tx + 13;
      const iy = ty + 14;
      if (tile.kind === "github") {
        ops.push(pdfRgb(palette.textPrimary), svgPathToPdfOps(ICON_PATHS.github, ix, iy, 14), "f");
      } else if (tile.kind === "linkedin") {
        ops.push(
          pdfRgb(palette.textPrimary),
          svgPathToPdfOps(ICON_PATHS.linkedinGlyph, ix, iy, 14),
          "f"
        );
      } else if (tile.kind === "mail") {
        ops.push(
          pdfRgb(palette.textPrimary, true),
          "1.1 w 1 J 1 j",
          svgPathToPdfOps(ICON_PATHS.mailOuter, ix, iy, 14),
          "S",
          svgPathToPdfOps(ICON_PATHS.mailFlap, ix, iy, 14),
          "S"
        );
      } else {
        ops.push(
          pdfRgb(palette.textPrimary, true),
          "1.1 w 1 J 1 j",
          svgPathToPdfOps(ICON_PATHS.resumeOutline, ix, iy, 14),
          "S",
          svgPathToPdfOps(ICON_PATHS.resumeDetails, ix, iy, 14),
          "S"
        );
      }

      pushLink(tx, ty, tileW, tileH, tile.uri);
    });

    // Full-bleed rounded clip + embedded /contact-qr.png image (quiet zone retained inside image)
    const qrBoxSize = 116;
    const qrX = 420;
    const qrY = 112;
    ops.push(
      "q",
      pdfRoundedRectPath(qrX, qrY, qrBoxSize, qrBoxSize, 8),
      "W n",
      `${qrBoxSize.toFixed(2)} 0 0 ${(-qrBoxSize).toFixed(2)} ${qrX.toFixed(2)} ${(qrY + qrBoxSize).toFixed(2)} cm /ImQr Do`,
      "Q"
    );

    pushLink(qrX, qrY, qrBoxSize, qrBoxSize + 24, CONTACT_CARD_INFO.portfolioUrl);

    ops.push("Q"); // Exit vector space before upright PDF text

    // Crisp vector text on Back Side
    pushText("/F4", 10.6, palette.textSecondary, CONTACT_CARD_INFO.backBanner, 24, 42.8, {
      trackingLogical: 1.8,
    });
    pushText("/F3", 9.6, palette.textMuted, CONTACT_CARD_INFO.backStamp, 536, 42.5, {
      align: "right",
      trackingLogical: 1.2,
    });
    pushText("/F4", 11.2, palette.textPrimary, CONTACT_CARD_INFO.backCallout, 24, 120, {
      trackingLogical: 0.9,
    });

    tiles.forEach((tile, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const tx = startX + col * (tileW + gap);
      const ty = startY + row * (tileH + gap);
      pushText("/F2", 12, palette.textPrimary, tile.label, tx + 35, ty + 25.5);
    });

    pushText(
      "/F3",
      9.8,
      palette.textMuted,
      "github.com/MusthabaSM  ·  in/mohamed-musthaba",
      24,
      startY + 2 * tileH + gap + 22
    );
    pushText(
      "/F3",
      9.6,
      palette.textMuted,
      `Scan · ${CONTACT_CARD_INFO.portfolioDomain}`,
      qrX + qrBoxSize / 2,
      qrY + qrBoxSize + 16,
      { align: "center", trackingLogical: 0.3 }
    );

    pushText("/F3", 10.2, palette.textMuted, CONTACT_CARD_INFO.email, 24, 326);
    pushText("/F3", 10.2, palette.textMuted, CONTACT_CARD_INFO.githubHandle, 536, 326, {
      align: "right",
    });

    // Clickable footer links
    pushLink(22, 310, 190, 24, `mailto:${CONTACT_CARD_INFO.email}`);
    pushLink(430, 310, 110, 24, CONTACT_CARD_INFO.githubUrl);
  }

  return { content: ops.join("\n"), links };
}

function concatUint8Arrays(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

export async function exportContactCardPdf(options: {
  face: ExportFace;
  theme: ResolvedCardTheme;
}): Promise<string> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const palette = PALETTES[options.theme];

  // Standard A4 portrait page in PDF points (210mm x 297mm)
  const A4_W = 595.28;
  const A4_H = 841.89;

  const contentParts: string[] = [];
  const allLinks: PdfLinkRect[] = [];
  const imageObjects: Array<{ name: "/ImFront" | "/ImBack" | "/ImQr"; width: number; height: number; bytes: Uint8Array }> = [];

  if (options.face === "back" || options.face === "both") {
    const qrImage = await loadContactQrImage();
    const qrImg = renderQrJpegBytes(qrImage);
    imageObjects.push({ name: "/ImQr", ...qrImg });
  }

  if (options.face === "both") {
    const cardW = 424;
    const cardH = cardW / CARD_ASPECT_RATIO;
    const gap = 44;
    const totalStackH = cardH * 2 + gap;
    const cardX = (A4_W - cardW) / 2;
    const bottomBackY = (A4_H - totalStackH) / 2;
    const bottomFrontY = bottomBackY + cardH + gap;

    const frontImg = renderMetallicPlateJpegBytes(palette, "front");
    const backImg = renderMetallicPlateJpegBytes(palette, "back");
    imageObjects.push({ name: "/ImFront", ...frontImg });
    imageObjects.push({ name: "/ImBack", ...backImg });

    const frontDraw = buildPdfCardOps("front", "/ImFront", cardX, bottomFrontY, cardW, cardH, palette);
    const backDraw = buildPdfCardOps("back", "/ImBack", cardX, bottomBackY, cardW, cardH, palette);
    contentParts.push(frontDraw.content, backDraw.content);
    allLinks.push(...frontDraw.links, ...backDraw.links);
  } else {
    const side: "front" | "back" = options.face;
    const imgName = side === "front" ? "/ImFront" : "/ImBack";
    const cardW = 448;
    const cardH = cardW / CARD_ASPECT_RATIO;
    const cardX = (A4_W - cardW) / 2;
    const cardBottomY = (A4_H - cardH) / 2;

    const plateImg = renderMetallicPlateJpegBytes(palette, side);
    imageObjects.push({ name: imgName, ...plateImg });

    const cardDraw = buildPdfCardOps(side, imgName, cardX, cardBottomY, cardW, cardH, palette);
    contentParts.push(cardDraw.content);
    allLinks.push(...cardDraw.links);
  }

  const enc = new TextEncoder();
  const contentBytes = enc.encode(contentParts.join("\n"));

  // Object layout:
  // 1: Catalog, 2: Pages, 3: Page, 4..7: Fonts (F1..F4), 8: Content stream,
  // 9..: XObject images, followed by Link annotation objects
  const fontDicts = [
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>",
  ];

  const firstImgObjId = 9;
  const firstAnnotObjId = firstImgObjId + imageObjects.length;
  const annotRefs = allLinks.map((_, idx) => `${firstAnnotObjId + idx} 0 R`).join(" ");
  const xObjectEntries = imageObjects
    .map((img, idx) => `${img.name} ${firstImgObjId + idx} 0 R`)
    .join(" ");

  const objects: Uint8Array[] = [];
  const pushTextObj = (id: number, body: string) => {
    objects.push(enc.encode(`${id} 0 obj\n${body}\nendobj\n`));
  };

  pushTextObj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  pushTextObj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  pushTextObj(
    3,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4_W} ${A4_H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R /F4 7 0 R >> /XObject << ${xObjectEntries} >> >> /Contents 8 0 R ${allLinks.length ? `/Annots [${annotRefs}]` : ""} >>`
  );
  fontDicts.forEach((dict, idx) => pushTextObj(4 + idx, dict));

  // Content stream (obj 8)
  objects.push(
    concatUint8Arrays([
      enc.encode(`8 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`),
      contentBytes,
      enc.encode("\nendstream\nendobj\n"),
    ])
  );

  // JPEG XObjects
  imageObjects.forEach((img, idx) => {
    const id = firstImgObjId + idx;
    objects.push(
      concatUint8Arrays([
        enc.encode(
          `${id} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.length} >>\nstream\n`
        ),
        img.bytes,
        enc.encode("\nendstream\nendobj\n"),
      ])
    );
  });

  // Clickable URI Link Annotations
  allLinks.forEach((link, idx) => {
    const id = firstAnnotObjId + idx;
    const safeUri = link.uri.replace(/\\/g, "\\\\").replace(/\)/g, "\\)");
    pushTextObj(
      id,
      `<< /Type /Annot /Subtype /Link /Rect [${link.rect.join(" ")}] /Border [0 0 0] /A << /S /URI /URI (${safeUri}) >> >>`
    );
  });

  const header = new Uint8Array([
    0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3,
    0xcf, 0xd3, 0x0a,
  ]);
  const offsets: number[] = [];
  let cursor = header.length;
  for (const objBytes of objects) {
    offsets.push(cursor);
    cursor += objBytes.length;
  }

  const totalObjs = objects.length + 1;
  const xrefLines = [`xref\n0 ${totalObjs}\n`, "0000000000 65535 f \n"];
  for (const off of offsets) {
    xrefLines.push(`${String(off).padStart(10, "0")} 00000 n \n`);
  }
  const trailer = `trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${cursor}\n%%EOF\n`;

  const pdfBytes = concatUint8Arrays([
    header,
    ...objects,
    enc.encode(xrefLines.join("") + trailer),
  ]);

  const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: "application/pdf" });
  const filename = getExportFilename("pdf", options.face);
  triggerBlobDownload(blob, filename);
  return filename;
}
