import { readFile } from "node:fs/promises";
import path from "node:path";
import { fontData, experimental_getFontFileURL } from "astro:assets";
import satori, { type SatoriOptions } from "satori";
import sharp from "sharp";
import { getFontPathByWeight } from "@/utils/getFontPathByWeight";

/** Vintage airmail postcard palette harmonized with the blog's warm paper theme */
export const POSTCARD_COLORS = {
  paper: "#faf6ed",
  paperLight: "#fdfbf5",
  stampBg: "#f2ece0",
  ink: "#23201c",
  inkSoft: "#443e36",
  muted: "#7c7364",
  rule: "rgba(124, 115, 100, 0.26)",
  ruleStrong: "rgba(124, 115, 100, 0.42)",
  postmark: "rgba(42, 38, 33, 0.46)",
  airmailRed: "#b8443d",
  airmailBlue: "#2d587a",
} as const;

type SatoriFont = SatoriOptions["fonts"][number];
type SatoriNode = Parameters<typeof satori>[0];

type UnicodeSlice = {
  filePath: string;
  ranges: [number, number][];
};

const WENKAI_DIR = path.resolve("node_modules/@fontsource/lxgw-wenkai-tc");
const MA_SHAN_ZHENG_PATH = path.resolve(
  "public/fonts/ma-shan-zheng/ma-shan-zheng-chinese-simplified-400-normal.ttf"
);

const wenkaiSlicesCache = new Map<400 | 700, Promise<UnicodeSlice[]>>();
const fileBufferCache = new Map<string, Promise<Buffer>>();
const remoteFontCache = new Map<string, Promise<ArrayBuffer>>();

function readCachedFile(filePath: string): Promise<Buffer> {
  let cached = fileBufferCache.get(filePath);
  if (!cached) {
    cached = readFile(filePath);
    fileBufferCache.set(filePath, cached);
  }
  return cached;
}

function fetchCachedFont(href: string): Promise<ArrayBuffer> {
  let cached = remoteFontCache.get(href);
  if (!cached) {
    cached = fetch(href).then(res => {
      if (!res.ok) {
        throw new Error(`Failed to fetch font ${href}: ${res.status}`);
      }
      return res.arrayBuffer();
    });
    remoteFontCache.set(href, cached);
  }
  return cached;
}

function parseUnicodeRanges(raw: string): [number, number][] {
  const ranges: [number, number][] = [];
  for (const part of raw.split(",")) {
    const token = part.trim().replace(/^U\+/i, "");
    if (!token) continue;
    if (token.includes("-")) {
      const [startHex, endHex] = token.split("-");
      ranges.push([parseInt(startHex, 16), parseInt(endHex, 16)]);
    } else {
      const cp = parseInt(token, 16);
      ranges.push([cp, cp]);
    }
  }
  return ranges;
}

function getWenkaiSlices(weight: 400 | 700): Promise<UnicodeSlice[]> {
  let cached = wenkaiSlicesCache.get(weight);
  if (!cached) {
    cached = readFile(path.join(WENKAI_DIR, `${weight}.css`), "utf8").then(
      css => {
        const slices: UnicodeSlice[] = [];
        const faceRe = /@font-face\s*\{([\s\S]*?)\}/g;
        let match: RegExpExecArray | null;
        while ((match = faceRe.exec(css)) !== null) {
          const block = match[1];
          const srcMatch = block.match(/url\(([^)]+\.woff)\)\s*format\('woff'\)/);
          const rangeMatch = block.match(/unicode-range:\s*([^;]+);/);
          if (!srcMatch || !rangeMatch) continue;
          const relPath = srcMatch[1].replace(/^['"]|['"]$/g, "");
          slices.push({
            filePath: path.resolve(WENKAI_DIR, relPath),
            ranges: parseUnicodeRanges(rangeMatch[1]),
          });
        }
        return slices;
      }
    );
    wenkaiSlicesCache.set(weight, cached);
  }
  return cached;
}

function hasCodePointInRanges(cp: number, ranges: [number, number][]): boolean {
  for (const [start, end] of ranges) {
    if (cp >= start && cp <= end) return true;
  }
  return false;
}

async function loadWenkaiFontsForText(
  text: string,
  weights: (400 | 700)[]
): Promise<{
  fonts: SatoriFont[];
  familyNames: string[];
}> {
  const codePoints = new Set<number>();
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined && cp > 0x7f) {
      codePoints.add(cp);
    }
  }

  if (codePoints.size === 0) {
    return { fonts: [], familyNames: [] };
  }

  const fonts: SatoriFont[] = [];
  const familyNameSet = new Set<string>();

  for (const weight of weights) {
    const slices = await getWenkaiSlices(weight);
    const matchedFiles = new Set<string>();

    for (const cp of codePoints) {
      for (const slice of slices) {
        if (hasCodePointInRanges(cp, slice.ranges)) {
          matchedFiles.add(slice.filePath);
          break;
        }
      }
    }

    const fileList = Array.from(matchedFiles);
    const buffers = await Promise.all(
      fileList.map(filePath => readCachedFile(filePath))
    );

    for (let i = 0; i < fileList.length; i++) {
      const sliceId = path
        .basename(fileList[i], ".woff")
        .replace(/-(400|700)-normal$/, "");
      const familyName = `Wenkai-${sliceId}`;
      familyNameSet.add(familyName);
      fonts.push({
        name: familyName,
        data: buffers[i],
        weight,
        style: "normal",
      });
    }
  }

  return {
    fonts,
    familyNames: Array.from(familyNameSet),
  };
}

