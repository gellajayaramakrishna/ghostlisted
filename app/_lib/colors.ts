// The palette: a foggy night with candle-glow accents. These hex values are
// mirrored in app/globals.css (@theme), and tests/contrast.test.ts checks that
// the two agree and that every text and UI pairing is readable.

export const PALETTE = {
  /** Page background. */
  night: "#0b0e14",
  /** The lightest part of the fog. The worst case for text sitting on translucent cards. */
  nightFog: "#1b2332",
  /** ALIVE cards. */
  surface: "#121826",
  /** Drawer, inputs, raised panels. */
  raised: "#1a2233",
  /** Body text. */
  ink: "#ebe7dc",
  /** Titles on FADING cards: a step dimmer than `ink`, still well above 4.5:1. */
  inkDim: "#c9c5ba",
  /** Secondary text. */
  inkMuted: "#a9b3c6",
  /** Candle glow: accent, ALIVE, focus ring. */
  candle: "#f2b45e",
  /** FADING. */
  mist: "#c3b2ec",
  /** GHOST. */
  ghost: "#cfe3f5",
  /** Borders and icons on controls. Needs 3:1. */
  line: "#7a86a0",
  /** Decorative card edges only. */
  lineSoft: "#2b3548",
} as const;

export type PaletteKey = keyof typeof PALETTE;

/** Opacities used by the card styles and badges. Mirrored in globals.css. */
export const ALPHA = {
  /** FADING card surface over the fog. Lower means dimmer and more see-through. */
  fading: 0.55,
  /** GHOST card tint over the fog. Kept at or below 0.12 so the control border stays at 3:1. */
  ghost: 0.12,
  /** Warm glow at the top of the page. */
  glow: 0.1,
  /** Tint behind a state badge. */
  badge: 0.12,
} as const;
