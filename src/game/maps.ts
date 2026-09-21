// Map themes — each changes the world's palette, scatter deco and the big
// "props" (houses, trees, planets…) that populate the world so it feels alive.
export interface MapTheme {
  bg: string;        // canvas base fill (CSS color)
  bounds: string;    // world-bounds stroke + glow (hex)
  gridMinor: string; // rgba
  gridMajor: string; // rgba
  gridGlow: string;  // hex (shadowColor)
  dot: string;       // rgba intersection dots
  faceHue: number;   // base hue of the giant background face
}

export interface MapProp { emoji: string; size: number; }

// Drifting atmospheric particle layer — purely additive ambience, unique per map.
export interface MapAmbient {
  emojis: string[]; // particle glyphs (picked deterministically per cell)
  fall: number;     // vertical drift px/s (negative = rises)
  sway: number;     // horizontal sway amplitude (px)
  size: number;     // base font size
  alpha: number;    // base opacity
  twinkle?: boolean; // pulse opacity over time (stars/sparks)
}

export interface GameMap {
  id: string;
  name: string;
  emoji: string;
  desc: string;
  theme: MapTheme;
  deco: string[];      // small scattered emojis (ambient ground layer)
  props: MapProp[];    // big landmark objects scattered across the world
  ambient?: MapAmbient; // drifting overhead particle layer
}

export const MAPS: GameMap[] = [
  {
    id: "streets",
    name: "Ohio Streets",
    emoji: "🏙️",
    desc: "Cursed city blocks — neon, sirens, chaos.",
    theme: {
      bg: "rgba(15, 8, 30, 1)",
      bounds: "#ff5fa0",
      gridMinor: "rgba(255,90,200,0.10)",
      gridMajor: "rgba(95,234,255,0.22)",
      gridGlow: "#5feaff",
      dot: "rgba(184,255,95,0.55)",
      faceHue: 300,
    },
    deco: ["🚽", "💀", "🗿", "🚦", "🪧", "📺", "🧠", "🚧", "🦷", "🕳️", "📦", "🛹", "🛞", "🧯", "🚬", "🥤"],
    props: [
      { emoji: "🏠", size: 76 }, { emoji: "🏢", size: 92 }, { emoji: "🏚️", size: 74 },
      { emoji: "🏬", size: 88 }, { emoji: "🏗️", size: 90 }, { emoji: "🏨", size: 94 },
      { emoji: "🚗", size: 50 }, { emoji: "🚕", size: 50 }, { emoji: "🚙", size: 52 },
      { emoji: "🚒", size: 56 }, { emoji: "🚓", size: 54 }, { emoji: "🚌", size: 60 },
      { emoji: "⛽", size: 60 }, { emoji: "🗽", size: 96 }, { emoji: "🎡", size: 92 },
      { emoji: "🚏", size: 48 }, { emoji: "🏪", size: 78 },
    ],
    // Glowing embers + ash rising off the burning city
    ambient: { emojis: ["🔥", "✦", "💨"], fall: -26, sway: 14, size: 16, alpha: 0.16, twinkle: true },
  },
  {
    id: "forest",
    name: "Sigma Forest",
    emoji: "🌲",
    desc: "Deep woods. Something rizzes in the dark.",
    theme: {
      bg: "rgba(8, 22, 14, 1)",
      bounds: "#7cff5f",
      gridMinor: "rgba(120,255,120,0.08)",
      gridMajor: "rgba(95,255,180,0.20)",
      gridGlow: "#5fffaa",
      dot: "rgba(255,235,120,0.5)",
      faceHue: 130,
    },
    deco: ["🍄", "🌿", "🍂", "🪵", "🐛", "🦋", "🌰", "🪲", "🐝", "🍃", "🐌", "🪺", "🍁", "🦌", "🐗"],
    props: [
      { emoji: "🌲", size: 90 }, { emoji: "🌳", size: 92 }, { emoji: "🌴", size: 88 },
      { emoji: "🎄", size: 86 }, { emoji: "🪨", size: 60 }, { emoji: "🍄", size: 64 },
      { emoji: "🏕️", size: 80 }, { emoji: "🛖", size: 78 }, { emoji: "🪵", size: 56 },
      { emoji: "🌵", size: 72 }, { emoji: "⛲", size: 74 }, { emoji: "🦣", size: 96 },
      { emoji: "🗿", size: 70 },
    ],
    // Leaves + fireflies drifting down through the canopy
    ambient: { emojis: ["🍂", "🍃", "🍁", "✨"], fall: 34, sway: 26, size: 18, alpha: 0.2 },
  },
  {
    id: "galaxy",
    name: "Ohio Galaxy",
    emoji: "🌌",
    desc: "Zero-gravity skibidi space station.",
    theme: {
      bg: "rgba(6, 6, 24, 1)",
      bounds: "#5feaff",
      gridMinor: "rgba(120,180,255,0.08)",
      gridMajor: "rgba(180,120,255,0.20)",
      gridGlow: "#c97aff",
      dot: "rgba(120,234,255,0.6)",
      faceHue: 250,
    },
    deco: ["⭐", "🌟", "✨", "☄️", "🌠", "🛰️", "👾", "💫", "🔭", "🪧", "🛸", "🪨", "🌑", "🧊", "🔮"],
    props: [
      { emoji: "🪐", size: 98 }, { emoji: "🌍", size: 88 }, { emoji: "🌕", size: 78 },
      { emoji: "🌑", size: 76 }, { emoji: "🪨", size: 58 }, { emoji: "🛸", size: 64 },
      { emoji: "🚀", size: 70 }, { emoji: "🛰️", size: 60 }, { emoji: "☄️", size: 58 },
      { emoji: "🌟", size: 54 }, { emoji: "🛎️", size: 56 }, { emoji: "🔭", size: 72 },
      { emoji: "👽", size: 64 },
    ],
    // Slow-rising stardust + twinkling stars
    ambient: { emojis: ["✨", "⭐", "💫", "❄️"], fall: -10, sway: 10, size: 15, alpha: 0.22, twinkle: true },
  },
];

export const getMap = (id: string): GameMap => MAPS.find(m => m.id === id) ?? MAPS[0];