async function loadAstroFont(
  cssVar: keyof typeof fontData,
  weight: number,
  url: URL,
  preferredFormats: string[] = ["woff", "truetype"]
): Promise<ArrayBuffer> {
  const entries = fontData[cssVar];
  let fontPath: string | undefined;
  for (const format of preferredFormats) {
    fontPath = getFontPathByWeight(entries, weight, { format });
    if (fontPath && !fontPath.endsWith(".woff2")) break;
  }
  if (!fontPath) {
    throw new Error(
      `Cannot locate Satori-compatible font for ${cssVar} (${weight}).`
    );
  }
  return fetchCachedFont(experimental_getFontFileURL(fontPath, url));
}

export async function loadPostcardFonts(
  url: URL,
  subtitleText: string
): Promise<{
  fonts: SatoriFont[];
  handTitleFamily: string;
  bodyFamily: string;
}> {
  const [
    caveatRegular,
    caveatSemiBold,
    caveatBold,
    monoRegular,
    monoMedium,
    monoBold,
    maShanZheng,
    wenkaiResult,
  ] = await Promise.all([
    loadAstroFont("--font-caveat", 400, url),
    loadAstroFont("--font-caveat", 600, url),
    loadAstroFont("--font-caveat", 700, url),
    loadAstroFont("--font-google-sans-code", 400, url, ["truetype", "woff"]),
    loadAstroFont("--font-google-sans-code", 500, url, ["truetype", "woff"]),
    loadAstroFont("--font-google-sans-code", 700, url, ["truetype", "woff"]),
    readCachedFile(MA_SHAN_ZHENG_PATH),
    loadWenkaiFontsForText(subtitleText, [400]),
  ]);

  const fonts: SatoriFont[] = [
    { name: "Caveat", data: caveatRegular, weight: 400, style: "normal" },
    { name: "Caveat", data: caveatSemiBold, weight: 600, style: "normal" },
    { name: "Caveat", data: caveatBold, weight: 700, style: "normal" },
    {
      name: "Google Sans Code",
      data: monoRegular,
      weight: 400,
      style: "normal",
    },
    {
      name: "Google Sans Code",
      data: monoMedium,
      weight: 500,
      style: "normal",
    },
    {
      name: "Google Sans Code",
      data: monoBold,
      weight: 700,
      style: "normal",
    },
    {
      name: "Ma Shan Zheng",
      data: maShanZheng,
      weight: 400,
      style: "normal",
    },
    {
      name: "Ma Shan Zheng",
      data: maShanZheng,
      weight: 700,
      style: "normal",
    },
    ...wenkaiResult.fonts,
  ];

  const wenkaiChain = wenkaiResult.familyNames.join(", ");
  const handTitleFamily = wenkaiChain
    ? `Caveat, Ma Shan Zheng, ${wenkaiChain}`
    : "Caveat, Ma Shan Zheng";
  const bodyFamily = wenkaiChain
    ? `Caveat, ${wenkaiChain}, Ma Shan Zheng`
    : "Caveat, Ma Shan Zheng";

  return { fonts, handTitleFamily, bodyFamily };
}

/**
 * Full-bleed 1200x630 vintage airmail diagonal red-and-blue stripe border.
 * Continuous 45-degree parallelograms masked in the center by the cotton paper
 * surface ensure all four corners meet cleanly without seam artifacts.
 */
export function createAirmailBorderSvg() {
  const width = 1200;
  const height = 630;
  const band = 20;
  const outerLip = 5;
  const cycle = 76;
  const stripeW = 22;
  const gap = 16;

  const polygons: SatoriNode[] = [];
  for (let x = -cycle; x < width + height + cycle; x += cycle) {
    // Red diagonal band
    polygons.push({
      type: "polygon",
      props: {
        points: `${x},0 ${x + stripeW},0 ${x + stripeW - height},${height} ${x - height},${height}`,
        fill: POSTCARD_COLORS.airmailRed,
      },
    });
    // Blue diagonal band
    const bx = x + stripeW + gap;
    polygons.push({
      type: "polygon",
      props: {
        points: `${bx},0 ${bx + stripeW},0 ${bx + stripeW - height},${height} ${bx - height},${height}`,
        fill: POSTCARD_COLORS.airmailBlue,
      },
    });
  }

  return {
    type: "svg",
    props: {
      width,
      height,
      viewBox: `0 0 ${width} ${height}`,
      style: {
        position: "absolute",
        top: 0,
        left: 0,
      },
      children: [
        {
          type: "rect",
          props: {
            x: 0,
            y: 0,
            width,
            height,
            fill: POSTCARD_COLORS.paper,
          },
        },
        ...polygons,
        // Subtle cream outer cut-edge lip
        {
          type: "rect",
          props: {
            x: outerLip / 2,
            y: outerLip / 2,
            width: width - outerLip,
            height: height - outerLip,
            fill: "none",
            stroke: POSTCARD_COLORS.paper,
            strokeWidth: outerLip,
          },
        },
        // Inner warm cotton postcard face
        {
          type: "rect",
          props: {
            x: band,
            y: band,
            width: width - band * 2,
            height: height - band * 2,
            fill: POSTCARD_COLORS.paper,
          },
        },
        // Delicate inner postal hairline frame
        {
          type: "rect",
          props: {
            x: band + 10,
            y: band + 10,
            width: width - (band + 10) * 2,
            height: height - (band + 10) * 2,
            fill: "none",
            stroke: POSTCARD_COLORS.rule,
            strokeWidth: 1,
          },
        },
      ],
    },
  };
}

/** Exact cursive SVG paths from src/components/SignatureLogo.astro */
export function createSignatureSvg(
  width: number,
  color: string = POSTCARD_COLORS.ink
) {
  const height = Math.round((width * 58) / 166);
  const strokeProps = {
    fill: "none",
    stroke: color,
    strokeWidth: "2.55",
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };

  return {
    type: "svg",
    props: {
      width,
      height,
      viewBox: "0 0 166 58",
      children: [
        {
          type: "path",
          props: {
            ...strokeProps,
            d: "M 14 14.5 C 20 15.5, 31 11.5, 29.5 6.5 C 28 3, 21.5 6, 18 16.5 C 15 25.5, 11.5 37.5, 7 37 C 5 36.5, 6.5 32.5, 10.5 33.5 C 15.5 34.8, 22.5 37.2, 31.5 32.5",
          },
        },
        {
          type: "path",
          props: {
            ...strokeProps,
            d: "M 45 25 C 41.5 22, 34.5 23, 32.5 29 C 30.5 35, 36 37.5, 41 35.5 C 45.5 33.5, 47 27, 44.5 25 C 47 26.5, 50.5 26, 53.5 24 C 52.5 29, 51.5 33, 50.5 36 C 53 29.5, 58 23, 62 24 C 65 24.8, 64 31, 63.5 35 C 63.5 37, 66.5 36.5, 70.5 32.5",
          },
        },
        {
          type: "path",
          props: {
            ...strokeProps,
            d: "M 83.5 25 C 80 22, 73 23, 71 29 C 69 35, 74 37, 79 34 C 82 32, 84 28, 85 24 C 83 33, 80 45, 76 51 C 73 55, 68 53, 70 48 C 72 42.5, 83 38, 93 29.5 C 100 23.5, 107.5 14, 105.5 9 C 103.5 6, 99 12, 97.5 22.5 C 96 31, 96.5 36, 101.5 36 C 105.5 36, 109.5 31, 112.5 25 C 111.5 30, 111 34, 112.5 36 C 114.5 37.2, 119 33, 122.5 24.5 C 121.5 29.5, 120.5 33, 120 36 C 123 29, 128.5 23, 132.5 24 C 135.5 24.8, 134.5 31, 134.5 35 C 134.5 37, 140 36, 153 30.5",
          },
        },
        {
          type: "path",
          props: {
            ...strokeProps,
            d: "M 114.5 17.5 L 116.2 15.8",
          },
        },
      ],
    },
  };
}

/**
 * Vintage perforated postage stamp + overlapping tilted circular ink postmark
 * with wavy cancellation lines for the top-right corner of the postcard.
 */
export function createStampAndPostmarkBlock() {
  const stampW = 122;
  const stampH = 148;
  const r = 3.6;
  const notches: SatoriNode[] = [];

  // Perforation teeth punched along top & bottom edges
  for (let x = 10; x <= stampW - 10; x += 12.75) {
    notches.push(
      {
        type: "circle",
        props: { cx: x, cy: 0, r, fill: POSTCARD_COLORS.paper },
      },
      {
        type: "circle",
        props: { cx: x, cy: stampH, r, fill: POSTCARD_COLORS.paper },
      }
    );
  }
  // Perforation teeth punched along left & right edges
  for (let y = 11; y <= stampH - 11; y += 12.6) {
    notches.push(
      {
        type: "circle",
        props: { cx: 0, cy: y, r, fill: POSTCARD_COLORS.paper },
      },
      {
        type: "circle",
        props: { cx: stampW, cy: y, r, fill: POSTCARD_COLORS.paper },
      }
    );
  }

  return {
    type: "div",
    props: {
      style: {
        position: "relative",
        width: 256,
        height: 174,
        display: "flex",
        justifyContent: "flex-end",
        alignItems: "flex-start",
      },
      children: [
        // Perforated Postage Stamp (top-right)
        {
          type: "div",
          props: {
            style: {
              position: "relative",
              width: stampW,
              height: stampH,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "13px 13px 11px",
              boxSizing: "border-box",
              transform: "rotate(1.5deg)",
            },
            children: [
              // Stamp paper + scalloped perforations + minimalist mountain/moon/plane woodcut
              {
                type: "svg",
                props: {
                  width: stampW,
                  height: stampH,
                  viewBox: `0 0 ${stampW} ${stampH}`,
                  style: {
                    position: "absolute",
                    top: 0,
                    left: 0,
                  },
                  children: [
                    // Subtle stamp paper backing + shadow border
                    {
                      type: "rect",
                      props: {
                        x: 0,
                        y: 0,
                        width: stampW,
                        height: stampH,
                        fill: POSTCARD_COLORS.paperLight,
                        stroke: "rgba(124, 115, 100, 0.32)",
                        strokeWidth: 1,
                      },
                    },
                    ...notches,
                    // Inner vintage stamp frame
                    {
                      type: "rect",
                      props: {
                        x: 11,
                        y: 11,
                        width: stampW - 22,
                        height: stampH - 22,
                        fill: POSTCARD_COLORS.stampBg,
                        stroke: POSTCARD_COLORS.airmailBlue,
                        strokeWidth: 1.4,
                      },
                    },
                    {
                      type: "rect",
                      props: {
                        x: 14,
                        y: 14,
                        width: stampW - 28,
                        height: stampH - 28,
                        fill: "none",
                        stroke: "rgba(45, 88, 122, 0.35)",
                        strokeWidth: 0.75,
                      },
                    },
                    // Warm vintage sun/moon disc
                    {
                      type: "circle",
                      props: {
                        cx: 79,
                        cy: 52,
                        r: 13,
                        fill: POSTCARD_COLORS.airmailRed,
                        opacity: 0.78,
                      },
                    },
                    // Tiny 4-point star
                    {
                      type: "path",
                      props: {
                        d: "M35 45 L36.4 48.6 L40 50 L36.4 51.4 L35 55 L33.6 51.4 L30 50 L33.6 48.6 Z",
                        fill: POSTCARD_COLORS.airmailBlue,
                        opacity: 0.75,
                      },
                    },
                    // Soaring paper plane silhouette
                    {
                      type: "path",
                      props: {
                        d: "M34 73 L64 58 L51 77 L46 71 Z",
                        fill: POSTCARD_COLORS.airmailBlue,
                        opacity: 0.88,
                      },
                    },
                    // Dashed flight trail
                    {
                      type: "path",
                      props: {
                        d: "M22 86 Q32 82 40 76",
                        fill: "none",
                        stroke: POSTCARD_COLORS.airmailBlue,
                        strokeWidth: 1.2,
                        strokeDasharray: "2.5 3",
                        opacity: 0.6,
                      },
                    },
                    // Rolling ink mountains at bottom of illustration
                    {
                      type: "path",
                      props: {
                        d: "M14 106 L44 82 L67 99 L84 85 L108 106 Z",
                        fill: POSTCARD_COLORS.airmailBlue,
                        opacity: 0.85,
                      },
                    },
                    {
                      type: "path",
                      props: {
                        d: "M14 106 L34 91 L56 106 Z",
                        fill: POSTCARD_COLORS.ink,
                        opacity: 0.22,
                      },
                    },
                  ],
                },
              },
              // Stamp top micro-header
              {
                type: "div",
                props: {
                  style: {
                    position: "relative",
                    width: "100%",
                    display: "flex",
                    justifyContent: "center",
                    paddingTop: "3px",
                    fontFamily: "Google Sans Code",
                    fontSize: 9,
                    fontWeight: 700,
                    letterSpacing: "0.18em",
                    color: POSTCARD_COLORS.airmailBlue,
                  },
                  children: "AIR MAIL",
                },
              },
              // Stamp bottom denomination bar
              {
                type: "div",
                props: {
                  style: {
                    position: "relative",
                    width: "100%",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "0 5px 2px",
                    fontFamily: "Google Sans Code",
                    fontSize: 9,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    color: POSTCARD_COLORS.airmailBlue,
                  },
                  children: [
                    { type: "span", props: { children: "LONGLIN" } },
                    {
                      type: "span",
                      props: {
                        style: { color: POSTCARD_COLORS.airmailRed },
                        children: "24¢",
                      },
                    },
                  ],
                },
              },
            ],
          },
        },
        // Overlapping Vintage Circular Ink Postmark + Wavy Cancellation Lines
        {
          type: "div",
          props: {
            style: {
              position: "absolute",
              top: "42px",
              left: "4px",
              width: 214,
              height: 112,
              display: "flex",
              alignItems: "center",
              transform: "rotate(-11deg)",
            },
            children: [
              // Concentric circular postmark rings + wavy cancellation lines
              {
                type: "svg",
                props: {
                  width: 214,
                  height: 112,
                  viewBox: "0 0 214 112",
                  style: {
                    position: "absolute",
                    top: 0,
                    left: 0,
                  },
                  children: [
                    // Outer ink ring
                    {
                      type: "circle",
                      props: {
                        cx: 56,
                        cy: 56,
                        r: 50,
                        fill: "none",
                        stroke: POSTCARD_COLORS.postmark,
                        strokeWidth: 2,
                      },
                    },
                    // Inner ink ring
                    {
                      type: "circle",
                      props: {
                        cx: 56,
                        cy: 56,
                        r: 37,
                        fill: "none",
                        stroke: POSTCARD_COLORS.postmark,
                        strokeWidth: 1.1,
                      },
                    },
                    // Inner date-band horizontal bars
                    {
                      type: "line",
                      props: {
                        x1: 21,
                        y1: 43,
                        x2: 91,
                        y2: 43,
                        stroke: POSTCARD_COLORS.postmark,
                        strokeWidth: 1.1,
                      },
                    },
                    {
                      type: "line",
                      props: {
                        x1: 21,
                        y1: 69,
                        x2: 91,
                        y2: 69,
                        stroke: POSTCARD_COLORS.postmark,
                        strokeWidth: 1.1,
                      },
                    },
                    // 4 wavy postal cancellation lines extending onto the stamp
                    ...[30, 46, 62, 78].map(y => ({
                      type: "path",
                      props: {
                        d: `M 108 ${y} Q 124 ${y - 6}, 140 ${y} T 172 ${y} T 204 ${y}`,
                        fill: "none",
                        stroke: POSTCARD_COLORS.postmark,
                        strokeWidth: 1.7,
                        strokeLinecap: "round",
                      },
                    })),
                  ],
                },
              },
              // Text stamped inside the circular postmark
              {
                type: "div",
                props: {
                  style: {
                    position: "relative",
                    width: 112,
                    height: 112,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "7px",
                    fontFamily: "Google Sans Code",
                    color: POSTCARD_COLORS.postmark,
                  },
                  children: [
                    {
                      type: "span",
                      props: {
                        style: {
                          fontSize: 8.5,
                          fontWeight: 700,
                          letterSpacing: "0.14em",
                        },
                        children: "LONGLIN",
                      },
                    },
                    {
                      type: "span",
                      props: {
                        style: {
                          fontSize: 10,
                          fontWeight: 700,
                          letterSpacing: "0.12em",
                        },
                        children: "PAR AVION",
                      },
                    },
                    {
                      type: "span",
                      props: {
                        style: {
                          fontSize: 8.5,
                          fontWeight: 500,
                          letterSpacing: "0.14em",
                        },
                        children: "EST.2024",
                      },
                    },
                  ],
                },
              },
            ],
          },
        },
      ],
    },
  };
}

/** Subtle vintage postal rubber stamp for top-left (article tags or PAR AVION) */
export function createCornerRubberStamp(
  items: string[],
  cjkFallbackFamily?: string
) {
  const labels = items.length > 0 ? items : ["POST CARD", "PAR AVION"];
  const stampFont = cjkFallbackFamily
    ? `Google Sans Code, ${cjkFallbackFamily}`
    : "Google Sans Code";

  const children: SatoriNode[] = [];
  labels.forEach((label, idx) => {
    if (idx > 0) {
      children.push({
        type: "span",
        props: {
          style: { color: "rgba(184, 68, 61, 0.72)" },
          children: "·",
        },
      });
    }
    children.push({
      type: "span",
      props: {
        style: {
          color:
            idx % 2 === 0
              ? POSTCARD_COLORS.airmailBlue
              : "rgba(184, 68, 61, 0.85)",
        },
        children: label.toUpperCase(),
      },
    });
  });

  return {
    type: "div",
    props: {
      style: {
        display: "flex",
        alignItems: "center",
        gap: "14px",
        padding: "9px 22px",
        border: `2px solid rgba(45, 88, 122, 0.56)`,
        borderRadius: "4px",
        color: POSTCARD_COLORS.airmailBlue,
        fontFamily: stampFont,
        fontSize: 19,
        fontWeight: 700,
        letterSpacing: "0.16em",
        transform: "rotate(-1.2deg)",
      },
      children,
    },
  };
}

/** Bottom-right handwritten `longlin` signature sitting on a postcard rule, with optional handwritten DD/MM/YYYY date below */
export function createPostcardSignature(handwrittenDate?: string) {
  return {
    type: "div",
    props: {
      style: {
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-end",
        gap: "4px",
      },
      children: [
        {
          type: "div",
          props: {
            style: {
              display: "flex",
              alignItems: "flex-end",
              paddingRight: "6px",
              marginBottom: "-6px",
            },
            children: createSignatureSvg(146, POSTCARD_COLORS.ink),
          },
        },
        {
          type: "div",
          props: {
            style: {
              width: "210px",
              height: "1px",
              background: POSTCARD_COLORS.ruleStrong,
            },
          },
        },
        ...(handwrittenDate
          ? [
              {
                type: "div",
                props: {
                  style: {
                    fontFamily: "Caveat",
                    fontSize: 24,
                    fontWeight: 400,
                    letterSpacing: "0.06em",
                    color: POSTCARD_COLORS.muted,
                    paddingRight: "6px",
                    marginTop: "2px",
                  },
                  children: handwrittenDate,
                },
              },
            ]
          : []),
      ],
    },
  };
}

/** Measure visual width (CJK = 1.85, ASCII = 1) for balanced handwritten titles */
export function visualLength(str: string): number {
  let len = 0;
  for (const ch of str) {
    const cp = ch.codePointAt(0) ?? 0;
    len += cp > 0x2e80 ? 1.85 : 1;
  }
  return len;
}

export function truncateVisual(str: string, maxVisualLen: number): string {
  let len = 0;
  let out = "";
  for (const ch of str) {
    const cp = ch.codePointAt(0) ?? 0;
    const step = cp > 0x2e80 ? 1.85 : 1;
    if (len + step > maxVisualLen) {
      return `${out.trimEnd()}…`;
    }
    out += ch;
    len += step;
  }
  return out;
}

export async function renderPostcardOgPng(
  buildNode: (families: {
    handTitleFamily: string;
    bodyFamily: string;
  }) => SatoriNode,
  url: URL,
  subtitleText: string
): Promise<Response> {
  const { fonts, handTitleFamily, bodyFamily } = await loadPostcardFonts(
    url,
    subtitleText
  );
  const svg = await satori(buildNode({ handTitleFamily, bodyFamily }), {
    width: 1200,
    height: 630,
    embedFont: true,
    fonts,
  });

  const pngBuffer = await sharp(Buffer.from(svg)).png().toBuffer();

  return new Response(new Uint8Array(pngBuffer), {
    headers: { "Content-Type": "image/png" },
  });
}
