/* =============================================================================
 * pixelart.js  —  shared pixel-figure renderer
 * -----------------------------------------------------------------------------
 * One full-body pixel footballer, drawn in the style of JODIO's reference art
 * (the "150 player full body pixel" index): big head, real club kit pattern,
 * long socks, coloured boots and a soft dark outline.
 *
 * "3D" comes from three things:
 *   - every body part is lit like a cylinder (light from the upper left), done
 *     as semi-transparent overlays so stripes and sleeves stay correctly shaded;
 *   - the figure has three views: front, side (mirrored for the other side) and
 *     back, and the match picks one from the way the player is facing;
 *   - the back view shows the player's real shirt number.
 *
 * Used twice so the card and the pitch always match:
 *   - main.js renders it big on every card (cardFigure, club kit, front view);
 *   - engine.js renders it small, scaled by depth, for players in a match (sprite).
 *
 * A player's skin, hair colour and beard come from their real portrait when we
 * have one (RUT.LOOKS, sampled from js/faces.js); otherwise they are seeded from
 * the name, so the same player always looks the same.
 * ========================================================================== */
window.RUT = window.RUT || {};

(function () {
  'use strict';

  const SS = 1.9;                    // v127 'HD' sprites: drawn at 1.4x the device size with extra parts, then filtered down. v407: 1.9x - finer detail survives the filter, the figures read sharper
  let HD = true;
  let JOINTS = true;                 // v408: round joints, muscle shape, neck slope, fingers. localStorage rut_joints='0' turns it off
  try { JOINTS = localStorage.getItem('rut_joints') !== '0'; } catch (e) { /* keep on */ }
  let POP = true;                    // v407 'pop': a solid dark contour, a lit top-left rim and punchier colour so the players stand out from the grass. localStorage rut_pop='0' turns it off
  try { POP = localStorage.getItem('rut_pop') !== '0'; } catch (e) { /* keep on */ }
  const BASE = 64, FEET = 61 / 64;   // sprite canvas at scale 1 (cards) and where the feet sit in it; matches render at their own scale

  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const SHM = new Map();
  function shade(hex, f) { const k = hex + f; let v = SHM.get(k); if (v === undefined) { if (SHM.size > 6000) SHM.clear(); v = shade0(hex, f); SHM.set(k, v); } return v; }   // v413: remembered, it runs dozens of times per figure
  function shade0(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const ch = s => clamp(Math.round(f >= 0 ? s + (255 - s) * f : s * (1 + f)), 0, 255);
    return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(ch).map(v => v.toString(16).padStart(2, '0')).join('');
  }
  function lum(hex) { const n = parseInt(hex.slice(1), 16); return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }

  const SKINS = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#a86b3c', '#6e4020'];
  const HAIRS = ['#1a1210', '#2a1a10', '#3b2414', '#5a3a1e', '#8a5a2a', '#c8a050', '#e0c070', '#101010'];
  const STYLES = ['short', 'short', 'fade', 'fade', 'curly', 'buzz', 'long', 'bald'];
  const BOOTS = ['#1e6fe0', '#111111', '#f4f4f4', '#ff7a1a', '#e01e5a', '#20c070', '#f0d020'];

  /**
   * Real home-kit designs: [pattern, pattern colour, shorts, socks].
   * Patterns: plain, stripes (vertical), sleeves (contrast sleeves), band (central
   * vertical band with white edges, PSG style), wideband (Ajax), hband (chest band),
   * halves, diag (diagonal split), hoops. Clubs not listed wear a plain shirt.
   */
  const CLUB_KITS = {
    'Arsenal': ['sleeves', '#ffffff', '#ffffff', '#ef0107'],
    'Man City': ['plain', null, '#ffffff', '#6cabdd'],
    'Liverpool': ['plain', null, '#c8102e', '#c8102e'],
    'Chelsea': ['plain', null, '#034694', '#ffffff'],
    'Man Utd': ['plain', null, '#ffffff', '#111111'],
    'Newcastle': ['stripes', '#ffffff', '#111111', '#111111'],
    'Aston Villa': ['sleeves', '#95bfe5', '#ffffff', '#670e36'],
    'West Ham': ['sleeves', '#1bb1e7', '#ffffff', '#ffffff'],
    'Brentford': ['stripes', '#ffffff', '#111111', '#e30613'],
    'Tottenham': ['plain', null, '#132257', '#ffffff'],
    'Nottm Forest': ['plain', null, '#ffffff', '#dd0000'],
    'Sunderland': ['stripes', '#ffffff', '#111111', '#eb172b'],
    'Brighton': ['stripes', '#ffffff', '#0057b8', '#0057b8'],
    'Crystal Palace': ['stripes', '#c4122e', '#1b458f', '#1b458f'],
    'Fulham': ['plain', null, '#111111', '#ffffff'],
    'Everton': ['plain', null, '#ffffff', '#ffffff'],
    'Ipswich': ['plain', null, '#ffffff', '#3a64a3'],
    'Real Madrid': ['plain', null, '#ffffff', '#ffffff'],
    'Barcelona': ['stripes', '#004d98', '#004d98', '#a50044'],
    'Atlético Madrid': ['stripes', '#ffffff', '#1c2c5b', '#cb3524'],
    'Athletic Club': ['stripes', '#ffffff', '#111111', '#111111'],
    'Real Betis': ['stripes', '#ffffff', '#00954c', '#00954c'],
    'Real Sociedad': ['stripes', '#ffffff', '#ffffff', '#0067b1'],
    'Villarreal': ['plain', null, '#ffe667', '#ffe667'],
    'Inter': ['stripes', '#111111', '#111111', '#111111'],
    'AC Milan': ['stripes', '#111111', '#ffffff', '#111111'],
    'Juventus': ['stripes', '#111111', '#ffffff', '#ffffff'],
    'Atalanta': ['stripes', '#111111', '#111111', '#111111'],
    'Napoli': ['plain', null, '#ffffff', '#12a0d7'],
    'Roma': ['plain', null, '#8e1f2f', '#111111'],
    'Lazio': ['plain', null, '#ffffff', '#87d8f7'],
    'Bologna': ['stripes', '#1a2f48', '#ffffff', '#1a2f48'],
    'Lecce': ['stripes', '#d40000', '#111111', '#111111'],
    'Como': ['plain', null, '#003da5', '#003da5'],
    'Bayern': ['plain', null, '#dc052d', '#dc052d'],
    'Dortmund': ['plain', null, '#111111', '#fde100'],
    'Leverkusen': ['plain', null, '#111111', '#e32221'],
    'Stuttgart': ['hband', '#e32219', '#ffffff', '#ffffff'],
    'RB Leipzig': ['plain', null, '#ffffff', '#ffffff'],
    'Frankfurt': ['plain', null, '#111111', '#111111'],
    'Werder Bremen': ['plain', null, '#1d9053', '#1d9053'],
    'Freiburg': ['plain', null, '#111111', '#e2001a'],
    'Hoffenheim': ['plain', null, '#1961b5', '#1961b5'],
    'PSG': ['band', '#da291c', '#004170', '#004170'],
    'Marseille': ['plain', null, '#ffffff', '#ffffff'],
    'Lyon': ['plain', null, '#ffffff', '#ffffff'],
    'Monaco': ['diag', '#ffffff', '#ffffff', '#e7192b'],
    'Lille': ['plain', null, '#20325f', '#e01e13'],
    'Rennes': ['plain', null, '#111111', '#111111'],
    'Lens': ['sleeves', '#d5001c', '#d5001c', '#d5001c'],
    'Galatasaray': ['halves', '#fdb515', '#a3122a', '#a3122a'],
    'Ajax': ['wideband', '#d2122e', '#ffffff', '#ffffff'],
    'Feyenoord': ['halves', '#e3001b', '#111111', '#111111'],
    'PSV': ['stripes', '#ffffff', '#111111', '#ed1c24'],
    'Porto': ['stripes', '#ffffff', '#003893', '#003893'],
    'Braga': ['plain', null, '#ffffff', '#d6001c'],
    'Club Brugge': ['stripes', '#111111', '#111111', '#0067b1'],
    'Inter Miami': ['plain', null, '#231f20', '#f7b5cd'],
    'Al Hilal': ['plain', null, '#ffffff', '#005ba6'],
    'Al Ahli': ['plain', null, '#ffffff', '#00843d'],
    'Al Qadsiah': ['plain', null, '#f7d117', '#e30613'],
    'San Diego FC': ['plain', null, '#041e42', '#041e42'],
  };

  /** 3x5 digits for the shirt number on the back view. */
  const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001',
    '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111'];

  /** Colour of one shirt pixel. px: column from the chest centre, py: row from the collar, part: body | sleeve. */
  function makePattern(pattern, c1, c2) {
    switch (pattern) {
      case 'stripes': return (px, py) => (((px + 20) >> 1) & 1) ? c2 : c1;
      case 'sleeves': return (px, py, part) => part === 'sleeve' ? c2 : c1;
      case 'band': return px => (px >= -1 && px <= 0) ? c2 : (px === -2 || px === 1) ? '#ffffff' : c1;
      case 'wideband': return px => (px >= -2 && px <= 1) ? c2 : c1;
      case 'hband': return (px, py, part) => (py >= 2 && py <= 4 && part === 'body') ? c2 : c1;
      case 'halves': return px => px < 0 ? c1 : c2;
      case 'diag': return (px, py) => (px + py) < 3 ? c1 : c2;
      case 'hoops': return (px, py) => ((py >> 1) & 1) ? c2 : c1;
      default: return () => c1;
    }
  }

  /**
   * Signature movement for the biggest names: gait multipliers (stride, lean, arm drive), a kick style and a goal celebration.
   * celeb: med (sits cross-legged), siu (jump, spin, land), cross (arms crossed), sky (points up), kneel (arms wide on the knees),
   * dance, wide (arms out), slide (knee slide), bow.
   */
  /** v413: sprint styles in the spirit of FC's AcceleRATE types. cad = how fast the legs turn over, drive = how low he pushes off. Looks only: nobody gets faster. */
  const RUNS = {
    explosive: { cad: 1.14, stride: 0.9, lift: 0.98, arm: 1.12, elbow: 1.12, lean: 0.06, low: 0.7, drive: 0.24, stance: 0.92, twist: 1.1 },
    ctrlexp: { cad: 1.07, stride: 0.96, lift: 1, arm: 1.02, elbow: 1.05, lean: 0.03, low: 0.4, drive: 0.17 },
    controlled: { cad: 1, stride: 1, lift: 0.94, arm: 0.88, elbow: 1, lean: 0, drive: 0.1, bob: 0.85 },
    ctrllong: { cad: 0.95, stride: 1.08, lift: 1.05, arm: 1, elbow: 0.95, lean: -0.03, drive: 0.1, bob: 1.1 },
    lengthy: { cad: 0.89, stride: 1.17, lift: 1.12, arm: 1.08, elbow: 0.88, lean: -0.06, low: -0.5, drive: 0.09, bob: 1.25 },
  };
  /** v416: the 100-odd best-known players: [how he runs, his own touches on it, the way he strikes a ball, how he celebrates]. */
  const PLAYERS = {
    "Kylian Mbappé": ["explosive", {"cad": 1.2, "stride": 0.97, "lift": 1.12, "arm": 1.2, "drive": 0.32, "low": 1.1, "stance": 0.84, "lean": 0.03}, "curl", {"back": 0.8, "follow": 0.9, "hips": 1.15, "hop": 0.6}, "cross"],
    "Erling Haaland": ["lengthy", {"cad": 0.98, "stride": 1.2, "lift": 1.16, "arm": 1.32, "elbow": 1.05, "drive": 0.36, "low": 0.4, "wide": 0.14, "twist": 1.3}, "shot", {"back": 1.25, "follow": 1.15, "hop": 1.6, "arms": 1.15}, "med"],
    "Harry Kane": ["controlled", {"cad": 0.94, "arm": 0.82, "lift": 0.88, "lean": 0.02}, "shot", {"back": 1.15, "follow": 0.95, "lean": 0.1, "arms": 1.25, "hop": 0.5}, "slide"],
    "Michael Olise": ["ctrlexp", {"cad": 1.04, "arm": 0.7, "wide": 0.1, "lift": 0.9, "sway": 0.02, "lean": -0.04}, "curl", {"back": 0.85, "follow": 1.1, "tilt": 0.08, "hips": 1.25, "hop": 0.3}, "calm"],
    "Vinícius Jr.": ["explosive", {"cad": 1.17, "arm": 0.92, "wide": 0.24, "sway": 0.03, "lean": 0.09}, "curl", {"back": 0.9, "hips": 1.1}, "dance"],
    "Lionel Messi": ["controlled", {"cad": 1.2, "stride": 0.82, "lift": 0.8, "arm": 0.72, "low": 0.9, "lean": 0.05}, "curl", {"back": 0.7, "follow": 0.9, "hop": 0.0, "arms": 0.8}, "sky"],
    "Cristiano Ronaldo": ["ctrllong", {"lift": 1.16, "arm": 1.15, "elbow": 1.08, "lean": -0.05, "drive": 0.18}, "shot", {"back": 1.2, "follow": 0.85, "lean": -0.06, "arms": 1.35, "hop": 1.2}, "siu"],
    "Mohamed Salah": ["explosive", {"cad": 1.12, "elbow": 1.25, "wide": 0.12, "lean": 0.03}, "curl", {"back": 0.95, "tilt": 0.06, "follow": 1.1}, "kneel"],
    "Lamine Yamal": ["ctrlexp", {"arm": 0.8, "wide": 0.2, "sway": 0.025, "lift": 0.94}, "curl", {"back": 0.8, "tilt": 0.1, "follow": 1.15, "hop": 0.2}, "mask"],
    "Jude Bellingham": ["ctrllong", {"lean": -0.05, "arm": 1.05}, "shot", {"back": 1.0, "follow": 1.0, "lean": -0.02}, "wide"],
    "Rafael Leão": ["lengthy", {"arm": 0.86, "wide": 0.12, "lift": 1.05}, "curl", {"back": 1.0, "follow": 1.0}, "dance"],
    "Ousmane Dembélé": ["explosive", {"arm": 0.88, "wide": 0.18}, "shot", {"back": 0.75, "follow": 0.9, "hop": 0.4}, "calm"],
    "Bukayo Saka": ["explosive", {"low": 1.0, "lean": 0.07}, "curl", {"back": 0.85, "follow": 1.0}, "slide"],
    "Phil Foden": ["controlled", {"cad": 1.14, "stride": 0.9, "low": 0.5}, "shot", {"back": 0.85, "follow": 0.95, "hop": 0.5}, "sleep"],
    "Cole Palmer": ["controlled", {"cad": 0.98, "arm": 0.68, "lean": -0.05, "lift": 0.9}, "curl", {"back": 0.75, "follow": 0.85, "hop": 0.0}, "cold"],
    "Florian Wirtz": ["controlled", {"cad": 1.1, "stride": 0.93, "arm": 0.85}, "curl", {"back": 0.8}, "bow"],
    "Jamal Musiala": ["ctrlexp", {"cad": 1.13, "stride": 0.9, "wide": 0.16, "sway": 0.03}, "shot", {"back": 0.7, "follow": 0.85}, "bow"],
    "Kevin De Bruyne": ["controlled", {"arm": 0.9, "lean": 0.03}, "shot", {"back": 1.1, "follow": 1.15, "tilt": 0.12}, "wide"],
    "Heung Min Son": ["ctrlexp", {"cad": 1.08, "arm": 1.05}, "curl", {"back": 1.0, "follow": 1.05}, "camera"],
    "Son Heung-min": ["ctrlexp", {"cad": 1.08, "arm": 1.05}, "curl", {"back": 1.0, "follow": 1.05}, "camera"],
    "Neymar": ["ctrlexp", {"cad": 1.12, "wide": 0.26, "sway": 0.03, "arm": 0.85}, "curl", {"back": 0.75, "hop": 0.4}, "dance"],
    "Raphinha": ["explosive", {"arm": 1.05, "lean": 0.06}, "shot", {"back": 1.1, "hop": 1.1}, "heart"],
    "Pedri": ["controlled", {"cad": 1.12, "stride": 0.88, "arm": 0.78}, "pass", {"back": 0.9}, "sky"],
    "Gavi": ["explosive", {"low": 0.8, "lean": 0.08, "arm": 1.1}, "shot", {"back": 0.9}, "fistpump"],
    "Rodri": ["ctrllong", {"arm": 0.85, "lean": -0.06, "cad": 0.94}, "shot", {"back": 1.05, "lean": 0.05}, "sky"],
    "Virgil van Dijk": ["lengthy", {"cad": 0.84, "arm": 0.86, "lean": -0.1}, "shot", {"back": 1.1}, "wide"],
    "Achraf Hakimi": ["ctrlexp", {"cad": 1.13, "stride": 1.04, "arm": 1.18, "drive": 0.24}, "shot", {"back": 1.0}, "badge"],
    "Khvicha Kvaratskhelia": ["ctrlexp", {"wide": 0.2, "sway": 0.035, "lean": 0.07}, "curl", {"back": 0.9, "tilt": 0.08}, "dance"],
    "Désiré Doué": ["explosive", {"wide": 0.15, "arm": 0.9}, "curl", {"back": 0.85}, "phone"],
    "Bradley Barcola": ["lengthy", {"cad": 1.02, "arm": 0.9, "lift": 1.06}, "curl", {"back": 0.85}, "calm"],
    "Nico Williams": ["explosive", {"cad": 1.15, "wide": 0.14}, "shot", {"back": 0.85}, "dance"],
    "Alexander Isak": ["lengthy", {"cad": 0.97, "arm": 0.8, "lift": 0.98}, "curl", {"back": 0.8, "hop": 0.3}, "archer"],
    "Viktor Gyökeres": ["ctrllong", {"arm": 1.25, "lean": 0.05, "drive": 0.28}, "shot", {"back": 1.2, "hop": 1.4}, "mask"],
    "Robert Lewandowski": ["ctrllong", {"arm": 0.95, "lean": -0.04}, "shot", {"back": 1.0, "follow": 0.9, "lean": 0.04}, "cross"],
    "Lautaro Martínez": ["explosive", {"low": 0.7, "arm": 1.1, "lean": 0.05}, "shot", {"back": 1.1, "hop": 1.2}, "badge"],
    "Julián Álvarez": ["ctrlexp", {"cad": 1.1, "arm": 1.0}, "shot", {"back": 1.0, "follow": 1.05}, "ear"],
    "Victor Osimhen": ["lengthy", {"arm": 1.2, "lift": 1.12, "drive": 0.28}, "shot", {"back": 1.15, "hop": 1.5}, "cartwheel"],
    "Marcus Rashford": ["ctrllong", {"arm": 0.95, "lift": 1.08}, "shot", {"back": 1.1, "follow": 0.8}, "calm"],
    "Martin Ødegaard": ["controlled", {"arm": 0.75, "lean": -0.02}, "curl", {"back": 0.75, "follow": 0.9}, "heart"],
    "Bruno Fernandes": ["controlled", {"arm": 1.0, "cad": 1.04}, "shot", {"back": 1.05, "follow": 1.1}, "ear"],
    "Federico Valverde": ["ctrllong", {"arm": 1.15, "drive": 0.24}, "shot", {"back": 1.2, "follow": 1.2, "hop": 1.3}, "fistpump"],
    "Declan Rice": ["ctrllong", {"arm": 1.05, "lean": -0.02}, "curl", {"back": 1.05, "tilt": 0.06}, "fistpump"],
    "Trent Alexander-Arnold": ["controlled", {"arm": 0.85}, "curl", {"back": 1.05, "tilt": 0.12, "follow": 1.2}, "calm"],
    "Vitinha": ["controlled", {"cad": 1.14, "stride": 0.88, "arm": 0.85}, "curl", {"back": 0.75}, "heart"],
    "Rodrygo": ["ctrlexp", {"cad": 1.1, "wide": 0.1}, "curl", {"back": 0.8}, "dance"],
    "Antoine Griezmann": ["controlled", {"cad": 1.06, "arm": 0.9}, "curl", {"back": 0.85}, "phone"],
    "Luka Modrić": ["controlled", {"cad": 1.06, "stride": 0.9, "arm": 0.85}, "curl", {"back": 0.8}, "badge"],
    "Paulo Dybala": ["controlled", {"cad": 1.1, "stride": 0.9}, "curl", {"back": 0.75}, "mask"],
    "Jack Grealish": ["controlled", {"cad": 1.0, "stride": 0.92, "arm": 0.75, "lean": -0.05}, "curl", {"back": 0.75}, "dance"],
    "Darwin Núñez": ["lengthy", {"arm": 1.25, "drive": 0.3}, "shot", {"back": 1.25, "hop": 1.5}, "archer"],
    "Luis Díaz": ["explosive", {"cad": 1.14, "wide": 0.18}, "curl", {"back": 0.85}, "dance"],
    "Omar Marmoush": ["explosive", {"cad": 1.1}, "curl", {"back": 0.9}, "kneel"],
    "Hugo Ekitiké": ["lengthy", {"arm": 0.82, "lift": 1.05}, "curl", {"back": 0.8}, "calm"],
    "Eberechi Eze": ["ctrlexp", {"arm": 0.8, "wide": 0.14, "sway": 0.02}, "curl", {"back": 0.8}, "cold"],
    "Jérémy Doku": ["explosive", {"cad": 1.22, "low": 1.1, "wide": 0.22}, "shot", {"back": 0.75}, "robot"],
    "Kaoru Mitoma": ["ctrlexp", {"cad": 1.1, "arm": 0.85}, "curl", {"back": 0.8}, "bow"],
    "Serhou Guirassy": ["ctrllong", {"arm": 0.9}, "shot", {"back": 1.0}, "salute"],
    "Ollie Watkins": ["ctrlexp", {"arm": 1.05}, "shot", {"back": 0.95}, "salute"],
    "Alphonso Davies": ["explosive", {"cad": 1.2, "stride": 1.05, "arm": 1.15, "drive": 0.3}, "shot", {"back": 0.95}, "robot"],
    "Theo Hernández": ["ctrllong", {"cad": 1.05, "arm": 1.2, "drive": 0.3}, "shot", {"back": 1.2, "hop": 1.3}, "ear"],
    "Nuno Mendes": ["explosive", {"cad": 1.15, "arm": 1.1}, "shot", {"back": 1.0}, "heart"],
    "Jules Koundé": ["ctrlexp", {"arm": 0.95}, "pass", {"back": 1.0}, "sleep"],
    "William Saliba": ["ctrllong", {"cad": 0.95, "arm": 0.9, "lean": -0.06}, "pass", {"back": 1.0}, "wide"],
    "Eduardo Camavinga": ["ctrlexp", {"wide": 0.12}, "shot", {"back": 0.9}, "dance"],
    "Thibaut Courtois": ["lengthy", {"cad": 0.9}, "shot", {"back": 1.0}, "calm"],
    "Gianluigi Donnarumma": ["lengthy", {"cad": 0.9, "arm": 1.1}, "shot", {"back": 1.1}, "fistpump"],
    "Jan Oblak": ["controlled", {"arm": 0.85}, "shot", {"back": 0.9}, "sky"],
    "Alisson": ["ctrllong", {"arm": 0.95}, "shot", {"back": 1.0}, "sky"],
    "Mike Maignan": ["ctrlexp", {"arm": 1.1}, "shot", {"back": 1.1}, "salute"],
    "Gregor Kobel": ["ctrllong", {"arm": 1.0}, "shot", {"back": 1.0}, "fistpump"],
    "Emiliano Martínez": ["ctrllong", {"arm": 1.15}, "shot", {"back": 1.0}, "dance"],
    "Joan García": ["ctrlexp", {"arm": 1.0}, "shot", {"back": 1.0}, "badge"],
    "Manuel Neuer": ["ctrllong", {"arm": 1.0, "lean": -0.04}, "shot", {"back": 1.1}, "wide"],
    "Lucas Chevalier": ["ctrlexp", {"arm": 0.95}, "shot", {"back": 1.0}, "fistpump"],
    "Gabriel Magalhães": ["ctrllong", {"arm": 1.05, "lean": -0.05}, "shot", {"back": 1.1}, "fistpump"],
    "Willian Pacho": ["ctrlexp", {"arm": 0.95}, "pass", {"back": 1.0}, "calm"],
    "Rúben Dias": ["controlled", {"arm": 1.05}, "shot", {"back": 1.0}, "fistpump"],
    "Dayot Upamecano": ["explosive", {"cad": 1.02, "arm": 1.15}, "shot", {"back": 1.1}, "salute"],
    "Jonathan Tah": ["lengthy", {"arm": 0.9}, "pass", {"back": 1.0}, "wide"],
    "Nico Schlotterbeck": ["ctrllong", {"arm": 1.1}, "shot", {"back": 1.1}, "badge"],
    "Marquinhos": ["ctrlexp", {"arm": 0.9}, "pass", {"back": 1.0}, "heart"],
    "Josko Gvardiol": ["ctrllong", {"arm": 1.1, "drive": 0.2}, "shot", {"back": 1.1}, "archer"],
    "Antonio Rüdiger": ["lengthy", {"lift": 1.25, "arm": 1.35, "cad": 1.02, "wide": 0.15}, "shot", {"back": 1.3, "hop": 1.5}, "dance"],
    "Pau Cubarsí": ["controlled", {"arm": 0.85}, "pass", {"back": 1.0}, "sky"],
    "Alessandro Bastoni": ["lengthy", {"arm": 0.85}, "curl", {"back": 1.0}, "calm"],
    "Gleison Bremer": ["explosive", {"arm": 1.1}, "shot", {"back": 1.0}, "bow"],
    "Éder Militão": ["ctrlexp", {"arm": 1.05}, "shot", {"back": 1.0}, "sky"],
    "Cristian Romero": ["ctrlexp", {"arm": 1.1}, "shot", {"back": 1.1}, "badge"],
    "Micky van de Ven": ["lengthy", {"cad": 1.02, "arm": 1.2, "drive": 0.3, "stride": 1.2}, "shot", {"back": 1.1}, "plane"],
    "Federico Dimarco": ["explosive", {"arm": 1.0}, "curl", {"back": 1.15, "follow": 1.2}, "ear"],
    "Joshua Kimmich": ["controlled", {"cad": 1.08, "arm": 0.95}, "curl", {"back": 1.0}, "fistpump"],
    "João Neves": ["explosive", {"cad": 1.18, "stride": 0.88, "arm": 1.05}, "shot", {"back": 0.9}, "kneel"],
    "Alexis Mac Allister": ["controlled", {"arm": 0.85}, "curl", {"back": 0.85}, "heart"],
    "Nicolò Barella": ["explosive", {"cad": 1.14, "arm": 1.1}, "shot", {"back": 1.05}, "fistpump"],
    "Moisés Caicedo": ["explosive", {"arm": 1.1, "low": 0.8}, "shot", {"back": 1.0}, "cold"],
    "Ryan Gravenberch": ["lengthy", {"arm": 0.8, "wide": 0.12, "cad": 1.0}, "curl", {"back": 0.9}, "calm"],
    "Bruno Guimarães": ["controlled", {"arm": 1.0, "cad": 1.05}, "shot", {"back": 1.0}, "heart"],
    "Enzo Fernández": ["controlled", {"arm": 0.85}, "curl", {"back": 1.0}, "badge"],
    "Frenkie de Jong": ["ctrlexp", {"arm": 0.75, "lean": -0.06, "cad": 1.08}, "pass", {"back": 1.0}, "wide"],
    "Hakan Çalhanoğlu": ["controlled", {"arm": 0.85}, "curl", {"back": 1.1, "tilt": 0.08}, "camera"],
    "Scott McTominay": ["ctrllong", {"arm": 1.1, "lean": 0.04}, "shot", {"back": 1.0}, "wide"],
    "Fabián Ruiz": ["ctrllong", {"arm": 0.8, "lean": -0.05}, "curl", {"back": 0.9}, "sky"],
    "Tijjani Reijnders": ["ctrllong", {"arm": 0.9}, "shot", {"back": 0.95}, "salute"],
    "Sandro Tonali": ["explosive", {"arm": 1.1, "lean": 0.06}, "shot", {"back": 1.1}, "slide"],
    "Aurélien Tchouaméni": ["ctrllong", {"arm": 0.95, "lean": -0.04}, "shot", {"back": 1.15}, "salute"],
    "Dani Olmo": ["explosive", {"cad": 1.12, "arm": 0.95}, "curl", {"back": 0.85}, "phone"],
    "Marcus Thuram": ["lengthy", {"arm": 1.05, "lift": 1.08}, "shot", {"back": 1.0}, "cartwheel"],
    "Dominik Szoboszlai": ["ctrllong", {"arm": 1.05, "lift": 1.05}, "shot", {"back": 1.25, "follow": 1.2, "hop": 1.4}, "wide"],
    "Martín Zubimendi": ["controlled", {"arm": 0.8}, "pass", {"back": 1.0}, "calm"],
    "João Pedro": ["ctrlexp", {"arm": 0.9}, "curl", {"back": 0.85}, "dance"],
    "Xavi Simons": ["explosive", {"cad": 1.15, "arm": 0.95, "wide": 0.14}, "curl", {"back": 0.9}, "mask"],
  };
  const CELEB_POOL = ['wide', 'slide', 'sky', 'kneel', 'dance', 'bow', 'med', 'plane', 'shush', 'cradle', 'flex', 'heart', 'salute', 'ear', 'badge', 'robot', 'cartwheel', 'sleep', 'phone', 'archer', 'camera', 'fistpump', 'calm', 'mask'];
  /** How a player strikes the ball and celebrates. Everyone has his own: the famous ones by hand, the rest from his name, build and stats, always the same. */
  function playerStyle(card) {
    if (card._sty) return card._sty; const P = PLAYERS[card.name], u = card.sub || {}, h = hashStr(card.name) >>> 0, v = i => ((h >>> (i * 5)) & 31) / 31;
    if (P) return (card._sty = { shot: P[2], sty: P[3], celeb: P[4], star: true });
    const curl = (u.curve || 55) + v(0) * 16 > (u.shotPower || 60) + 4; return (card._sty = { shot: curl ? 'curl' : 'shot', sty: { back: 0.8 + 0.4 * v(1), follow: 0.85 + 0.3 * v(2), lean: (v(3) - 0.5) * 0.12, arms: 0.8 + 0.5 * v(4), hop: 0.3 + 1.1 * v(5), hips: 0.9 + 0.3 * v(1) }, celeb: CELEB_POOL[h % CELEB_POOL.length], star: false });
  }
  function runFor(card) {
    const u = card.sub || {}, h = (card.details && card.details.height) || 180, hs = hashStr(card.name), v = i => (((hs >>> (i * 5)) & 31) / 31 - 0.5), known = PLAYERS[card.name];
    const ex = ((u.acceleration || 65) + (u.agility || 65)) / 2 - (h - 178) * 1.3, lg = (u.strength || 60) + (h - 182) * 1.6, d = ex - lg;
    const type = known ? known[0] : d > 26 ? 'explosive' : d > 13 ? 'ctrlexp' : d < -14 ? 'lengthy' : d < -3 ? 'ctrllong' : 'controlled', o = Object.assign({ type }, RUNS[type]);
    if (known) return Object.assign(o, known[1]);
    o.cad *= 1 + v(0) * 0.07; o.arm *= 1 + v(1) * 0.3; o.lift *= 1 + v(2) * 0.16; o.elbow *= 1 + v(3) * 0.24; o.wide = v(4) * 0.2; o.lean += v(5) * 0.05; return o;      // nobody runs exactly like the next man
  }
  const STARS = {
    'Kylian Mbappé': { id: 'mb', stride: 1.1, lean: 0.07, arm: 1.1, kick: 'skim', celeb: 'cross' },
    'Erling Haaland': { id: 'ha', stride: 1.14, lean: 0.03, arm: 1.2, kick: 'power', celeb: 'med' },
    'Vinícius Jr.': { id: 'vi', stride: 1.0, lean: 0.1, arm: 0.9, kick: 'skim', celeb: 'dance', fancy: 1 },
    'Lamine Yamal': { id: 'ya', stride: 0.96, lean: 0.08, arm: 0.9, kick: 'curl', celeb: 'bow', fancy: 1 },
    'Mohamed Salah': { id: 'sa', stride: 1.04, lean: 0.06, arm: 1.0, kick: 'curl', celeb: 'kneel' },
    'Jude Bellingham': { id: 'be', stride: 1.0, lean: 0.04, arm: 1.0, kick: 'power', celeb: 'wide' },
    'Harry Kane': { id: 'ka', stride: 0.98, lean: 0.03, arm: 0.9, kick: 'power', celeb: 'wide' },
    'Bukayo Saka': { id: 'sk', stride: 1.0, lean: 0.07, arm: 1.0, kick: 'curl', celeb: 'slide' },
    'Rafael Leão': { id: 'le', stride: 1.12, lean: 0.06, arm: 1.1, kick: 'skim', celeb: 'dance' },
    'Ousmane Dembélé': { id: 'de', stride: 1.06, lean: 0.07, arm: 1.0, kick: 'skim', celeb: 'siu' },
    'Kevin De Bruyne': { id: 'kd', stride: 1.0, lean: 0.03, arm: 0.9, kick: 'curl', celeb: 'wide' },
    'Neymar': { id: 'ne', stride: 0.98, lean: 0.06, arm: 0.9, kick: 'curl', celeb: 'dance', fancy: 1 },
    'Phil Foden': { id: 'fo', stride: 0.98, lean: 0.05, arm: 0.9, kick: 'curl', celeb: 'slide' },
    'Pedri': { id: 'pe', stride: 0.94, lean: 0.03, arm: 0.8, kick: 'skim', celeb: 'sky' },
    'Rodri': { id: 'ro', stride: 1.0, lean: 0.0, arm: 0.9, kick: 'power', celeb: 'sky' },
    'Antoine Griezmann': { id: 'gr', stride: 0.98, lean: 0.04, arm: 0.9, kick: 'curl', celeb: 'dance' },
    'Cristiano Ronaldo': { id: 'cr', stride: 1.08, lean: 0.04, arm: 1.0, kick: 'power', celeb: 'siu' },
    'Lionel Messi': { id: 'me', stride: 0.92, lean: 0.06, arm: 0.8, kick: 'curl', celeb: 'sky', fancy: 1 },
    'Virgil van Dijk': { id: 'vd', stride: 1.08, lean: 0.0, arm: 0.9, kick: 'power', celeb: 'wide' },
    'Robert Lewandowski': { id: 'lw', stride: 1.0, lean: 0.04, arm: 1.0, kick: 'power', celeb: 'cross' },
    'Marcus Rashford': { id: 'ra', stride: 1.06, lean: 0.06, arm: 1.0, kick: 'skim', celeb: 'wide' },
    'Florian Wirtz': { id: 'wi', stride: 0.96, lean: 0.05, arm: 0.9, kick: 'curl', celeb: 'bow' },
    'Jamal Musiala': { id: 'mu', stride: 0.96, lean: 0.06, arm: 0.9, kick: 'skim', celeb: 'bow', fancy: 1 },
    'Khvicha Kvaratskhelia': { id: 'kv', stride: 1.0, lean: 0.07, arm: 0.95, kick: 'curl', celeb: 'dance', fancy: 1 },
    'Achraf Hakimi': { id: 'hk', stride: 1.1, lean: 0.07, arm: 1.1, kick: 'skim', celeb: 'wide' },
  };
  /**
   * Appearance for one player. kit = [primary, secondary] (the team colours on the pitch).
   * opts.club adds that club's real kit pattern when the team is actually wearing its colours;
   * opts.number is printed on the back.
   */
  function lookFor(name, kit, isGK, teamSide, opts) {
    opts = opts || {};
    const r = rng(hashStr(name + '#look'));
    const real = RUT.LOOKS && RUT.LOOKS[name];
    const skin = (RUT.SKIN && RUT.SKIN[name]) || (RUT.REAL && RUT.REAL[name] && RUT.REAL[name].skin) || (real ? real.skin : SKINS[Math.floor(r() * SKINS.length)]);
    let style = STYLES[Math.floor(r() * STYLES.length)];
    if (real && real.style) style = real.style;
    else if (real && real.bald) style = 'bald';
    else if (real && style === 'bald') style = 'short';
    const x = RUT.REAL && RUT.REAL[name];                                 // hand-made real-life look (hair style, accessories, full beards)
    if (x && x.style) style = x.style;
    const cut = (x && x.cut) || null, tips = (x && x.tips) || null;
    const hair = x && x.hair ? x.hair : real ? real.hair : HAIRS[Math.floor(r() * HAIRS.length)];
    const beard = x && x.beard != null ? x.beard : real ? real.beard : r() < 0.3;
    const eye = x && x.eye || null;   // v195: real eye colour where known
    const full = !!(x && x.full), band = x && x.band || null, bw = (0.94 + 0.14 * clamp(((opts.strength || 60) - 35) / 64, 0, 1)) * (x && x.bw || 1);
    const star = STARS[name] || null;
    let shirt = kit[0], second = kit[1];
    let shorts = second, socks = lum(shirt) > 0.85 ? shirt : second, pattern = 'plain', pc = second;
    const ck = !isGK && opts.club && CLUB_KITS[opts.club];
    const wearing = ck && RUT.DB && RUT.DB.kitFor(opts.club)[0].toLowerCase() === shirt.toLowerCase();
    if (wearing) { pattern = ck[0]; pc = ck[1] || second; shorts = ck[2]; socks = ck[3]; }
    if (isGK) { shirt = teamSide === 1 ? '#e8e030' : '#34c84a'; second = '#1a1a1a'; shorts = '#1a1a1a'; socks = shirt; pattern = 'plain'; pc = second; }
    const boots = BOOTS[Math.floor(r() * BOOTS.length)];
    const sponsor = lum(shirt) > 0.6 ? shade(shirt, -0.5) : shade(shirt, 0.55);
    const trim = pattern !== 'plain' && pc ? pc : second;
    const number = opts.number != null ? String(opts.number).slice(0, 2) : '';
    const numCol = pattern === 'stripes' || pattern === 'band' || pattern === 'wideband' || pattern === 'halves'
      ? (lum(shirt) > 0.55 && lum(pc) > 0.55 ? '#151515' : '#ffffff')
      : (lum(shirt) > 0.55 ? (lum(second) < 0.45 ? second : '#151515') : (lum(second) > 0.6 ? second : '#ffffff'));
    return {
      fseed: hashStr(name + '#face'), hq: headShape(name), fx: RUT.FACE && RUT.FACE[name] || null, beardC: x && x.beardC || null,
      key: [name, skin, hair, cut || '', tips || '', style, eye || '', beard ? 1 : 0, full ? 1 : 0, band || '', bw.toFixed(2), star ? star.id : '', shirt, pattern, pc, shorts, socks, boots, isGK ? 1 : 0, number].join('|'),
      eye, full, band, bw, star, cut, tips, skin, skinL: shade(skin, 0.2), skinD: shade(skin, -0.24),
      hair, hairL: shade(hair, 0.32), hairD: shade(hair, -0.35), style, beard,
      shirt, pat: makePattern(pattern, shirt, pc), pattern,
      trim, sponsor, number, numCol,
      shorts, socks, boots, bootsD: shade(boots, -0.35), bootsL: shade(boots, 0.35),
      gloves: isGK ? '#f4f4f4' : null,
    };
  }

  // ===========================================================================
  // 3D skeleton renderer
  // ---------------------------------------------------------------------------
  // The footballer is a small 3D rig (pelvis, spine, legs solved with IK, arms,
  // head). Every body part is a lit 3D volume (tapered capsules, an elliptic
  // torso, an ellipsoid head) rasterised straight into pixels with a depth
  // buffer, toon-lit in four bands from the upper left, then outlined.
  // Because nothing is a bitmap, a player can be drawn from any direction, in
  // any pose and at any size: the match renders each player at exactly the
  // size it appears on screen, so the pixels stay crisp near and far.
  //
  // Body frame: x = the player's left, y = up, z = forward. Units: one unit =
  // one pixel on a card (scale 1); a player is about 53 units tall.
  // View frame: x = screen right, y = up, z = toward the camera.
  // ===========================================================================
  const V = (x, y, z) => ({ x, y, z });
  const vadd = (a, b) => V(a.x + b.x, a.y + b.y, a.z + b.z);
  const vsub = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z);
  const vmul = (a, k) => V(a.x * k, a.y * k, a.z * k);
  const vdot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const vcross = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
  const vlen = a => Math.hypot(a.x, a.y, a.z);
  const vnorm = a => { const l = vlen(a) || 1; return V(a.x / l, a.y / l, a.z / l); };
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  const TAU = Math.PI * 2;
  /** Rotate about the vertical axis (positive turns forward (+z) toward +x). */
  const rotY = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return V(v.x * c + v.z * s, v.y, -v.x * s + v.z * c); };

  // body proportions, from JODIO's action sheet (v11): a big chunky head (~2/7 of the height), short torso, sturdy legs
  const R6B = { hipW: 3.8, torso: 16.5, shW: 11.0, upper: 6.8, fore: 6.6, neck: 1.6, headR: 6.0 };   // v274: Roblox dummy proportions: smaller head, wide shoulders   // v265: Roblox R6 proportions (box torso, flush box arms, small square head)
  const B = { hipW: 3.3, thigh: 10.0, shin: 9.6, ankle: 1.7, hipH: 20.6, torso: 13.6, shW: 7.0, upper: 6.9, fore: 6.3, neck: 1.8, headR: 7.2 };

  /** Interpolate between keyframes [[u, {field: value}], ...] with ease-in-out. */
  function keyed(keys, u) {
    let i = 0; while (i < keys.length - 2 && u > keys[i + 1][0]) i++;
    const [u0, a] = keys[i], [u1, b] = keys[i + 1];
    const k = ease(clamp((u - u0) / (u1 - u0), 0, 1));
    const out = {}; for (const n in a) out[n] = mix(a[n], b[n], k);
    return out;
  }

  // ---------------------------------------------------------------------------
  // animations: each returns a pose (pelvis, foot targets, arm angles, lean, roll, twist)
  // ---------------------------------------------------------------------------
  /**
   * Running cycles from real gait: per foot a stance phase (planted, sliding back) and a swing phase
   * (knee drive, toe down, heel strike), counter-swinging arms, forward lean, vertical bounce, and a
   * side-to-side sway of the torso over the planted foot.
   *  walk    calm: soft arm swing, torso and head rock gently with each step
   *  jog     elastic: elbows at 90 degrees, clear bounce with a flight phase
   *  sprint  power: strong forward lean, big arm drive, long stride, high knees and heel kick
   *  dribble control: low centre of gravity, knees bent, arms out, a touch on the ball every stride
   */
  const GAITS = {
    walk: { stride: 17, lift: 4.0, stance: 0.6, lean: 0.06, arm: 0.8, elbow: 0.3, bob: -0.8, crouch: 1.3, roll: 0.12, twist: 0.14, sway: 0.05, nod: 0.06, curve: 0.75 },
    jog: { stride: 24, lift: 9.5, stance: 0.4, lean: 0.22, arm: 1.3, elbow: 1.75, bob: 1.9, crouch: 2.6, roll: 0.16, twist: 0.2, sway: 0.03, nod: 0.04, curve: 0.7 },
    sprint: { stride: 30, lift: 14.5, stance: 0.33, lean: 0.48, arm: 1.5, elbow: 1.35, bob: 1.6, crouch: 3.0, roll: 0.1, twist: 0.26, sway: 0.02, nod: 0.02, curve: 0.6 },
    dribble: { stride: 19, lift: 5.5, stance: 0.46, lean: 0.34, arm: 0.6, elbow: 1.1, bob: 1.0, crouch: 4.0, roll: 1.05, twist: 0.12, sway: 0.035, nod: 0.03, curve: 0.75 },
  };
  function gaitPose(name, t, star) {
    let g = GAITS[name]; const dribble = name === 'dribble';
    if (star) g = Object.assign({}, g, { stride: g.stride * star.stride, lean: g.lean + (name === 'sprint' ? star.lean * 1.5 : star.lean * 0.5), arm: g.arm * star.arm, lift: g.lift * (0.94 + 0.06 * star.stride / 1.0) });
    if (star && star.run && (name === 'sprint' || name === 'jog' || name === 'dribble')) { const q = star.run, k = name === 'sprint' ? 1 : 0.55, m = (v, f) => v * (1 + ((f || 1) - 1) * k);   // v413: his own running style
      g = Object.assign({}, g, { stride: m(g.stride, q.stride), lift: m(g.lift, q.lift), arm: m(g.arm, q.arm), elbow: m(g.elbow, q.elbow), bob: m(g.bob, q.bob), twist: m(g.twist, q.twist), stance: m(g.stance, q.stance), lean: g.lean + (q.lean || 0) * k, crouch: g.crouch + (q.low || 0) * k, roll: g.roll + (q.wide || 0) * k, sway: g.sway + (q.sway || 0) * k }); }
    const mid = 0.5 + 0.5 * Math.cos(2 * TAU * (t - g.stance / 2));      // 1 at each mid-stance
    const side = Math.cos(TAU * (t - g.stance / 2));                      // +1 over the left foot, -1 over the right
    const foot = (sd, off) => {
      const ph = (t + off) % 1;
      let z, y, pitch = 0, yaw = 0;
      if (ph < g.stance) {                                               // planted, sliding back under the body, heel lifts before toe-off
        const u = ph / g.stance;
        z = g.stride * (0.5 - u); y = u > 0.7 ? (u - 0.7) * 3.2 : 0; pitch = u > 0.7 ? (u - 0.7) * 2.2 : 0;
      } else {                                                           // swing
        const u = (ph - g.stance) / (1 - g.stance);
        z = -g.stride / 2 + g.stride * ease(u);
        y = g.lift * Math.sin(Math.PI * Math.pow(u, g.curve));
        pitch = 0.6 * Math.sin(Math.PI * u) - (u > 0.85 ? (u - 0.85) * 2.4 : 0);
        if (dribble && sd < 0 && u > 0.5) {                              // the right foot pushes the ball on with the inside of the foot
          const k = Math.sin(Math.PI * clamp((u - 0.5) / 0.5, 0, 1)); z += 2.2 * k; yaw = -0.7 * k; y *= 1 - 0.55 * k;
        }
        if (dribble && sd > 0 && u > 0.6) { const k = Math.sin(Math.PI * clamp((u - 0.6) / 0.4, 0, 1)); yaw = 0.35 * k; }   // left foot shapes to shield
      }
      return { x: sd * (B.hipW + 0.25), y: B.ankle + y, z, pitch, yaw };
    };
    const c = Math.cos(TAU * t), s = Math.sin(TAU * t);
    const lag = TAU * 0.04;                                              // arms trail the legs slightly: smoother swing
    const elbowFor = (p, e) => clamp(p + e, -0.3, 2.3) - p;
    const pl = -g.arm * Math.cos(TAU * t - lag) + g.lean * 0.5, pr = g.arm * Math.cos(TAU * t - lag) + g.lean * 0.5;
    return {
      pelvis: V(g.sway * 10 * side, B.hipH - g.crouch - g.bob * mid, 0), lean: g.lean, roll: g.sway * side,
      yaw: -g.twist * 0.6 * c, twist: g.twist * c,
      head: { down: (dribble ? 0.9 : 0.12) + g.nod * Math.cos(2 * TAU * t) },
      footL: foot(1, 0), footR: foot(-1, 0.5),
      armL: { pitch: pl, roll: g.roll, elbow: elbowFor(pl, g.elbow + 0.18 * s) },
      armR: { pitch: pr, roll: g.roll, elbow: elbowFor(pr, g.elbow - 0.18 * s) },
    };
  }

  /** Standing: weight on one leg, breathing. Keepers crouch in the ready position. */
  function idlePose(t, gk) {
    const br = Math.sin(TAU * t);
    if (gk === true) return {
      pelvis: V(0, B.hipH - 3 + 0.3 * br, 0), lean: 0.25, roll: 0, yaw: 0, twist: 0, head: { down: 0.1 },
      footL: { x: 5.2, y: B.ankle, z: 0.5, pitch: 0, yaw: 0.3 }, footR: { x: -5.2, y: B.ankle, z: 0.5, pitch: 0, yaw: -0.3 },
      armL: { pitch: 0.8, roll: 0.55, elbow: 0.7 }, armR: { pitch: 0.8, roll: 0.55, elbow: 0.7 },
    };
    if (gk !== true) return {                                                                  // v277 (JODIO): standing still is an A-pose: straight legs a little apart, arms down and out at about 35 degrees
      pelvis: V(0, B.hipH - 0.1 + 0.15 * br, 0), lean: 0.01, roll: 0, yaw: 0, twist: 0, head: { down: 0.02 + 0.02 * br },
      footL: { x: 4.6, y: B.ankle, z: 0.2, pitch: 0, yaw: 0.12 }, footR: { x: -4.6, y: B.ankle, z: 0.2, pitch: 0, yaw: -0.12 },
      armL: { pitch: 0, roll: 0.62 + 0.02 * br, elbow: 0.04 }, armR: { pitch: 0, roll: 0.62 + 0.02 * br, elbow: 0.04 },
    };
    if (gk === 'cb') return {                                                                  // arms crossed, chest out, planted
      pelvis: V(0, B.hipH - 1.6 + 0.2 * br, 0), lean: -0.04, roll: 0, yaw: 0.05, twist: 0, head: { down: 0.02 },
      footL: { x: 5.0, y: B.ankle, z: 0.6, pitch: 0, yaw: 0.3 }, footR: { x: -5.0, y: B.ankle, z: 0.2, pitch: 0, yaw: -0.3 },
      armL: { pitch: 1.0, roll: -0.35, elbow: 2.2 }, armR: { pitch: 1.0, roll: -0.35, elbow: 2.2 },
    };
    if (gk === 'fb') return {                                                                  // lean, ready to burst forward
      pelvis: V(0, B.hipH - 2.0 + 0.3 * br, 0), lean: 0.3, roll: 0, yaw: 0.1, twist: -0.15, head: { down: -0.05 },
      footL: { x: 3.4, y: B.ankle, z: 5.0, pitch: 0, yaw: 0.2 }, footR: { x: -3.4, y: B.ankle, z: -4.5, pitch: 0.15, yaw: -0.2 },
      armL: { pitch: -0.9, roll: 0.3, elbow: 1.5 }, armR: { pitch: 0.9, roll: 0.3, elbow: 1.5 },
    };
    if (gk === 'dm') return {                                                                  // a foot on the ball, arms out
      pelvis: V(0.4, B.hipH - 0.8 + 0.25 * br, 0), lean: 0.05, roll: 0.02, yaw: 0.1, twist: 0, head: { down: 0.25 },
      footL: { x: 4.0, y: B.ankle, z: -1.0, pitch: 0, yaw: 0.25 }, footR: { x: -3.0, y: B.ankle + 3.2, z: 6.5, pitch: 0.35, yaw: -0.2 },
      armL: { pitch: 0.2, roll: 1.1, elbow: 0.35 }, armR: { pitch: 0.2, roll: 1.1, elbow: 0.35 },
    };
    if (gk === 'cm') return {                                                                  // chest up, scanning, springy knees
      pelvis: V(0, B.hipH - 1.3 + 0.7 * br, 0), lean: -0.03, roll: 0, yaw: 0.35 * Math.sin(TAU * t), twist: -0.3 * Math.sin(TAU * t), head: { down: -0.08 },
      footL: { x: 3.6, y: B.ankle, z: 2.0, pitch: 0, yaw: 0.2 }, footR: { x: -3.6, y: B.ankle, z: -2.0, pitch: 0.1, yaw: -0.2 },
      armL: { pitch: 0.3, roll: 0.55, elbow: 0.7 }, armR: { pitch: 0.3, roll: 0.55, elbow: 0.7 },
    };
    if (gk === 'w') return {                                                                   // on the toes, body fakes inside
      pelvis: V(0.8 * Math.sin(TAU * t), B.hipH - 1.2 + 0.4 * br, 0), lean: 0.14, roll: 0.14 * Math.sin(TAU * t), yaw: 0.2, twist: 0.3, head: { down: 0.1 },
      footL: { x: 4.2, y: B.ankle + 0.6, z: 2.6, pitch: 0.35, yaw: 0.3 }, footR: { x: -3.2, y: B.ankle + 0.4, z: -2.4, pitch: 0.4, yaw: -0.1 },
      armL: { pitch: -0.5, roll: 0.9, elbow: 1.0 }, armR: { pitch: 0.6, roll: 0.7, elbow: 1.0 },
    };
    if (gk === 'st') return {                                                                  // one arm pointing to the sky
      pelvis: V(0.3, B.hipH - 0.2 + 0.2 * br, 0), lean: -0.06, roll: 0, yaw: 0.0, twist: 0.1, head: { down: -0.3 },
      footL: { x: 3.8, y: B.ankle, z: 1.0, pitch: 0, yaw: 0.2 }, footR: { x: -3.6, y: B.ankle, z: -1.0, pitch: 0, yaw: -0.2 },
      armL: { pitch: 0.1, roll: 0.25, elbow: 0.3 }, armR: { pitch: 0.4, roll: 2.7, elbow: 0.1 },
    };
    return {
      pelvis: V(0.4, B.hipH - 0.4 + 0.25 * br, 0), lean: 0.03, roll: 0.02, yaw: 0.08, twist: -0.04, head: { down: 0.08 + 0.03 * br },
      footL: { x: 3.9, y: B.ankle, z: 1.4, pitch: 0, yaw: 0.25 }, footR: { x: -3.6, y: B.ankle, z: -1.1, pitch: 0, yaw: -0.2 },
      armL: { pitch: 0.08, roll: 0.2 + 0.03 * br, elbow: 0.3 }, armR: { pitch: -0.05, roll: 0.2 + 0.03 * br, elbow: 0.35 },
    };
  }

  /**
   * Pass (right foot, side-foot): wind the leg back as the hips open, plant and bend the standing leg,
   * lean the upper body over the ball at impact with the foot turned out, arms wide for balance.
   */
  const PASS_FOOT = [
    [0, { z: -1, y: 0.4, p: 0.2, w: 0 }],
    [0.3, { z: -8.5, y: 6.5, p: 0.6, w: -0.5 }],
    [0.48, { z: 6.0, y: 1.4, p: 0.05, w: -1.3 }],
    [0.7, { z: 12.5, y: 6.5, p: 0.1, w: -1.0 }],
    [1, { z: 2.0, y: 0.4, p: 0.1, w: -0.2 }],
  ];
  const PASS_BODY = [
    [0, { py: 0, tw: 0, ln: 0.06, rl: 0, lp: 0.3, lr: 0.5, rp: 0.1, rr: 0.4, sz: 1.8, sy: 0 }],
    [0.3, { py: -0.8, tw: -0.6, ln: 0.08, rl: 0.08, lp: 1.2, lr: 1.6, rp: -1.0, rr: 1.3, sz: 1.8, sy: 0 }],
    [0.48, { py: -1.6, tw: 0.25, ln: 0.26, rl: 0.15, lp: 1.35, lr: 1.55, rp: -0.9, rr: 1.2, sz: 1.6, sy: 0 }],
    [0.66, { py: -0.4, tw: 0.45, ln: 0.22, rl: 0.06, lp: 1.2, lr: 1.45, rp: -0.6, rr: 1.1, sz: -4.5, sy: 4.5 }],
    [1, { py: 0, tw: 0.1, ln: 0.06, rl: 0, lp: 0.1, lr: 0.4, rp: 0.1, rr: 0.4, sz: 1.8, sy: 0 }],
  ];
  /**
   * Shot (right foot, laces): a whip. The heel kicks up high behind with the back arched, the thigh
   * drives through first while the foot lags, then the knee snaps straight through the ball; the
   * standing leg stays planted, the body leans back on a high follow-through with a little hop.
   */
  const SHOT_FOOT = [
    [0, { z: -1, y: 0.4, p: 0.3, w: 0 }],
    [0.12, { z: -5.0, y: 6.0, p: 0.8, w: 0 }],
    [0.3, { z: -12.0, y: 14.0, p: 1.3, w: 0 }],              // the wind-up: heel cocked high behind
    [0.4, { z: -9.0, y: 13.0, p: 1.35, w: 0 }],
    [0.46, { z: -1.0, y: 6.0, p: 1.3, w: 0 }],                // thigh drives through, foot lags
    [0.52, { z: 9.0, y: 2.0, p: 1.0, w: 0 }],
    [0.62, { z: 19.0, y: 8.5, p: 0.5, w: 0 }],                // snaps through the ball
    [0.78, { z: 17.0, y: 13.0, p: 0.4, w: 0 }],               // high follow-through
    [1, { z: 2.5, y: 0.4, p: 0.2, w: 0 }],
  ];
  const SHOT_BODY = [
    [0, { py: 0, tw: 0, ln: 0.06, rl: 0, lp: 0.3, lr: 0.5, rp: 0.1, rr: 0.4 }],
    [0.12, { py: -0.4, tw: -0.4, ln: 0.0, rl: 0.1, lp: 0.9, lr: 1.4, rp: -0.7, rr: 1.1 }],
    [0.3, { py: -0.9, tw: -0.9, ln: -0.3, rl: 0.16, lp: 1.4, lr: 2.0, rp: -1.4, rr: 1.7 }],     // chest open, arms thrown wide
    [0.4, { py: -1.5, tw: -0.5, ln: -0.1, rl: 0.18, lp: 1.3, lr: 1.9, rp: -1.2, rr: 1.6 }],
    [0.46, { py: -2.0, tw: 0.2, ln: 0.15, rl: 0.18, lp: 1.2, lr: 1.8, rp: -1.0, rr: 1.5 }],     // lean over the ball
    [0.52, { py: -1.6, tw: 0.5, ln: 0.2, rl: 0.14, lp: 1.1, lr: 1.7, rp: -0.9, rr: 1.4 }],
    [0.62, { py: -0.1, tw: 0.75, ln: -0.28, rl: 0.1, lp: 1.5, lr: 2.0, rp: -1.1, rr: 1.8 }],
    [0.78, { py: 0.6, tw: 0.65, ln: -0.2, rl: 0.08, lp: 1.2, lr: 1.7, rp: -0.7, rr: 1.4 }],
    [1, { py: 0, tw: 0.1, ln: 0.06, rl: 0, lp: 0.1, lr: 0.4, rp: 0.1, rr: 0.4 }],
  ];
  function kickPose(u, shot) {
    const contact = shot ? 0.52 : 0.48;
    u = u <= 0.42 ? u / 0.42 * contact : contact + (u - 0.42) / 0.58 * (1 - contact);
    const R = keyed(shot ? SHOT_FOOT : PASS_FOOT, u), Bd = keyed(shot ? SHOT_BODY : PASS_BODY, u);
    const hop = shot && u > 0.55 && u < 0.92 ? 2.4 * Math.sin((u - 0.55) / 0.37 * Math.PI) : 0;
    return {
      pelvis: V(0.8 * Bd.rl / 0.15, B.hipH - 0.6 + Bd.py, 0), lean: Bd.ln, roll: Bd.rl, yaw: Bd.tw, twist: -Bd.tw * 0.55, head: { down: 0.6 },
      footL: { x: 3.6, y: B.ankle + hop + (Bd.sy || 0), z: shot ? 2.2 : Bd.sz, pitch: hop * 0.25 + (Bd.sy || 0) * 0.15, yaw: 0.25 },
      footR: { x: -3.2, y: B.ankle + R.y, z: R.z, pitch: R.p, yaw: R.w },
      armL: { pitch: Bd.lp, roll: Bd.lr, elbow: 0.45 }, armR: { pitch: Bd.rp, roll: Bd.rr, elbow: 0.55 },
    };
  }

  /** Goal celebration: both arms up, jumping. */
  function upPose(t) {
    const j = Math.max(0, Math.sin(TAU * t)) * 3.8;
    return {
      pelvis: V(0, B.hipH - 0.5 + j, 0), lean: -0.06, roll: 0, yaw: 0, twist: 0, head: { down: -0.5 },
      footL: { x: 3.6, y: B.ankle + j * 0.9, z: 0.3, pitch: j * 0.16, yaw: 0.2 }, footR: { x: -3.6, y: B.ankle + j * 0.9, z: -0.3, pitch: j * 0.16, yaw: -0.2 },
      armL: { pitch: 0.25, roll: 2.6, elbow: 0.2 }, armR: { pitch: 0.25, roll: 2.6, elbow: 0.2 },
    };
  }
  /** Arms-crossed signature pose. */
  function crossPose() {
    return {
      pelvis: V(0, B.hipH - 0.3, 0), lean: -0.03, roll: 0, yaw: 0, twist: 0, head: { down: -0.1 },
      footL: { x: 4.4, y: B.ankle, z: 0.5, pitch: 0, yaw: 0.3 }, footR: { x: -4.4, y: B.ankle, z: 0.2, pitch: 0, yaw: -0.3 },
      armL: { pitch: 0.55, roll: 0.25, elbow: 1.5, cross: 0.85 }, armR: { pitch: 0.7, roll: 0.25, elbow: 1.5, cross: 0.85 },
    };
  }
  /** Keeper stretching for a save. */
  function savePose() {
    return {
      pelvis: V(0, B.hipH + 2.4, 0), lean: 0.05, roll: 0, yaw: 0, twist: 0, head: { down: -0.3 },
      footL: { x: 5, y: B.ankle + 3.2, z: 0, pitch: 0.6, yaw: 0.3 }, footR: { x: -5, y: B.ankle + 2, z: 0.6, pitch: 0.6, yaw: -0.3 },
      armL: { pitch: 0.6, roll: 2.2, elbow: 0.1 }, armR: { pitch: 0.6, roll: 2.2, elbow: 0.1 },
    };
  }

  /** Mix two poses field by field (numbers, joint targets, arm angles). */
  function blendPose(a, b, k) {
    if (typeof a === 'number') return mix(a, b, k);
    const o = {}; for (const n in a) o[n] = b[n] === undefined ? a[n] : blendPose(a[n], b[n], k);
    return o;
  }
  /** Standing tackle: drop the hips, lunge and hook the ball away with the inside of the right foot, arms out. */
  const TACKLE = [
    [0, { py: -1.4, ln: 0.24, fz: -2.5, fx: -3.4, fy: 1.2, fw: -0.2, lz: -3.5, lp: 0.5, lr: 0.7, rp: -0.3, rr: 0.8 }],                // closing down: a short stride in, weight forward
    [0.18, { py: -3.4, ln: 0.32, fz: 3.0, fx: -4.4, fy: 2.4, fw: -0.6, lz: -1.5, lp: 0.9, lr: 1.2, rp: -0.9, rr: 1.0 }],             // plant the left foot, sink the hips, the right leg starts to swing
    [0.38, { py: -5.2, ln: 0.44, fz: 14.5, fx: -6.8, fy: 0.9, fw: -1.2, lz: 2.0, lp: 1.0, lr: 1.6, rp: -1.1, rr: 1.2 }],              // the lunge: leg fully stretched to the ball, chest over the knee
    [0.52, { py: -5.0, ln: 0.4, fz: 12.0, fx: -6.2, fy: 0.5, fw: -1.05, lz: 2.4, lp: 0.9, lr: 1.5, rp: -0.9, rr: 1.1 }],             // the hook: the ball is won with the inside of the foot
    [0.78, { py: -2.2, ln: 0.2, fz: 2.0, fx: -3.8, fy: 1.0, fw: -0.3, lz: 0.5, lp: 0.4, lr: 0.8, rp: 0.0, rr: 0.7 }],                // recovering
    [1, { py: -0.6, ln: 0.12, fz: -1.0, fx: -3.4, fy: 0.4, fw: -0.2, lz: -2.4, lp: 0.2, lr: 0.5, rp: 0.1, rr: 0.5 }],
  ];
  function tacklePose(u) {
    const k = keyed(TACKLE, u), lunge = Math.sin(Math.PI * clamp((u - 0.1) / 0.7, 0, 1));
    return {
      pelvis: V(0.6, B.hipH + k.py, -0.8 + 2.2 * lunge), lean: k.ln, roll: 0.08 + 0.1 * lunge, yaw: -0.25, twist: 0.2 + 0.25 * lunge, head: { down: 0.7 },
      footL: { x: 3.8, y: B.ankle + (u < 0.18 ? 1.0 * (1 - u / 0.18) : 0), z: k.lz, pitch: 0.2, yaw: 0.3 }, footR: { x: k.fx, y: B.ankle + k.fy, z: k.fz, pitch: -0.15 * lunge, yaw: k.fw },
      armL: { pitch: k.lp, roll: k.lr, elbow: 0.5 }, armR: { pitch: k.rp, roll: k.rr, elbow: 0.4 },
    };
  }
  /** Slide tackle: drop onto the hip, lead leg straight along the grass at the ball, trailing knee tucked, a hand back on the turf; then spring back up. */
  const SLIDE_ON = {
    pelvis: V(0, 5.2, -2), lean: -0.9, roll: 0.12, yaw: 0, twist: 0.1, head: { down: -0.3 },
    footL: { x: 4.6, y: B.ankle, z: 3.5, pitch: 0.4, yaw: 0.4 }, footR: { x: -2.8, y: B.ankle + 0.6, z: 19, pitch: -0.4, yaw: 0 },
    armL: { pitch: -1.3, roll: 0.55, elbow: 0.1 }, armR: { pitch: 1.3, roll: 0.9, elbow: 0.4 },
  };
  const SLIDE_RUN = {
    pelvis: V(0, B.hipH - 2.5, 0), lean: 0.35, roll: 0, yaw: 0, twist: 0, head: { down: 0.4 },
    footL: { x: 3.6, y: B.ankle, z: -4, pitch: 0.3, yaw: 0.1 }, footR: { x: -3.4, y: B.ankle + 3, z: 7, pitch: 0, yaw: 0 },
    armL: { pitch: 0.9, roll: 0.5, elbow: 1.2 }, armR: { pitch: -0.9, roll: 0.5, elbow: 1.2 },
  };
  const SLIDE_UP = {
    pelvis: V(0, B.hipH - 4, 0), lean: 0.42, roll: 0, yaw: 0, twist: 0, head: { down: 0.3 },
    footL: { x: 4.2, y: B.ankle, z: 3, pitch: 0, yaw: 0.2 }, footR: { x: -3.8, y: B.ankle, z: -3.5, pitch: 0.4, yaw: -0.1 },
    armL: { pitch: 0.4, roll: 1.1, elbow: 0.6 }, armR: { pitch: 0.2, roll: 1.1, elbow: 0.6 },
  };
  function slidePose(u) {
    if (u < 0.18) return blendPose(SLIDE_RUN, SLIDE_ON, ease(u / 0.18));
    if (u < 0.72) return SLIDE_ON;
    return blendPose(SLIDE_ON, SLIDE_UP, ease((u - 0.72) / 0.28));
  }
  /** Knocked off balance: arms flung out, leaning, one leg kicked back, wobbling. */
  function stumblePose(t) {
    const w = Math.sin(TAU * t);
    return {
      pelvis: V(1.2 * w, B.hipH - 1.6, 0), lean: 0.38, roll: 0.22 * w, yaw: 0.2 * w, twist: -0.3 * w, head: { down: 0.35 },
      footL: { x: 4.4, y: B.ankle, z: 2.5, pitch: 0, yaw: 0.4 }, footR: { x: -3.6, y: B.ankle + 4.5, z: -6, pitch: 0.9, yaw: -0.2 },
      armL: { pitch: 0.5, roll: 1.9 + 0.3 * w, elbow: 0.3 }, armR: { pitch: -0.2, roll: 1.7 - 0.3 * w, elbow: 0.4 },
    };
  }


  // ---------------------------------------------------------------------------
  // v14 animations: attacking and celebration moves
  // ---------------------------------------------------------------------------
  const FL = (x, y, z, p, w) => ({ x, y, z, pitch: p || 0, yaw: w || 0 });
  /** Header: coil back, the legs tuck as the hips rise, then the neck whips the head through the ball and the arms balance. */
  function headerPose(u) {
    const jump = Math.sin(Math.PI * clamp(u * 1.05, 0, 1)) * 6.0;
    const k = keyed([[0, { ln: 0.1, hd: 0.2 }], [0.3, { ln: -0.42, hd: -0.45 }], [0.52, { ln: 0.38, hd: 0.7 }], [0.75, { ln: 0.12, hd: 0.2 }], [1, { ln: 0.04, hd: 0.1 }]], u);
    const air = clamp(jump / 6, 0, 1);
    return {
      pelvis: V(0, B.hipH - 1.2 + jump, 0), lean: k.ln, roll: 0, yaw: 0.1, twist: -k.ln * 0.2, head: { down: k.hd },
      footL: FL(3.6, B.ankle + 5.5 * air, -3.5 * air, 0.5 * air, 0.2), footR: FL(-3.6, B.ankle + 8 * air, -6.5 * air, 0.9 * air, -0.2),
      armL: { pitch: 0.2 + 0.5 * air, roll: 1.2 + 0.5 * air, elbow: 0.5 }, armR: { pitch: 0.1 + 0.4 * air, roll: 1.1 + 0.5 * air, elbow: 0.5 },
    };
  }
  /** Volley: leans back, standing leg hops, the kicking leg swings through high with the arms wide for balance. */
  function volleyPose(u) {
    const k = keyed([[0, { ln: 0.05, py: 0, fz: -3, fy: 3, fp: 0.4 }], [0.3, { ln: -0.55, py: 2.5, fz: -6, fy: 9, fp: 0.9 }], [0.5, { ln: -0.8, py: 4.2, fz: 8, fy: 14, fp: 0.2 }], [0.72, { ln: -0.6, py: 3.2, fz: 14, fy: 15, fp: -0.2 }], [1, { ln: 0.04, py: 0, fz: 1, fy: 0.5, fp: 0.1 }]], u);
    return {
      pelvis: V(0, B.hipH - 0.6 + k.py, -k.py * 0.3), lean: k.ln, roll: -k.ln * 0.2, yaw: -0.3, twist: 0.3, head: { down: 0.25 },
      footL: FL(3.8, B.ankle + k.py * 0.4, -1.5, 0.3, 0.3), footR: FL(-3.4, B.ankle + k.fy, k.fz, k.fp, -0.4),
      armL: { pitch: 0.2, roll: 1.7, elbow: 0.2 }, armR: { pitch: -0.4, roll: 1.5, elbow: 0.3 },
    };
  }
  /** Control: chest out and arms wide, one foot lifted to cushion the ball, then settle. */
  function trapPose(u) {
    const k = keyed([[0, { ln: 0, fy: 0, fz: 0 }], [0.25, { ln: -0.28, fy: 4, fz: 5 }], [0.6, { ln: -0.2, fy: 2.5, fz: 4 }], [1, { ln: 0.02, fy: 0, fz: 1 }]], u);
    return {
      pelvis: V(0, B.hipH - 0.9, 0), lean: k.ln, roll: 0.04, yaw: 0.1, twist: 0, head: { down: 0.35 },
      footL: FL(3.8, B.ankle, -1.0, 0, 0.25), footR: FL(-3.4, B.ankle + k.fy, k.fz, 0.45, -0.25),
      armL: { pitch: 0.3, roll: 1.1, elbow: 0.4 }, armR: { pitch: 0.3, roll: 1.1, elbow: 0.4 },
    };
  }
  /** A touch on the move: the standing leg takes the weight, the other foot dabs the ball out in front (inside of the boot) and pulls back, the body folds over it. */
  function touchPose(u) {
    const k = keyed([[0, { ln: 0.02, fy: 0, fz: -1, ar: 0.25 }], [0.2, { ln: 0.2, fy: 2.5, fz: -3.5, ar: 0.6 }], [0.45, { ln: 0.36, fy: 2.4, fz: 12, ar: 1.0 }], [0.7, { ln: 0.2, fy: 3.0, fz: 6.5, ar: 0.7 }], [1, { ln: 0.04, fy: 0, fz: 0, ar: 0.3 }]], u);
    return {
      pelvis: V(0, B.hipH - 0.7, 0), lean: k.ln, roll: 0.05, yaw: -0.1, twist: 0.1, head: { down: 0.55 },
      footL: FL(3.7, B.ankle, 0.8, 0, 0.2), footR: FL(-3.3, B.ankle + k.fy, k.fz, 0.3, -0.45),
      armL: { pitch: 0.2 + k.ar * 0.5, roll: 0.9 + k.ar * 0.5, elbow: 0.35 }, armR: { pitch: -0.2, roll: 1.0 + k.ar * 0.4, elbow: 0.4 },
    };
  }

  // v181 (JODIO: "more animations like FC27: first touch, pass, bodying"): FC-style contextual moves -----------------
  /** Chest control: the ball drops onto the chest, he leans back with arms wide to cushion it, then folds forward as it falls to his feet. */
  function chestPose(u) {
    const k = keyed([[0, { ln: 0, py: 0, ar: 0.9 }], [0.3, { ln: -0.5, py: 0.6, ar: 1.6 }], [0.55, { ln: -0.35, py: 0.3, ar: 1.5 }], [1, { ln: 0.12, py: 0, ar: 0.6 }]], u);
    return {
      pelvis: V(0, B.hipH - 0.8 + k.py, 1.2 * -k.ln), lean: k.ln, roll: 0, yaw: 0, twist: 0, head: { down: 0.55 },
      footL: FL(3.8, B.ankle, -1.2, 0, 0.3), footR: FL(-3.6, B.ankle, 1.0, 0, -0.3),
      armL: { pitch: 0.4, roll: k.ar, elbow: 0.5 }, armR: { pitch: 0.4, roll: k.ar, elbow: 0.5 },
    };
  }
  /** Thigh control: the knee comes up to meet a bouncing ball, then drops it down in front. */
  function thighPose(u) {
    const k = keyed([[0, { ky: 0, kz: 0, ln: 0 }], [0.3, { ky: 6.5, kz: 4.5, ln: -0.2 }], [0.6, { ky: 4, kz: 3, ln: -0.1 }], [1, { ky: 0, kz: 1, ln: 0.05 }]], u);
    return {
      pelvis: V(0, B.hipH - 0.6, 0), lean: k.ln, roll: 0.06, yaw: 0.05, twist: 0, head: { down: 0.5 },
      footL: FL(3.7, B.ankle, -0.8, 0, 0.25), footR: FL(-3.2, B.ankle + k.ky, k.kz, -0.6 * k.ky / 6.5, -0.2),
      armL: { pitch: 0.3, roll: 1.2, elbow: 0.45 }, armR: { pitch: 0.1, roll: 1.0, elbow: 0.5 },
    };
  }
  /** Chipped / lofted pass: the foot slides under the ball, the body leans back and the leg follows through high. */
  function chipPose(u) {
    const k = keyed([[0, { ln: 0.1, fy: 3, fz: -7, fp: 0.6 }], [0.42, { ln: -0.3, fy: 0.6, fz: 2, fp: -0.5 }], [0.7, { ln: -0.4, fy: 9, fz: 10, fp: -0.9 }], [1, { ln: -0.05, fy: 1, fz: 2, fp: 0 }]], u);
    return {
      pelvis: V(0, B.hipH - 0.8, 0), lean: k.ln, roll: -0.08, yaw: -0.2, twist: 0.25, head: { down: 0.3 },
      footL: FL(3.8, B.ankle, -0.6, 0, 0.35), footR: FL(-3.4, B.ankle + k.fy, k.fz, k.fp, -0.2),
      armL: { pitch: 0.3, roll: 1.4, elbow: 0.3 }, armR: { pitch: -0.3, roll: 1.2, elbow: 0.35 },
    };
  }

  // v317 (JODIO, TrueFoot FC27 animation overhaul video): clearances, outside-foot passes, curled free kicks ---------------
  /** Clearance: a big hoof, hips thrown back, long swing through the ball, arms out for balance. */
  function clearPose(u) {
    const k = keyed([[0, { ln: 0.12, fy: 5, fz: -10, fp: 0.9, py: -0.6 }], [0.35, { ln: -0.1, fy: 3, fz: -12, fp: 1.0, py: -1.2 }], [0.55, { ln: -0.5, fy: 8, fz: 16, fp: -0.7, py: 0.4 }], [0.75, { ln: -0.6, fy: 13, fz: 18, fp: -1.0, py: 1.4 }], [1, { ln: 0, fy: 1, fz: 2, fp: 0, py: 0 }]], u);
    return {
      pelvis: V(0, B.hipH - 0.6 + k.py, 0), lean: k.ln, roll: -0.1, yaw: -0.25, twist: 0.35, head: { down: 0.2 },
      footL: FL(3.8, B.ankle + (u > 0.5 && u < 0.9 ? 1.2 : 0), -0.5, 0, 0.3), footR: FL(-3.4, B.ankle + k.fy, k.fz, k.fp, -0.25),
      armL: { pitch: 0.2, roll: 1.9, elbow: 0.2 }, armR: { pitch: -0.5, roll: 1.4, elbow: 0.3 },
    };
  }
  /** Outside-foot pass: the kicking foot turns in and the leg whips across the body, a short flick with little follow-through. */
  function outsidePose(u) {
    const k = keyed([[0, { ln: 0.08, fx: -3.4, fy: 1, fz: -3, fw: -0.3 }], [0.4, { ln: 0.14, fx: -2.6, fy: 1.6, fz: -5, fw: -0.8 }], [0.62, { ln: 0.05, fx: 1.2, fy: 1.2, fz: 6, fw: -1.25 }], [0.8, { ln: -0.02, fx: 2.4, fy: 2.2, fz: 8, fw: -1.4 }], [1, { ln: 0.04, fx: -3.4, fy: 0.4, fz: 0, fw: -0.3 }]], u);
    return {
      pelvis: V(0, B.hipH - 0.7, 0), lean: k.ln, roll: 0.08, yaw: -0.1, twist: 0.1, head: { down: 0.55 },
      footL: FL(3.8, B.ankle, 0.2, 0, 0.3), footR: FL(k.fx, B.ankle + k.fy, k.fz, 0.1, k.fw),
      armL: { pitch: 0.3, roll: 1.2, elbow: 0.4 }, armR: { pitch: -0.2, roll: 1.4, elbow: 0.4 },
    };
  }
  /** Curled free kick: arms out, a long angled run-up (the first part is the approach), plant the foot beside the ball and wrap the inside of the boot round it. */
  function fkPose(u) {
    const k = keyed([[0, { ln: 0.0, fx: -3.4, fy: 0, fz: 0, fw: -0.2, ar: 1.5 }], [0.3, { ln: 0.2, fx: -3.4, fy: 3, fz: -4, fw: -0.2, ar: 1.2 }], [0.55, { ln: 0.12, fx: -3.0, fy: 6, fz: -9, fw: -0.3, ar: 1.0 }], [0.72, { ln: -0.12, fx: 1.8, fy: 5, fz: 12, fw: -0.9, ar: 1.6 }], [0.88, { ln: -0.28, fx: 3.0, fy: 9, fz: 14, fw: -1.0, ar: 1.7 }], [1, { ln: 0.04, fx: -3.4, fy: 0.4, fz: 0, fw: -0.2, ar: 0.6 }]], u);
    const hop = u > 0.6 && u < 0.95 ? 1.8 * Math.sin((u - 0.6) / 0.35 * Math.PI) : 0;
    return {
      pelvis: V(0, B.hipH - 0.6 + hop * 0.3, 0), lean: k.ln, roll: 0.06, yaw: -0.2, twist: 0.3, head: { down: 0.5 },
      footL: FL(3.8, B.ankle + hop, 0.8, hop * 0.2, 0.3), footR: FL(k.fx, B.ankle + k.fy, k.fz, 0.2, k.fw),
      armL: { pitch: 0.2, roll: k.ar + 0.3, elbow: 0.25 }, armR: { pitch: -0.2, roll: k.ar, elbow: 0.3 },
    };
  }

  // v318: toe-poke tackle and a rare heel flick ---------------------------------------------------------------------------
  /** Poke tackle: a quick step in and a stabbed toe at the ball, upright, no lunge. */
  function pokePose(u) {
    const k = keyed([[0, { ln: 0.1, fy: 1, fz: -2, fp: 0.2 }], [0.3, { ln: 0.22, fy: 2.4, fz: 6, fp: 0.1 }], [0.5, { ln: 0.3, fy: 1.2, fz: 13, fp: -0.5 }], [0.75, { ln: 0.18, fy: 1.6, fz: 5, fp: 0 }], [1, { ln: 0.08, fy: 0.4, fz: -1, fp: 0 }]], u);
    return {
      pelvis: V(0, B.hipH - 1.2, 0.8), lean: k.ln, roll: 0.06, yaw: -0.2, twist: 0.2, head: { down: 0.6 },
      footL: FL(3.8, B.ankle, -1, 0.1, 0.3), footR: FL(-3.4, B.ankle + k.fy, k.fz, k.fp, -0.2),
      armL: { pitch: 0.6, roll: 1.2, elbow: 0.6 }, armR: { pitch: 0.4, roll: 1.4, elbow: 0.6 },
    };
  }
  /** Heel flick: the ball is pushed back with the heel of the kicking foot while the body leans forward. */
  function heelPose(u) {
    const k = keyed([[0, { ln: 0.1, fy: 0.5, fz: 2 }], [0.35, { ln: 0.2, fy: 3.5, fz: 4 }], [0.55, { ln: 0.3, fy: 6, fz: -10 }], [0.8, { ln: 0.2, fy: 2, fz: -2 }], [1, { ln: 0.06, fy: 0.4, fz: 0 }]], u);
    return {
      pelvis: V(0, B.hipH - 0.8, 0), lean: k.ln, roll: 0.05, yaw: 0, twist: 0, head: { down: 0.6 },
      footL: FL(3.8, B.ankle, 1.5, 0, 0.2), footR: FL(-3.4, B.ankle + k.fy, k.fz, 0.9, -0.1),
      armL: { pitch: 0.4, roll: 1.3, elbow: 0.5 }, armR: { pitch: 0.2, roll: 1.2, elbow: 0.5 },
    };
  }

  // v319 (JODIO, FC27 new gameplay features video): four more goal celebrations and an arguing-with-the-referee pose ---------
  /** Aeroplane: arms straight out, tilting side to side. */
  function celebPlane(t) {
    const w = Math.sin(TAU * t);
    return {
      pelvis: V(0, B.hipH - 0.7, 0), lean: 0.1, roll: 0.22 * w, yaw: 0, twist: 0, head: { down: -0.1 },
      footL: FL(4.2, B.ankle, 0.5, 0, 0.3), footR: FL(-4.2, B.ankle, -0.5, 0, -0.3),
      armL: { pitch: 0.05, roll: 1.55 + 0.25 * w, elbow: 0.05 }, armR: { pitch: 0.05, roll: 1.55 - 0.25 * w, elbow: 0.05 },
    };
  }
  /** Shush: one finger to the lips, the other arm folded, a slow nod. */
  function celebShush(t) {
    const n = Math.sin(TAU * t) * 0.12;
    return {
      pelvis: V(0, B.hipH - 0.5, 0), lean: -0.04, roll: 0, yaw: 0, twist: 0, head: { down: 0.12 + n },
      footL: FL(4.2, B.ankle, 0.3, 0, 0.3), footR: FL(-4.2, B.ankle, -0.3, 0, -0.3),
      armL: { pitch: 0.2, roll: 0.5, elbow: 1.6, cross: 0.2 }, armR: { pitch: 0.6, roll: 0.3, elbow: 1.8, cross: 0.85 },
    };
  }
  /** Cradle: both arms folded in front and rocked like a baby. */
  function celebCradle(t) {
    const r = Math.sin(TAU * t);
    return {
      pelvis: V(0.5 * r, B.hipH - 0.9, 0), lean: 0.05, roll: 0.1 * r, yaw: 0, twist: 0.2 * r, head: { down: 0.4 },
      footL: FL(4.2, B.ankle, 0.3, 0, 0.3), footR: FL(-4.2, B.ankle, -0.3, 0, -0.3),
      armL: { pitch: 0.7 + 0.1 * r, roll: 0.4, elbow: 1.5, cross: 0.7 }, armR: { pitch: 0.7 - 0.1 * r, roll: 0.4, elbow: 1.5, cross: 0.7 },
    };
  }
  /** Flex: both arms up and bent, chest out, little bounces. */
  function celebFlex(t) {
    const j = Math.max(0, Math.sin(TAU * t * 2)) * 0.9;
    return {
      pelvis: V(0, B.hipH - 1.0 + j, 0), lean: -0.12, roll: 0, yaw: 0, twist: 0, head: { down: -0.2 },
      footL: FL(4.8, B.ankle + j * 0.4, 0.3, 0, 0.3), footR: FL(-4.8, B.ankle + j * 0.4, -0.3, 0, -0.3),
      armL: { pitch: 0.1, roll: 1.5, elbow: 1.9 }, armR: { pitch: 0.1, roll: 1.5, elbow: 1.9 },
    };
  }
  /** Arguing with the referee: arms spread, palms up, shaking the head, small steps. Loops. */
  function arguePose(t) {
    const w = Math.sin(TAU * t * 2), a = Math.sin(TAU * t);
    return {
      pelvis: V(0, B.hipH - 0.6, 0.4), lean: 0.1, roll: 0.04 * w, yaw: 0.1 * a, twist: 0.12 * a, head: { down: 0.1 + 0.18 * w },
      footL: FL(4.4, B.ankle, 0.8 + 0.5 * a, 0, 0.3), footR: FL(-4.4, B.ankle, -0.8 - 0.5 * a, 0, -0.3),
      armL: { pitch: 0.5 + 0.2 * w, roll: 1.0, elbow: 1.1 }, armR: { pitch: 0.5 - 0.2 * w, roll: 1.0, elbow: 1.1 },
    };
  }
  /** Shielding: side-on, knees bent, wide base, the near arm out to keep the defender off while the far foot keeps the ball. Loops. */
  function shieldPose(t) {
    const w = Math.sin(TAU * t), d = Math.max(0, Math.sin(TAU * t * 2));
    return {
      pelvis: V(0.3 * w, B.hipH - 1.6, 0), lean: -0.12, roll: 0.18 + 0.05 * w, yaw: 0.55, twist: -0.2, head: { down: 0.45 },
      footL: FL(5.2, B.ankle, -1.5, 0, 0.5), footR: FL(-4.6, B.ankle + 1.2 * d, 2 + 1.5 * d, 0.2, -0.4),
      armL: { pitch: -0.15, roll: 1.75, elbow: 0.25 }, armR: { pitch: 0.25, roll: 0.9, elbow: 0.6 },
    };
  }
  /** Bodying / jockeying into a carrier: shoulder dropped in, arm across, short shuffling steps. Loops. */
  function jostlePose(t) {
    const w = Math.sin(TAU * t), st = Math.max(0, Math.sin(TAU * t));
    return {
      pelvis: V(0, B.hipH - 1.2, 0.4), lean: 0.3, roll: -0.28 + 0.06 * w, yaw: -0.35, twist: 0.25, head: { down: 0.15 },
      footL: FL(4.6, B.ankle + 1.4 * st, 1 + w, 0, 0.3), footR: FL(-4.4, B.ankle + 1.4 * Math.max(0, -w), -1 - w, 0, -0.3),
      armL: { pitch: 0.7, roll: 0.8, elbow: 1.0 }, armR: { pitch: 0.9, roll: 1.35, elbow: 0.5 },
    };
  }
  // goal celebrations ---------------------------------------------------------
  /** Cross-legged meditation (the calm after the goal). */
  function celebMed(t) {
    const br = Math.sin(TAU * t);
    return {
      pelvis: V(0, 3.6 + 0.12 * br, 0), lean: 0.08, roll: 0, yaw: 0, twist: 0, head: { down: 0.15 },
      footL: FL(-2.2, 1.9, 6.0, 0, -0.5), footR: FL(2.2, 2.6, 6.8, 0, 0.5),
      armL: { pitch: 0.5, roll: 0.55, elbow: 1.2 }, armR: { pitch: 0.5, roll: 0.55, elbow: 1.2 },
    };
  }
  /** SIUUU: crouch, leap with a half turn, land with legs wide, chest out and arms low. */
  function celebSiu(u) {
    const crouch = u < 0.18 ? ease(u / 0.18) : 0, air = u > 0.18 && u < 0.62 ? Math.sin(Math.PI * (u - 0.18) / 0.44) : 0, land = u >= 0.62 ? 1 : 0;
    const spin = u < 0.18 ? 0 : u < 0.62 ? Math.PI * ease((u - 0.18) / 0.44) : Math.PI;
    const j = air * 6.5;
    return {
      pelvis: V(0, B.hipH - 3.2 * crouch + j - (land ? 2.4 : 0), 0), lean: land ? -0.12 : 0.2 * crouch - 0.1 * air, roll: 0, yaw: 0, twist: 0, head: { down: land ? -0.45 : 0.1 },
      spin,
      footL: FL(land ? 7.4 : 3.6, B.ankle + j * 0.6, 0, j * 0.12, 0.3), footR: FL(land ? -7.4 : -3.6, B.ankle + j * 0.9, -0.5, j * 0.14, -0.3),
      armL: land ? { pitch: 0.1, roll: 0.5, elbow: 0.15 } : { pitch: 0.3, roll: 0.8 + 1.2 * air, elbow: 0.3 },
      armR: land ? { pitch: 0.1, roll: 0.5, elbow: 0.15 } : { pitch: 0.3, roll: 0.8 + 1.2 * air, elbow: 0.3 },
    };
  }
  /** Pointing to the sky with one arm, head up. */
  function celebSky(t) {
    const br = Math.sin(TAU * t);
    return {
      pelvis: V(0, B.hipH - 0.3 + 0.2 * br, 0), lean: -0.08, roll: 0, yaw: 0, twist: 0.1, head: { down: -0.7 },
      footL: FL(3.8, B.ankle, 0.6, 0, 0.25), footR: FL(-3.8, B.ankle, -0.4, 0, -0.25),
      armL: { pitch: 0.1, roll: 0.3, elbow: 0.2 }, armR: { pitch: 0.3, roll: 2.85 + 0.05 * br, elbow: 0.05 },
    };
  }
  /** On the knees, arms wide, face to the sky. */
  function celebKneel(t) {
    const br = Math.sin(TAU * t);
    return {
      pelvis: V(0, 11.2 + 0.2 * br, -1), lean: -0.18, roll: 0, yaw: 0, twist: 0, head: { down: -0.55 },
      footL: FL(3.4, B.ankle, 8.8, 0, 0.1), footR: FL(-3.6, B.ankle + 2.6, -8.5, 1.2, -0.1),
      armL: { pitch: 0.05, roll: 1.65, elbow: 0.1 }, armR: { pitch: 0.05, roll: 1.65, elbow: 0.1 },
    };
  }
  /** Knee slide: sliding on one knee, chest back, arms spread. */
  function celebSlide(u) {
    const down = ease(clamp(u / 0.25, 0, 1)), up = ease(clamp((u - 0.8) / 0.2, 0, 1)), d = down * (1 - up);
    return {
      pelvis: V(0, B.hipH - 9 * d, -2 * d), lean: 0.3 - 0.6 * d, roll: 0, yaw: 0, twist: 0, head: { down: -0.4 * d },
      footL: FL(3.6, B.ankle, 4 + 5 * d, 0, 0.2), footR: FL(-3.4, B.ankle + 2.4 * d, -4 - 4.5 * d, 1.1 * d, -0.1),
      armL: { pitch: 0.1, roll: 0.4 + 1.3 * d, elbow: 0.2 }, armR: { pitch: 0.1, roll: 0.4 + 1.3 * d, elbow: 0.2 },
    };
  }
  /** Dance: hips swinging side to side, arms alternating up and out, feet stepping. */
  function celebDance(t) {
    const s = Math.sin(TAU * 2 * t), c = Math.cos(TAU * 2 * t), b = Math.abs(Math.sin(TAU * 2 * t));
    return {
      pelvis: V(1.8 * s, B.hipH - 1.6 + 0.8 * b, 0), lean: 0.05, roll: 0.14 * s, yaw: 0.5 * s, twist: -0.35 * s, head: { down: 0.1 },
      footL: FL(3.8 + (s > 0 ? 1.5 : 0), B.ankle + (s > 0.6 ? 1.2 : 0), 0.4, 0, 0.3), footR: FL(-3.8 - (s < 0 ? 1.5 : 0), B.ankle + (s < -0.6 ? 1.2 : 0), -0.4, 0, -0.3),
      armL: { pitch: 0.4 + 0.3 * c, roll: 1.2 + 1.0 * Math.max(0, s), elbow: 0.8 }, armR: { pitch: 0.4 - 0.3 * c, roll: 1.2 + 1.0 * Math.max(0, -s), elbow: 0.8 },
    };
  }
  /** Arms spread wide, chest out, bouncing (the Bellingham). */
  function celebWide(t) {
    const j = Math.max(0, Math.sin(TAU * t)) * 1.6;
    return {
      pelvis: V(0, B.hipH - 0.8 + j, 0), lean: -0.1, roll: 0, yaw: 0, twist: 0, head: { down: -0.3 },
      footL: FL(4.6, B.ankle + j * 0.6, 0.3, 0, 0.3), footR: FL(-4.6, B.ankle + j * 0.6, -0.3, 0, -0.3),
      armL: { pitch: 0.05, roll: 1.55, elbow: 0.05 }, armR: { pitch: 0.05, roll: 1.55, elbow: 0.05 },
    };
  }
  /** Bow: a deep bow from the waist, arms trailing, then back up. */
  function celebBow(u) {
    const b = Math.sin(Math.PI * clamp(u, 0, 1));
    return {
      pelvis: V(0, B.hipH - 0.6 - 1.2 * b, -1.5 * b), lean: 0.9 * b, roll: 0, yaw: 0, twist: 0, head: { down: 0.4 * b },
      footL: FL(3.6, B.ankle, 0.5, 0, 0.2), footR: FL(-3.6, B.ankle, -0.5, 0, -0.2),
      armL: { pitch: -0.3 - 0.7 * b, roll: 0.5 + 0.5 * b, elbow: 0.2 }, armR: { pitch: 0.5 + 0.5 * b, roll: 0.5, elbow: 1.0 },
    };
  }


  // ---------------------------------------------------------------------------
  // dribbling skill moves (the ball sits about 6-7 units in front of the player). *_m variants are the mirror image.
  // ---------------------------------------------------------------------------
  /** Ball roll: the sole sits on top of the ball and drags it across the body while the hips and shoulders follow. */
  function rollPose(u) {
    const k = keyed([[0, { x: -3.4, y: 0.6, z: 3 }], [0.22, { x: -3.0, y: 4.4, z: 6.8 }], [0.6, { x: 4.4, y: 4.0, z: 6.4 }], [0.82, { x: 3.0, y: 1.2, z: 4 }], [1, { x: -3.4, y: 0.4, z: 1 }]], u);
    const drag = clamp((u - 0.22) / 0.38, 0, 1);
    return {
      pelvis: V(1.8 * ease(drag), B.hipH - 1.6, 0), lean: 0.2, roll: 0.1 * ease(drag), yaw: 0.45 * ease(drag), twist: -0.3 * ease(drag), head: { down: 0.85 },
      footL: FL(3.8 + 1.2 * ease(drag), B.ankle, -0.5, 0, 0.25), footR: FL(k.x, B.ankle + k.y, k.z, 0.6, -0.3 * ease(drag)),
      armL: { pitch: 0.3, roll: 0.9, elbow: 0.7 }, armR: { pitch: -0.2, roll: 1.1 + 0.3 * drag, elbow: 0.6 },
    };
  }
  /** Stepover: the foot loops around the front of the ball without touching it, the shoulder dips and the hips lean that way. */
  function stepPose(u) {
    const th = clamp((u - 0.08) / 0.5, 0, 1) * Math.PI;                      // 0 = inside of the ball, PI = outside
    const loop = th > 0 && th < Math.PI ? 1 : 0, dip = Math.sin(Math.PI * clamp(u / 0.7, 0, 1));
    const back = ease(clamp((u - 0.62) / 0.3, 0, 1));
    return {
      pelvis: V(2.4 * dip - 4.0 * back * 0.5, B.hipH - 2.0 - 0.8 * dip, 0), lean: 0.22 + 0.15 * back, roll: 0.2 * dip - 0.22 * back, yaw: -0.2 * dip + 0.3 * back, twist: 0.3 * dip - 0.3 * back, head: { down: 0.55 },
      footL: FL(4.4 - 2.2 * back, B.ankle, -0.6 + 4 * back, 0, 0.3), footR: FL(-3.4 + 7.8 * Math.sin(th / 2) * loop + 0 * back, B.ankle + 4.8 * Math.sin(th) * loop, 5.6 + 3.2 * Math.cos(th) * loop, 0.5 * Math.sin(th), -0.5 * Math.sin(th)),
      armL: { pitch: 0.4, roll: 1.0 + 0.5 * dip, elbow: 0.6 }, armR: { pitch: -0.3, roll: 1.2 - 0.6 * dip, elbow: 0.6 },
    };
  }
  /** Body feint: the whole body dips to one side with the planted foot loaded, then flips to the other side and bursts off. */
  function feintPose(u) {
    const a = ease(clamp(u / 0.45, 0, 1)), b = ease(clamp((u - 0.45) / 0.4, 0, 1)), c = ease(clamp((u - 0.8) / 0.2, 0, 1));
    const side = a * (1 - b) - 0.8 * b * (1 - c);
    return {
      pelvis: V(3.0 * side, B.hipH - 2.6 * a * (1 - b) - 1.4 * b, 0), lean: 0.12 + 0.3 * b, roll: 0.3 * side, yaw: 0.3 * side, twist: -0.45 * side, head: { down: 0.35 - 0.25 * side },
      footL: FL(4.2 + 2.6 * a * (1 - b), B.ankle, 0.8 * a - 3 * b, 0, 0.35), footR: FL(-3.4 - 1.8 * b, B.ankle + 1.2 * b, 1.0 + 6 * b * (1 - c), 0.2, -0.2),
      armL: { pitch: 0.3 + 0.6 * a * (1 - b), roll: 0.9 + 0.8 * a * (1 - b), elbow: 0.8 }, armR: { pitch: 0.3, roll: 0.9 + 0.9 * b * (1 - c), elbow: 0.8 },
    };
  }
  /** Knock-and-run: a big touch with the laces, arms already driving into the sprint. */
  function knockPose(u) {
    const k = keyed([[0, { z: -5, y: 3.5 }], [0.3, { z: 12.5, y: 3.0 }], [0.55, { z: 5, y: 2.5 }], [1, { z: -3, y: 4.5 }]], u);
    return {
      pelvis: V(0, B.hipH - 2.4, 0), lean: 0.42, roll: 0, yaw: -0.15, twist: 0.2, head: { down: 0.55 },
      footL: FL(3.6, B.ankle, -3.0 + 3 * u, 0.3, 0.1), footR: FL(-3.2, B.ankle + k.y, k.z, 0.55, -0.1),
      armL: { pitch: 1.0, roll: 0.5, elbow: 1.3 }, armR: { pitch: -0.9, roll: 0.5, elbow: 1.3 },
    };
  }
  /** Mirror a pose left to right (for the move done off the other foot). */
  function mirrorPose(P) {
    const m = Object.assign({}, P), mf = f => ({ x: -f.x, y: f.y, z: f.z, pitch: f.pitch, yaw: -f.yaw, turn: -(f.turn || 0) });
    m.pelvis = V(-P.pelvis.x, P.pelvis.y, P.pelvis.z); m.roll = -(P.roll || 0); m.yaw = -(P.yaw || 0); m.twist = -(P.twist || 0);
    m.footL = mf(P.footR); m.footR = mf(P.footL); m.armL = Object.assign({}, P.armR); m.armR = Object.assign({}, P.armL);
    return m;
  }


  // ---------------------------------------------------------------------------
  // v16: the keeper's dive. Drawn in profile (the sprite is turned side-on by the engine): set, launch, fly with the arms
  // reaching ahead of the body and the legs trailing, land on the chest and hip, lie, get up. `hi` is the high-ball version
  // (steeper body, hands stretched up over the head).
  // ---------------------------------------------------------------------------
  const DV_SET = { pelvis: V(0, B.hipH - 3.6, 0), lean: 0.3, roll: 0, yaw: 0, twist: 0, head: { down: -0.3 },
    footL: FL(4.4, B.ankle, 1.6, 0, 0.2), footR: FL(-4.4, B.ankle, -1.2, 0, -0.2), armL: { pitch: 0.95, roll: 0.35, elbow: 0.5 }, armR: { pitch: 0.95, roll: 0.35, elbow: 0.5 } };
  const DV_PUSH = { pelvis: V(0, B.hipH - 1.2, 0), lean: 0.7, roll: 0, yaw: 0, twist: 0, head: { down: -0.4 },
    footL: FL(3.2, B.ankle, -4.5, 0.3, 0.1), footR: FL(-3.2, B.ankle + 1.5, -7, 0.5, -0.1), armL: { pitch: 1.5, roll: 0.25, elbow: 0.2 }, armR: { pitch: 1.5, roll: 0.25, elbow: 0.2 } };
  const DV_AIR_LO = { pelvis: V(0, 10.8, 0), lean: 1.38, roll: 0, yaw: 0, twist: 0, head: { down: -0.35 },
    footL: FL(2.6, 10.2, -13, -0.25, 0.1), footR: FL(-2.6, 11.2, -15, -0.25, -0.1), armL: { pitch: 1.5, roll: 0.16, elbow: 0.04 }, armR: { pitch: 1.5, roll: 0.16, elbow: 0.04 } };
  const DV_AIR_HI = { pelvis: V(0, 12.6, 0), lean: 0.78, roll: 0, yaw: 0, twist: 0, head: { down: -0.55 },
    footL: FL(2.8, 6.8, -9.5, -0.5, 0.1), footR: FL(-2.8, 8.4, -11, -0.4, -0.1), armL: { pitch: 2.65, roll: 0.22, elbow: 0.05 }, armR: { pitch: 2.65, roll: 0.22, elbow: 0.05 } };
  const DV_LAND = { pelvis: V(0, 5.2, 0), lean: 1.52, roll: 0.1, yaw: 0, twist: 0.1, head: { down: -0.3 },
    footL: FL(3, 4.4, -14, -0.2, 0.1), footR: FL(-2.6, 4.2, -15, -0.2, -0.1), armL: { pitch: 1.35, roll: 0.2, elbow: 0.3 }, armR: { pitch: 1.2, roll: 0.3, elbow: 0.5 } };
  const DV_LIE = { pelvis: V(0, 4.4, 0), lean: 1.56, roll: 0.14, yaw: 0, twist: 0.14, head: { down: -0.2 },
    footL: FL(3.4, 4.0, -14, -0.1, 0.2), footR: FL(-3, 4.0, -15, -0.1, -0.2), armL: { pitch: 1.0, roll: 0.45, elbow: 0.7 }, armR: { pitch: 1.1, roll: 0.3, elbow: 0.8 } };
  function divePose(u, hi) {
    const AIR = hi ? DV_AIR_HI : DV_AIR_LO;
    if (u < 0.1) return blendPose(DV_SET, DV_PUSH, ease(u / 0.1) * 0.6);
    if (u < 0.26) return blendPose(blendPose(DV_SET, DV_PUSH, 0.6), AIR, ease((u - 0.1) / 0.16));
    if (u < 0.45) return AIR;
    if (u < 0.55) return blendPose(AIR, DV_LAND, ease((u - 0.45) / 0.1));
    if (u < 0.78) return blendPose(DV_LAND, DV_LIE, ease((u - 0.55) / 0.23));
    return blendPose(DV_LIE, DV_SET, ease((u - 0.78) / 0.22));
  }

  /** Frames per animation (cache granularity). Kicks don't loop. */
  const FRAMES = { roll: 10, roll_m: 10, step: 12, step_m: 12, feint: 10, feint_m: 10, knock: 8, header: 20, volley: 20, trap: 20, touch: 20, chest: 20, thigh: 20, chip: 20, shield: 8, jostle: 8, celeb_plane: 10, celeb_shush: 8, celeb_cradle: 10, celeb_flex: 8, argue: 10, poke: 20, poke_m: 20, tackle_m: 20, volley_m: 20, heel: 20, clear: 20, clear_m: 20, outside: 20, outside_m: 20, fk: 20, pass_m: 24, shot_m: 24, chip_m: 20, celeb_med: 6, celeb_siu: 14, celeb_sky: 6, celeb_kneel: 6, celeb_slide: 10, celeb_dance: 10, celeb_wide: 8, celeb_bow: 10, idle: 4, idle_cb: 4, idle_fb: 4, idle_dm: 4, idle_cm: 4, idle_w: 4, idle_st: 4, gkready: 4, walk: 20, jog: 20, sprint: 20, dribble: 20, pass: 24, shot: 24, tackle: 20, slide: 10, stumble: 6, up: 6, cross: 1, save: 1, down: 1, dive_lo: 20, dive_hi: 20 };
  function poseFor(anim, t, gk, star) {
    switch (anim) {
      case 'walk': case 'jog': case 'sprint': case 'dribble': return gaitPose(anim, t, star);
      case 'roll': return rollPose(t); case 'roll_m': return mirrorPose(rollPose(t));
      case 'step': return stepPose(t); case 'step_m': return mirrorPose(stepPose(t));
      case 'feint': return feintPose(t); case 'feint_m': return mirrorPose(feintPose(t));
      case 'knock': return knockPose(t);
      case 'header': return headerPose(t);
      case 'volley': return volleyPose(t);
      case 'trap': return trapPose(t);
      case 'touch': return touchPose(t);
      case 'chest': return chestPose(t); case 'thigh': return thighPose(t); case 'chip': return chipPose(t);
      case 'clear': return clearPose(t); case 'clear_m': return mirrorPose(clearPose(t));
      case 'outside': return outsidePose(t); case 'outside_m': return mirrorPose(outsidePose(t));
      case 'fk': return fkPose(t);
      case 'pass_m': return mirrorPose(kickPose(t, false)); case 'shot_m': return mirrorPose(kickPose(t, true)); case 'chip_m': return mirrorPose(chipPose(t));
      case 'poke': return pokePose(t); case 'poke_m': return mirrorPose(pokePose(t)); case 'tackle_m': return mirrorPose(tacklePose(t)); case 'volley_m': return mirrorPose(volleyPose(t)); case 'heel': return heelPose(t);
      case 'celeb_plane': return celebPlane(t); case 'celeb_shush': return celebShush(t); case 'celeb_cradle': return celebCradle(t); case 'celeb_flex': return celebFlex(t); case 'argue': return arguePose(t);
      case 'shield': return shieldPose(t); case 'jostle': return jostlePose(t);
      case 'celeb_med': return celebMed(t);
      case 'celeb_siu': return celebSiu(t);
      case 'celeb_sky': return celebSky(t);
      case 'celeb_kneel': return celebKneel(t);
      case 'celeb_slide': return celebSlide(t);
      case 'celeb_dance': return celebDance(t);
      case 'celeb_wide': return celebWide(t);
      case 'celeb_bow': return celebBow(t);
      case 'pass': return kickPose(t, false);
      case 'shot': return kickPose(t, true);
      case 'tackle': return tacklePose(t);
      case 'slide': return slidePose(t);
      case 'stumble': return stumblePose(t);
      case 'up': return upPose(t);
      case 'cross': return crossPose();
      case 'save': return savePose();
      case 'dive_lo': return divePose(t, false);
      case 'dive_hi': return divePose(t, true);
      case 'gkready': return idlePose(t, true);
      case 'idle_cb': case 'idle_fb': case 'idle_dm': case 'idle_cm': case 'idle_w': case 'idle_st': return idlePose(t, anim.slice(5));
      default: return idlePose(t, gk);
    }
  }

  // ---------------------------------------------------------------------------
  // skeleton: joint positions from a pose (legs by two-bone IK)
  // ---------------------------------------------------------------------------
  function ik(hip, ankle, l1, l2, turn) {
    let d = vsub(ankle, hip), L = vlen(d);
    const max = l1 + l2 - 0.05;
    if (L > max) { ankle = vadd(hip, vmul(d, max / L)); d = vsub(ankle, hip); L = max; }
    const dir = vmul(d, 1 / L);
    const a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const bend = vnorm(vcross(dir, turn ? rotY(V(1, 0, 0), turn) : V(1, 0, 0)));       // knees always bend forward / up, or out to the side when the leg is turned out (v421)
    return { knee: vadd(vadd(hip, vmul(dir, a)), vmul(bend, h)), ankle };
  }
  function skeleton(P) {
    const S = {}, pel = P.pelvis, roll = P.roll || 0;
    S.pelvis = pel; S.pelvisYaw = P.yaw;
    S.hipL = vadd(pel, rotY(V(B.hipW, -roll * B.hipW * 0.6, 0), P.yaw)); S.hipR = vadd(pel, rotY(V(-B.hipW, roll * B.hipW * 0.6, 0), P.yaw));
    [['L', P.footL, S.hipL], ['R', P.footR, S.hipR]].forEach(([sd, f, hip]) => {
      const r = ik(hip, V(f.x, f.y, f.z), B.thigh, B.shin, f.turn || 0); S['turn' + sd] = f.turn || 0; S['fyaw' + sd] = f.yaw || 0;
      S['knee' + sd] = r.knee; S['ankle' + sd] = r.ankle;
      const fd = V(Math.sin(f.yaw) * Math.cos(f.pitch), -Math.sin(f.pitch), Math.cos(f.yaw) * Math.cos(f.pitch));
      S['heel' + sd] = vadd(r.ankle, vmul(fd, -1.0)); S['toe' + sd] = vadd(r.ankle, vmul(fd, 4.4));
    });
    const up = vnorm(V(Math.sin(roll), Math.cos(P.lean), Math.sin(P.lean)));
    S.up = up; S.torsoYaw = P.twist;
    S.upL = up; S.waist = null;
    if (TR) { const l2 = P.lean * 0.42, r2 = roll * 0.4; S.upL = vnorm(V(Math.sin(r2), Math.cos(l2), Math.sin(l2))); S.waist = vadd(pel, vmul(S.upL, WAIST)); S.neck = vadd(S.waist, vmul(up, B.torso - WAIST)); }   // v416 (R15): the belly goes with the hips, the chest bends over it
    else S.neck = vadd(pel, vmul(up, B.torso));
    const shc = vadd(S.neck, vmul(up, -2.2));
    const across = rotY(V(1, 0, 0), S.torsoYaw);
    const shOff = sg => vadd(vmul(across, sg * B.shW), V(0, sg * roll * B.shW * 0.4, 0));
    S.shL = vadd(shc, shOff(1)); S.shR = vadd(shc, shOff(-1));
    const armYaw = S.torsoYaw;                     // arms and shoulders share the same frame in profile
    [['L', P.armL, S.shL, 1], ['R', P.armR, S.shR, -1]].forEach(([sd, a, sh, sg]) => {
      const du = rotY(V(sg * Math.sin(a.roll), -Math.cos(a.roll) * Math.cos(a.pitch), Math.cos(a.roll) * Math.sin(a.pitch)), armYaw);
      const p2 = a.pitch + a.elbow;
      let df = V(sg * Math.sin(a.roll), -Math.cos(a.roll) * Math.cos(p2), Math.cos(a.roll) * Math.sin(p2));
      if (a.cross) df = vnorm(vadd(df, V(-sg * a.cross * 1.4, 0, 0)));
      df = rotY(df, armYaw);
      S['elbow' + sd] = vadd(sh, vmul(du, B.upper)); S['hand' + sd] = vadd(S['elbow' + sd], vmul(df, B.fore));
      { const p3 = p2 + (a.wrist != null ? a.wrist : 0.22); let h3 = V(sg * Math.sin(a.roll) * 0.8, -Math.cos(a.roll) * Math.cos(p3), Math.cos(a.roll) * Math.sin(p3)); if (a.cross) h3 = vnorm(vadd(h3, V(-sg * a.cross * 1.4, 0, 0))); S['hdir' + sd] = rotY(h3, armYaw); }
    });
    const hd = P.head.down || 0, hu = vnorm(vadd(up, V(0, 1, 0)));     // the head stays more upright than the spine
    S.headC = vadd(vadd(S.neck, vmul(hu, B.neck + B.headR * 0.95 - Math.abs(hd) * 0.4)), V(0, 0, Math.sin(P.lean) * 1.2 + hd * 1.1));
    S.headPitch = hd * 0.5; S.headYaw = S.torsoYaw * 0.5;
    return S;
  }

  // ---------------------------------------------------------------------------
  // rasteriser: depth-buffered, toon-lit 3D volumes straight into pixels, at any scale
  // ---------------------------------------------------------------------------
  const WAIST = 5.6;
  const LIGHT = vnorm(V(-0.6, 0.62, 0.5));
  const RGB = {};
  const rgb = hex => RGB[hex] || (RGB[hex] = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]);
  /** Four light bands: core shadow, shade, lit, highlight. */
  let smoothL = false, flatL = false;
  let TR = null, trYaw = 0, trPitch = 0, trPose = null;   // v413: when set, the solids go to js/figgl.js (GPU) instead of being painted here
  function band(n) { const d = vdot(n, LIGHT); if (flatL) return d > 0.3 ? 1.02 : 0.9; if (smoothL) return 0.8 + 0.38 * clamp((d + 0.25) / 1.15, 0, 1); return d > 0.62 ? 1.16 : d > 0.22 ? 1.0 : d > -0.2 ? 0.8 : 0.63; }
  const ID = { body: 1, shorts: 2, legL: 3, legR: 4, armL: 5, armR: 6, head: 7, hair: 8 };

  function newRaster(s) {
    const W = Math.max(10, Math.round(BASE * s)), H = W, N = W * H;
    return { W, H, s, ox: W / 2, oy: Math.round(H * FEET), col: new Uint8ClampedArray(N * 4), z: new Float32Array(N).fill(-1e9), id: new Uint8Array(N) };
  }
  function plot(R, i, z, hex, light, id) {
    if (z <= R.z[i]) return;
    R.z[i] = z; R.id[i] = id;
    const c = rgb(hex), o = i * 4;
    for (let k = 0; k < 3; k++) R.col[o + k] = light >= 1 ? c[k] + (255 - c[k]) * (light - 1) * 0.9 : c[k] * light;
    R.col[o + 3] = 255;
  }
  /** Tapered capsule from a to b (view space, units). colorAt(t along the bone, normal) → hex. */
  function capsule(R, a, b, ra, rb, colorAt, id) {
    if (TR) return TR.prim(1, { a, b, r1: ra, r2: rb, col: colorAt, id });
    const { W, H, s } = R;
    const ax = R.ox + a.x * s, ay = R.oy - a.y * s, bx = R.ox + b.x * s, by = R.oy - b.y * s, r = Math.max(ra, rb) * s;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - r)), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + r));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by) - r)), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by) + r));
    const dx = bx - ax, dy = by - ay, dd = dx * dx + dy * dy || 1e-6;
    for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
      const cx = px + 0.5, cy = py + 0.5;
      const t = clamp(((cx - ax) * dx + (cy - ay) * dy) / dd, 0, 1);
      const ru = mix(ra, rb, t), rr = ru * s, ex = cx - (ax + dx * t), ey = cy - (ay + dy * t), d2 = ex * ex + ey * ey;
      if (d2 > rr * rr) continue;
      const nz = Math.sqrt(1 - d2 / (rr * rr)), n = V(ex / rr, -ey / rr, nz);
      plot(R, py * W + px, mix(a.z, b.z, t) + nz * ru, colorAt(t, n), band(n), id);
    }
  }
  /** Ellipsoid (vertical radius ry, horizontal rx, units). colorAt(view normal) → hex or null to leave the pixel. */
  function ellipsoid(R, c, rx, ry, colorAt, id, tag) {
    if (TR) return TR.prim(0, { a: c, r1: rx, r2: ry, col: colorAt, id, yaw: trYaw, pitch: trPitch, head: tag === 'head' ? 1 : 0, shell: tag === 'shell' });
    const { W, H, s } = R, cx = R.ox + c.x * s, cy = R.oy - c.y * s, Rx = rx * s, Ry = ry * s;
    for (let py = Math.max(0, Math.floor(cy - Ry)); py <= Math.min(H - 1, Math.ceil(cy + Ry)); py++)
      for (let px = Math.max(0, Math.floor(cx - Rx)); px <= Math.min(W - 1, Math.ceil(cx + Rx)); px++) {
        const ex = (px + 0.5 - cx) / Rx, ey = -(py + 0.5 - cy) / Ry, d2 = ex * ex + ey * ey;
        if (d2 > 1) continue;
        const n = V(ex, ey, Math.sqrt(1 - d2)), hex = colorAt(n);
        if (hex) plot(R, py * W + px, c.z + n.z * rx, hex, band(n), id);
      }
  }
  /**
   * Elliptic cylinder (torso, shorts) between base and top, cross-section a (sideways) x b (front-back),
   * turned by yaw. colorAt(bx, bz, t) gets the body-space point on the surface so kit patterns wrap around.
   */
  function cylinder(R, base, top, yaw, aB, aT, b, colorAt, id, round) {
    const { W, H, s } = R;
    const ax = R.ox + base.x * s, ay = R.oy - base.y * s, tx = R.ox + top.x * s, ty = R.oy - top.y * s;
    const dx = tx - ax, dy = ty - ay, dd = dx * dx + dy * dy || 1e-6, dl = Math.sqrt(dd);
    const px_ = -dy / dl, py_ = dx / dl;                        // screen-space perpendicular (points screen-right for an upright axis)
    const c = Math.cos(yaw), sn = Math.sin(yaw), r = (Math.max(aB, aT) + 1) * s;
    const x0 = Math.max(0, Math.floor(Math.min(ax, tx) - r)), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, tx) + r));
    const y0 = Math.max(0, Math.floor(Math.min(ay, ty) - r)), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, ty) + r));
    for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
      const qx = px + 0.5 - ax, qy = py + 0.5 - ay;
      const t = (qx * dx + qy * dy) / dd;
      if (t < 0 || t > 1) continue;
      let a = mix(aB, aT, ease(Math.min(1, t * 1.6)));
      if (round && t > 0.84) a *= Math.sqrt(1 - Math.pow((t - 0.84) / 0.16, 2) * 0.55);   // rounded shoulders
      if (round === 2 && t < 0.3) a *= Math.sqrt(1 - Math.pow((0.3 - t) / 0.3, 2) * 0.62);   // v267: the round head is rounded at the chin too
      const sx = (qx * px_ + qy * py_) / s;
      const Rp = Math.sqrt(a * a * c * c + b * b * sn * sn);
      if (Math.abs(sx) > Rp) continue;
      const al = Math.atan2(b * sn, a * c), ac = Math.acos(clamp(sx / Rp, -1, 1));
      const Zof = ph => -a * Math.cos(ph) * sn + b * Math.sin(ph) * c;
      const ph = Zof(al + ac) > Zof(al - ac) ? al + ac : al - ac;
      const bx = a * Math.cos(ph), bz = b * Math.sin(ph);
      const nb = vnorm(V(Math.cos(ph) / a, 0, Math.sin(ph) / b));
      const n = vnorm(V(nb.x * c + nb.z * sn, round && t > 0.8 ? (t - 0.8) * 3 : (t < 0.06 ? -0.3 : 0), -nb.x * sn + nb.z * c));
      plot(R, py * W + px, mix(base.z, top.z, t) + Zof(ph), colorAt(bx, bz, t), band(n), id);
    }
  }

  /**
   * v265 (JODIO: Roblox R6 body): a straight box between base and top, half width a, half depth b, turned by yaw.
   * colorAt(bx, bz, t) gets the body-space point on the visible face (front or a side). bev rounds the ends a little.
   */
  function boxy(R, base, top, yaw, a, b, colorAt, id, bev) {
    if (TR) return TR.prim(2, { a: base, b: top, r1: a, r2: b, r3: bev || 0, yaw, col: colorAt, id });
    const { W, H, s } = R;
    const ax = R.ox + base.x * s, ay = R.oy - base.y * s, tx = R.ox + top.x * s, ty = R.oy - top.y * s;
    const dx = tx - ax, dy = ty - ay, dd = dx * dx + dy * dy || 1e-6, dl = Math.sqrt(dd), len = dl / s;
    const px_ = -dy / dl, py_ = dx / dl, c = Math.cos(yaw), sn = Math.sin(yaw), r = (a + b + 1) * s;
    const x0 = Math.max(0, Math.floor(Math.min(ax, tx) - r)), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, tx) + r));
    const y0 = Math.max(0, Math.floor(Math.min(ay, ty) - r)), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, ty) + r));
    // v272 (JODIO: "don't make the model blocky"): the cross-section is a rounded rectangle; its visible depth, surface point and normal are tabled once per lateral position
    const rr = Math.min(a, b) * 0.42, A = a - rr, Bz = b - rr, K = Math.max(1, s * 2), span = a + b + 1, N = Math.ceil(span * 2 * K) + 2;
    const lutD = new Float32Array(N).fill(-1e9), lutX = new Float32Array(N), lutZ = new Float32Array(N), lutNx = new Float32Array(N), lutNz = new Float32Array(N);
    const poly = [];
    [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([sx_, sz_, q]) => { for (let k = 0; k <= 6; k++) { const th = (q + k / 6) * Math.PI / 2; poly.push([sx_ * A + rr * Math.cos(th), sz_ * Bz + rr * Math.sin(th), Math.cos(th), Math.sin(th)]); } });
    for (let i = 0; i < poly.length; i++) {
      const p0 = poly[i], p1 = poly[(i + 1) % poly.length], l0 = p0[0] * c + p0[1] * sn, l1 = p1[0] * c + p1[1] * sn;
      const i0 = Math.floor((Math.min(l0, l1) + span) * K), i1 = Math.ceil((Math.max(l0, l1) + span) * K);
      for (let j = Math.max(0, i0); j <= Math.min(N - 1, i1); j++) {
        const lat = j / K - span, u = Math.abs(l1 - l0) < 1e-6 ? 0.5 : (lat - l0) / (l1 - l0);
        if (u < -0.001 || u > 1.001) continue;
        const x = p0[0] + (p1[0] - p0[0]) * u, z = p0[1] + (p1[1] - p0[1]) * u, d = -x * sn + z * c;
        if (d > lutD[j]) { lutD[j] = d; lutX[j] = x; lutZ[j] = z; lutNx[j] = p0[2] + (p1[2] - p0[2]) * u; lutNz[j] = p0[3] + (p1[3] - p0[3]) * u; }
      }
    }
    const sm = smoothL; smoothL = !flatL;
    for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
      const qx = px + 0.5 - ax, qy = py + 0.5 - ay, t = (qx * dx + qy * dy) / dd;
      if (t < 0 || t > 1) continue;
      const sx = (qx * px_ + qy * py_) / s, j = Math.round((sx + span) * K);
      if (j < 0 || j >= N || lutD[j] < -1e8) continue;
      let sh = 1;
      if (bev) { const e = Math.min(t, 1 - t) * len; if (e < bev) { const k = (bev - e) / bev; if (Math.abs(sx) / (a + 0.001) > Math.sqrt(1 - k * k * 0.6)) continue; sh = 1 - k * 0.12; } }
      const nx = lutNx[j], nz = lutNz[j], n = vnorm(V(nx * c + nz * sn, t > 0.94 ? 0.5 : (t < 0.06 ? -0.35 : 0), -nx * sn + nz * c));
      plot(R, py * W + px, mix(base.z, top.z, t) + lutD[j], colorAt(lutX[j], lutZ[j], t), band(n) * sh * (flatL ? 1 : 0.95 + 0.1 * t), id);
    }
    smoothL = sm;
  }

  /** v416, v457: a head, not a ball: a flatter crown and temples, cheekbones, then a jaw that is his own. Same formula as skull() in figgl.js. q = headShape(): w jaw width, p pointed, f face length, each -1..1. */
  const Q0 = { w: 0, p: 0, f: 0 };
  function skullAt(l, q) { q = q || Q0; const st = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, jaw = st(0.05, -0.95, l.y), f = st(-0.2, 0.8, l.z), cor = Math.exp(-Math.pow((l.y + 0.62) / 0.36, 2)), crown = Math.exp(-Math.pow((l.y - 0.62) / 0.3, 2));
    return V(l.x * (0.92 - (0.16 - 0.05 * q.w) * jaw + (0.085 + 0.07 * q.w) * cor - 0.1 * Math.max(0, q.p) * st(-0.35, -0.95, l.y) + 0.05 * crown + 0.045 * st(0.45, 0.0, Math.abs(l.y + 0.12)) * f - 0.035 * q.f), l.y * (l.y < 0 ? 1.11 + 0.07 * q.f + 0.02 * Math.max(0, q.p) : 1.01 + 0.03 * q.f), l.z * (l.z < 0 ? 1.03 - 0.3 * jaw : 0.95 - 0.08 * jaw) + (0.09 + 0.02 * q.w) * st(-0.45, -0.95, l.y) * f); }
  /** v457: the head of one player: jaw, face length and hairline (hf = how far up the forehead it starts, rt = how far it goes back at the temples, rd = rounded, pk = a small peak in the middle). */
  function headShape(name) {
    const c = RUT.SHAPE && RUT.SHAPE[name], r = rng(hashStr(name + '#skull')), j = (a, b) => a + (b - a) * r(), pick = s => s[Math.floor(r() * s.length)], H = c ? c[0] : pick('SSSDDRRHLL'), J = c ? c[1] : pick('ssspprnnw'), F = c ? c[2] : pick('LLOOOOR');
    const o = { w: { s: 0.75, r: 0.1, p: -0.35, n: -0.75, w: 1 }[J] + j(-0.15, 0.15), p: { s: -0.2, r: 0, p: 0.9, n: 0.45, w: -0.3 }[J], f: { L: 0.8, O: 0.05, R: -0.7 }[F] + j(-0.15, 0.15), hf: { S: 0.1, D: 0.12, R: 0.15, H: 0.21, L: 0.02 }[H] + j(-0.025, 0.025), rt: { S: 0.03, D: 0, R: 0.3, H: 0.14, L: 0 }[H] + j(0, 0.05), rd: { S: 0, D: 0.2, R: 0.02, H: 0.06, L: 0.1 }[H], pk: H === 'R' ? j(0.03, 0.08) : r() < 0.2 ? 0.05 : 0 };
    o.k = [Math.round(clamp(o.w * 7 + 8, 0, 15)), Math.round(clamp(o.p * 7 + 8, 0, 15)), Math.round(clamp(o.f * 7 + 8, 0, 15))]; o.w = (o.k[0] - 8) / 7; o.p = (o.k[1] - 8) / 7; o.f = (o.k[2] - 8) / 7; o.e = 1 + o.k[0] + 16 * o.k[1] + 256 * o.k[2]; return o;
  }
  /** Hair coverage: the scalp is hair above this height (local unit sphere), by how far round the head we are. */
  const HAIRLINE = { afro: [-0.55, -0.1, 0.34], bun: [-0.45, 0.05, 0.5], slick: [-0.45, 0.2, 0.5], mohawk: [-0.5, 0.2, 0.47], dreads: [-0.55, -0.05, 0.4], short: [-0.36, 0.2, 0.5], fade: [0.15, 0.35, 0.52], buzz: [-0.36, 0.2, 0.47], curly: [-0.55, -0.05, 0.34], curlfade: [0.12, 0.32, 0.42], long: [-1.1, -0.3, 0.44] };
  function hairline0(style, lz, lx) { const h = HAIRLINE[style], b = lz > 0 ? mix(h[1], h[2], lz) : mix(h[1], h[0], -lz); return lx === undefined ? b : b + 0.045 * Math.sin(lx * 12 + lz * 2) - (style === 'slick' || style === 'short' ? 0.07 * Math.exp(-lx * lx * 9) * Math.max(0, lz) : 0); }   // v268: a natural, uneven hairline with a little widow's peak
  const hsm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  /** The same line on one player's head. */
  function hairlineOf(q, style, lz, lx) { const b = hairline0(style, lz, lx); if (!q) return b; const f = Math.max(0, lz), ax = lx === undefined ? 0 : Math.abs(lx); return b + q.hf * f + (lx === undefined ? 0 : f * (q.rt * hsm(0.16, 0.46, ax) * (1 - 0.75 * hsm(0.62, 0.86, ax)) - q.rd * ax * ax - q.pk * Math.exp(-lx * lx * 40))); }
  /** Pixel digit lookup for numbers printed on the kit. u, v in units from the number box's top-left. */
  function digitAt(ds, u, v, cs) {
    const row = Math.floor(v / cs); if (row < 0 || row > 4) return false;
    for (let k = 0; k < ds.length; k++) {
      const lc = Math.floor((u - k * 4 * cs) / cs);
      if (lc >= 0 && lc < 3 && (DIGITS[ds[k]] || DIGITS[0])[row * 3 + lc] === '1') return true;
    }
    return false;
  }

  /** Render the whole figure for one pose, view yaw and scale. Returns the raster. */
  function renderFigure(L, anim, t, yaw, gk, scale) {
    const r6 = L.r6 !== false, Bsave = r6 ? Object.assign({}, B) : null;
    if (r6) Object.assign(B, R6B);
    flatL = !!L.flat;   // v276: card figures are flat 2D, two-tone cel shading
    try { return renderFigure0(L, anim, t, yaw, gk, scale, r6); } finally { flatL = false; if (Bsave) Object.assign(B, Bsave); }
  }
  /** Secondary joint motion; model geometry, materials and gameplay stay unchanged. */
  function motionPose(anim, t, gk, star) {
    const original = poseFor(anim, t, gk, star);
    const p = Object.assign({}, original);
    for (const key of ['pelvis','head','footL','footR','armL','armR']) p[key] = Object.assign({}, original[key]);
    const action = /^(pass|shot|chip|volley|header|heel|clear|outside|fk|trap|touch|chest|thigh|tackle|poke)/.test(anim);
    const u = clamp(t, 0, 1), wave = Math.sin(Math.PI * u), settle = Math.sin(2 * Math.PI * u) * wave;
    const mirror = anim.endsWith('_m') ? -1 : 1;
    if (action) {
      p.pelvis.x += mirror * 0.35 * wave;
      p.lean += 0.045 * settle;
      p.twist += mirror * 0.065 * settle;
      p.head.down = (p.head.down || 0) + 0.06 * wave;
      p.armL.elbow += 0.16 * wave; p.armR.elbow += 0.12 * wave;
      p.armL.pitch += 0.09 * settle; p.armR.pitch -= 0.09 * settle;
      p.footL.pitch += 0.06 * wave; p.footR.pitch += 0.06 * wave;
    } else if (/^(walk|jog|sprint|dribble)$/.test(anim)) {
      const stride = Math.sin(TAU * t);
      p.head.down = (p.head.down || 0) + 0.025 * Math.sin(TAU * t * 2);
      p.armL.elbow += 0.08 * stride; p.armR.elbow -= 0.08 * stride;
    } else if (anim.startsWith('dive_')) {
      const land = clamp((u - 0.48) / 0.22, 0, 1), rise = ease(clamp((u - 0.76) / 0.24, 0, 1));
      p.armL.elbow += 0.3 * land * (1 - rise); p.armR.elbow += 0.22 * land * (1 - rise);
      p.head.down = (p.head.down || 0) + 0.1 * land * (1 - rise);
    }
    return p;
  }

  function renderFigure0(L, anim, t, yaw, gk, scale, r6) {
    // sprite-artist cheat: in profile the chest and face turn ~30 degrees toward the camera, so both arms and the face read
    const P = Object.assign({}, trPose || motionPose(anim, t, gk, L.star)); P.cheat = TR ? -0.12 * Math.sin(yaw) : -0.5 * Math.sin(yaw); P.twist = (P.twist || 0) + P.cheat;
    if (P.spin) yaw += P.spin;                                                 // whole-body turns (the SIUU leap)
    const S = skeleton(P), R = TR ? null : newRaster(scale); trYaw = yaw; trPitch = 0;
    const view = v => rotY(v, yaw);
    const J = {}; for (const k in S) if (S[k] && S[k].x !== undefined) J[k] = view(S[k]);
    const sk = L.skin, hand = L.gloves || L.skin, isGK = !!L.gloves;
    const tube = r6 && TR ? (R_, base, top, yw, aB, aT, b, colorAt, id, round) => boxy(R_, round ? vadd(base, V(0, -0.5, 0)) : vadd(base, V(0, 0, 0.7)), round ? top : vadd(top, V(0, 0, 0.7)), yw, round ? 7.55 : 7.1, round ? 4.1 : 4.05, colorAt, id, round ? 1.8 : 1.0) : r6 ? (R_, base, top, yw, aB, aT, b, colorAt, id, round) => boxy(R_, round ? base : vadd(base, V(0, 0, 1.4)), round ? top : vadd(top, V(0, 0, 1.4)), yw, Math.max(aB, aT) * (aB === aT ? 1.28 : 1.03), b * 1.18, colorAt, id, round ? 2.6 : 0) : cylinder;
    const sole = lum(L.boots) > 0.55 ? '#3a3a3a' : '#e8e8e8';
    const ds = L.number ? L.number.split('').map(Number) : [];
    const seed = hashStr(L.shirt + L.pattern + L.trim);

    // ---- legs: shorts over the thigh, knee, sock (fold, two trim stripes), boot with sole and laces
    ['L', 'R'].forEach(sd => {
      const id = sd === 'L' ? ID.legL : ID.legR;
      const hip = J['hip' + sd], knee = J['knee' + sd], ank = J['ankle' + sd];
      if (r6 && TR) {   // v413: R6 blocks. Thigh and shin are the same width and overlap at the knee, so a bent leg stays one solid piece
        const lyaw = yaw + S.pelvisYaw, tn = S['turn' + sd], fyaw = yaw + S['fyaw' + sd], zo = V(0, 0, 0.4), H = vadd(hip, zo), K = vadd(knee, zo), A = vadd(ank, zo), kd = vnorm(vsub(K, H)), ad = vnorm(vsub(A, K)), fold6 = shade(L.socks, -0.2), w = 3.7;
        // v447 (JODIO): still blocks, but shaped like a man: loose shorts, a thigh that narrows to the knee, a calf, a slim ankle
        const at9 = (a, b, u) => vadd(a, vmul(vsub(b, a), u)), bk = view(rotY(V(0, 0, -0.45), S.pelvisYaw));
        boxy(R, vsub(H, vmul(kd, 1.2)), at9(H, K, 0.52), lyaw + tn * 0.3, w + 0.12, w + 0.3, (bx, bz, tt) => (tt > 0.9 || Math.abs(bx) > 3.2 && Math.abs(bz) < 1.1 ? L.trim : L.shorts), id, 0.9);
        boxy(R, at9(H, K, 0.3), at9(H, K, 0.8), lyaw + tn * 0.5, w - 0.3, w - 0.1, () => sk, id, 1.2);
        boxy(R, at9(H, K, 0.6), vadd(K, vmul(kd, 2.0)), lyaw + tn * 0.6, w - 0.65, w - 0.6, () => sk, id, 1.2);
        boxy(R, vadd(vsub(K, vmul(ad, 2.0)), vmul(bk, 0.4)), vadd(at9(K, A, 0.62), bk), lyaw + tn, w - 0.6, w - 0.45, (bx, bz, tt) => (tt < 0.36 ? sk : tt < 0.46 ? fold6 : tt < 0.56 || (tt > 0.66 && tt < 0.74) ? L.trim : L.socks), id, 1.2);
        boxy(R, at9(K, A, 0.42), vadd(A, vmul(ad, 0.4)), lyaw + tn, w - 1.0, w - 1.0, () => L.socks, id, 1.0);
        const he = J['heel' + sd], fd = vnorm(vsub(J['toe' + sd], he)), dn = V(0, -1, 0), b0 = vsub(he, vmul(fd, 2.4)), b1 = vadd(J['toe' + sd], vmul(fd, 0.9));
        boxy(R, vadd(b0, V(0, 0.75, 0)), vadd(b1, V(0, 0.45, 0)), fyaw, w + 0.12, 1.75, (bx, bz, tt) => (tt > 0.45 && tt < 0.72 && Math.abs(bx) < 1.3 ? '#f0f0f0' : tt > 0.25 && tt < 0.42 && Math.abs(bx) > 2.8 ? L.bootsL : L.boots), id, 1.5);
        boxy(R, vadd(b0, vmul(dn, 1.15)), vadd(b1, vmul(dn, 1.15)), fyaw, w + 0.2, 0.5, () => sole, id, 0.2);
        return;
      }
      if (r6) {
        const lyaw = yaw + S.pelvisYaw, kd = vnorm(vsub(knee, hip)), ad = vnorm(vsub(ank, knee)), fold6 = shade(L.socks, -0.2);
        boxy(R, vadd(vsub(hip, vmul(kd, 1.6)), V(0, 0, 0.9)), vadd(vadd(knee, vmul(kd, 1.8)), V(0, 0, 0.9)), lyaw, 3.7, 3.9, (bx, bz, tt) => tt < 0.5 ? (tt > 0.36 && Math.abs(bx) > 2.6 ? L.trim : L.shorts) : sk, id, 1.2);
        boxy(R, vsub(knee, vmul(ad, 1.5)), vadd(ank, vmul(ad, 1.4)), lyaw, 3.4, 3.6, (bx, bz, tt) => tt < 0.1 ? sk : tt < 0.19 ? fold6 : (tt < 0.24 || (tt > 0.28 && tt < 0.32)) ? L.trim : L.socks, id, 1.0);
        capsule(R, vadd(J['heel' + sd], vmul(vsub(J['heel' + sd], J['toe' + sd]), 0.08)), vadd(J['toe' + sd], vmul(vsub(J['toe' + sd], J['heel' + sd]), 0.18)), 2.8, 2.35, (tt, n) => n.y < -0.35 ? sole : (tt > 0.45 && tt < 0.75 && n.y > 0.55 ? '#f0f0f0' : (tt > 0.3 && tt < 0.5 && Math.abs(n.x) > 0.5 ? L.bootsL : L.boots)), id);
        if (JOINTS) {   // v408: round joints and muscle shape so the limbs read as one connected body (cartoon proportions kept)
          const zo = V(0, 0, 0.9), kn = vsub(knee, hip), an = vsub(ank, knee), skD = shade(sk, -0.12);
          ellipsoid(R, vadd(hip, zo), 4.0, 3.7, () => L.shorts, id);                                              // hip ball, hidden under the shorts
          ellipsoid(R, vadd(vadd(hip, vmul(kn, 0.8)), zo), 3.55, 4.3, () => sk, id);                               // quad above the knee
          ellipsoid(R, vadd(knee, zo), 3.35, 3.2, () => sk, id);                                                   // kneecap
          ellipsoid(R, vadd(vadd(knee, vmul(an, 0.28)), zo), 3.25, 4.0, () => L.socks, id);                        // calf
          ellipsoid(R, vadd(vadd(ank, V(0, 0.5, 0)), zo), 2.85, 2.0, () => shade(L.socks, -0.1), id);              // ankle sock gathered over the boot
          ellipsoid(R, vadd(vadd(knee, vmul(an, 0.5)), V(0, 0, 3.1)), 2.1, 4.6, n => (n.y > -0.2 ? shade(L.socks, lum(L.socks) > 0.5 ? -0.05 : 0.08) : L.socks), id);   // shin front, a touch lighter
          ellipsoid(R, vadd(J['toe' + sd], V(0, 0.2, 0.2)), 1.9, 1.5, () => L.boots, id);                          // rounded toe cap
          ellipsoid(R, vadd(vadd(knee, vmul(vsub(hip, knee), 0.08)), zo), 3.0, 2.2, () => skD, id);                // thigh-to-knee shading ring
        }
        return;
      }
      capsule(R, hip, knee, 3.2, 2.6, tt => tt < 0.42 ? L.shorts : sk, id);
      capsule(R, hip, vadd(hip, vmul(vsub(knee, hip), 0.42)), 3.6, 3.4, (tt, n) => tt > 0.8 && Math.abs(n.x) > 0.75 ? L.trim : L.shorts, ID.shorts);
      const fold = shade(L.socks, -0.2);
      capsule(R, knee, ank, 2.5, 1.75, tt => tt < 0.1 ? sk : tt < 0.19 ? fold : (tt < 0.24 || (tt > 0.28 && tt < 0.32)) ? L.trim : L.socks, id);
      capsule(R, J['heel' + sd], J['toe' + sd], 2.0, 1.6, (tt, n) => n.y < -0.35 ? sole : (tt > 0.45 && tt < 0.75 && n.y > 0.55 ? '#f0f0f0' : (tt > 0.3 && tt < 0.5 && Math.abs(n.x) > 0.5 ? L.bootsL : L.boots)), id);
      if (HD) {                                                                  // v127 detail: quad and calf muscle, boot studs and heel tab, sock rib
        ellipsoid(R, vadd(hip, vmul(vsub(knee, hip), 0.72)), 2.9, 3.6, () => sk, id);
        ellipsoid(R, vadd(knee, vmul(vsub(ank, knee), 0.27)), 2.75, 3.4, () => L.socks, id);
        capsule(R, vadd(knee, vmul(vsub(ank, knee), 0.55)), vadd(knee, vmul(vsub(ank, knee), 0.82)), 1.35, 1.2, () => shade(L.socks, lum(L.socks) > 0.5 ? -0.12 : 0.14), id);   // shin guard under the sock
        [0.25, 0.8].forEach(u => ellipsoid(R, vadd(vadd(J['heel' + sd], vmul(vsub(J['toe' + sd], J['heel' + sd]), u)), V(0, -1.55, 0)), 0.85, 0.6, () => L.bootsD, id));
        ellipsoid(R, vadd(J['heel' + sd], V(0, 0.9, 0)), 1.2, 1.4, () => L.bootsD, id);
        ellipsoid(R, vadd(ank, V(0, 0.4, 0)), 2.1, 1.0, () => shade(L.socks, -0.18), id);
      }
    });

    // ---- shorts (pelvis): side stripe, small number on the front of the right leg
    const pyaw = yaw + S.pelvisYaw, tyaw = yaw + S.torsoYaw;
    tube(R, view(vadd(S.pelvis, vmul(S.up, -1.4))), view(vadd(S.pelvis, vmul(S.up, 2.6))), pyaw, 5.9 * L.bw, 5.9 * L.bw, 3.7, (bx, bz, tt) => {
      if (Math.abs(bz) < 0.9) return L.trim;
      if (HD && tt > 0.86) return bz > 1.5 && Math.abs(bx) < 0.6 ? '#ece8e0' : shade(L.shorts, lum(L.shorts) > 0.5 ? -0.1 : 0.1);   // v264: waistband and drawstring knot
      if (bz > 1.5 && ds.length && digitAt(ds, bx + (ds.length === 1 ? 3.75 : 5.05), (0.75 - tt) * 4 * 1.0, 0.75)) return L.numCol;
      return L.shorts;
    }, ID.shorts, false);

    // ---- shirt: kit pattern wrapped round the torso, collar, crest, maker logo, sponsor, number on the back
    const tBase = view(vadd(S.pelvis, vmul(S.up, 1.0))), tLen = B.torso - 1.0;
    const nW = ds.length === 1 ? 3 * 1.45 : 7 * 1.45;
    const shirtAt = (bx, bz, tt) => {
      const v = (1 - tt) * tLen;                                                 // units down from the collar
      const front = bz > 1.4, rear = bz < -1.4;
      if (v < 1.0 && Math.abs(bx) < 3.8) return L.trim;                          // collar
      if (front && v < 2.8 && Math.abs(Math.abs(bx) - (2.8 - v) * 0.9) < 0.55) return L.trim;   // V-neck
      if (rear && ds.length && v > 3.0 && digitAt(ds, -bx + nW / 2, v - 3.2, 1.45)) return L.numCol;
      if (front && v > 5.4 && v < 8.2 && Math.abs(bx) < 4.6) {                   // sponsor wordmark
        const r = Math.floor((v - 5.4) / 1.4), j = Math.floor(bx + 4.6);
        if (j % 3 !== 2 && ((seed >>> ((r * 9 + j) % 31)) & 1)) return L.sponsor;
      }
      if (front && v > 2.6 && v < 4.4 && bx > 2.4 && bx < 4.4) return (v > 3.0 && v < 4.0 && bx > 2.8 && bx < 4.0) ? '#f2d65a' : L.trim;   // crest
      if (front && v > 2.8 && v < 3.8 && bx < -2.6 && bx > -4.2) return L.trim;  // maker logo
      if (L.pattern === 'plain' && Math.abs(bz) < 0.8 && v > 2) return L.trim;   // side panel
      const base = L.pat(Math.floor(bx * 0.72), Math.floor(v * 0.62), 'body');
      if (HD && v > tLen - 0.8) return shade(base, lum(base) > 0.5 ? -0.1 : 0.1);                // v264: the shirt hem
      if (HD && v > 4 && bz > -0.8 && ((Math.floor(bx * 1.4 + v * 0.8) % 9) === 0)) return shade(base, lum(base) > 0.5 ? -0.07 : 0.07);   // soft fabric folds
      return base;
    };
    if (TR) {                                                                  // R15: LowerTorso (shirt hem over the hips) and UpperTorso, overlapping at the waist
      const f = (WAIST - 1) / tLen, wy = yaw + S.torsoYaw * 0.55 + S.pelvisYaw * 0.45, ov = vmul(S.up, 1.2);
      boxy(R, vadd(tBase, V(0, -0.5, 0)), vadd(J.waist, view(vmul(S.upL, 0.9))), wy, 6.75, 3.8, (bx, bz, tt) => shirtAt(bx, bz, tt * f), ID.body, 0.9);
      boxy(R, vsub(J.waist, view(ov)), J.neck, tyaw, 7.8, 4.35, (bx, bz, tt) => shirtAt(bx, bz, f + (1 - f) * tt), ID.body, 1.9);
    } else tube(R, tBase, J.neck, tyaw, 5.8 * L.bw, 7.4 * L.bw, 3.9, shirtAt, ID.body, true);

    // ---- arms: sleeve with a cuff, then skin (keepers: long sleeves and big gloves)
    const sleeve = L.pattern === 'halves' ? [L.pat(1, 3, 'sleeve'), L.pat(-2, 3, 'sleeve')] : [L.pat(0, 3, 'sleeve'), L.pat(0, 3, 'sleeve')];
    [['L', 0], ['R', 1]].forEach(([sd, k]) => {
      const id = sd === 'L' ? ID.armL : ID.armR;
      if (r6 && TR) {   // v413: R6 arm: one even block from the top of the shoulder to the hand, flush with the torso, overlapping at the elbow
        const sh = J['sh' + sd], eb = J['elbow' + sd], ha = J['hand' + sd], ud = vnorm(vsub(eb, sh)), fd = vnorm(vsub(ha, eb)), sc = sleeve[k], w = 3.5;
        boxy(R, vsub(sh, vmul(ud, 2.3)), isGK ? vadd(eb, vmul(ud, 1.9)) : vadd(sh, vmul(vsub(eb, sh), 0.72)), tyaw, w - 0.05, w + 0.05, (bx, bz, tt) => (isGK ? sc : tt > 0.86 ? L.trim : sc), id, 1.6); if (!isGK) boxy(R, vadd(sh, vmul(vsub(eb, sh), 0.35)), vadd(eb, vmul(ud, 1.8)), tyaw, w - 0.62, w - 0.55, () => sk, id, 1.2);
        const wr = vsub(ha, vmul(fd, 0.9)), hd = vnorm(view(S['hdir' + sd])), hw = isGK ? 3.75 : 2.8;
        boxy(R, vsub(eb, vmul(fd, 1.8)), vadd(wr, vmul(fd, 0.7)), tyaw, isGK ? w - 0.35 : w - 0.75, isGK ? w - 0.35 : w - 0.7, (bx, bz, tt) => (isGK ? (tt > 0.8 ? L.trim : sc) : sk), id, 1.2);
        boxy(R, vsub(wr, vmul(hd, 0.6)), vadd(wr, vmul(hd, isGK ? 3.6 : 3.0)), tyaw, hw, hw * 0.86, () => hand, id, 1.5);             // the hand bends at the wrist
        { const sg = sd === 'L' ? 1 : -1, tb = vadd(wr, vadd(vmul(hd, 0.7), view(rotY(V(-sg * 1.2, 0, 2.6), S.torsoYaw)))); capsule(R, tb, vadd(tb, vmul(hd, 1.5)), 0.95, 0.8, () => hand, id); }
        return;
      }
      if (r6) {
        const eb = J['elbow' + sd], ha = J['hand' + sd], fd6 = vnorm(vsub(ha, eb)), ud6 = vnorm(vsub(eb, J['sh' + sd]));
        boxy(R, J['sh' + sd], vadd(eb, vmul(ud6, 0.6)), tyaw, 3.7, 3.8, (bx, bz, tt) => isGK ? sleeve[k] : tt < 0.58 ? sleeve[k] : tt < 0.68 ? L.trim : sk, id, 1.5);
        boxy(R, vsub(eb, vmul(fd6, 0.6)), ha, tyaw, 3.4, 3.6, (bx, bz, tt) => isGK ? (tt > 0.74 ? hand : tt > 0.66 ? L.trim : sleeve[k]) : (tt > 0.86 ? hand : sk), id, 1.2);
        if (JOINTS) {   // v408: deltoid, elbow, fist and fingers (keepers: glove with a cuff)
          const sh = J['sh' + sd], hd0 = ha, upd = vsub(eb, sh), skD = shade(sk, -0.1);
          ellipsoid(R, sh, 4.3, 4.2, () => sleeve[k], id);                                                           // shoulder cap
          ellipsoid(R, vadd(sh, vmul(upd, 0.4)), 3.7, 4.4, () => sleeve[k], id);                                     // biceps
          ellipsoid(R, eb, 3.1, 3.0, () => (isGK ? sleeve[k] : sk), id);                                             // elbow
          ellipsoid(R, vadd(eb, vmul(vsub(ha, eb), 0.28)), 3.2, 3.7, () => (isGK ? sleeve[k] : sk), id);             // forearm muscle
          ellipsoid(R, hd0, isGK ? 3.0 : 2.6, isGK ? 3.0 : 2.8, () => hand, id);                                     // fist
          if (HD) { const fd = vnorm(vsub(hd0, eb)), pp = V(-fd.y, fd.x, 0), fl = isGK ? 3.2 : 2.6, fr = isGK ? 0.95 : 0.7;
            [-1.5, -0.5, 0.5, 1.5].forEach(o => capsule(R, vadd(hd0, vmul(pp, o * 0.62)), vadd(vadd(hd0, vmul(fd, fl - Math.abs(o) * 0.25)), vmul(pp, o * 0.78)), fr, fr * 0.9, () => hand, id));
            capsule(R, hd0, vadd(vadd(hd0, vmul(fd, 1.4)), vmul(pp, (sd === 'L' ? 1 : -1) * 2.0)), fr * 1.15, fr, () => hand, id);
            if (isGK) capsule(R, vadd(hd0, vmul(fd, -1.3)), vadd(hd0, vmul(fd, 0.2)), 2.4, 2.4, () => L.trim, id); }
        }
        return;
      }
      capsule(R, J['sh' + sd], J['elbow' + sd], 2.25, 1.95, tt => isGK ? sleeve[k] : tt < 0.46 ? sleeve[k] : tt < 0.56 ? L.trim : sk, id);
      capsule(R, J['elbow' + sd], J['hand' + sd], 1.9, 1.6, tt => isGK ? (tt > 0.8 ? L.trim : sleeve[k]) : sk, id);
      ellipsoid(R, J['hand' + sd], isGK ? 2.4 : 1.9, isGK ? 2.4 : 2.0, () => hand, id);
      if (HD) {                                                                  // v127 detail: shoulder, biceps, fingers and thumb (keepers: gloves with cuff strap)
        ellipsoid(R, J['sh' + sd], 3.0, 3.0, () => sleeve[k], id);
        ellipsoid(R, vadd(J['sh' + sd], vmul(vsub(J['elbow' + sd], J['sh' + sd]), 0.38)), 2.6, 2.9, () => sleeve[k], id);
        const hd0 = J['hand' + sd], fd = vnorm(vsub(hd0, J['elbow' + sd])), pp = V(-fd.y, fd.x, 0), fl = isGK ? 3.0 : 2.5, fr = isGK ? 0.85 : 0.6;
        [-1.5, -0.5, 0.5, 1.5].forEach(o => capsule(R, vadd(hd0, vmul(pp, o * 0.55)), vadd(vadd(hd0, vmul(fd, fl - Math.abs(o) * 0.25)), vmul(pp, o * 0.7)), fr, fr * 0.9, () => hand, id));
        capsule(R, hd0, vadd(vadd(hd0, vmul(fd, 1.3)), vmul(pp, (sd === 'L' ? 1 : -1) * 1.9)), fr * 1.1, fr, () => hand, id);
        if (isGK) capsule(R, vadd(hd0, vmul(fd, -1.1)), vadd(hd0, vmul(fd, 0.2)), 2.1, 2.1, () => L.trim, id);
      }
    });

    // ---- neck, head, hair shell, ears, nose, face
    if (TR) boxy(R, vadd(J.neck, V(0, -0.8, 0)), view(vadd(S.neck, V(0, B.neck + 1.4, 0))), tyaw, 2.5, 2.4, () => sk, ID.head, 0.4);
    else capsule(R, J.neck, view(vadd(S.neck, V(0, B.neck + 0.9, 0))), 2.05, 2.05, () => sk, ID.head);
    if (JOINTS && r6 && !TR) {   // v408: neck column and the slope of the trapezius into both shoulders
      capsule(R, vadd(J.neck, V(0, -0.6, 0)), view(vadd(S.neck, V(0, B.neck + 1.4, 0))), 2.7, 2.4, () => sk, ID.head);
      [1, -1].forEach(sg => ellipsoid(R, vadd(J.neck, vmul(view(V(sg * 3.6, -0.9, 0)), 1)), 3.5, 1.9, () => L.pat(0, 2, 'body'), ID.body));
      ellipsoid(R, vadd(J.neck, V(0, -1.6, 0.6)), 4.4, 2.4, () => L.trim, ID.body);                                  // collar ring round the base of the neck
    }
    const fr = rng(L.fseed || 1), FV = { ex: 0.30 + fr() * 0.12, ey: -0.02 + fr() * 0.1, ew: 0.14 + fr() * 0.06, eh: 0.06 + fr() * 0.025, by: 0.24 + fr() * 0.08, bt: TR ? fr() * 0.05 - 0.035 : fr() * 0.16, bw: (0.034 + fr() * 0.034) * (TR ? 0.72 : 1), mw: 0.18 + fr() * 0.09, lu: 0.04 + fr() * 0.03, ll: 0.055 + fr() * 0.04, my: -0.47 - fr() * 0.07, nw: 0.045 + fr() * 0.04, nrx: 0.9 + fr() * 0.5, nry: 0.9 + fr() * 0.4, hw: fr(), hh: fr(), jaw: 0.64 + fr() * 0.18 }; if (TR) { FV.eh += 0.018; FV.by += 0.03; FV.bt = -0.03 - 0.09 * (FV.hw); FV.bw *= 0.85; } if (L.fx) Object.assign(FV, L.fx);      // v457: a calm look (the brows no longer slant down to the nose), and the features of the players in RUT.FACE
    const bdC = L.beardC || L.hairD;   // v268: every player gets his own face proportions
    const hc = J.headC, hr = B.headR * (0.96 + FV.hw * 0.08), hry = hr * (1.02 + FV.hh * 0.08);   // v271 (JODIO): the old round head, with a little per-player width and height
    const hyaw = TR && TR.bake ? 0 : yaw + S.headYaw, hp = TR && TR.bake ? 0 : S.headPitch, ch = Math.cos(hyaw), sh = Math.sin(hyaw), cp = Math.cos(hp), sp = Math.sin(hp);
    const toLocal = n => { const lx = n.x * ch - n.z * sh, lz0 = n.x * sh + n.z * ch; return V(lx, n.y * cp + lz0 * sp, -n.y * sp + lz0 * cp); };
    const toView = l => { const y = l.y * cp - l.z * sp, z0 = l.y * sp + l.z * cp; return V(l.x * ch + z0 * sh, y, -l.x * sh + z0 * ch); };
    trYaw = hyaw; trPitch = hp;
    const skull = l => TR ? skullAt(l, L.hq) : l;
    const style = L.style, HQ = L.hq || null, hairline = (s9, z, x) => hairlineOf(HQ, s9, z, x);
    const mixHex = (a, b, k) => { const x = rgb(a), y = rgb(b); return '#' + [0, 1, 2].map(i => Math.round(x[i] + (y[i] - x[i]) * k).toString(16).padStart(2, '0')).join(''); };
    const gpu = !!TR;                                                                           // colours are read after the trace, so remember who asked
    const smo2 = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const headCol = l => {
      if (gpu && style !== 'bald') {                                                             // v413: short sides are stubble that thins out to skin; beards have an edge that follows the jaw
        const hl = hairline(style, l.z, l.x), dn = hl - l.y, fd = 0.03, ear = l.z < 0.42 ? 1 : 0;
        if (dn <= 0) return L.hairD;
        if (ear && dn < fd && l.y > -0.42) return mixHex(L.hairD, sk, 0.5 + 0.5 * dn / fd);
        if ((L.beard || L.full) && l.z > -0.05) {                                                  // beard: a line from the ear down along the jaw, a clear cheek, a moustache joining it round the mouth
          const ax = Math.abs(l.x), edge = -0.52 + 0.34 * smo2(0.42, 0.98, ax), mou = ax < 0.33 && l.y > -0.46 && l.y < -0.33 - ax * 0.12, lipz = ax < 0.2 && l.y > -0.62 && l.y < -0.43 && l.z > 0.5;
          const k = L.beard === 'tache' ? (mou ? 0.55 : 0) : L.beard === 'goatee' ? Math.max(mou ? 0.6 : 0, lipz ? 0 : 0.82 * clamp((0.34 - ax) * 9, 0, 1) * clamp((-0.62 - l.y) * 10, 0, 1) * clamp(l.z * 6, 0, 1), 0.3 * clamp((edge - 0.1 - l.y) * 6, 0, 1) * clamp((l.z + 0.05) * 8, 0, 1)) : mou ? 0.86 : lipz ? 0 : clamp((edge - l.y) * 9, 0, 1) * (L.full ? 0.94 : 0.78) * clamp((l.z + 0.05) * 8, 0, 1);
          if (k > 0.02) return mixHex(sk, bdC, k);
        }
        return sk;
      }
      if (style !== 'bald') {
        const hl = hairline(style, l.z);
        if (l.y > hl) return style === 'buzz' ? L.hairD : L.hair;
        if (L.flat && !L.full && L.beard === 'tache') return l.y > -0.46 && l.y < -0.34 && Math.abs(l.x) < 0.3 && l.z > 0.5 ? mixHex(L.hairD, sk, 0.3) : sk;
        if ((style === 'fade' || style === 'curlfade') && l.y > hl - 0.4 && l.z < 0.35) return mixHex(L.hairD, sk, 0.62 + 0.38 * clamp((hl - l.y) / 0.3, 0, 1));   // v416: a clean fade: a soft shadow of stubble, no patch of hair over the ears
      }
      if (L.beard && l.z > 0.05 && l.y < -0.28) {      // v482: the beard follows the jaw; a goatee is only the chin, a moustache only the lip, stubble lets the skin through
        const ax = Math.abs(l.x), lipz = l.y > -0.62 && ax < 0.28 && l.z > 0.6, mou = l.y > -0.45 && l.y < -0.32 && ax < 0.32 && l.z > 0.5, jaw = l.y < -0.5 + 0.3 * smo2(0.42, 0.98, ax);
        if (L.beard === 'tache') return mou ? mixHex(L.hairD, sk, 0.3) : sk;
        if (L.beard === 'goatee') return mou ? mixHex(L.hairD, sk, 0.5) : ax < 0.3 && l.y < -0.64 && l.z > 0.3 ? mixHex(L.hairD, sk, 0.15) : jaw && !lipz ? mixHex(L.hairD, sk, 0.84) : sk;
        if (mou || (jaw && !lipz)) return L.full ? L.hairD : mixHex(L.hairD, sk, 0.35);
      }
      return sk;
    };
    if (false) cylinder(R, vadd(hc, V(0, -hry, 0)), vadd(hc, V(0, hry, 0)), hyaw, hr * FV.jaw, hr, hr, (bx, bz, tt) => headCol({ x: bx / hr, y: tt * 2 - 1, z: bz / hr }), ID.head, 2);   // v266: the round Roblox head
    else { ellipsoid(R, hc, hr, hry, n => headCol(toLocal(n)), ID.head, 'head'); }
    const hairVol = true;   // v267: hair keeps its volume on the round R6 head
    if (style !== 'bald') {                                                                  // hair volume above the scalp
      const grow = style === 'afro' ? 3.6 : style === 'curly' ? 1.8 : style === 'curlfade' ? 1.5 : style === 'dreads' ? 1.4 : style === 'buzz' ? 0.3 : style === 'fade' ? 0.5 : style === 'slick' ? 0.7 : 0.9;
      const c2 = style === 'afro' ? vadd(hc, V(0, 1.4, -0.3)) : style === 'curly' ? vadd(hc, V(0, 0.8, 0)) : hc;
      const hairSpec = JOINTS && !TR ? (n, c) => { if (!c) return c; const sp = -0.45 * n.x + 0.65 * n.y + 0.6 * n.z; return sp > 0.93 && c !== L.hairD ? shade(L.hairL, 0.14) : c; } : (n, c) => c;   // v408: glossy band where the light hits the top-left
      // v413 hair shape: [height on top, how much of it is left at the sides, extra lift at the front, extra at the back]. The cap is thickest on top and tapers to nothing at the hairline, so it grows out of the head instead of sitting on it like a helmet
      const fs2 = (L.fseed || 1) % 4, cut = L.cut || { fade: ['crop', 'quiff', 'crop', 'sidepart'][fs2], short: (lum(sk) < 0.5 ? ['crop', 'curlfade', 'twists', 'crop'] : ['sidepart', 'quiff', 'crop', 'slickback'])[fs2], buzz: 'buzz', curly: 'curly', curlfade: ['curlfade', 'twists', 'curlfade', 'curlfringe'][fs2], afro: 'afro', dreads: 'locs', slick: 'slickback', long: 'long', bun: 'tied', mohawk: 'mohawk' }[style] || 'crop';
      const HS = { crop: [0.6, 0.3, 0.12, 0], buzz: [0.32, 0.75, 0, 0], quiff: [1.5, 0.12, 1.25, 0], sidepart: [1.55, 0.2, 0.7, 0.1], mop: [1.9, 0.5, 0.65, 0.35], slickback: [1.25, 0.3, 0.9, 0.35], long: [1.5, 0.75, 0.5, 0.7], tied: [0.7, 0.8, 0.15, 0.1], halfup: [1.15, 0.7, 0.6, 0.6], coil: [0.75, 0.1, 0.12, 0], swept: [1.35, 0.1, 1.15, 0], curltop: [1.75, 0.08, 0.7, 0.1], bigcurl: [2.2, 0.8, 0.5, 0.9], cornrows: [0.3, 1, 0, 0], loctail: [0.3, 0.5, 0, 0], locs: [1.2, 0.8, 0.2, 0.3], twists: [1.1, 0.12, 0.2, 0], curlfade: [1.35, 0.08, 0.3, 0], curlfringe: [1.7, 0.1, 0.75, 0], curly: [1.9, 0.6, 0.5, 0.35], afro: [3.6, 1, 0, 0.4], mohawk: [0.5, 0.5, 0, 0] }[cut];
      const smo = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
      const thick = l => { const h = l.y - hairline(style, l.z); return 0.12 + HS[0] * smo(0, 0.55, h) * mix(HS[1], 1, smo(0.1, 0.95, l.y)) + HS[2] * smo(0.2, 0.75, l.z) * smo(0.35, 0.7, l.y) + HS[3] * smo(0.2, 0.8, -l.z) * smo(-0.5, 0.2, h); };
      const shortSides = /^(crop|buzz|quiff|sidepart|mop|slickback|twists|curlfade|curlfringe|curltop)$/.test(cut), cardLine = l => hairline(style, l.z, l.x) + 0.1 * smo2(0.35, 0.8, l.z) + (cut === 'mop' || cut === 'curlfringe' ? -0.06 : 0.07 * smo2(0.25, 0.6, Math.abs(l.x)) * smo2(0.2, 0.6, l.z));   // temples go back a little
      if (TR) TR.prim(0, { a: hc, r1: hr, r2: hry, id: ID.hair, yaw: hyaw, pitch: hp, shell: true, hs: HS, hl: HQ ? [HAIRLINE[style][0], HAIRLINE[style][1], HAIRLINE[style][2] + HQ.hf] : HAIRLINE[style], sk: HQ ? HQ.e : 0, col: l => (l.y <= hairline(style, l.z, l.x) || (style === 'mohawk' && Math.abs(l.x) > 0.3) ? null : l.y < hairline(style, l.z) + 0.06 ? shade(L.hair, -0.18) : L.hair) });
      else if (L.flat) ellipsoid(R, hc, hr + 0.35 + HS[0] * 0.35, hry + 0.35 + HS[0] * 0.55, n => { const l = toLocal(n), ax = Math.abs(l.x), hl = cardLine(l); if (l.y <= hl || (style === 'mohawk' && ax > 0.3)) return null;
        if (shortSides && ax > 0.5) { const k = smo2(0.5, 0.74, ax) * (1 - smo2(0.42, 0.72, l.y)); if (k > 0.05) return mixHex(L.hair, sk, 0.42 * k + 0.16 * k * smo2(0.25, 0, l.y - hl)); }              // trimmed sides, fuller on top
        return cut === 'buzz' ? shade(mixHex(L.hair, sk, 0.2), -0.12) : l.y < hl + 0.05 ? shade(L.hair, -0.1) : L.hair; }, ID.hair, 'shell');   // v417: the card heads: a thin cap that follows the hairline, with real locks on top instead of a helmet
      else if (hairVol) ellipsoid(R, c2, hr + grow + (JOINTS ? 0.25 : 0), hry + grow + (JOINTS ? 0.35 : 0), n => hairSpec(n, (() => {
        const l = toLocal(n);
        if (l.y <= hairline(style, l.z) + 0.08) return null;
        if (style === 'mohawk' && Math.abs(l.x) > 0.34) return null;
        // v195: organic hair: curls are small round clumps (light top, dark underside), straight hair has strands that follow the comb direction, everything is darker low down and shinier on top
        const low = l.y < hairline(style, l.z) + 0.3;
        if (TR && style !== 'buzz' && style !== 'mohawk') return l.y < hairline(style, l.z) + 0.2 ? L.hairD : L.hair;   // the shader draws the strands and curls
        if (style === 'curly' || style === 'afro' || style === 'curlfade') { const k = style === 'afro' ? 9 : 13, cx = n.x * k, cy = n.y * k, cz = n.z * k;
          const v = Math.sin(cx + Math.sin(cy * 1.3)) * Math.sin(cy + Math.sin(cz * 1.7)) * Math.sin(cz + Math.sin(cx * 1.1));
          return v > 0.32 ? L.hairL : v < -0.3 || low ? L.hairD : L.hair; }
        if (style === 'dreads') { const a = Math.atan2(l.x, l.z), q = Math.sin(a * 11 + l.y * 2); return q > 0.55 ? L.hairL : q < -0.5 || low ? L.hairD : L.hair; }   // locs run down from the crown
        if (JOINTS && (style === 'short' || style === 'long' || style === 'bun' || style === 'slick' || style === 'fade' || style === 'buzz')) {   // v408: strands fan out from the crown, darker at the roots, with locks of uneven width
          const a = Math.atan2(l.x, l.z + 0.15), ph = Math.acos(Math.max(-1, Math.min(1, l.y)));
          const q = style === 'slick' ? Math.sin(l.x * 26 + l.z * 3) : (style === 'long' || style === 'bun') ? Math.sin(l.x * 20 + Math.sin(l.y * 4) * 0.8) : Math.sin(a * 14 + Math.sin(ph * 6) * 1.5) * 0.7 + Math.sin(a * 31 + ph * 9) * 0.3;
          if (style === 'buzz') return low ? L.hairD : q > 0.4 ? L.hair : L.hairD;
          return low || q < -0.5 ? L.hairD : (q > 0.5 && l.y > 0.25 ? L.hairL : L.hair); }
        if (style === 'short' || style === 'long' || style === 'bun' || style === 'slick') { const q = Math.sin((style === 'slick' || style === 'bun' ? l.x * 3 + l.z * 18 : l.x * 22 + l.z * 4)); return l.y > 0.55 && q > 0.6 ? L.hairL : low || q < -0.75 ? L.hairD : L.hair; }   // strands
        return style === 'buzz' ? L.hairD : low ? L.hairD : L.hair;
      })()), ID.hair, 'shell');
      if (JOINTS && !TR && !L.flat && style !== 'mohawk' && style !== 'dreads') {   // v408: clumps break the smooth cap into hair: a fringe, tufts on top, sideburns and the nape
        const tuft = (x, y, z, rx, ry, c) => ellipsoid(R, vadd(hc, vmul(toView(V(x, y, z)), hr)), rx, ry, n => (n.y > 0.35 ? c : (n.y < -0.3 ? L.hairD : L.hair)), ID.hair);
        const bigHair = style === 'afro' || style === 'curly' || style === 'curlfade';
        if (style === 'short' || style === 'slick') { [-0.52, -0.05, 0.46].forEach((x, i) => tuft(x, 0.86 - Math.abs(x) * 0.25, 0.32 + (i === 1 ? 0.1 : 0), 2.2, 1.7, TR ? L.hair : i === 1 ? L.hairL : shade(L.hairL, -0.08))); tuft(0.15, 0.58, 0.84, 2.7, 1.2, L.hair); }
        if (style === 'curly' || style === 'curlfade') [-0.6, -0.2, 0.25, 0.65].forEach((x, i) => tuft(x, 0.78 + (i % 2) * 0.1, 0.45 - Math.abs(x) * 0.25, 2.0, 1.9, TR ? L.hair : i % 2 ? L.hairL : shade(L.hairL, -0.06)));
// v416 (JODIO): no more lumps of hair in front of the ears
        if (style !== 'buzz' && style !== 'fade' && style !== 'long') ellipsoid(R, vadd(hc, vmul(toView(V(0, -0.2, -0.8)), hr)), hr * 0.6, 2.0, () => L.hair, ID.hair);   // hair down the back of the neck
      }
      if (TR || L.flat || cut === 'loctail') {                                                                     // v413: real locks on top of the cap, each one following the head the way that cut is combed
        const rr = rng((L.fseed || 1) ^ 0x51ed), at = (l, up) => { const n = vnorm(l), t = (L.flat ? thick(n) * 1.2 + 0.15 : thick(n)) + (up || 0), k = TR ? skullAt(n, HQ) : n; return vadd(hc, toView(V(k.x * hr + n.x * t, k.y * hry + n.y * t, k.z * hr + n.z * t))); };
        const tone = i => L.flat ? (i % 3 === 0 ? shade(L.hair, lum(L.hair) < 60 ? 0.1 : 0.16) : i % 3 === 1 ? L.hair : shade(L.hair, -0.22)) : (i % 3 === 0 ? shade(L.hair, 0.06) : i % 3 === 1 ? L.hair : shade(L.hair, -0.12));
        const comb = (dirs, w, c, sink) => { const N = 6, P = []; for (let i = 0; i <= N; i++) { const u = i / N * (dirs.length - 1), j = Math.min(dirs.length - 2, Math.floor(u)), k = u - j, e = i / N; P.push(at(vadd(vmul(vnorm(dirs[j]), 1 - k), vmul(vnorm(dirs[j + 1]), k)), (sink || 0) - 0.42 * w - 0.35 * e * e)); } for (let i = 0; i < N; i++) { const wa = w * (0.65 + 0.35 * Math.sin(Math.PI * Math.min(1, i / N + 0.2))) * (1 - 0.45 * (i / N) ** 2), wb = w * (0.65 + 0.35 * Math.sin(Math.PI * Math.min(1, (i + 1) / N + 0.2))) * (1 - 0.45 * ((i + 1) / N) ** 2); capsule(R, P[i], P[i + 1], wa, wb, () => c, ID.hair); } };   // a strand combed over the head: it follows the surface and sinks into it at the tip
        const root = (x, z) => { let y = 0.5; for (let i = 0; i < 4; i++) { const q = 1 / Math.hypot(x, y, z); y = (hairline(style, z * q, x * q) + 0.06) / q; } return y; };      // v457: where his hair starts, so the strands follow his own hairline
        const lock = (pts, w0, w1, c) => { for (let i = 0; i < pts.length - 1; i++) { const n = pts.length - 1; capsule(R, pts[i], pts[i + 1], mix(w0, w1, i / n), mix(w0, w1, (i + 1) / n), () => c, ID.hair); } };
        const hang = (a, y0, ln, w0, w1, c, out) => { const sx = Math.sin(a), cz = Math.cos(a), o = out || 1.04; lock([at(V(sx * 0.9, y0 + 0.25, cz * 0.9), -0.25), at(V(sx, y0 - 0.1, cz), 0.15), vadd(hc, vmul(toView(V(sx * o, y0 - 0.1 + ln * 0.55, cz * o)), hr)), vadd(hc, vmul(toView(V(sx * o * 0.95, y0 - 0.1 + ln, cz * o * 0.97)), hr))], w0, w1, c); };
        const curls = (N, lo, sz0, amp, front) => { for (let i = 0; i < N; i++) { const y = 1 - (i + 0.5) / N * 1.3, q = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + (rr() - 0.5) * 0.6, z = Math.cos(a) * q, x = Math.sin(a) * q, k = rr(), h = y - hairline(style, z); if (h < lo || (L.band && z > -0.2 && y < 0.66)) continue;
          const z2 = 0.75 + k * 0.5, lift = -0.42 + k * amp + (front ? front * smo(0.3, 0.8, z) * k : 0); ellipsoid(R, at(V(x, y, z), lift), sz0 * z2, sz0 * z2 * 0.9, () => (L.tips && k > 0.68 && y > 0.3 ? shade(L.tips, k > 0.86 ? -0.08 : -0.38) : tone(i)), ID.hair); } };
        if (cut === 'curltop') curls(170, 0.34, 0.74, 0.8, 0.12);      // v459: tight fade at the sides, a lot of loose curls on top (Bellingham)
        else if (cut === 'coil') curls(150, 0.16, 0.5, 0.34); else if (cut === 'curly') curls(120, 0.06, 0.92, 0.75); else if (cut === 'curlfade') curls(84, 0.22, 0.74, 0.45); else if (cut === 'afro') curls(150, 0.06, 0.9, 0.5);
        else if (cut === 'curlfringe') { curls(96, 0.2, 0.86, 0.8, 0.5);                                   // loose curls that fall onto the forehead
          for (let i = 0; i < 9; i++) { const u = (i / 8 - 0.5) * 2, j = rr(), x = u * 0.62; for (let e = 0; e < 6; e++) { const f = e / 5, w = Math.sin(e * 2.1 + i) * 0.07; ellipsoid(R, at(V(x * (0.8 + 0.25 * f) + w, 0.84 - f * (0.36 + 0.1 * j), 0.5 + 0.38 * f), 0.35 + 0.25 * Math.cos(e * 2.1 + i)), 0.72 - 0.16 * f, 0.62 - 0.12 * f, () => (L.tips && f > 0.55 && j > 0.45 ? shade(L.tips, -0.2) : tone(i + e)), ID.hair); } } }
        else if (cut === 'twists') for (let i = 0; i < 52; i++) { const y = 1 - (i + 0.5) / 52 * 0.62, q = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, z = Math.cos(a) * q, x = Math.sin(a) * q, k = rr(); if (y - hairline(style, z) < 0.18) continue; const n = V(x, y, z), g = V(x + (rr() - 0.5) * 0.35, y + 0.05, z + 0.18 * rr()); lock([at(n, -0.7), at(g, 0.1 + k * 0.4)], 0.66, 0.5, tone(i)); }      // short twists standing off the head
        else if (cut === 'cornrows') {                                                                     // tight rows from the forehead over the head, hanging in braids at the neck
          for (let i = 0; i < 9; i++) { const u = (i / 8 - 0.5) * 2, x = u * 0.9, P = []; for (let e = 0; e <= 9; e++) { const th = -0.98 + e / 9 * 2.75, w = Math.sqrt(Math.max(0.02, 1 - x * x * (0.55 + 0.45 * Math.abs(Math.sin(th))))); P.push(at(V(x * (1 - 0.35 * smo(1.2, 1.8, th)), Math.cos(th) * w, -Math.sin(th) * w), 0.12)); } lock(P, 0.52, 0.5, L.hair); }
          for (let i = 0; i < 9; i++) hang(Math.PI * (0.66 + i / 8 * 0.68), 0.02, -1.05 - rr() * 0.25, 0.56, 0.42, tone(i), 1.0); }
        else if (cut === 'loctail') {                                                                      // v482: twisted rows combed back from the forehead, tied high at the back; the locs fall over it to the back and one side
          for (let i = 0; i < 9; i++) { const u = (i / 8 - 0.5) * 2, x = u * 0.78, z0 = 0.84 - Math.abs(u) * 0.42; comb([V(x, root(x, z0), z0), V(x * 0.98, 0.88 - Math.abs(u) * 0.2, 0.25), V(x * 0.62, 0.86 - Math.abs(u) * 0.14, -0.4), V(x * 0.12, 0.74, -0.74)], 0.74, tone(i), 0.3); }
          for (let i = 0; i < 8; i++) { const sg = i % 2 ? 1 : -1, k = (i >> 1) / 3, zz = 0.1 - k * 0.85; comb([V(sg * 0.95, 0.36 - k * 0.2, zz), V(sg * 0.66, 0.66, zz * 0.6 - 0.3), V(sg * 0.1, 0.74, -0.74)], 0.62, tone(i + 1), 0.16); }
          const K = at(V(0, 0.8, -0.62), 0.5), K1 = at(V(0, 0.86, -0.58), 1.5); capsule(R, K, K1, 1.25, 1.35, () => shade(L.hair, -0.25), ID.hair);
          for (let i = 0; i < 15; i++) { const a = Math.PI * (0.16 + i / 14 * 1.45), j = rr(), sx = Math.sin(a), cz = Math.cos(a) * 0.9 - 0.28, ln = 0.62 + 0.42 * j - (cz > 0.2 ? 0.35 : 0), P = [K1, vadd(K1, vmul(toView(V(sx * 0.26, 0.17 + 0.07 * j, cz * 0.26)), hr)), vadd(K1, vmul(toView(V(sx * 0.52, -0.02, cz * 0.5 - 0.05)), hr)), vadd(K1, vmul(toView(V(sx * 0.66, -0.3 - ln * 0.3, cz * 0.6 - 0.08)), hr)), vadd(K1, vmul(toView(V(sx * 0.7, -0.3 - ln, cz * 0.62 - 0.1)), hr))]; lock(P, 0.72, 0.5, tone(i)); } }
        else if (cut === 'locs') { for (let i = 0; i < 17; i++) hang(Math.PI * (0.4 + i / 16 * 1.2), 0.3, -0.75 - rr() * 0.5, 0.78, 0.6, tone(i), 1.08); for (let i = 0; i < 9; i++) { const x = (i / 8 - 0.5) * 1.3; comb([V(x * 0.3, 0.95, -0.3), V(x * 0.9, 0.85, 0.35), V(x * 1.02, 0.55 - rr() * 0.1, 0.8 - x * x * 0.3)], 0.85, tone(i), 0.35); } for (let i = 0; i < 10; i++) { const a = Math.PI * (0.45 + i / 9 * 1.1); comb([V(Math.sin(a) * 0.25, 0.97, Math.cos(a) * 0.25 - 0.1), V(Math.sin(a) * 0.95, 0.35, Math.cos(a) * 0.95)], 0.85, tone(i), 0.35); } }
        else if (cut === 'crop' || cut === 'mop') {                                                       // forward from the crown; the mop is longer, looser and covers the forehead
          const mop = cut === 'mop', n = 13; for (let i = 0; i < n; i++) { const u = (i / (n - 1) - 0.5) * 2, x = u * 0.8, j = rr() - 0.5, e = mop ? 0.42 + 0.1 * j - Math.abs(u) * 0.12 : 0.62; comb([V(x * 0.25, 0.96, -0.32), V(x * 0.8 + 0.05, 0.9, 0.28), V(x + (mop ? 0.1 + j * 0.12 : 0), e, 0.84 - Math.abs(u) * 0.3)], mop ? 1.0 : 0.55, tone(i), mop ? 0.35 : 0.02); }
          for (let i = 0; i < (mop ? 11 : 8); i++) { const a = Math.PI * (0.5 + i / (mop ? 10 : 7)), j = rr(); comb([V(Math.sin(a) * 0.25, 0.97, Math.cos(a) * 0.25 - 0.1), V(Math.sin(a) * 0.92, mop ? 0.16 - j * 0.16 : 0.5, Math.cos(a) * 0.92)], mop ? 0.95 : 0.5, tone(i + 1), mop ? 0.25 : 0.02); } }
        else if (cut === 'sidepart') {                                                                     // a parting on one side, the top swept across and a little back
          const n = 12; for (let i = 0; i < n; i++) { const v = i / (n - 1), z = 0.78 - v * 1.35, j = rr() - 0.5, z0 = Math.max(-0.75, z); comb([V(-0.5, 0.8 - 0.12 * Math.abs(z0), z0 * 0.75), V(-0.02, 0.98, z0 * 0.8 - 0.05), V(0.5, 0.82, z0 * 0.8 - 0.12 + j * 0.06), V(0.8, 0.5 + 0.05 * j, z0 * 0.72 - 0.16)], 0.98 * (1 - 0.2 * v), tone(i), 0.32 * (1 - v * 0.6)); }
          for (let i = 0; i < 5; i++) { const x = -0.42 + i * 0.21, j = rr(); comb([V(-0.45, 0.72, 0.62), V(x, 0.86, 0.58), V(x + 0.34, 0.72, 0.66 - Math.abs(x) * 0.3)], 0.85, tone(i + 1), 0.45 + j * 0.15); } }
        else if (cut === 'swept') {      // v457: styled up off the forehead and over to one side, short at the sides
          const n = 14; for (let i = 0; i < n; i++) { const u = i / (n - 1), x = -0.62 + u * 1.14, j = rr() - 0.5, z0 = 0.84 - Math.abs(x) * 0.3; comb([V(x, root(x, z0), z0), V(x + 0.16, 0.92, 0.5 + 0.06 * j), V(x * 0.7 + 0.34, 0.98, 0.05 + 0.1 * j), V(x * 0.6 + 0.42, 0.84, -0.42)], 0.8, tone(i), 0.62 - Math.abs(x) * 0.3 + 0.2 * j); }
          for (let i = 0; i < 9; i++) { const x = -0.5 + i * 0.13, j = rr() - 0.5; comb([V(x * 0.8, 0.95, 0.1), V(x * 0.9 + 0.14, 0.92, -0.35), V(x + 0.12, 0.62 + 0.05 * j, -0.75)], 0.8, tone(i + 1), 0.15); } }
        else if (cut === 'quiff') { const n = 11; for (let i = 0; i < n; i++) { const u = (i / (n - 1) - 0.5) * 2, x = u * 0.62, j = rr() - 0.5; comb([V(x * 0.95, root(x * 0.95, 0.8 - Math.abs(u) * 0.2), 0.8 - Math.abs(u) * 0.2), V(x, 0.9, 0.55), V(x * 1.02 + 0.03, 0.98, 0.12 + j * 0.05), V(x * 0.9, 0.88, -0.45)], 0.92, tone(i), 0.5 - Math.abs(u) * 0.25); } }
        else if (cut === 'bigcurl') { curls(130, 0.04, 1.05, 0.9); for (let i = 0; i < 46; i++) { const a = Math.PI * (0.36 + (i % 23) / 22 * 1.28), lv = i < 23 ? -0.3 : -0.75, k = rr(); ellipsoid(R, vadd(hc, vmul(toView(V(Math.sin(a) * (1.12 + 0.1 * k), lv - 0.25 * k, Math.cos(a) * (1.1 + 0.1 * k))), hr)), 1.05 + 0.4 * k, 1.0 + 0.3 * k, () => tone(i), ID.hair); } }      // v457: a big head of long curls
        else if (cut === 'slickback' || cut === 'long' || cut === 'tied' || cut === 'halfup') {
          const n = 13, up = cut === 'slickback' ? 0.2 : cut === 'halfup' ? 0.16 : cut === 'long' ? 0.12 : 0; for (let i = 0; i < n; i++) { const u = (i / (n - 1) - 0.5) * 2, x = u * 0.84, part = cut === 'long' ? 0.14 * Math.sign(u || 1) : 0; comb([V(x * 0.82, Math.max(0.3, root(x * 0.82, 0.74 - Math.abs(u) * 0.32)), 0.74 - Math.abs(u) * 0.32), V(x * 0.95 + part, 0.95 - Math.abs(u) * 0.22, 0.2), V(x * 0.82 + part, 0.78 - Math.abs(u) * 0.28, -0.62), V(x * 0.6, cut === 'tied' || cut === 'halfup' ? 0.5 : 0.05, -0.95)], cut === 'tied' ? 0.6 : cut === 'halfup' ? 0.8 : 0.88, tone(i), up); }
          if (cut === 'long') for (let i = 0; i < 15; i++) hang(Math.PI * (0.5 + i / 14), 0.25, -0.95 - rr() * 0.3, 1.15, 0.5, tone(i), 1.06);
          if (cut === 'slickback') for (let i = 0; i < 9; i++) hang(Math.PI * (0.68 + i / 8 * 0.64), 0.0, -0.5 - rr() * 0.18, 0.85, 0.4, tone(i), 1.0);
          if (cut === 'halfup') {      // v457: the top is tied at the crown, the rest falls behind the ears to the shoulders
            for (let i = 0; i < 17; i++) hang(Math.PI * (0.56 + i / 16 * 0.88), 0.22, -1.2 - rr() * 0.28, 1.05, 0.5, tone(i), 1.05); for (let i = 0; i < 9; i++) hang(Math.PI * (0.66 + i / 8 * 0.68), 0.3, -1.05 - rr() * 0.2, 1.0, 0.55, tone(i + 1), 1.18);
            const K = at(V(0, 0.6, -0.86), 0.9), K2 = at(V(0, 0.62, -0.9), 2.1); capsule(R, K, K2, 1.0, 1.25, () => shade(L.hair, -0.3), ID.hair); ellipsoid(R, vadd(K2, toView(V(0, 0.4, -0.6))), 1.9, 1.75, () => L.hair, ID.hair); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; lock([vadd(K2, toView(V(Math.cos(a) * 1.1, Math.sin(a) * 1.0 + 0.4, 0.2))), vadd(K2, toView(V(Math.cos(a + 0.9) * 1.6, Math.sin(a + 0.9) * 1.4 + 0.4, -0.9)))], 0.8, 0.5, tone(i)); } }
          if (cut === 'tied') { ellipsoid(R, at(V(0, 0.72, -0.8), 1.5), 2.1, 1.9, () => L.hair, ID.hair); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; lock([at(V(0, 0.72, -0.8), 0.6), vadd(at(V(0, 0.72, -0.8), 1.9), toView(V(Math.cos(a) * 1.7, Math.sin(a) * 1.5, -0.2)))], 0.8, 0.5, tone(i)); } } }
        else if (cut === 'mohawk') for (let i = 0; i < 12; i++) { const th = -0.9 + i / 11 * 2.3; lock([at(V((rr() - 0.5) * 0.2, Math.cos(th), -Math.sin(th)), -0.4), at(V((rr() - 0.5) * 0.2, Math.cos(th), -Math.sin(th)), 1.7)], 1.0, 0.5, tone(i)); }
      }
      if (style === 'bun' && !TR && !L.flat) { ellipsoid(R, vadd(hc, vmul(toView(V(0, 0.95, -0.45)), hr)), 3.4, 3.1, () => L.hair, ID.hair); ellipsoid(R, vadd(hc, vmul(toView(V(0, 1.05, -0.4)), hr)), 2.0, 1.6, () => L.hairL, ID.hair); }   // top knot, seen from the front too
      if (style === 'mohawk' && !TR && !L.flat) capsule(R, vadd(hc, vmul(toView(V(0, 0.95, 0.5)), hr)), vadd(hc, vmul(toView(V(0, 0.8, -0.7)), hr)), 1.7, 1.5, () => L.hairL, ID.hair);
      if (style === 'dreads' && !TR && !L.flat) [-0.7, -0.35, 0, 0.35, 0.7].forEach(x => capsule(R, vadd(hc, vmul(toView(V(x, 0.2, -0.78)), hr)), vadd(hc, vmul(toView(V(x * 1.15, -1.1, -0.72)), hr)), 1.5, 1.2, () => L.hair, ID.hair));
      if (style === 'long' && !TR && !L.flat) capsule(R, vadd(hc, vmul(toView(V(0, -0.1, -0.8)), hr)), vadd(hc, vmul(toView(V(0, -1.25, -0.6)), hr)), 4.0, 3.4, () => L.hair, ID.hair);
    }
    if (L.band && TR) { const bp = i => { const a = i / 14 * TAU, z = Math.cos(a), y = 0.42 + 0.12 * z; return vadd(hc, vmul(toView(vmul(vnorm(V(Math.sin(a), y, z)), 1.07)), hr)); }; for (let i = 0; i < 14; i++) capsule(R, bp(i), bp(i + 1), 0.95, 0.95, () => L.band, ID.hair); }   // v413: one band all the way round
    else if (L.band) [-0.78, -0.4, 0, 0.4, 0.78].forEach(x => ellipsoid(R, vadd(hc, vmul(toView(V(x, 0.5 - Math.abs(x) * 0.12, Math.sqrt(Math.max(0.05, 1 - x * x - 0.25)))), hr * 1.01)), 1.5, 1.3, () => L.band, ID.hair));   // headband
    if (L.full && !TR) ellipsoid(R, vadd(hc, vmul(toView(TR ? V(0, -0.74, 0.34) : V(0, -0.72, 0.5)), hr)), TR ? 3.7 : 4.4, TR ? 2.5 : 3.4, () => L.hairD, ID.hair);   // full beard
    const lp = (x, y, z) => vadd(hc, vmul(toView(skull(V(x, y, z))), hr));
    if (TR) { [1, -1].forEach(sg => ellipsoid(R, lp(sg * 1.0, -0.06, -0.1), 0.85, 1.35, () => sk, ID.head)); ellipsoid(R, lp(0, -0.17, 0.99), 0.72, 0.8, () => sk, ID.head); capsule(R, lp(0, 0.06, 0.95), lp(0, -0.12, 0.985), 0.42, 0.55, () => sk, ID.head); }
    else [1, -1].forEach(sg => ellipsoid(R, vadd(hc, vmul(toView(V(sg * 0.98, -0.05, -0.08)), hr)), 1.25, 1.55, () => sk, ID.head));
    if (!TR) ellipsoid(R, vadd(hc, vmul(toView(V(0, -0.14, 1)), hr)), FV.nrx, FV.nry * 1.15, () => sk, ID.head);
    if (HD && !TR && !(L.beard || L.full)) ellipsoid(R, vadd(J.neck, V(0, B.neck * 0.55, 0.35)), 2.0, 1.1, () => shade(sk, -0.2), ID.head);   // v264: the jaw's shadow on the neck
    if (HD && !TR) {                                                                                // v127 detail: jaw, shirt collar rib
      ellipsoid(R, vadd(hc, vmul(toView(TR ? V(0, -0.72, 0.36) : V(0, -0.74, 0.5)), hr)), 2.9, 1.5, () => (L.beard ? L.hairD : sk), ID.head);
      ellipsoid(R, vadd(J.neck, V(0, 0.2, 0.3)), 3.5, 1.3, () => L.trim, ID.body);
    }

    // face details, stamped as pixels where the head surface is visible
    const fc = toView(V(0, 0, 1));
    const put = (i, hex) => { const c = rgb(hex), o = i * 4; R.col[o] = c[0]; R.col[o + 1] = c[1]; R.col[o + 2] = c[2]; };
    const stamp = (l, hex, out) => {
      const n = toView(vnorm(l));
      if (n.z < 0.2) return;
      const px = Math.floor(R.ox + (hc.x + n.x * hr) * scale), py = Math.floor(R.oy - (hc.y + n.y * hry) * scale);
      if (px < 1 || px >= R.W - 1 || py < 0 || py >= R.H) return;
      const i = py * R.W + px;
      if (R.id[i] !== ID.head) return;
      put(i, hex);
      if (HD && out === 'white' && R.id[i + R.W] === ID.head) put(i + R.W, hex);   // HD: eyes two pixels tall so they survive the filter
      if (out) {                                                             // second pixel: outward (eye white, brow) or sideways (mouth)
        const dir = out === 'side' ? 1 : (Math.sign(n.x - fc.x) || 1);
        if ((out !== 'side' || Math.abs(fc.x) < 0.5) && R.id[i + dir] === ID.head) put(i + dir, out === 'white' ? '#f5f5f0' : hex);
      }
    };
    if (TR && !TR.bake) return null;
    const fpx = TR ? 150 : hr * scale;                                                   // head radius in pixels: big heads (cards, close-ups) get a full face
    if (fpx >= 7) {
      // v194 (JODIO: "more realistic faces with a mouth and details"): every feature is painted pixel by pixel on the visible face surface
      const dot = (lx, ly, hex) => { const lz2 = 1 - lx * lx - ly * ly; if (lz2 <= 0.05) return; if (TR) { if (lx * lx + ly * ly < 0.74) TR.face(lx, ly, hex); return; } const n = toView(V(lx, ly, Math.sqrt(lz2)));
        if (n.z < 0.12) return; const px = Math.floor(R.ox + (hc.x + n.x * hr) * scale), py = Math.floor(R.oy - (hc.y + n.y * hry) * scale);
        if (px < 0 || px >= R.W || py < 0 || py >= R.H) return; const i = py * R.W + px; if (R.id[i] === ID.head) put(i, hex); };
      const st = 0.6 / fpx, area = (x0, x1, y0, y1, fn) => { for (let y = y0; y <= y1; y += st) for (let x = x0; x <= x1; x += st) { const c = fn(x, y); if (c) dot(x, y, c); } };
      const dark = lum(sk) < 0.35, skD = shade(sk, -0.16), skC = shade(sk, -0.07), skDD = shade(sk, -0.3), skL = shade(sk, dark ? 0.12 : 0.1);
      const browC = lum(L.hair) > 0.4 ? shade(L.hair, -0.25) : L.hairD;
      const lip = dark ? shade(sk, -0.22) : '#b5655a', lipL = dark ? shade(sk, -0.08) : '#c97a6c', iris = L.eye || '#3a2618';
      const beardOn = L.beard || L.full;
      // cheekbone and jaw shading, a lighter forehead and nose bridge


      [1, -1].forEach(sg => {
        const ex = sg * FV.ex, ey = FV.ey;
        area(ex - 0.2, ex + 0.2, ey + 0.06, ey + 0.16, (x, y) => (Math.abs(x - ex) < 0.19 ? skC : null));                                 // eye socket shadow
        area(ex - FV.ew, ex + FV.ew, ey - FV.eh, ey + FV.eh, (x, y) => { const u = (x - ex) / FV.ew, v = (y - ey) / FV.eh; if (u * u + v * v > 1) return null;
          const r = Math.hypot((x - ex) / 0.075, (y - ey) / 0.075); return r < 0.45 ? '#0c0808' : r < 0.82 ? iris : r < 1 ? shade(iris, -0.4) : '#f2efe8'; });                // white, iris with a darker limbal ring, pupil
        area(ex - 0.2, ex + 0.2, ey + 0.01, ey + 0.15, (x, y) => { const u = (x - ex) / (FV.ew + 0.02), yc = ey + FV.eh * 1.02 * Math.sqrt(Math.max(0, 1 - u * u * 0.92)); return Math.abs(u) < 1 && Math.abs(y - yc) < 0.02 ? '#20140f' : null; });                          // upper lid line and lashes
        dot(ex - sg * 0.03, ey + 0.03, '#ffffff');                                                                                          // catch light
        area(ex - 0.24, ex + 0.24, 0.16, 0.44, (x, y) => { const u = (x - ex) / 0.24; const yc = FV.by + 0.05 * (1 - u * u) + sg * (x - ex) * FV.bt; return Math.abs(u) <= 1 && Math.abs(y - yc) < FV.bw + 0.02 * (1 - Math.abs(u)) ? browC : null; });   // eyebrow, thicker in the middle
      });
      area(-0.06, 0.14, -0.28, 0.0, (x, y) => (x > FV.nw && x < FV.nw + 0.07 && y > -0.24 ? skD : null));                                         // nose side shadow
      area(-0.14, 0.14, -0.33, -0.2, (x, y) => { const ax = Math.abs(x); if (ax > FV.nw - 0.01 && ax < FV.nw + 0.06 && y < -0.28) return skDD; if (ax < 0.05 && y > -0.26 && y < -0.2) return skL; return null; });   // nostrils, tip highlight
      area(-0.2, 0.2, -0.43, -0.37, (x, y) => (Math.abs(x) < 0.04 ? skD : null));                                                         // philtrum
      if (anim === 'up' || anim === 'cross' || /^celeb/.test(anim)) {                                                                     // celebrating: mouth open, teeth showing
        area(-0.22, 0.22, -0.66, -0.44, (x, y) => { const u = x / 0.21, v = (y + 0.55) / 0.1; const e = u * u + v * v; if (e > 1.15) return null; if (e > 0.8) return lip; return y > -0.5 ? '#f4f1ea' : '#3a1210'; });
      } else {
        area(-0.3, 0.3, -0.62, -0.4, (x, y) => { const u = x / FV.mw; if (Math.abs(u) > 1) return null; const mid = FV.my - 0.015 * u * u;
          if (Math.abs(y - mid) < 0.022) return '#4a1c18';                                                                                // the line between the lips
          if (y > mid && y < mid + FV.lu && Math.abs(u) < 0.85) return lip;                                                                // upper lip
          if (y < mid && y > mid - FV.ll && Math.abs(u) < 0.8) return y > mid - FV.ll / 2 ? lipL : lip;                                        // fuller lower lip
          return null; });
        area(-0.12, 0.12, -0.68, -0.6, (x, y) => (!beardOn && Math.abs(x) < 0.1 && y > -0.64 ? skD : null));                             // shadow under the lower lip
      }
      [1, -1].forEach(sg => area(-1, 1, -0.3, 0.2, (x, y) => (Math.abs(x - sg * 0.93) < 0.05 && y > -0.2 && y < 0.1 ? skDD : null)));  // ear inner shadow
      // v264 (JODIO: "more like a 1:1 copy, same look, just add the details"): tear ducts, lower lash line, smile lines, temples, forehead and chin light, under-chin shadow, ear rim
      [1, -1].forEach(sg => {
        const ex = sg * FV.ex, ey = FV.ey;
        dot(ex - sg * 0.185, ey - 0.005, dark ? shade(sk, 0.12) : '#d98a80');                                                              // tear duct
        area(ex - 0.15, ex + 0.15, ey - 0.095, ey - 0.075, (x, y) => (Math.abs(x - ex) < 0.15 ? skC : null));                              // lower lid line
        area(0.14, 0.3, -0.52, -0.26, (x, y) => (Math.abs((x - 0.14) - (-0.26 - y) * 0.55) < 0.018 ? skC : null));                         // smile line from nose to mouth corner (mirrored below)

      });
      [-1].forEach(sg => area(-0.3, -0.14, -0.52, -0.26, (x, y) => (Math.abs((-x - 0.14) - (-0.26 - y) * 0.55) < 0.018 ? skC : null)));


      [1, -1].forEach(sg => area(sg * 0.9, sg * 1.0, -0.22, 0.08, (x, y) => ((Math.abs(x) - 0.9) > 0.07 ? skL : null)));                    // ear rim light
    } else if (scale >= 0.45) {
      [1, -1].forEach(sg => { stamp(V(sg * 0.4, 0.04, 0.92), '#1a1010', 'white'); stamp(V(sg * 0.4, 0.3, 0.87), L.hairD, scale >= 0.9 ? 'brow' : null); });
      stamp(V(0, -0.47, 0.88), anim === 'up' ? '#5a1a18' : '#8a3a30', 'side');
    }
    return R;
  }

  /** v413: hand every solid of the figure to `out` (js/figgl.js). `pose` overrides the animation, so poses can be blended. */
  const numMix = (a, b, k) => { if (typeof b === 'number') return typeof a === 'number' ? a + (b - a) * k : b; if (!b || typeof b !== 'object') return b; const o = {}; for (const n in b) o[n] = numMix(a && a[n], b[n], k); if (a && typeof a === 'object') for (const n in a) if (!(n in b) && typeof a[n] === 'number') o[n] = a[n] * (1 - k); return o; };
  function trace(L, out, anim, t, yaw, pose) {
    const hd = HD, jt = JOINTS; HD = true; JOINTS = true; TR = out; trPose = pose || null;
    try { renderFigure(L, anim || 'idle', t, yaw, !!L.gloves, 1); } finally { HD = hd; JOINTS = jt; TR = null; trPose = null; }
  }
  /**
   * v415: a new running cycle, built from how the leg really swings instead of where the foot should be. For each gait: thigh and knee angles (degrees) through one
   * stride of one leg, starting at foot strike; the hips ride on whichever leg is down and float between steps; arms answer the opposite leg.
   */
  const CYC = {      // [phase, thigh forward, knee bend, foot (toes down +)]
    walk: [[0, 23, 4, -0.22], [0.14, 14, 14, 0], [0.32, 0, 6, 0], [0.5, -16, 10, 0.18], [0.62, -14, 40, 0.62], [0.76, 12, 58, 0.3], [0.89, 26, 24, -0.12]],
    jog: [[0, 26, 12, -0.14], [0.12, 14, 36, 0], [0.31, -18, 15, 0.35], [0.41, -28, 34, 0.9], [0.56, -8, 94, 1.0], [0.71, 30, 96, 0.4], [0.86, 48, 50, -0.08]],      // v447: from slow-motion film of players in training: a real push off the toes and a longer float
    sprint: [[0, 22, 16, 0.12], [0.09, 4, 32, 0.08], [0.22, -30, 10, 0.6], [0.32, -54, 12, 1.1], [0.46, -34, 104, 1.1], [0.62, 34, 134, 0.55], [0.79, 88, 98, 0.05], [0.91, 58, 34, -0.06]],   // v418: he pushes from behind his body, folds the heel up to the seat, then drives the knee
    reach: [[0, 38, 8, 0.1], [0.14, 18, 36, 0], [0.32, -10, 28, 0.25], [0.43, -18, 42, 0.7], [0.58, -2, 80, 0.7], [0.74, 30, 78, 0.2], [0.86, 50, 44, 0.05], [0.95, 48, 10, 0.25]],
    dribble: [[0, 27, 20, -0.05], [0.14, 14, 46, 0], [0.32, -14, 28, 0.3], [0.43, -23, 42, 0.8], [0.58, -3, 86, 0.8], [0.74, 32, 82, 0.2], [0.88, 42, 46, -0.1]],
  };
  const BODY = { walk: { lean: 0.03, fly: 0, arm: 0.42, mid: 0.02, elbow: 0.42, twist: 0.13, sway: 0.5, wide: 0.1 }, jog: { lean: 0.3, fly: 2.6, arm: 1.05, mid: -0.06, elbow: 1.5, twist: 0.3, sway: 0.5, wide: 0.17 },
    sprint: { lean: 0.74, fly: 4.4, arm: 1.75, mid: -0.12, elbow: 1.55, twist: 0.5, sway: 0.25, wide: 0.1 }, dribble: { lean: 0.32, fly: 1.4, arm: 0.9, mid: -0.05, elbow: 1.05, twist: 0.24, sway: 0.7, wide: 0.52 } };
  const cyc = (K, ph, j) => {                                                    // periodic Catmull-Rom: no corners anywhere in the stride
    const n = K.length; ph = ((ph % 1) + 1) % 1; let i = n - 1; while (i > 0 && K[i][0] > ph) i--; const g = q => K[((q % n) + n) % n], T = q => g(q)[0] + Math.floor(q / n), t0 = T(i), t1 = T(i + 1), h = t1 - t0, u = (ph - t0) / h;
    const m0 = (g(i + 1)[j] - g(i - 1)[j]) / (T(i + 1) - T(i - 1)) * h, m1 = (g(i + 2)[j] - g(i)[j]) / (T(i + 2) - T(i)) * h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * g(i)[j] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * g(i + 1)[j] + (u3 - u2) * m1; };
  function runPose(name, t, L) {
    const b = BODY[name], q = L.run || {}, w = name === 'sprint' ? 1 : name === 'walk' ? 0.35 : 0.6, m = f => 1 + ((f || 1) - 1) * w, D = Math.PI / 180;
    const leg = off => { const K = off && name === 'dribble' ? CYC.reach : CYC[name], ph = t + off, a = cyc(K, ph, 1) * D * m(q.stride), k = Math.max(0.03, cyc(K, ph, 2) * D * m(q.lift)); return { y: -Math.cos(a) * B.thigh - Math.cos(a - k) * B.shin, z: Math.sin(a) * B.thigh + Math.sin(a - k) * B.shin, p: cyc(K, ph, 3), a }; };
    const l = leg(0), r = leg(0.5), toe = o => o.y - 3.3 * Math.sin(clamp(o.p, 0, 1.1)), low = -Math.log(Math.exp(-toe(l) * 1.4) + Math.exp(-toe(r) * 1.4)) / 1.4,      // up on the toes at push-off: the hips rise into the flight instead of sinking
      fl = b.fly * m(q.bob) * Math.max(0, Math.sin(2 * TAU * (t - (name === 'sprint' ? 0.27 : 0.31)))) , hipY = Math.min(B.hipH + 1.6, B.ankle - low + fl);
    const c = Math.cos(TAU * t), sd = Math.cos(TAU * (t - 0.14)), dr = name === 'dribble', tw = b.twist * m(q.twist);
    const swL = Math.cos(TAU * (t + 0.5 - 0.8)), swR = -swL, arm = (s, o) => { const A = b.arm * m(q.arm), pitch = b.mid + (s > 0 ? A * 0.78 : A) * s + b.lean * 0.4; return { pitch, roll: b.wide + (q.wide || 0) * w + 0.05 * o, elbow: Math.max(0.12, b.elbow * m(q.elbow) + (s > 0 ? 0.12 : -0.3) * s * s * (name === 'walk' ? 0.4 : 1)) }; };
    const foot = (o, s) => ({ x: s * (B.hipW + (dr ? 0.6 : 0.05)), y: hipY + o.y, z: o.z, pitch: o.p, yaw: s * 0.06 });
    return { pelvis: V(b.sway * sd, hipY, 0), lean: b.lean + (q.lean || 0) * w, roll: 0.03 * sd + (q.sway || 0) * w * sd, yaw: -tw * 0.7 * c, twist: tw * c, head: { down: (dr ? 0.55 : 0.02) + 0.03 * Math.cos(2 * TAU * t) - b.lean * (name === 'sprint' ? 0.75 : 0.4) }, footL: foot(l, 1), footR: foot(r, -1), armL: arm(swL, 1), armR: arm(swR, 1) };
  }

  /* ============================ CLIPS (v416) ============================
   * Whole-body moves on the 15-part rig. A clip is a few key poses; every joint follows a smooth curve through them (monotone, so nothing overshoots).
   * Leg angles in degrees: a = thigh forward, k = knee bent, o = leg out to the side, f = toes down, w = foot turned out. l/r = left/right leg, arms: p = forward, r = out, e = elbow, h = wrist.
   * The hips always ride on the lower foot, plus `up` when he leaves the ground. Written for a right-footer; mirrored for left-footers.
   */
  const C0 = { dv: 0, hp: 0, x: 0, z: 0, up: 0, ln: 0.06, rl: 0, yw: 0, tw: 0, hd: 0.05, sp: 0, fl: 0, la: 4, lk: 8, lo: 5, lf: 0, lw: 8, lt: 0, ra: 4, rk: 8, ro: 5, rf: 0, rw: 8, rt: 0, Lp: 0.12, Lr: 0.24, Le: 0.4, Lh: 0.2, Rp: 0.12, Rr: 0.24, Re: 0.4, Rh: 0.2, Lc: 0, Rc: 0 };
  const CLIPS = {
    // v421, from coaching guides: he steps in with the standing foot beside the ball and pointing at his man, the hip opens until the inside of the boot faces the ball (knee and toes out, toe up, ankle stiff),
    // the leg swings straight through from the hip with the chest over the ball and the eyes on it, the boot stays square on its way to the target, then the head comes up and he steps out of it on that foot
    pass: { d: 0.9, c: 0.42, k: [[0, { ra: -10, rk: 26, ro: 8, rw: 20, rt: 14, la: 24, lk: 10, lw: 2, tw: 0.22, yw: -0.12, Lp: -0.2, Lr: 0.45, Le: 0.35, Rp: 0.3, Rr: 0.4, Re: 0.6, ln: 0.1, hd: 0.45, rl: 0.02 }], [0.2, { ra: -34, rk: 54, ro: 17, rw: 72, rt: 56, rf: -0.12, la: 11, lk: 26, tw: 0.42, yw: -0.4, Lp: -0.62, Lr: 0.85, Rp: 0.5, Rr: 0.5, ln: 0.14, hd: 0.62, rl: 0.1 }], [0.33, { ra: -4, rk: 46, ro: 15, rw: 86, rt: 74, rf: -0.2, la: 3, lk: 31, tw: 0.12, yw: -0.2, Lp: -0.25, Lr: 0.9, Rp: 0.15, ln: 0.2, rl: 0.13 }], [0.42, { ra: 17, rk: 46, ro: 12, rw: 88, rt: 78, rf: -0.22, la: -2, lk: 21, tw: -0.08, yw: -0.02, Lp: 0.12, Lr: 0.8, Rp: -0.15, ln: 0.24, hd: 0.66, rl: 0.12 }], [0.56, { ra: 56, rk: 34, ro: 4, rw: 84, rt: 70, rf: -0.26, la: -9, lk: 15, tw: -0.36, yw: 0.18, Lp: 0.55, Lr: 0.6, Rp: -0.5, Rr: 0.5, ln: 0.2, hd: 0.36, rl: 0.06 }], [0.68, { ra: 58, rk: 52, ro: 1, rw: 60, rt: 46, rf: -0.15, la: -17, lk: 14, tw: -0.4, yw: 0.2, Lp: 0.6, Lr: 0.45, Rp: -0.55, ln: 0.16, hd: 0, rl: 0.02 }], [0.84, { ra: 30, rk: 20, ro: 3, rw: 16, rt: 8, rf: 0, la: -24, lk: 26, tw: -0.18, yw: 0.05, Lp: 0.25, Rp: -0.2, ln: 0.14, hd: -0.05, rl: 0 }], [1, { ra: 8, rk: 18, ro: 5, rw: 8, rt: 0, la: -8, lk: 28, lw: 8, tw: 0, yw: 0, Lp: 0.1, Lr: 0.3, Rp: 0.1, Rr: 0.3, ln: 0.1, hd: 0.05 }]] },
    pass1: { d: 0.74, c: 0.36, k: [[0, { ra: -4, rk: 30, ro: 13, rw: 52, rt: 40, rf: -0.12, la: 10, lk: 22, lw: 2, tw: 0.2, yw: -0.25, Lp: -0.25, Lr: 0.75, Le: 0.3, Rp: 0.25, Rr: 0.6, Re: 0.4, ln: 0.12, hd: 0.55, rl: 0.08 }], [0.18, { ra: -16, rk: 40, ro: 17, rw: 80, rt: 68, rf: -0.2, la: 4, lk: 30, tw: 0.26, yw: -0.32, Lp: -0.4, Lr: 0.95, Rp: 0.32, Rr: 0.75, ln: 0.16, rl: 0.13 }], [0.36, { ra: 17, rk: 46, ro: 12, rw: 88, rt: 78, rf: -0.24, la: -1, lk: 21, tw: -0.05, yw: -0.02, Lp: 0.05, Rp: -0.1, ln: 0.2, hd: 0.64, rl: 0.12 }], [0.54, { ra: 46, rk: 34, ro: 5, rw: 82, rt: 66, rf: -0.24, la: -8, lk: 16, tw: -0.24, yw: 0.12, Lp: 0.35, Lr: 0.65, Rp: -0.35, Rr: 0.6, hd: 0.2, rl: 0.05 }], [0.76, { ra: 26, rk: 24, ro: 3, rw: 24, rt: 14, rf: 0, la: -16, lk: 24, tw: -0.12, yw: 0.04, hd: -0.05, rl: 0 }], [1, { ra: 8, rk: 18, ro: 5, rw: 8, rt: 0, la: -8, lk: 22, lw: 8, tw: 0, yw: 0, Lp: 0.1, Lr: 0.3, Rp: 0.1, Rr: 0.3, ln: 0.1, hd: 0.05 }]] },
    // a firm pass: the same inside-of-the-boot strike from a longer last step and a bigger swing; the weight goes through the ball and he lands on the foot he hit it with
    drive: { d: 0.98, c: 0.42, k: [[0, { ra: -16, rk: 32, ro: 9, rw: 22, rt: 16, la: 34, lk: 8, lw: 2, tw: 0.36, yw: -0.2, Lp: -0.4, Lr: 0.7, Le: 0.3, Rp: 0.45, Rr: 0.4, Re: 0.7, ln: 0.06, hd: 0.45, rl: 0.05 }], [0.2, { ra: -46, rk: 74, ro: 20, rw: 66, rt: 54, rf: -0.05, la: 15, lk: 24, tw: 0.72, yw: -0.5, Lp: -0.85, Lr: 1.15, Rp: 0.68, ln: 0.1, hd: 0.6, rl: 0.15 }], [0.33, { ra: 0, rk: 66, ro: 17, rw: 76, rt: 66, rf: -0.12, la: 4, lk: 32, tw: 0.25, yw: -0.18, Lp: -0.4, Lr: 1.15, Rp: 0.2, ln: 0.22, rl: 0.17 }], [0.42, { ra: 20, rk: 44, ro: 13, rw: 80, rt: 68, rf: -0.15, la: -4, lk: 22, tw: -0.12, yw: 0.05, Lp: 0.15, Lr: 0.95, Rp: -0.25, ln: 0.3, hd: 0.64, rl: 0.14 }], [0.58, { ra: 68, rk: 22, ro: -3, rw: 58, rt: 42, rf: -0.1, la: -18, lk: 18, tw: -0.58, yw: 0.32, Lp: 0.8, Lr: 0.55, Le: 0.6, Rp: -0.75, Rr: 0.55, ln: 0.26, hd: 0.25, rl: 0.05, up: 0.7 }], [0.72, { ra: 48, rk: 30, ro: 0, rw: 26, rt: 14, rf: 0, la: -30, lk: 40, tw: -0.45, yw: 0.2, Lp: 0.6, Rp: -0.55, ln: 0.24, hd: 0, rl: 0, up: 0.3 }], [0.86, { ra: 18, rk: 24, ro: 4, rw: 10, rt: 0, la: -20, lk: 62, tw: -0.12, yw: 0.05, Lp: 0.15, Rp: -0.1, ln: 0.2, up: 0 }], [1, { ra: -4, rk: 20, ro: 5, rw: 8, la: 18, lk: 40, lw: 8, tw: 0, yw: 0, Lp: -0.1, Lr: 0.3, Rp: 0.15, Rr: 0.3, ln: 0.14, hd: 0.05 }]] },
    long: { d: 1.04, c: 0.42, k: [[0, { ra: -24, rk: 44, ro: 14, la: 44, lk: 6, lf: -0.2, rl: 0.12, tw: 0.7, yw: -0.4, Lp: -0.5, Lr: 1.3, Le: 0.15, Rp: 0.55, Rr: 0.6, Re: 0.5, ln: -0.06, hd: 0.45, up: 0.4 }], [0.21, { ra: -64, rk: 124, ro: 24, la: 14, lk: 26, lf: 0, rl: 0.3, tw: 1.15, yw: -0.6, Lp: -1.0, Lr: 1.75, Le: 0.06, Rp: 0.9, ln: -0.14, hd: 0.6, up: 0 }], [0.33, { ra: 6, rk: 100, ro: 18, la: 2, lk: 36, rl: 0.36, tw: 0.5, yw: -0.15, Lp: -0.5, Rp: 0.3, ln: -0.12 }], [0.42, { ra: 27, rk: 18, ro: 13, rw: 24, rt: 16, rf: 0.6, la: -6, lk: 26, rl: 0.34, tw: -0.1, yw: 0.12, Lp: 0.1, Lr: 1.6, Rp: -0.35, ln: -0.2, hd: 0.55 }], [0.52, { ra: 66, rk: 2, ro: 4, rf: 0.5, la: -14, lk: 10, tw: -0.55, yw: 0.32, Lp: 0.6, Rp: -0.8, ln: -0.32, hd: 0, up: 1 }], [0.66, { ra: 104, rk: 8, ro: -14, rw: 8, rt: 0, la: -20, lk: 10, lf: 0.6, tw: -0.95, yw: 0.45, Lp: 1.15, Lr: 0.95, Le: 0.3, Rp: -1.15, Rr: 0.9, Re: 0.2, ln: -0.36, hd: -0.4, up: 2.4, rl: 0.16 }], [0.8, { ra: 62, rk: 34, ro: -8, rf: 0.1, tw: -0.6, yw: 0.25, la: -16, lk: 24, lf: 0, Lp: 0.7, Rp: -0.7, ln: -0.12, up: 0.4 }], [1, { ra: 10, rk: 22, ro: 5, rf: 0, la: -8, lk: 22, rl: 0, tw: 0, yw: 0, ln: 0.1, Lp: 0.1, Lr: 0.4, Le: 0.5, Rp: 0.1, Rr: 0.4, Re: 0.5, hd: -0.1, up: 0 }]] },
    cross: { d: 1.04, c: 0.42, k: [[0, { ra: -10, rk: 46, ro: 26, la: 40, lk: 8, lw: -18, rl: 0.16, yw: -0.75, tw: 0.55, x: -1, Lp: -0.5, Lr: 1.35, Le: 0.15, Rp: 0.45, Rr: 0.7, Re: 0.5, ln: 0.04, hd: 0.3 }], [0.21, { ra: -52, rk: 122, ro: 42, la: 14, lk: 34, rl: 0.44, yw: -1.0, tw: 1.05, x: 0.8, Lp: -1.05, Lr: 1.75, Le: 0.06, Rp: 0.85, ln: -0.04, hd: 0.55 }], [0.33, { ra: 10, rk: 104, ro: 36, rw: 36, rt: 28, la: 2, lk: 42, rl: 0.52, yw: -0.4, tw: 0.5, x: 1.6, Lp: -0.5, Rp: 0.3, ln: 0.02 }], [0.42, { ra: 28, rk: 18, ro: 21, rw: 48, rt: 38, rf: 0.35, la: -5, lk: 34, rl: 0.5, yw: 0.05, tw: -0.12, Lp: 0.1, Lr: 1.6, Rp: -0.3, hd: 0.5 }], [0.5, { ra: 56, rk: 2, ro: -4, rw: 34, rt: 22, yw: 0.45, tw: -0.65, rl: 0.4, Lp: 0.7, Rp: -0.8, up: 0.8 }], [0.63, { ra: 80, rk: 14, ro: -40, rw: 20, rt: 6, rf: 0.3, la: -16, lk: 14, lf: 0.5, yw: 0.95, tw: -1.15, rl: 0.22, Lp: 1.25, Lr: 0.9, Le: 0.3, Rp: -1.15, Rr: 0.85, Re: 0.2, up: 2.6, hd: -0.15 }], [0.78, { ra: 40, rk: 44, ro: -30, rw: 10, rt: 0, rf: 0, la: -12, lk: 36, lf: 0, yw: 0.7, tw: -0.8, rl: 0.06, x: 0.4, Lp: 0.7, Rp: -0.7, up: 0.2, hd: -0.25 }], [1, { ra: 8, rk: 22, ro: 5, rw: 8, la: -8, lk: 26, lw: 8, rl: 0, yw: 0, tw: 0, x: 0, ln: 0.14, Lp: 0.1, Lr: 0.4, Le: 0.6, Rp: 0.1, Rr: 0.4, Re: 0.6, hd: -0.05 }]] },
    // v451: the cross on the run, by the line: no time to turn, he hooks it round himself at full stretch and spins off the ball
    crossrun: { d: 1.0, c: 0.4, k: [[0, { ra: -22, rk: 60, ro: 14, la: 40, lk: 22, rl: 0.1, yw: -0.2, tw: 0.45, Lp: -0.7, Lr: 0.9, Le: 0.5, Rp: 0.7, Rr: 0.5, Re: 0.9, ln: 0.34, hd: 0.3 }], [0.2, { ra: -46, rk: 126, ro: 36, la: 14, lk: 40, rl: 0.34, yw: -0.5, tw: 0.95, Lp: -1.0, Lr: 1.6, Le: 0.1, Rp: 0.85, Rr: 0.7, ln: 0.2, hd: 0.5 }], [0.31, { ra: 14, rk: 100, ro: 40, rw: 30, rt: 22, la: 0, lk: 46, rl: 0.56, yw: -0.1, tw: 0.35, Lp: -0.4, Rp: 0.2, ln: 0.12 }], [0.4, { ra: 34, rk: 16, ro: 30, rw: 44, rt: 34, rf: 0.3, la: -8, lk: 40, rl: 0.62, yw: 0.35, tw: -0.2, Lp: 0.15, Lr: 1.75, Rp: -0.35, hd: 0.45 }], [0.52, { ra: 66, rk: 6, ro: -8, rw: 26, rt: 12, la: -14, lk: 20, yw: 0.9, tw: -0.8, rl: 0.4, Lp: 0.9, Lr: 1.1, Rp: -0.95, Rr: 1.0, up: 2.2 }], [0.66, { ra: 58, rk: 40, ro: -36, rf: 0, la: -22, lk: 34, yw: 1.25, tw: -1.0, rl: 0.1, Lp: 1.1, Rp: -0.9, up: 1.6, hd: -0.2 }], [0.82, { ra: 10, rk: 50, ro: -10, rw: 8, rt: 0, la: 4, lk: 52, yw: 0.8, tw: -0.5, rl: -0.06, ln: 0.26, up: 0, Lp: 0.4, Lr: 1.0, Rp: -0.2, Rr: 1.1 }], [1, { ra: -6, rk: 28, ro: 5, la: 16, lk: 34, yw: 0, tw: 0, rl: 0, ln: 0.16, Lp: 0, Lr: 0.4, Le: 0.8, Rp: 0.1, Rr: 0.4, Re: 0.8, hd: 0 }]] },
    // v451: sold one way, gone the other: a big lunge and dip of the shoulder over the ball, then the inside of the same boot drags it back across and he goes with it
    fakecut: { d: 0.58, b: [[0, -1, 9.6], [0.42, -1.4, 10], [0.62, 4, 9.6], [0.8, 10, 11], [1, 8, 16]], k: [[0, { ra: 14, rk: 36, ro: 6, la: -8, lk: 34, ln: 0.26, hd: 0.4, tw: 0.15, Lp: 0.1, Lr: 0.8, Le: 0.5, Rp: -0.1, Rr: 0.8, Re: 0.5 }], [0.2, { ra: 30, rk: 34, ro: 26, rw: 20, la: -10, lk: 42, rl: -0.3, x: -3, tw: -0.45, yw: -0.25, ln: 0.32, up: 0.3, Lr: 1.3, Rr: 0.5 }], [0.4, { ra: 22, rk: 52, ro: 40, rw: 24, la: -6, lk: 40, lo: 14, rl: -0.52, x: -6, tw: -0.7, yw: -0.35, ln: 0.42, up: 0, Lr: 1.6, Le: 0.2, Rr: 0.35, hd: 0.15 }], [0.6, { ra: 26, rk: 34, ro: 6, rw: 66, rt: 40, la: -2, lk: 56, lo: 10, rl: 0.04, x: -2.4, tw: 0.2, yw: 0.1, hd: 0.55, Lr: 1.0, Rr: 1.2 }], [0.8, { ra: 16, rk: 40, ro: -18, rw: 40, rt: 10, la: 30, lk: 40, lo: 8, lw: 34, rl: 0.34, x: 1.6, tw: 0.4, yw: 0.4, ln: 0.44, Rr: 1.4, Lr: 0.6 }], [1, { ra: -28, rk: 30, ro: 8, rw: 8, rt: 0, la: 34, lk: 20, lo: 6, lw: 8, rl: 0.26, x: 0, tw: 0.2, yw: 0, ln: 0.5, hd: 0.1, Lp: -0.5, Lr: 0.4, Le: 1.2, Rp: 0.6, Rr: 0.4, Re: 1.2 }]] },
    trivela: { d: 0.8, c: 0.36, k: [[0, { ra: -16, rk: 50, ro: 2, rw: -24, rt: -14, la: 16, lk: 16, tw: 0.3, rl: -0.06, Lp: -0.4, Lr: 0.6, Rp: 0.33, Rr: 0.5, hd: 0.5 }], [0.2, { ra: -34, rk: 84, ro: -6, tw: 0.5, la: 7, lk: 26 }], [0.36, { ra: 18, rk: 16, ro: -6, rw: -46, rt: -30, rf: 0.5, la: -4, lk: 24, rl: -0.18, tw: -0.05 }], [0.58, { ra: 54, rk: 24, ro: 26, rw: -30, rt: -20, tw: 0.25, rl: -0.12, la: -16, lk: 14, Lp: 0.4, Rp: -0.2, Rr: 1.1, hd: 0 }], [1, { ra: 14, rk: 22, ro: 5, rw: 8, rt: 0, rf: 0, la: -8, lk: 16, rl: 0, tw: -0, Lp: 0.1, Lr: 0.3, Rp: 0.1, Rr: 0.3 }]] },
    chip: { d: 0.74, c: 0.36, k: [[0, { ra: -16, rk: 54, la: 14, lk: 18, tw: 0.3, Lp: -0.5, Lr: 0.8, Rp: 0.33, Rr: 0.6, ln: 0.1, hd: 0.6 }], [0.2, { ra: -28, rk: 80, la: 6, lk: 30 }], [0.36, { ra: 16, rk: 34, rf: 0.1, la: -3, lk: 34, ln: -0.1, tw: -0.05 }], [0.52, { ra: 34, rk: 46, ln: -0.24, la: -10, lk: 22, hd: -0.2, Lr: 1.1, Rr: 1.0 }], [1, { ra: 12, rk: 20, la: -8, lk: 16, ln: 0.06, tw: -0, Lp: 0.1, Lr: 0.3, Rp: 0.1, Rr: 0.3, hd: 0 }]] },
    heel: { d: 0.42, c: 0.4, k: [[0, { ra: 22, rk: 14, la: 2, lk: 18, ln: 0.12, hd: 0.5, tw: 0.2, Lp: 0.3, Lr: 0.6, Rp: 0.2, Rr: 0.6 }], [0.4, { ra: -14, rk: 52, tw: -0.35, ln: 0.2, la: 6, lk: 26 }], [0.62, { ra: -20, rk: 92, tw: -0.45, hd: 0.1 }], [1, { ra: 6, rk: 24, la: 0, lk: 14, tw: 0, ln: 0.08, Lp: 0.1, Lr: 0.3, Rp: 0.1, Rr: 0.3, hd: 0 }]] },
    // v418, from how a real instep shot works: a long last step with the chest open, hip back and heel high, the foot planted beside the ball, the thigh comes through first with the knee still
    // folded, slows down as the shin whips past it into the ball, then the leg carries on up, the opposite arm swings across, and he lands on the foot he shot with
    shot: { d: 0.94, c: 0.42, k: [[0, { ra: -16, rk: 36, ro: 8, la: 38, lk: 8, rl: 0.08, yw: -0.2, tw: 0.45, Lp: -0.5, Lr: 1.0, Le: 0.3, Rp: 0.5, Rr: 0.35, Re: 0.9, ln: -0.02, hd: 0.45 }], [0.19, { ra: -54, rk: 112, ro: 14, la: 17, lk: 20, rl: 0.18, yw: -0.4, tw: 0.95, Lp: -0.95, Lr: 1.45, Le: 0.15, Rp: 0.75, ln: -0.12, hd: 0.55 }], [0.32, { ra: 10, rk: 96, ro: 10, la: 3, lk: 32, tw: 0.4, yw: 0, Lp: -0.5, Lr: 1.4, Rp: 0.2, ln: 0.1, rl: 0.2 }], [0.42, { ra: 27, rk: 20, ro: 6, rf: 0.85, la: -5, lk: 30, tw: -0.15, yw: 0.22, Lp: 0.15, Lr: 1.15, Rp: -0.3, ln: 0.3, hd: 0.6, rl: 0.18 }], [0.49, { ra: 46, rk: 5, ro: 0, rf: 0.8, tw: -0.45, yw: 0.32, Lp: 0.55, Rp: -0.6, ln: 0.36, up: 0.4 }], [0.62, { ra: 84, rk: 12, ro: -14, rf: 0.5, la: -24, lk: 18, tw: -0.8, yw: 0.4, Lp: 1.0, Lr: 0.6, Le: 0.6, Rp: -0.95, Rr: 0.6, Re: 0.4, ln: 0.34, up: 2.4, hd: 0.2, rl: 0.08 }], [0.8, { ra: 34, rk: 24, ro: 0, rf: 0, la: -36, lk: 62, tw: -0.35, yw: 0.1, Lp: 0.4, Rp: -0.4, ln: 0.34, up: 0.4 }], [1, { ra: 0, rk: 24, ro: 5, la: 24, lk: 44, tw: 0, yw: 0, rl: 0, ln: 0.26, up: 0, hd: 0, Lp: -0.1, Lr: 0.3, Le: 1.1, Rp: 0.1, Rr: 0.3, Re: 1.1 }]] },
    // v421: a side-foot finish (placed, inside of the boot, body upright and calm) and a snap shot (almost no backlift, all in the shin)
    place: { d: 0.86, c: 0.42, k: [[0, { ra: -12, rk: 30, ro: 9, rw: 24, rt: 18, la: 26, lk: 10, lw: 2, tw: 0.3, yw: -0.2, Lp: -0.35, Lr: 0.8, Le: 0.3, Rp: 0.35, Rr: 0.45, Re: 0.6, ln: 0.06, hd: 0.45, rl: 0.05 }], [0.2, { ra: -36, rk: 62, ro: 21, rw: 74, rt: 60, rf: -0.1, la: 12, lk: 26, tw: 0.55, yw: -0.5, Lp: -0.7, Lr: 1.2, Rp: 0.55, Rr: 0.6, ln: 0.08, hd: 0.55, rl: 0.16 }], [0.33, { ra: 0, rk: 56, ro: 18, rw: 82, rt: 70, rf: -0.18, la: 3, lk: 30, tw: 0.2, yw: -0.2, Lp: -0.3, Lr: 1.25, Rp: 0.15, ln: 0.14, rl: 0.18 }], [0.42, { ra: 19, rk: 42, ro: 13, rw: 84, rt: 72, rf: -0.2, la: -3, lk: 22, tw: -0.1, yw: 0.02, Lp: 0.12, Lr: 1.05, Rp: -0.2, ln: 0.18, hd: 0.6, rl: 0.15 }], [0.58, { ra: 60, rk: 26, ro: -6, rw: 70, rt: 52, rf: -0.18, la: -14, lk: 16, tw: -0.5, yw: 0.34, Lp: 0.75, Lr: 0.7, Rp: -0.65, Rr: 0.7, ln: 0.12, hd: 0.15, rl: 0.06, up: 0.3 }], [0.78, { ra: 34, rk: 30, ro: 0, rw: 24, rt: 12, rf: 0, la: -20, lk: 22, tw: -0.28, yw: 0.12, Lp: 0.35, Rp: -0.3, hd: -0.1, rl: 0, up: 0 }], [1, { ra: 8, rk: 18, ro: 5, rw: 8, rt: 0, la: -8, lk: 24, lw: 8, tw: 0, yw: 0, Lp: 0.1, Lr: 0.35, Rp: 0.1, Rr: 0.35, ln: 0.1, hd: 0 }]] },
    snap: { d: 0.7, c: 0.34, k: [[0, { ra: -6, rk: 62, ro: 8, la: 14, lk: 20, tw: 0.3, yw: -0.15, Lp: -0.4, Lr: 1.0, Le: 0.4, Rp: 0.35, Rr: 0.6, Re: 0.7, ln: 0.16, hd: 0.5, rl: 0.06 }], [0.16, { ra: -14, rk: 96, ro: 10, la: 6, lk: 32, tw: 0.5, yw: -0.25, Lp: -0.65, Lr: 1.3, Rp: 0.5, rl: 0.12 }], [0.34, { ra: 24, rk: 30, ro: 6, rf: 0.8, la: -3, lk: 28, tw: -0.12, yw: 0.15, Lp: 0.15, Lr: 1.15, Rp: -0.25, ln: 0.3, hd: 0.6, rl: 0.12 }], [0.52, { ra: 58, rk: 12, ro: -6, rf: 0.6, la: -14, lk: 20, tw: -0.5, yw: 0.3, Lp: 0.7, Lr: 0.7, Rp: -0.6, ln: 0.26, up: 0.6, hd: 0.15, rl: 0.04 }], [0.76, { ra: 30, rk: 26, ro: 2, rf: 0, la: -20, lk: 40, tw: -0.2, yw: 0.08, Lp: 0.25, Rp: -0.2, up: 0, rl: 0 }], [1, { ra: 4, rk: 22, ro: 5, la: 6, lk: 30, tw: 0, yw: 0, Lp: 0, Lr: 0.3, Rp: 0.1, Rr: 0.3, ln: 0.16, hd: 0 }]] },
    curl: { d: 0.92, c: 0.42, k: [[0, { ra: -10, rk: 40, ro: 20, la: 34, lk: 8, rl: 0.14, yw: -0.35, tw: 0.4, Lp: -0.5, Lr: 1.15, Le: 0.25, Rp: 0.4, Rr: 0.45, Re: 0.8, ln: -0.02, hd: 0.45 }], [0.19, { ra: -42, rk: 104, ro: 32, la: 15, lk: 24, rl: 0.3, yw: -0.55, tw: 0.8, Lp: -0.85, Lr: 1.5, Le: 0.12, Rp: 0.65, ln: -0.08, hd: 0.55 }], [0.32, { ra: 8, rk: 84, ro: 28, rw: 40, rt: 32, la: 3, lk: 32, rl: 0.36, yw: -0.15, tw: 0.35, Lp: -0.4, Rp: 0.2, ln: 0.04 }], [0.42, { ra: 27, rk: 24, ro: 17, rw: 56, rt: 48, rf: 0.25, la: -4, lk: 30, rl: 0.38, yw: 0.15, tw: -0.1, Lp: 0.1, Lr: 1.3, Rp: -0.2, ln: 0.08, hd: 0.5 }], [0.5, { ra: 48, rk: 12, ro: -2, rw: 40, rt: 30, yw: 0.35, tw: -0.45, Lp: 0.5, Rp: -0.5 }], [0.64, { ra: 68, rk: 26, ro: -27, rw: 24, rt: 10, la: -17, lk: 16, yw: 0.5, tw: -0.75, Lp: 0.95, Lr: 0.75, Le: 0.5, Rp: -0.75, Rr: 0.6, rl: 0.22, ln: 0.06, up: 0.9, hd: 0 }], [0.82, { ra: 32, rk: 30, ro: -4, rw: 10, rt: 0, rf: 0, la: -20, lk: 34, yw: 0.15, tw: -0.3, Lp: 0.35, Rp: -0.3, rl: 0.06, ln: 0.12, up: 0 }], [1, { ra: 4, rk: 24, ro: 5, rw: 8, la: 14, lk: 32, rl: 0, yw: 0, tw: 0, ln: 0.18, Lp: -0.1, Lr: 0.35, Le: 0.8, Rp: 0.1, Rr: 0.35, Re: 0.8 }]] },
    volley: { d: 0.68, c: 0.4, k: [[0, { ra: 0, rk: 80, ro: 30, la: 0, lk: 22, rl: 0.3, yw: -0.4, tw: 0.5, Lr: 1.4, Lp: -0.3, Rr: 0.9, Rp: 0.26, hd: 0.2 }], [0.22, { ra: -14, rk: 118, ro: 64, rl: 0.62, tw: 0.95, Lr: 1.6 }], [0.4, { ra: 52, rk: 16, ro: 66, rf: 0.7, rl: 0.86, tw: -0.2, yw: -0, la: -4, lk: 24, up: 1.6 }], [0.5, { ra: 74, rk: 8, ro: 44, rl: 0.72, tw: -0.6, up: 2.4 }], [0.66, { ra: 86, rk: 26, ro: 2, rl: 0.32, tw: -1.0, yw: 0.45, up: 1.2 }], [1, { ra: 8, rk: 22, ro: 5, rf: 0, rl: 0, tw: -0, yw: -0, up: 0, la: -4, lk: 16, Lr: 0.35, Lp: 0.1, Rr: 0.35, Rp: 0.1, hd: 0 }]] },
    header: { d: 0.6, c: 0.4, k: [[0, { la: 10, lk: 46, ra: 6, rk: 40, ln: 0.2, Lp: -0.5, Rp: -0.5, Lr: 0.5, Rr: 0.5, hd: -0.2 }], [0.2, { la: -14, lk: 34, ra: -18, rk: 46, up: 8.2, ln: -0.5, Lp: 0.9, Rp: 0.9, Lr: 1.25, Rr: 1.25, Le: 1.0, Re: 1.0, hd: -0.45 }], [0.4, { ln: 0.56, up: 9.2, hd: 0.65, Lp: -0.75, Rp: -0.75, la: 34, lk: 44, ra: 22, rk: 34 }], [0.7, { ln: 0.3, up: 0, la: 18, lk: 44, ra: 2, rk: 36, hd: 0.1 }], [1, { ln: 0.1, la: 4, lk: 14, ra: 2, rk: 14, Lp: 0.1, Rp: 0.1, Lr: 0.3, Rr: 0.3, Le: 0.4, Re: 0.4 }]] },
    // ---- skills; b = the ball's path in front of him [time, x (left +), z (forward), height]
    croqueta: { d: 0.46, b: [[0, -3.6, 9], [0.16, -3.2, 8.6], [0.42, 5.2, 9.2], [0.5, 5.0, 9.4], [1, 3.0, 17]], k: [[0, { ra: 20, rk: 34, ro: 6, rw: 26, la: -6, lk: 24, ln: 0.22, hd: 0.7, Lr: 0.9, Rr: 0.9, Lp: 0.2, Rp: 0, rl: -0.12, x: -1.2 }], [0.18, { ra: 28, rk: 30, ro: 1, rw: 48, rl: -0.05, tw: 0.15 }], [0.4, { ra: 26, rk: 30, ro: -24, rw: 40, la: 4, lk: 30, lo: 12, rl: 0.16, x: 1.6, tw: 0.32, up: 0.5, Lr: 1.2 }], [0.54, { ra: 2, rk: 26, ro: 2, rw: 8, la: 30, lk: 32, lo: 2, lw: 48, rl: 0.05, tw: -0.12, up: 0 }], [0.76, { la: 48, lk: 14, lo: -2, lw: 20, ra: -16, rk: 26, ln: 0.32, tw: -0.25, x: 0.6 }], [1, { la: 18, lk: 20, lw: 8, lo: 5, ra: -14, rk: 34, ln: 0.26, rl: 0, tw: 0, x: 0, hd: 0.25, Lr: 0.4, Rr: 0.4 }]] },
    stepover: { d: 0.54, b: [[0, 0.5, 9.4], [0.62, 0.6, 10.4], [0.72, 0.8, 10], [1, 6.5, 16]], k: [[0, { ra: 8, rk: 40, ro: -4, la: -4, lk: 28, ln: 0.24, hd: 0.65, Lr: 0.8, Rr: 0.9, rl: 0 }], [0.18, { ra: 44, rk: 34, ro: -18, rw: -10, up: 0.4, rl: 0.1, x: 0.8, tw: 0.25 }], [0.36, { ra: 52, rk: 22, ro: 14, rl: -0.18, x: -1.6, tw: -0.25, Rr: 1.2 }], [0.52, { ra: 20, rk: 26, ro: 30, rl: -0.3, x: -3.2, tw: -0.45, la: 4, lk: 34, lo: 14, ln: 0.3, up: 0 }], [0.72, { la: 34, lk: 26, lo: 8, lw: -28, ra: -4, rk: 40, ro: 22, rl: 0.05, x: -1.4, tw: 0.1 }], [1, { la: 24, lk: 14, lo: 6, lw: 8, ra: -20, rk: 30, ro: 6, rl: 0.18, x: 0, tw: 0, ln: 0.3, hd: 0.2, Lr: 0.4, Rr: 0.4 }]] },
    double: { d: 0.54, b: [[0, 0, 9.4], [0.7, 0.4, 11], [0.78, 0.8, 10.6], [1, 6, 16.5]], k: [[0, { ra: 24, rk: 40, ro: -14, la: -6, lk: 30, ln: 0.26, hd: 0.65, Lr: 0.9, Rr: 0.9 }], [0.14, { ra: 50, rk: 24, ro: 8, rl: -0.12, x: -1, tw: -0.2, up: 0.4 }], [0.27, { ra: 16, rk: 28, ro: 26, rl: -0.22, x: -2.2, up: 0, la: 14, lk: 40, lo: -10 }], [0.42, { la: 50, lk: 24, lo: 10, rl: 0.12, x: 1, tw: 0.22, ra: 0, rk: 34, ro: 12, up: 0.4 }], [0.56, { la: 16, lk: 28, lo: 28, rl: 0.24, x: 2.4, up: 0 }], [0.74, { ra: -2, rk: 40, la: 32, lk: 26, lo: 8, lw: -26, x: 0.6, rl: 0.05, tw: 0 }], [1, { la: 24, lk: 14, lo: 6, lw: 8, ra: -20, rk: 32, ro: 6, rl: 0.16, x: 0, ln: 0.3, hd: 0.2, Lr: 0.4, Rr: 0.4 }]] },
    elastico: { d: 0.5, b: [[0, -2.5, 9.4], [0.12, -2.8, 9.2], [0.34, -9, 10.4], [0.42, -9, 10.6], [0.66, 4.5, 11.5], [1, 6, 17]], k: [[0, { ra: 26, rk: 36, ro: 0, rw: -20, la: -6, lk: 30, ln: 0.24, hd: 0.7, Lr: 0.9, Rr: 1.0 }], [0.34, { ra: 32, rk: 26, ro: 26, rw: -44, rl: -0.24, x: -2, tw: -0.3, up: 0.3 }], [0.44, { ra: 34, rk: 24, ro: 26, rw: 50, rl: -0.16 }], [0.62, { ra: 34, rk: 28, ro: -10, rw: 44, rl: 0.12, x: 0.8, tw: 0.3 }], [0.78, { la: 26, lk: 30, ra: 4, rk: 26, ro: 4, rw: 8, rl: 0.16 }], [1, { la: 16, lk: 18, ra: -18, rk: 32, rl: 0.08, x: 0, tw: 0, ln: 0.3, hd: 0.2, Lr: 0.4, Rr: 0.4 }]] },
    dropshoulder: { d: 0.42, b: [[0, 0, 9.6], [0.55, 0.6, 11], [1, 6.5, 15.5]], k: [[0, { ra: 12, rk: 26, la: -4, lk: 24, ln: 0.2, hd: 0.55, Lr: 0.6, Rr: 0.6 }], [0.36, { ra: 10, rk: 44, ro: 30, la: -4, lk: 34, lo: 10, rl: -0.42, x: -4.2, tw: -0.55, yw: -0.25, ln: 0.34, Lr: 1.2, Rr: 0.4, hd: 0.3 }], [0.62, { ra: -2, rk: 24, ro: 26, la: 30, lk: 36, lo: 10, lw: -24, rl: 0.05, x: -1.6, tw: 0.1, yw: 0.1 }], [1, { la: 26, lk: 12, lo: 8, lw: 8, ra: -24, rk: 26, ro: 8, rl: 0.28, x: 0, tw: 0.15, yw: 0, ln: 0.34, hd: 0.15, Lr: 0.4, Rr: 0.4 }]] },
    spin: { d: 0.58, b: [[0, -1, 9], [0.16, -1, 8], [0.4, 1.5, 0], [0.6, 3.5, -5], [0.8, 4.5, 4], [1, 2, 15]], k: [[0, { ra: 26, rk: 40, la: -4, lk: 28, ln: 0.2, hd: 0.7, sp: 0, Lr: 1.0, Rr: 1.0 }], [0.18, { ra: 30, rk: 46, rf: 0.2, sp: 0.4 }], [0.42, { ra: -6, rk: 30, la: 14, lk: 40, sp: 2.6, rl: 0.14, up: 0.8, Lr: 1.3, Rr: 1.3 }], [0.62, { la: 26, lk: 44, ra: 2, rk: 26, sp: 4.4, rl: 0.1, up: 0.2 }], [0.84, { la: 8, lk: 20, ra: 20, rk: 40, sp: 6.0, up: 0 }], [1, { la: -14, lk: 26, ra: 26, rk: 22, sp: 6.2832, rl: 0, ln: 0.28, hd: 0.2, Lr: 0.4, Rr: 0.4 }]] },
    knock: { d: 0.4, c: 0.12, k: [[0, { ra: 30, rk: 22, la: -14, lk: 26, ln: 0.22, hd: 0.4, Lp: -0.5, Rp: 0.4, Lr: 0.4, Rr: 0.4, Le: 1.2, Re: 1.2 }], [0.3, { ra: 52, rk: 10, rf: 0.5, la: -28, lk: 24, ln: 0.34, up: 0.8, tw: 0.3 }], [1, { ra: 10, rk: 24, rf: 0, la: 30, lk: 70, ln: 0.42, up: 0, tw: 0, hd: 0.05 }]] },
    // ---- v419: winning and losing the ball. block / poke = standing tackles, slidetk = slide and back up, trip = he was caught, hurdle = he skips over a slide, jockey = low, side on, waiting for the moment
    block: { d: 0.62, c: 0.38, k: [[0, { ra: -8, rk: 36, la: 22, lk: 24, ln: 0.26, hd: 0.55, Lp: -0.4, Lr: 0.7, Rp: 0.4, Rr: 0.7, tw: 0.25, yw: -0.15 }], [0.2, { ra: -20, rk: 62, ro: 16, rw: 46, la: 14, lk: 52, ln: 0.4, tw: 0.4, Lp: -0.6, Lr: 1.1, Rr: 0.9 }], [0.38, { ra: 46, rk: 12, ro: 18, rw: 60, la: -10, lk: 62, ln: 0.46, tw: -0.2, z: 1.5, Lp: 0.7, Lr: 1.35, Rp: -0.7, Rr: 1.1, hd: 0.7 }], [0.56, { ra: 42, rk: 22, ro: 6, rw: 66, ln: 0.4, la: -14, lk: 58 }], [1, { ra: 8, rk: 24, ro: 5, rw: 8, la: -6, lk: 20, ln: 0.16, z: 0, tw: 0, yw: 0, Lp: 0.1, Lr: 0.35, Rp: 0.1, Rr: 0.35, hd: 0.15 }]] },
    poke: { d: 0.54, c: 0.36, k: [[0, { ra: -6, rk: 40, la: 20, lk: 28, ln: 0.24, hd: 0.55, Lp: -0.3, Lr: 0.6, Rp: 0.4, Rr: 0.6, tw: 0.2 }], [0.18, { ra: 6, rk: 66, la: 10, lk: 54, ln: 0.34, tw: 0.3, Lr: 0.9 }], [0.36, { ra: 64, rk: 6, ro: 2, rf: 0.35, la: -16, lk: 72, ln: 0.24, rl: 0.1, tw: -0.35, z: 2.2, Lp: 0.9, Lr: 1.2, Rp: -0.8, Rr: 1.3, hd: 0.6 }], [0.56, { ra: 48, rk: 30, rf: 0.1, ln: 0.3 }], [1, { ra: 6, rk: 24, rf: 0, ro: 5, la: -4, lk: 20, rl: 0, z: 0, tw: 0, ln: 0.16, Lp: 0.1, Lr: 0.35, Rp: 0.1, Rr: 0.35, hd: 0.15 }]] },
    slidetk: { d: 1.12, c: 0.3, k: [[0, { ra: 20, rk: 30, la: -14, lk: 40, ln: 0.34, hd: 0.4, Lp: 0.6, Lr: 0.5, Rp: -0.6, Rr: 0.6 }], [0.12, { ra: 50, rk: 34, la: 30, lk: 100, lo: 30, ln: -0.05, rl: 0.12, Lp: -0.5, Lr: 0.9, Rp: 0.3 }], [0.26, { ra: 86, rk: 4, ro: 6, rf: -0.3, la: 78, lk: 130, lo: 72, ln: -0.66, rl: 0.2, tw: 0.25, Lp: -1.3, Lr: 0.6, Le: 0.1, Rp: 0.9, Rr: 1.1, hd: 0.5 }], [0.6, { ra: 84, rk: 12, ln: -0.52, Rp: 0.6, Rr: 1.3 }], [0.76, { ra: 60, rk: 84, rf: 0, la: 40, lk: 112, lo: 34, ln: 0.3, rl: 0.06, tw: 0, Lp: -0.5, Lr: 0.8, Rp: 0.5, Rr: 0.8 }], [1, { ra: 26, rk: 40, ro: 5, la: -14, lk: 36, lo: 5, ln: 0.36, rl: 0, Lp: 0.6, Lr: 0.4, Le: 1.1, Rp: -0.5, Rr: 0.4, Re: 1.1, hd: 0.1 }]] },
    trip: { d: 0.78, k: [[0, { la: 24, lk: 40, ra: -16, rk: 40, ln: 0.3, Lp: 0.3, Lr: 0.6, Rp: -0.3, Rr: 0.6 }], [0.24, { la: 54, lk: 104, ra: -44, rk: 62, ln: 1.12, hd: -0.5, Lp: 1.5, Lr: 0.9, Le: 0.2, Rp: 1.5, Rr: 1.0, Re: 0.2, tw: 0.2, rl: 0.1 }], [0.54, { la: -28, lk: 42, ra: 52, rk: 70, ln: 0.68, Lp: -0.4, Lr: 1.3, Rp: 1.1, Rr: 1.2, tw: -0.25, rl: -0.1 }], [1, { la: 20, lk: 36, ra: -10, rk: 30, ln: 0.26, hd: 0.05, Lp: 0.2, Lr: 0.4, Le: 0.9, Rp: 0, Rr: 0.4, Re: 0.9, tw: 0, rl: 0 }]] },
    hurdle: { d: 0.5, k: [[0, { la: 26, lk: 50, ra: -12, rk: 30, ln: 0.28, Lr: 0.6, Rr: 0.6 }], [0.4, { up: 5.2, la: 56, lk: 74, ra: 20, rk: 96, ln: 0.3, Lp: 0.3, Lr: 1.4, Le: 0.3, Rp: -0.2, Rr: 1.4, Re: 0.3, hd: 0.35 }], [0.74, { up: 0.6, la: 20, lk: 34, ra: -4, rk: 60, Lr: 1.0, Rr: 1.0 }], [1, { up: 0, la: -6, lk: 34, ra: 24, rk: 44, ln: 0.34, Lr: 0.4, Rr: 0.4, Le: 1.1, Re: 1.1, hd: 0.1 }]] },
    jockey: { d: 1, loop: 1, k: [[0, { la: 16, lk: 44, lo: 14, lw: 24, ra: 8, rk: 40, ro: 14, rw: 24, ln: 0.34, hd: -0.12, yw: 0.22, Lp: 0.45, Lr: 0.8, Le: 0.7, Rp: 0.3, Rr: 0.8, Re: 0.7 }], [0.25, { la: 34, lk: 78, lo: 28, x: 2, rl: 0.09, tw: 0.16, Lr: 1.05, Rr: 0.7 }], [0.5, { la: 14, lk: 42, lo: 13, ra: 10, rk: 42, ro: 14, x: 0, rl: 0, tw: 0 }], [0.75, { ra: 30, rk: 76, ro: 28, x: -2, rl: -0.09, tw: -0.16, Rr: 1.05, Lr: 0.7 }], [1, { la: 16, lk: 44, lo: 14, ra: 8, rk: 40, ro: 14, x: 0, rl: 0, tw: 0 }]] },
    // ---- v419: on the ball. cutin = plants and hooks it across his body, sole = standing still he rolls it under his studs
    // ---- v447 (from slow-motion film): sost = stepovers one after the other on the run: hips low, the foot goes round the FRONT of the ball from the inside out, the body drops over that side; sopush = he plants, and the outside of the other boot pushes the ball away
    sost: { d: 0.54, loop: 1, b: [[0, 0.8, 10.4], [0.25, 0, 11.4], [0.5, -0.8, 10.4], [0.75, 0, 11.4], [1, 0.8, 10.4]], k: [[0, { ra: 26, rk: 52, ro: -14, rw: -8, la: -8, lk: 38, lo: 16, ln: 0.3, hd: 0.5, rl: 0.16, x: 2.2, tw: 0.3, Lp: 0.2, Lr: 1.25, Le: 0.35, Rp: -0.1, Rr: 0.8, Re: 0.6 }], [0.15, { ra: 58, rk: 26, ro: -10, up: 0.5, rl: 0.04, x: 0.8, tw: 0.1, la: -10, lk: 40, lo: 10 }], [0.29, { ra: 52, rk: 14, ro: 22, rw: 14, up: 0.2, rl: -0.14, x: -1.2, tw: -0.22, Rr: 1.2, Lr: 0.9 }], [0.42, { ra: 10, rk: 34, ro: 26, up: 0, rl: -0.24, x: -2.8, tw: -0.36, la: 10, lk: 58, lo: -8, Rr: 1.35, Lr: 0.8 }], [0.5, { la: 26, lk: 52, lo: -14, lw: -8, ra: -8, rk: 38, ro: 16, rl: -0.16, x: -2.2, tw: -0.3, Rp: 0.2, Rr: 1.25, Re: 0.35, Lp: -0.1, Lr: 0.8, Le: 0.6 }], [0.65, { la: 58, lk: 26, lo: -10, up: 0.5, rl: -0.04, x: -0.8, tw: -0.1, ra: -10, rk: 40, ro: 10 }], [0.79, { la: 52, lk: 14, lo: 22, lw: 14, up: 0.2, rl: 0.14, x: 1.2, tw: 0.22, Lr: 1.2, Rr: 0.9 }], [0.92, { la: 10, lk: 34, lo: 26, up: 0, rl: 0.24, x: 2.8, tw: 0.36, ra: 10, rk: 58, ro: -8, Lr: 1.35, Rr: 0.8 }], [1, { ra: 26, rk: 52, ro: -14, rw: -8, la: -8, lk: 38, lo: 16, lw: 8, rl: 0.16, x: 2.2, tw: 0.3, Lp: 0.2, Lr: 1.25, Le: 0.35, Rp: -0.1, Rr: 0.8, Re: 0.6 }]] },
    sopush: { d: 0.26, b: [[0, 0.4, 10.6], [0.38, 1.4, 11], [1, 8.5, 19]], k: [[0, { ra: -4, rk: 46, ro: 28, la: 18, lk: 56, lo: -6, ln: 0.32, hd: 0.45, rl: -0.3, x: -3.2, tw: -0.4, Rr: 1.4, Lr: 0.7, Rp: 0.1, Lp: 0.1 }], [0.38, { la: 40, lk: 22, lo: 16, lw: -34, lf: 0.2, ra: -14, rk: 30, ro: 26, rl: -0.1, x: -1.2, tw: 0.1, Lr: 1.1 }], [1, { la: 30, lk: 18, lo: 14, lw: -8, lf: 0, ra: -34, rk: 26, ro: 10, rf: 0.8, rl: 0.24, x: 1.6, tw: 0.28, ln: 0.4, hd: 0.1, Lp: -0.6, Lr: 0.5, Le: 1.1, Rp: 0.8, Rr: 0.5, Re: 1.1, up: 0.8 }]] },
    // the overhead kick: he jumps, lies back in the air, the shooting leg scissors over his head, he lands on his back and sits up
    bike: { d: 1.25, c: 0.4, k: [[0, { ra: -10, rk: 44, la: 12, lk: 46, ln: 0.12, hd: -0.3, Lp: -0.5, Rp: -0.5, Lr: 0.7, Rr: 0.7, Le: 0.4, Re: 0.4 }], [0.14, { la: 62, lk: 78, ra: -8, rk: 26, ln: -0.4, up: 4.5, Lp: 0.9, Rp: 0.9, Lr: 1.1, Rr: 1.1 }], [0.28, { la: 104, lk: 44, ra: 44, rk: 92, ln: -1.12, up: 11, Lp: -0.4, Rp: -0.4, Lr: 1.45, Rr: 1.45, hd: 0.2 }], [0.4, { ra: 152, rk: 10, rf: 0.7, la: 52, lk: 76, ln: -1.5, up: 13.5, hd: 0.5 }], [0.52, { ra: 172, rk: 6, rf: 0.5, la: 28, lk: 58, ln: -1.62, up: 11, Lp: -0.7, Rp: -0.7 }], [0.68, { ra: 104, rk: 34, rf: 0, la: 66, lk: 62, ln: -1.5, up: 2.5, Lp: -0.9, Rp: -0.9, Lr: 0.9, Rr: 0.9, hd: 0.3 }], [0.76, { ra: 88, rk: 52, la: 72, lk: 78, ln: -1.38, up: 0.4 }], [0.88, { ra: 74, rk: 92, la: 66, lk: 96, ln: -0.35, up: 0, Lp: -0.5, Rp: -0.5, Lr: 0.6, Rr: 0.6, hd: 0 }], [1, { ra: 0, rk: 30, la: 14, lk: 36, ln: 0.26, Lp: 0.1, Rp: 0.1, Lr: 0.35, Rr: 0.35 }]] },
    // the knuckleball: a full swing through the middle of the ball, then the leg STOPS: hardly any follow-through, weight falling on the ball
    knuckle: { d: 0.98, c: 0.42, k: [[0, { ra: -22, rk: 40, ro: 9, la: 42, lk: 6, rl: 0.08, yw: -0.25, tw: 0.55, Lp: -0.6, Lr: 1.15, Le: 0.25, Rp: 0.6, Rr: 0.4, Re: 0.85, ln: -0.04, hd: 0.45, up: 0.3 }], [0.19, { ra: -62, rk: 122, ro: 15, la: 18, lk: 22, rl: 0.2, yw: -0.45, tw: 1.05, Lp: -1.05, Lr: 1.55, Le: 0.1, Rp: 0.85, ln: -0.16, hd: 0.6, up: 0 }], [0.32, { ra: 6, rk: 102, ro: 9, la: 3, lk: 36, tw: 0.42, yw: 0, Lp: -0.5, Lr: 1.5, Rp: 0.2, ln: 0.14, rl: 0.16 }], [0.42, { ra: 28, rk: 16, ro: 4, rf: 0.6, la: -6, lk: 30, tw: -0.12, yw: 0.16, Lp: 0.15, Lr: 1.35, Rp: -0.3, ln: 0.4, hd: 0.7 }], [0.52, { ra: 44, rk: 10, ro: 1, rf: 0.35, tw: -0.3, yw: 0.2, Lp: 0.4, Rp: -0.45, ln: 0.46, la: -12, lk: 26 }], [0.66, { ra: 42, rk: 34, ro: 3, rf: 0, tw: -0.28, la: -14, lk: 34, lf: 0.4, ln: 0.42, up: 1.2, hd: 0.2, Lr: 1.1 }], [0.84, { ra: 18, rk: 30, la: -16, lk: 40, lf: 0, up: 0, tw: -0.1, yw: 0.06, ln: 0.32, hd: -0.05, Lp: 0.2, Rp: -0.1, rl: 0 }], [1, { ra: -4, rk: 26, ro: 5, la: 22, lk: 40, tw: 0, yw: 0, ln: 0.22, hd: -0.05, Lp: -0.1, Lr: 0.35, Le: 1.0, Rp: 0.1, Rr: 0.35, Re: 1.0 }]] },
    cutin: { d: 0.44, b: [[0, -2.6, 10], [0.34, -3.4, 8.4], [0.7, 4.0, 8.6], [1, 3.0, 13]], k: [[0, { ra: 28, rk: 22, la: -10, lk: 30, ln: 0.26, hd: 0.55, rl: -0.08, Lr: 0.7, Rr: 0.7 }], [0.34, { ra: 34, rk: 28, ro: 20, rw: 30, la: 4, lk: 50, rl: -0.24, x: -1.6, tw: -0.3, ln: 0.32, Lr: 1.2, Rr: 0.6 }], [0.68, { ra: 28, rk: 36, ro: -20, rw: 60, rl: 0.2, x: 1.6, tw: 0.35, Lr: 0.7, Rr: 1.2 }], [1, { ra: -4, rk: 34, ro: 5, rw: 8, la: 26, lk: 42, rl: 0.06, x: 0, tw: 0, ln: 0.36, hd: 0.2, Lr: 0.4, Rr: 0.4 }]] },
    sole: { d: 1.7, loop: 1, b: [[0, -3.4, 8.6], [0.5, -3.2, 5.2], [1, -3.4, 8.6]], k: [[0, { ra: 36, rk: 42, ro: 3, la: -2, lk: 18, ln: 0.16, hd: 0.35, Lp: 0.3, Lr: 0.6, Le: 0.6, Rp: 0.1, Rr: 0.6, Re: 0.6 }], [0.5, { ra: 20, rk: 48, ln: 0.12, hd: 0.05, rl: 0.04 }], [1, { ra: 36, rk: 42, ln: 0.16, hd: 0.35, rl: 0 }]] },
    // ---- v419: in the air. headwin climbs above his man with the arms up for balance, headlose goes up late and is moved off it, nod = a free header from the ground
    headwin: { d: 0.74, c: 0.42, k: [[0, { la: 14, lk: 60, ra: 2, rk: 56, ln: 0.34, Lp: -0.8, Rp: -0.8, Lr: 0.5, Rr: 0.5, hd: -0.35 }], [0.2, { la: -6, lk: 20, ra: 34, rk: 70, up: 7.6, ln: -0.28, tw: 0.36, Lp: 1.1, Rp: 0.9, Lr: 1.3, Rr: 1.3, Le: 1.1, Re: 1.1, hd: -0.5 }], [0.34, { la: -26, lk: 54, ra: 0, rk: 72, up: 12, ln: -0.56, tw: 0.24 }], [0.44, { up: 12, ln: 0.58, tw: -0.18, la: 32, lk: 36, ra: 24, rk: 42, Lp: -0.8, Rp: -0.9, hd: 0.65 }], [0.72, { up: 0, la: 20, lk: 56, ra: 4, rk: 48, ln: 0.32, Lr: 1.1, Rr: 1.1, hd: 0.1 }], [1, { la: 6, lk: 22, ra: -4, rk: 26, ln: 0.14, tw: 0, Lp: 0.1, Rp: 0.1, Lr: 0.35, Rr: 0.35, Le: 0.4, Re: 0.4, hd: 0.05 }]] },
    headlose: { d: 0.74, c: 0.42, k: [[0, { la: 10, lk: 50, ra: 4, rk: 46, ln: 0.28, Lp: -0.4, Rp: -0.4, Lr: 0.5, Rr: 0.5, hd: -0.35 }], [0.26, { la: -4, lk: 30, ra: 14, rk: 50, up: 3.6, ln: 0.04, rl: -0.12, Lp: 0.6, Lr: 1.5, Le: 0.5, Rp: 0.4, Rr: 0.8, hd: -0.55 }], [0.44, { up: 4.8, ln: -0.24, rl: -0.28, tw: -0.35, la: 12, lk: 50, ra: 26, rk: 34, Lr: 1.8, Rr: 1.4, Le: 0.2, Re: 0.2, hd: -0.3 }], [0.7, { up: 0, la: 30, lk: 40, lo: 16, ra: -16, rk: 50, ln: -0.12, rl: -0.2, Lp: -0.5, Rp: 0.7, hd: 0.1 }], [1, { la: -4, lk: 24, lo: 5, ra: 12, rk: 24, ln: 0.18, rl: 0, tw: 0, Lp: 0.1, Rp: 0.1, Lr: 0.4, Rr: 0.4, Le: 0.4, Re: 0.4 }]] },
    nod: { d: 0.6, c: 0.4, k: [[0, { la: 18, lk: 22, ra: -14, rk: 26, ln: 0.1, Lp: -0.3, Rp: 0.3, Lr: 0.5, Rr: 0.5, hd: -0.3 }], [0.24, { la: 22, lk: 20, ra: -16, rk: 30, ln: -0.3, tw: 0.2, Lp: 0.7, Rp: 0.7, Lr: 0.9, Rr: 0.9, Le: 0.8, Re: 0.8, hd: -0.45 }], [0.4, { la: 12, lk: 30, ra: -20, rk: 24, up: 0.9, ln: 0.34, tw: -0.15, Lp: -0.5, Rp: -0.5, hd: 0.5 }], [1, { la: 4, lk: 16, ra: -2, rk: 20, up: 0, ln: 0.12, tw: 0, Lp: 0.1, Rp: 0.1, Lr: 0.35, Rr: 0.35, Le: 0.4, Re: 0.4, hd: 0.05 }]] },
    // ---- v419: dead balls. fkready = the taker breathes and looks at the goal, signal = the corner taker's arm goes up, wall / walljump = the men in the wall
    fkready: { d: 2.8, loop: 1, k: [[0, { la: 2, lk: 6, lo: 12, ra: 2, rk: 6, ro: 12, ln: 0.02, hd: 0.3, Lp: 0, Lr: 0.42, Le: 0.35, Rp: 0, Rr: 0.42, Re: 0.35 }], [0.4, { ln: -0.07, hd: -0.12, Lr: 0.54, Rr: 0.54, up: 0.3 }], [0.7, { ln: 0, hd: -0.05, up: 0, rl: 0.05, x: 0.8 }], [1, { ln: 0.02, hd: 0.3, Lr: 0.42, Rr: 0.42, rl: 0, x: 0 }]] },
    // waiting for the whistle, each in his own way: hips = hands on hips, calm = arms loose, bounce = up on his toes, lookup = goal, ball, goal; hop = the little jump some takers put in their run
    hips: { d: 3, loop: 1, k: [[0, { la: 8, lk: 8, lo: 8, ra: -5, rk: 8, ro: 8, ln: -0.03, hd: 0, Lp: -0.25, Lr: 0.85, Le: 1.75, Lc: 0.5, Rp: -0.25, Rr: 0.85, Re: 1.75, Rc: 0.5, rl: 0.05, x: 0.8 }], [0.45, { ln: -0.08, hd: 0.3, up: 0.2 }], [0.75, { hd: -0.08, rl: -0.05, x: -0.8 }], [1, { ln: -0.03, hd: 0, up: 0, rl: 0.05, x: 0.8 }]] },
    calm: { d: 3.4, loop: 1, k: [[0, { la: 5, lk: 6, lo: 5, ra: -4, rk: 8, ro: 5, ln: 0, hd: 0.05, Lp: 0.05, Lr: 0.14, Le: 0.2, Rp: 0.05, Rr: 0.14, Re: 0.2 }], [0.5, { ln: -0.04, hd: -0.1, Lr: 0.18, Rr: 0.18 }], [1, { ln: 0, hd: 0.05, Lr: 0.14, Rr: 0.14 }]] },
    bounce: { d: 0.62, loop: 1, k: [[0, { la: 8, lk: 24, ra: -4, rk: 22, lo: 6, ro: 6, ln: 0.14, hd: -0.05, Lp: 0.25, Lr: 0.4, Le: 1.0, Rp: 0.1, Rr: 0.4, Re: 1.0 }], [0.5, { la: 6, lk: 8, ra: -4, rk: 8, up: 1.1, lf: 0.35, rf: 0.35, ln: 0.1, Lp: 0.4, Rp: 0.25 }], [1, { la: 8, lk: 24, ra: -4, rk: 22, up: 0, lf: 0, rf: 0, ln: 0.14, Lp: 0.25, Rp: 0.1 }]] },
    lookup: { d: 3.6, loop: 1, k: [[0, { la: 12, lk: 12, ra: -8, rk: 14, lo: 6, ro: 6, ln: 0.12, hd: 0.55, Lp: 0.1, Lr: 0.3, Le: 0.5, Rp: 0.1, Rr: 0.3, Re: 0.5 }], [0.3, { hd: 0.55 }], [0.42, { hd: -0.15, ln: 0.02, up: 0.2 }], [0.7, { hd: -0.12 }], [0.84, { hd: 0.55, ln: 0.12, up: 0 }], [1, { hd: 0.55 }]] },
    hop: { d: 0.36, k: [[0, { la: 24, lk: 34, ra: -10, rk: 40, ln: 0.12, Lp: 0.2, Lr: 0.7, Rp: 0.2, Rr: 0.7, hd: 0 }], [0.45, { la: 14, lk: 40, ra: 10, rk: 52, up: 3.4, ln: 0.02, Lp: 0.7, Lr: 1.0, Rp: 0.7, Rr: 1.0, hd: -0.1 }], [1, { la: 6, lk: 34, ra: 16, rk: 40, up: 0, ln: 0.16, Lp: 0.1, Lr: 0.7, Rp: 0.1, Rr: 0.7, hd: 0.1 }]] },
    signal: { d: 2.4, loop: 1, k: [[0, { la: 6, lk: 8, ra: -4, rk: 10, lo: 7, ro: 7, ln: -0.02, hd: -0.1, Rp: 2.9, Rr: 0.25, Re: 0.1, Lp: 0.05, Lr: 0.35, Le: 0.4 }], [0.5, { Rp: 2.75, Rr: 0.4, rl: 0.04 }], [1, { Rp: 2.9, Rr: 0.25, rl: 0 }]] },
    wall: { d: 1.8, loop: 1, k: [[0, { la: 3, lk: 8, lo: 3, ra: 3, rk: 8, ro: 3, ln: 0.08, hd: 0.02, Lp: 0.5, Lr: 0.1, Le: 0.55, Lc: 0.75, Rp: 0.5, Rr: 0.1, Re: 0.55, Rc: 0.75 }], [0.5, { ln: 0.12, lk: 14, rk: 14, rl: 0.03 }], [1, { ln: 0.08, lk: 8, rk: 8, rl: 0 }]] },
    walljump: { d: 0.8, k: [[0, { la: 14, lk: 44, lo: 3, ra: 14, rk: 44, ro: 3, ln: 0.26, Lp: 0.5, Lr: 0.1, Le: 0.55, Lc: 0.75, Rp: 0.5, Rr: 0.1, Re: 0.55, Rc: 0.75, hd: -0.05 }], [0.22, { la: -4, lk: 6, ra: -4, rk: 6, up: 4.6, ln: -0.02, lf: 0.6, rf: 0.6, hd: -0.2 }], [0.42, { up: 7.4, la: -6, lk: 22, ra: -6, rk: 22, rl: 0.06, tw: 0.2, hd: 0.25 }], [0.7, { up: 0, la: 12, lk: 40, ra: 12, rk: 40, lf: 0, rf: 0, ln: 0.22, tw: 0.1 }], [1, { la: 4, lk: 12, ra: 4, rk: 12, ln: 0.1, rl: 0, tw: 0, hd: 0 }]] },
    // ---- goalkeeper
    hold: { d: 1.4, k: [[0, { la: 6, lk: 14, ra: 2, rk: 12, lo: 7, ro: 7, ln: 0.08, Lp: 0.62, Rp: 0.62, Lr: 0.12, Rr: 0.12, Le: 1.3, Re: 1.3, Lc: 0.35, Rc: 0.35, Lh: 0.3, Rh: 0.3, hd: -0.05 }], [0.5, { la: 8, lk: 18, ra: 4, rk: 16, ln: 0.1 }], [1, { la: 6, lk: 14, ra: 2, rk: 12, ln: 0.08 }]] },
    // v419: a real dive. He faces the shot; dv = how far his whole body tips over sideways (1.57 = flat along the ground), hp = the part of the hop he is in. Written for a dive to his left
    dive: { d: 1.7, k: [[0, { la: 18, lk: 44, lo: 14, ra: 18, rk: 44, ro: 14, ln: 0.34, Lp: 0.8, Lr: 0.7, Le: 0.6, Rp: 0.8, Rr: 0.7, Re: 0.6, hd: -0.1 }], [0.055, { la: 34, lk: 78, lo: 24, ra: 8, rk: 30, ro: 22, ln: 0.42, dv: 0.2, Lp: 0.4, Rp: 0.3 }], [0.13, { la: 2, lk: 14, lo: 6, ra: 44, rk: 76, ro: 2, ln: 0.12, dv: 0.78, hp: 0.35, Lp: 2.0, Lr: 0.35, Le: 0.25, Rp: 1.7, Rr: 0.3, Re: 0.5, tw: 0.2, hd: -0.25 }], [0.21, { la: -10, lk: 12, lo: 4, ra: 34, rk: 70, ln: -0.04, dv: 1.32, hp: 1, Lp: 2.95, Lr: 0.04, Le: 0.04, Lc: 0.42, Rp: 2.85, Rr: 0.04, Re: 0.06, Rc: 0.42, Lh: -0.1, Rh: -0.1, hd: -0.35 }], [0.33, { la: -16, lk: 30, ra: 12, rk: 44, dv: 1.5, hp: 0.62 }], [0.42, { la: 4, lk: 40, ra: 20, rk: 56, ln: 0.1, dv: 1.56, hp: 0, Lp: 2.6, Le: 0.35, Rp: 2.3, Re: 0.7, tw: 0.1 }], [0.6, { la: 52, lk: 92, ra: 58, rk: 98, ln: 0.42, dv: 1.5, Lp: 1.25, Lr: 0.3, Le: 1.5, Lc: 0.5, Rp: 1.25, Rr: 0.3, Re: 1.5, Rc: 0.5, hd: 0.4, tw: 0 }], [0.78, { la: 60, lk: 104, ra: 48, rk: 100, ln: 0.52, dv: 0.9 }], [0.9, { la: 40, lk: 88, ra: 8, rk: 66, ln: 0.5, dv: 0.2, Lp: 0.7, Le: 0.9, Lc: 0, Rp: 0.7, Re: 0.9, Rc: 0, Lr: 0.6, Rr: 0.6, hd: 0 }], [1, { la: 18, lk: 44, lo: 14, ra: 18, rk: 44, ro: 14, ln: 0.34, dv: 0, Lp: 0.8, Lr: 0.7, Le: 0.6, Rp: 0.8, Rr: 0.7, Re: 0.6, Lh: 0.2, Rh: 0.2, hd: -0.1 }]] },
    throw: { d: 0.66, c: 0.42, k: [[0, { la: 22, lk: 14, ra: -14, rk: 26, ln: -0.08, tw: -0.7, Rp: -1.2, Rr: 0.9, Re: 0.5, Lp: 1.1, Lr: 0.4, Le: 0.3, hd: -0.05 }], [0.24, { la: 34, lk: 18, ra: -18, rk: 30, tw: -0.95, ln: -0.18, Rp: -2.1, Rr: 1.0, Re: 0.9, Lp: 1.4 }], [0.42, { la: 18, lk: 26, ra: -22, rk: 24, tw: 0.35, ln: 0.18, Rp: 2.4, Rr: 0.5, Re: 0.2, Lp: 0.2, Rh: 0.6 }], [0.62, { la: 6, lk: 34, ra: 6, rk: 40, tw: 0.75, ln: 0.42, Rp: 0.7, Lp: -0.6 }], [1, { la: 4, lk: 14, ra: 4, rk: 14, tw: 0, ln: 0.12, Rp: 0.2, Lp: 0.2, Rr: 0.35, Lr: 0.35, Re: 0.5, Le: 0.5 }]] },
    punt: { d: 0.8, c: 0.46, k: [[0, { la: 16, lk: 10, ra: -14, rk: 30, ln: 0.04, Lp: 0.9, Rp: 0.9, Le: 0.5, Re: 0.5, hd: 0.5 }], [0.26, { la: 12, lk: 18, ra: -50, rk: 106, tw: -0.6, ln: 0.02, Lp: 0.7, Lr: 1.2, Rp: -0.8, Rr: 0.7 }], [0.46, { la: -6, lk: 14, ra: 44, rk: 10, rf: 0.7, tw: 0.2, ln: -0.16, Rp: 0.3 }], [0.64, { la: -16, lk: 6, ra: 104, rk: 8, tw: 0.6, ln: -0.3, up: 1.8, Lp: -0.5, Rp: 1.0, hd: -0.4 }], [1, { la: 0, lk: 16, ra: 12, rk: 24, rf: 0, tw: 0, ln: 0.08, up: 0, Lp: 0.2, Rp: 0.2, Lr: 0.35, Rr: 0.35, hd: -0.1 }]] },
    // ---- celebrations; loop = goes round while he stands there
    heart: { d: 2, loop: 1, k: [[0, { la: 8, lk: 10, ra: -4, rk: 10, lo: 7, ro: 7, Lp: 2.35, Rp: 2.35, Lr: 0.55, Rr: 0.55, Le: 0.7, Re: 0.7, Lc: 1.0, Rc: 1.0, Lh: 0.2, Rh: 0.2, hd: -0.1, rl: 0.07 }], [0.5, { rl: -0.07, up: 0.5, Lp: 2.55, Rp: 2.55, hd: -0.25 }], [1, { rl: 0.07, up: 0, Lp: 2.35, Rp: 2.35, hd: -0.1 }]] },
    salute: { d: 2.4, loop: 1, k: [[0, { la: 0, lk: 2, ra: 0, rk: 2, lo: 3, ro: 3, ln: -0.06, Rp: 2.15, Rr: 0.95, Re: 0.9, Rc: 1.05, Rh: 0.1, Lp: 0, Lr: 0.08, Le: 0.05, hd: -0.12 }], [0.66, { ln: -0.08 }], [0.8, { Rp: 2.0, Re: 0.5, Rr: 1.15, Rc: 0.15 }], [1, { Rp: 2.15, Re: 0.9, Rr: 0.95, Rc: 1.05, ln: -0.06 }]] },
    ear: { d: 1.8, loop: 1, k: [[0, { la: 10, lk: 10, ra: -6, rk: 14, lo: 8, ro: 8, rl: -0.14, tw: 0.3, Rp: 2.0, Rr: 1.05, Re: 1.0, Rc: 0.85, Rh: 0.3, Lp: -0.2, Lr: 0.8, Le: 0.8, hd: 0 }], [0.5, { rl: -0.24, tw: 0.5, Lr: 1.1, Lp: 0.3 }], [1, { rl: -0.14, tw: 0.3, Lr: 0.8, Lp: -0.2 }]] },
    badge: { d: 1.2, loop: 1, k: [[0, { la: 6, lk: 8, ra: -2, rk: 8, ln: -0.1, Lp: 0.6, Lr: 0.4, Le: 1.35, Lc: 1.5, Rp: 0.4, Rr: 1.3, Re: 0.3, hd: -0.3 }], [0.3, { Lp: 1.0, Le: 0.9, Lc: 0.8 }], [0.5, { Lp: 0.58, Le: 1.4, Lc: 1.55, ln: -0.18, up: 0.4 }], [1, { Lp: 0.6, Le: 1.35, Lc: 1.5, ln: -0.1, up: 0 }]] },
    robot: { d: 2, loop: 1, k: [[0, { Lp: 0, Lr: 0.5, Le: 1.57, Rp: 0, Rr: 0.5, Re: 0, tw: 0.3, la: 0, lk: 4, ra: 0, rk: 20 }], [0.2, { Lp: 0, Le: 0, Re: 1.57, tw: 0.3 }], [0.28, { tw: -0.3 }], [0.5, { Le: 0, Re: 1.57, lk: 20, rk: 4 }], [0.7, { Le: 1.57, Re: 0, tw: -0.3 }], [0.78, { tw: 0.3 }], [1, { Le: 1.57, Re: 0, lk: 4, rk: 20 }]] },
    cartwheel: { d: 1.9, k: [[0, { la: 16, lk: 10, ra: -14, rk: 18, Lp: 0.2, Rp: 0.2, Lr: 2.6, Rr: 2.6, Le: 0.1, Re: 0.1, fl: 0, hd: -0.1 }], [0.16, { la: 0, lk: 8, lo: 20, ra: 0, rk: 8, ro: 20, fl: 0.4 }], [0.34, { lo: 42, ro: 42, lk: 2, rk: 2, fl: 3.14, Lr: 2.9, Rr: 2.9 }], [0.52, { fl: 6.0, lo: 24, ro: 24 }], [0.6, { fl: 6.2832, lo: 10, ro: 10, lk: 34, rk: 34, la: 16, ra: 16, ln: 0.2 }], [0.76, { lk: 4, rk: 4, la: 0, ra: 0, ln: -0.12, Lr: 2.3, Rr: 2.3, up: 2.4, hd: -0.3 }], [0.9, { up: 0, Lr: 1.6, Rr: 1.6 }], [1, { Lr: 1.5, Rr: 1.5 }]] },
    sleep: { d: 2.6, loop: 1, k: [[0, { la: 2, lk: 6, ra: 2, rk: 6, rl: 0.2, Lp: 2.05, Lr: 0.8, Le: 0.95, Lc: 1.0, Rp: 1.8, Rr: 0.05, Re: 1.05, Rc: -0.35, hd: 0.25 }], [0.5, { rl: 0.32, hd: 0.38 }], [1, { rl: 0.2, hd: 0.25 }]] },
    phone: { d: 1.6, loop: 1, k: [[0, { la: 10, lk: 8, ra: -6, rk: 10, Rp: 2.0, Rr: 1.0, Re: 1.0, Rc: 0.85, Lp: 0.4, Lr: 0.9, Le: 0.9, tw: -0.2, hd: -0.05 }], [0.5, { tw: 0.2, Lp: 0.9, Lr: 1.2, Le: 0.4, rl: 0.08 }], [1, { tw: -0.2, Lp: 0.4, Lr: 0.9, Le: 0.9, rl: 0 }]] },
    archer: { d: 2, loop: 1, k: [[0, { la: 16, lk: 14, ra: -14, rk: 18, tw: -0.9, Lp: 1.5, Lr: 0.5, Le: 0.05, Rp: 1.5, Rr: 0.4, Re: 0.4, hd: 0 }], [0.45, { Re: 2.3, Rr: 1.2, tw: -1.0, ln: -0.06 }], [0.55, { Re: 2.3, Rr: 1.2 }], [0.62, { Re: 0.6, Rr: 1.7, Rp: 0.6, tw: -0.8 }], [1, { Re: 0.4, Rr: 0.4, Rp: 1.5, tw: -0.9, ln: 0.06 }]] },
    cold: { d: 0.7, loop: 1, k: [[0, { la: 2, lk: 12, ra: 2, rk: 12, lo: 3, ro: 3, ln: 0.14, Lp: 0.7, Lr: 0.2, Le: 1.1, Lc: 1.7, Rp: 0.85, Rr: 0.2, Re: 1.1, Rc: 1.7, hd: 0.15, rl: 0.02 }], [0.5, { Lp: 0.9, Rp: 0.65, rl: -0.02 }], [1, { Lp: 0.7, Rp: 0.85, rl: 0.02 }]] },
    calm: { d: 2.6, loop: 1, k: [[0, { la: 4, lk: 6, ra: 0, rk: 6, ln: -0.05, Lp: 0.35, Rp: 0.35, Lr: 0.45, Rr: 0.45, Le: 1.0, Re: 1.0, Lh: -0.4, Rh: -0.4, hd: -0.05 }], [0.35, { Lp: 0.55, Rp: 0.55, Lr: 0.7, Rr: 0.7, hd: -0.18 }], [0.7, { Lp: 0.35, Rp: 0.35, Lr: 0.45, Rr: 0.45, hd: 0 }], [1, { hd: -0.05 }]] },
    camera: { d: 1.8, loop: 1, k: [[0, { la: 12, lk: 16, ra: -8, rk: 18, Lp: 1.55, Rp: 1.55, Lr: 0.25, Rr: 0.25, Le: 1.0, Re: 1.0, Lc: 0.4, Rc: 0.4, Lh: 0.6, Rh: -0.5, hd: 0.02, tw: 0.15 }], [0.5, { tw: -0.15, lk: 26, rk: 28 }], [1, { tw: 0.15, lk: 16, rk: 18 }]] },
    mask: { d: 2.2, loop: 1, k: [[0, { la: 6, lk: 8, ra: -2, rk: 8, Lp: 1.95, Rp: 1.95, Lr: 0.6, Rr: 0.6, Le: 1.0, Re: 1.0, Lc: 1.55, Rc: 0.95, Lh: 0.1, Rh: 0.1, hd: -0.05, ln: -0.05 }], [0.5, { ln: -0.12, hd: -0.2 }], [1, { ln: -0.05, hd: -0.05 }]] },
    // ---- v435: the trophy. cuplow = holding it low, knees bent, shaking with the others; cuplift = up it goes; cuphold = up there, bouncing; shake = the team waits for it; cheer = jumping with both arms; clap, arms, thumb, folded = beside him and in the photo
    cuplow: { d: 0.36, loop: 1, k: [[0, { la: 20, lk: 40, lo: 12, lw: 18, ra: 12, rk: 38, ro: 12, rw: 18, ln: 0.34, hd: 0.25, Lp: 0.72, Rp: 0.72, Lr: 0.12, Rr: 0.12, Le: 0.55, Re: 0.55, Lc: 0.3, Rc: 0.3 }], [0.5, { la: 24, lk: 48, ra: 16, rk: 46, ln: 0.42, Lp: 0.62, Rp: 0.62, rl: 0.03 }], [1, { la: 20, lk: 40, ra: 12, rk: 38, ln: 0.34, Lp: 0.72, Rp: 0.72, rl: 0 }]] },
    cuplift: { d: 0.95, k: [[0, { la: 20, lk: 40, lo: 12, ra: 12, rk: 38, ro: 12, ln: 0.34, hd: 0.25, Lp: 0.72, Rp: 0.72, Lr: 0.12, Rr: 0.12, Le: 0.55, Re: 0.55, Lc: 0.3, Rc: 0.3 }], [0.24, { la: 34, lk: 70, ra: 26, rk: 68, ln: 0.6, hd: 0.45, Lp: 0.4, Rp: 0.4 }], [0.5, { la: -4, lk: 4, ra: -8, rk: 6, up: 3.4, ln: -0.2, hd: -0.4, Lp: 2.75, Rp: 2.75, Lr: 0.2, Rr: 0.2, Le: 0.12, Re: 0.12, Lc: 0.1, Rc: 0.1, lf: 0.6, rf: 0.6 }], [0.7, { up: 0, la: 8, lk: 24, ra: 0, rk: 22, lf: 0, rf: 0, ln: -0.12, Lp: 3.0, Rp: 3.0 }], [1, { la: 4, lk: 10, ra: -4, rk: 10, ln: -0.14, hd: -0.38, Lp: 2.95, Rp: 2.95 }]] },
    cuphold: { d: 0.62, loop: 1, k: [[0, { la: 8, lk: 22, lo: 9, ra: 2, rk: 22, ro: 9, ln: -0.08, hd: -0.32, Lp: 2.9, Rp: 2.9, Lr: 0.2, Rr: 0.2, Le: 0.15, Re: 0.15, Lc: 0.1, Rc: 0.1 }], [0.5, { la: 0, lk: 6, ra: -4, rk: 6, up: 2.6, ln: -0.16, hd: -0.42, Lp: 3.05, Rp: 3.05, rl: 0.04 }], [1, { la: 8, lk: 22, ra: 2, rk: 22, up: 0, ln: -0.08, hd: -0.32, Lp: 2.9, Rp: 2.9, rl: 0 }]] },
    shake: { d: 0.3, loop: 1, k: [[0, { la: 26, lk: 54, lo: 13, lw: 18, ra: 18, rk: 52, ro: 13, rw: 18, ln: 0.58, hd: -0.1, Lp: 0.85, Rp: 1.05, Lr: 0.35, Rr: 0.35, Le: 0.35, Re: 0.35 }], [0.5, { ln: 0.66, Lp: 1.1, Rp: 0.8, lk: 60, rk: 58, rl: 0.04 }], [1, { ln: 0.58, Lp: 0.85, Rp: 1.05, lk: 54, rk: 52, rl: 0 }]] },
    cheer: { d: 0.58, loop: 1, k: [[0, { la: 18, lk: 44, lo: 8, ra: 10, rk: 44, ro: 8, ln: 0.12, hd: -0.2, Lp: 2.2, Rp: 2.2, Lr: 0.5, Rr: 0.5, Le: 0.8, Re: 0.8 }], [0.22, { la: -6, lk: 10, ra: -12, rk: 14, up: 4.2, ln: -0.1, Lp: 2.9, Rp: 2.9, Le: 0.15, Re: 0.15, lf: 0.6, rf: 0.6 }], [0.5, { up: 7.2, la: 10, lk: 52, ra: -6, rk: 66, ln: -0.14, hd: -0.35, Lp: 3.0, Rp: 2.8, Lr: 0.62, Rr: 0.62 }], [0.8, { up: 1.2, la: 8, lk: 16, ra: 2, rk: 18, Lp: 2.6, Rp: 2.6 }], [1, { la: 18, lk: 44, ra: 10, rk: 44, up: 0, lf: 0, rf: 0, ln: 0.12, hd: -0.2, Lp: 2.2, Rp: 2.2, Lr: 0.5, Rr: 0.5, Le: 0.8, Re: 0.8 }]] },
    clap: { d: 0.5, loop: 1, k: [[0, { la: 5, lk: 8, lo: 7, ra: -2, rk: 8, ro: 7, ln: 0.02, hd: -0.1, Lp: 1.15, Rp: 1.15, Lr: 0.55, Rr: 0.55, Le: 1.0, Re: 1.0, Lc: 0.35, Rc: 0.35 }], [0.4, { Lr: 0.12, Rr: 0.12, Lc: 0.95, Rc: 0.95, up: 0.25 }], [0.55, { Lr: 0.14, Rr: 0.14 }], [1, { Lr: 0.55, Rr: 0.55, Lc: 0.35, Rc: 0.35, up: 0 }]] },
    arms: { d: 2, loop: 1, k: [[0, { la: 8, lk: 8, lo: 9, ra: -6, rk: 10, ro: 9, ln: -0.06, hd: -0.18, Lp: 2.75, Rp: 2.75, Lr: 0.55, Rr: 0.55, Le: 0.2, Re: 0.2 }], [0.5, { Lp: 2.9, Rp: 2.9, Lr: 0.45, Rr: 0.45, hd: -0.25 }], [1, { Lp: 2.75, Rp: 2.75, Lr: 0.55, Rr: 0.55, hd: -0.18 }]] },
    thumb: { d: 2, loop: 1, k: [[0, { la: 6, lk: 8, lo: 7, ra: -4, rk: 10, ro: 7, ln: -0.02, hd: -0.05, rl: 0.05, Rp: 1.35, Rr: 0.5, Re: 1.1, Lp: 0, Lr: 0.85, Le: 1.75, Lc: 0.5 }], [0.5, { Rp: 1.5, Re: 1.0 }], [1, { Rp: 1.35, Re: 1.1 }]] },
    folded: { d: 2.4, loop: 1, k: [[0, { la: 4, lk: 5, lo: 7, ra: -2, rk: 6, ro: 7, ln: -0.06, hd: -0.12, Lp: 0.75, Rp: 0.75, Lr: 0.35, Rr: 0.35, Le: 1.5, Re: 1.5, Lc: 1.35, Rc: 1.25 }], [0.5, { ln: -0.09, hd: -0.18 }], [1, { ln: -0.06, hd: -0.12 }]] },
    // ---- v440: more ways to shoot. power = the full strike: long last step, heel up to his back, both feet off the grass and down on the kicking foot; lowdr = low and hard, chest over the ball; stretch = he gets a toe to it at full stretch
    /* v451 (JODIO): a strike for every situation. Built on how a real kick works (motion-capture papers): long last step with the opposite arm thrown out, the body arched like a bow, the heel up by the seat; then the
       thigh comes first with the knee STILL folded, brakes, and the shin whips past it into the ball; the standing knee sinks, the foot goes on through, and the arms cross the body. */
    // the second full strike: struck in stride, he skips through it and lands running on the foot he hit it with
    shotb: { d: 0.96, c: 0.42, k: [[0, { ra: -20, rk: 48, ro: 6, la: 42, lk: 10, rl: 0.05, yw: -0.25, tw: 0.55, Lp: -0.7, Lr: 0.8, Le: 0.45, Rp: 0.7, Rr: 0.4, Re: 1.0, ln: 0.08, hd: 0.45 }], [0.19, { ra: -60, rk: 120, ro: 9, la: 18, lk: 26, rl: 0.12, yw: -0.4, tw: 1.0, Lp: -1.1, Lr: 1.2, Le: 0.25, Rp: 0.95, ln: 0, hd: 0.6 }], [0.32, { ra: 14, rk: 104, ro: 7, la: 2, lk: 38, tw: 0.45, yw: 0, Lp: -0.5, Rp: 0.3, ln: 0.2, rl: 0.12 }], [0.42, { ra: 27, rk: 18, ro: 5, rf: 0.85, la: -10, lk: 34, tw: -0.1, yw: 0.18, Lp: 0.15, Lr: 1.0, Rp: -0.35, ln: 0.38, hd: 0.7 }], [0.5, { ra: 52, rk: 4, ro: 1, rf: 0.8, la: -22, lk: 18, tw: -0.45, yw: 0.26, Lp: 0.6, Rp: -0.75, ln: 0.42, up: 1.2 }], [0.62, { ra: 74, rk: 22, ro: -6, rf: 0.3, la: -40, lk: 40, lf: 0.6, tw: -0.7, yw: 0.26, Lp: 1.0, Lr: 0.5, Le: 0.8, Rp: -1.0, Rr: 0.5, Re: 0.6, ln: 0.38, up: 4, hd: 0.1, rl: 0.02 }], [0.78, { ra: 22, rk: 18, ro: 2, rf: 0, la: -34, lk: 92, lf: 0, tw: -0.3, yw: 0.08, Lp: 0.4, Rp: -0.5, ln: 0.44, up: 0.4, hd: -0.05 }], [1, { ra: -26, rk: 34, ro: 5, la: 44, lk: 60, tw: 0.2, yw: 0, rl: 0, ln: 0.3, up: 0, hd: 0, Lp: -0.5, Lr: 0.3, Le: 1.2, Rp: 0.5, Rr: 0.3, Re: 1.2 }]] },
    // from distance: the longest last step, the body bent right back, everything thrown at it, the boot ends up as high as his chest and he is carried round by it
    longsh: { d: 1.16, c: 0.42, k: [[0, { ra: -34, rk: 42, ro: 10, la: 54, lk: 4, lf: -0.25, rl: 0.1, yw: -0.4, tw: 0.75, Lp: -0.7, Lr: 1.45, Le: 0.12, Rp: 0.8, Rr: 0.6, Re: 0.5, ln: -0.16, hd: 0.4, up: 0.9 }], [0.19, { ra: -78, rk: 132, ro: 20, la: 22, lk: 24, lf: 0, rl: 0.3, yw: -0.65, tw: 1.3, Lp: -1.35, Lr: 1.75, Le: 0.05, Rp: 1.1, Rr: 0.7, ln: -0.34, hd: 0.62, up: 0 }], [0.32, { ra: 8, rk: 114, ro: 14, la: 4, lk: 42, tw: 0.6, yw: -0.1, Lp: -0.7, Lr: 1.7, Rp: 0.35, ln: 0, rl: 0.3 }], [0.42, { ra: 29, rk: 16, ro: 7, rf: 0.9, la: -7, lk: 32, tw: -0.15, yw: 0.28, Lp: 0.15, Lr: 1.45, Rp: -0.45, ln: 0.22, hd: 0.66, rl: 0.26 }], [0.49, { ra: 60, rk: 0, ro: -2, rf: 0.9, la: -16, lk: 14, tw: -0.65, yw: 0.45, Lp: 0.75, Rp: -0.9, ln: 0.2, up: 1.8 }], [0.61, { ra: 120, rk: 6, ro: -22, rf: 0.6, la: -26, lk: 20, lf: 0.9, tw: -1.2, yw: 0.6, Lp: 1.5, Lr: 0.9, Le: 0.35, Rp: -1.4, Rr: 0.95, Re: 0.2, ln: 0.02, up: 6, hd: 0, rl: 0.14 }], [0.75, { ra: 66, rk: 22, ro: -14, rf: 0.1, la: -34, lk: 66, tw: -0.85, yw: 0.45, Lp: 0.9, Rp: -0.95, ln: 0.26, up: 2.6, rl: 0.04 }], [0.87, { ra: 16, rk: 52, ro: 0, rf: 0, la: -36, lk: 78, lf: 0, tw: -0.35, yw: 0.16, Lp: 0.3, Rp: -0.3, ln: 0.44, up: 0, hd: -0.1, rl: 0 }], [1, { ra: -6, rk: 26, ro: 5, la: 24, lk: 40, tw: 0, yw: 0, ln: 0.2, hd: -0.1, Lp: -0.1, Lr: 0.4, Le: 0.9, Rp: 0.1, Rr: 0.4, Re: 0.9 }]] },
    // the finesse shot: he comes across the ball, plants wide with the body tipped away, the hip opens, and the leg is a whip: thigh, shin, boot. It wraps right round the ball and crosses in front of him
    whip: { d: 1.12, c: 0.44, k: [[0, { ra: -6, rk: 34, ro: 24, la: 40, lk: 6, lw: -16, rl: 0.18, yw: -0.6, tw: 0.4, x: -1.2, Lp: -0.5, Lr: 1.35, Le: 0.15, Rp: 0.45, Rr: 0.55, Re: 0.7, ln: -0.02, hd: 0.45 }], [0.21, { ra: -48, rk: 118, ro: 40, la: 16, lk: 28, rl: 0.42, yw: -0.85, tw: 0.95, x: 0.6, Lp: -1.0, Lr: 1.75, Le: 0.06, Rp: 0.75, Rr: 0.6, ln: -0.12, hd: 0.58 }], [0.34, { ra: 14, rk: 106, ro: 33, rw: 44, rt: 34, la: 3, lk: 38, rl: 0.5, yw: -0.3, tw: 0.5, x: 1.4, Lp: -0.55, Rp: 0.25, ln: 0.02 }], [0.44, { ra: 28, rk: 24, ro: 18, rw: 62, rt: 52, rf: 0.12, la: -5, lk: 34, rl: 0.48, yw: 0.08, tw: -0.05, Lp: 0.05, Lr: 1.55, Rp: -0.2, ln: 0.08, hd: 0.55 }], [0.51, { ra: 50, rk: 3, ro: -4, rw: 46, rt: 36, yw: 0.4, tw: -0.55, rl: 0.42, Lp: 0.6, Rp: -0.6, up: 0.4 }], [0.62, { ra: 72, rk: 20, ro: -38, rw: 26, rt: 12, rf: 0.3, la: -16, lk: 14, yw: 0.7, tw: -1.0, rl: 0.3, Lp: 1.15, Lr: 0.85, Le: 0.4, Rp: -0.95, Rr: 0.75, Re: 0.3, ln: 0.02, up: 1.8, hd: 0 }], [0.76, { ra: 40, rk: 48, ro: -32, rw: 12, rt: 0, rf: 0, la: -14, lk: 26, yw: 0.5, tw: -0.7, rl: 0.14, x: 0.4, Lp: 0.7, Rp: -0.6, up: 0.3, hd: -0.1 }], [0.88, { ra: 18, rk: 22, ro: -14, la: -22, lk: 44, yw: 0.2, tw: -0.3, rl: 0.02, x: 0, ln: 0.12, up: 0 }], [1, { ra: 0, rk: 22, ro: 5, rw: 8, la: 14, lk: 32, lw: 8, rl: 0, yw: 0, tw: 0, ln: 0.14, Lp: -0.1, Lr: 0.4, Le: 0.7, Rp: 0.1, Rr: 0.4, Re: 0.7, hd: -0.05 }]] },
    // with a man hanging on to him: no room for the arm or the backswing, hunched over the ball, he gets it away off balance and staggers
    held: { d: 1.0, c: 0.38, k: [[0, { ra: -4, rk: 54, ro: 6, la: 18, lk: 36, rl: 0.1, tw: 0.2, Lp: 0.2, Lr: 0.8, Le: 1.0, Rp: 0.3, Rr: 0.8, Re: 1.0, ln: 0.36, hd: 0.5 }], [0.18, { ra: -22, rk: 86, ro: 6, la: 8, lk: 50, rl: 0.2, tw: 0.42, yw: -0.15, Lp: -0.3, Lr: 1.2, Le: 0.7, Rp: 0.4, Rr: 1.0, ln: 0.42, hd: 0.62 }], [0.38, { ra: 24, rk: 32, ro: 4, rf: 0.5, la: 0, lk: 48, rl: 0.26, tw: -0.05, Lp: 0.15, Lr: 1.35, Le: 0.5, Rp: 0, ln: 0.34, hd: 0.6 }], [0.52, { ra: 46, rk: 22, ro: -4, rf: 0.3, la: -6, lk: 42, rl: 0.34, tw: -0.35, yw: 0.2, Lp: 0.6, Rp: -0.3, ln: 0.2, hd: 0.2 }], [0.68, { ra: 30, rk: 40, ro: 14, rf: 0, la: -20, lk: 56, lo: -6, rl: 0.42, x: 1.6, tw: -0.3, Lp: 1.0, Lr: 1.5, Le: 0.2, Rp: 0.5, Rr: 1.4, Re: 0.3, ln: 0.5, hd: -0.1 }], [0.84, { ra: -14, rk: 40, ro: 16, la: 34, lk: 56, lo: 18, rl: 0.12, x: 2.4, tw: 0.2, Lp: 0.4, Lr: 1.3, Rp: 0.7, Rr: 1.2, ln: 0.56 }], [1, { ra: 12, rk: 30, ro: 5, la: -10, lk: 34, lo: 5, rl: 0, x: 0, tw: 0, yw: 0, Lp: 0.1, Lr: 0.5, Le: 0.8, Rp: 0.1, Rr: 0.5, Re: 0.8, ln: 0.26, hd: 0 }]] },
    // off the wrong foot: careful. Short backswing, stiff ankle, both arms out like a tightrope walker, and a little hop to get his balance back
    weakft: { d: 0.94, c: 0.42, k: [[0, { ra: -8, rk: 24, ro: 11, la: 24, lk: 14, rl: 0.02, yw: -0.1, tw: 0.2, Lp: 0.1, Lr: 1.2, Le: 0.25, Rp: 0.1, Rr: 1.0, Re: 0.3, ln: 0.12, hd: 0.6 }], [0.2, { ra: -34, rk: 72, ro: 15, la: 10, lk: 26, rl: 0.1, yw: -0.2, tw: 0.42, Lp: -0.3, Lr: 1.6, Rp: 0.3, Rr: 1.4, ln: 0.08, hd: 0.7 }], [0.34, { ra: 6, rk: 64, ro: 13, la: 2, lk: 30, tw: 0.12, yw: 0, Lp: -0.05, Rp: 0.1, ln: 0.06, rl: 0.14 }], [0.42, { ra: 24, rk: 34, ro: 10, rf: 0.35, la: -3, lk: 24, tw: -0.1, yw: 0.08, Lr: 1.65, Rr: 1.45, ln: 0, hd: 0.7 }], [0.56, { ra: 52, rk: 20, ro: 4, rf: 0.2, la: -8, lk: 16, tw: -0.25, yw: 0.12, Lp: 0.3, Rp: -0.3, ln: -0.12, hd: 0.3, rl: 0.02, up: 0.6 }], [0.7, { ra: 40, rk: 42, ro: 14, rf: 0, la: -4, lk: 26, tw: -0.1, yw: 0, Lp: 0.1, Lr: 1.3, Rp: 0.1, Rr: 1.7, ln: -0.04, rl: -0.16, x: -1.2, up: 1.6, hd: 0 }], [0.84, { ra: 10, rk: 24, ro: 12, la: -10, lk: 30, rl: -0.06, x: -0.6, ln: 0.14, up: 0 }], [1, { ra: 6, rk: 20, ro: 5, la: -6, lk: 24, tw: 0, rl: 0, x: 0, Lp: 0.1, Lr: 0.4, Le: 0.5, Rp: 0.1, Rr: 0.4, Re: 0.5, ln: 0.12 }]] },
    // back to goal or side on: he swivels on the standing foot, the shoulders go first and the leg comes round like a gate
    turnsh: { d: 1.0, c: 0.42, k: [[0, { ra: 4, rk: 60, ro: 16, la: 10, lk: 40, rl: 0.05, yw: -0.6, tw: -0.5, Lp: 0.4, Lr: 0.9, Le: 0.5, Rp: -0.2, Rr: 0.9, Re: 0.5, ln: 0.3, hd: 0.55 }], [0.2, { ra: -28, rk: 112, ro: 34, la: 4, lk: 44, rl: 0.3, yw: -0.95, tw: 0.7, Lp: -0.8, Lr: 1.6, Le: 0.15, Rp: 0.4, Rr: 1.1, ln: 0.18, hd: 0.55 }], [0.32, { ra: 6, rk: 100, ro: 38, la: 0, lk: 42, rl: 0.42, yw: -0.35, tw: 0.3, Lp: -0.3, ln: 0.12 }], [0.42, { ra: 28, rk: 26, ro: 22, rf: 0.7, la: -4, lk: 34, rl: 0.42, yw: 0.2, tw: -0.25, Lp: 0.3, Lr: 1.5, Rp: -0.3, ln: 0.14, hd: 0.55 }], [0.54, { ra: 62, rk: 8, ro: -14, rf: 0.5, la: -10, lk: 18, rl: 0.32, yw: 0.7, tw: -0.85, Lp: 1.1, Lr: 0.8, Rp: -0.9, Rr: 0.9, up: 1 }], [0.7, { ra: 40, rk: 40, ro: -26, rf: 0, la: -10, lk: 30, rl: 0.12, yw: 0.85, tw: -0.8, Lp: 0.8, Rp: -0.7, hd: -0.1, up: 0 }], [0.86, { ra: 14, rk: 24, ro: 0, la: -18, lk: 40, yw: 0.3, tw: -0.3, rl: 0, ln: 0.2 }], [1, { ra: 4, rk: 20, ro: 5, la: -4, lk: 26, yw: 0, tw: 0, Lp: 0.1, Lr: 0.4, Le: 0.6, Rp: 0.1, Rr: 0.4, Re: 0.6, ln: 0.14, hd: 0 }]] },
    // the toe-poke: a yard of space, no swing at all, stabbed past them
    toepoke: { d: 0.66, c: 0.32, k: [[0, { ra: 0, rk: 52, ro: 4, la: 10, lk: 36, Lp: -0.2, Lr: 0.8, Le: 0.6, Rp: 0.2, Rr: 0.8, Re: 0.6, ln: 0.26, hd: 0.55, tw: 0.15 }], [0.16, { ra: 6, rk: 74, la: 4, lk: 46, ln: 0.2, tw: 0.25, Lp: -0.4, Rp: 0.3 }], [0.32, { ra: 44, rk: 8, ro: 2, rf: -0.1, la: -14, lk: 52, ln: 0.02, tw: -0.2, Lp: 0.4, Lr: 1.2, Rp: -0.4, Rr: 1.1, hd: 0.55 }], [0.5, { ra: 54, rk: 6, rf: -0.15, la: -20, lk: 56, ln: -0.08, z: 1.2 }], [0.74, { ra: 26, rk: 34, rf: 0, la: -14, lk: 40, ln: 0.24, z: 0 }], [1, { ra: 6, rk: 24, ro: 5, la: -4, lk: 24, tw: 0, ln: 0.18, Lp: 0.1, Lr: 0.4, Rp: 0.1, Rr: 0.4, hd: 0 }]] },
    // lining it up: SHOOT is held. Quick little taps of the ball, one a stride, the body getting lower and wider and the eyes going goal, ball, goal
    settap: { d: 0.4, loop: 1, b: [[0, -2.6, 9.6], [0.22, -2.7, 10.4], [0.55, -2.6, 14.6], [0.85, -2.6, 11], [1, -2.6, 9.6]], k: [[0, { ra: 2, rk: 58, ro: 6, rf: 0.2, la: -10, lk: 34, lo: 8, ln: 0.3, hd: 0.5, tw: 0.12, rl: 0.08, Lp: -0.35, Lr: 1.05, Le: 0.45, Rp: 0.25, Rr: 0.85, Re: 0.6 }], [0.22, { ra: 30, rk: 30, ro: 4, rf: 0.35, la: -26, lk: 42, tw: -0.16, Lp: 0.1, Rp: -0.2, hd: 0.55, up: 0.2 }], [0.46, { ra: 14, rk: 22, ro: 5, rf: 0, la: -2, lk: 70, tw: -0.08, hd: -0.05, rl: -0.03 }], [0.72, { ra: -16, rk: 34, la: 32, lk: 40, tw: 0.24, Lp: -0.55, Rp: 0.45, hd: 0.05, rl: 0.03, up: 0.2 }], [1, { ra: 2, rk: 58, ro: 6, rf: 0.2, la: -10, lk: 34, ln: 0.3, hd: 0.5, tw: 0.12, rl: 0.08, Lp: -0.35, Rp: 0.25, up: 0 }]] },
    // lining up a curler: side on, he keeps rolling the ball across himself with the outside of the boot
    setcurl: { d: 0.44, loop: 1, b: [[0, -2.4, 9.4], [0.24, -3.4, 10], [0.55, -5.2, 12.4], [0.85, -3.6, 10.6], [1, -2.4, 9.4]], k: [[0, { ra: 4, rk: 52, ro: -2, rw: -20, la: -8, lk: 36, lo: 10, yw: -0.35, ln: 0.26, hd: 0.5, tw: 0.3, rl: 0.14, Lp: -0.4, Lr: 1.3, Le: 0.3, Rp: 0.2, Rr: 0.9, Re: 0.5 }], [0.24, { ra: 30, rk: 28, ro: 12, rw: -34, la: -22, lk: 44, tw: 0.1, rl: -0.04, x: -0.8, Lr: 1.1, Rr: 1.2, hd: 0.55 }], [0.48, { ra: 12, rk: 24, ro: 20, rw: -6, la: 0, lk: 66, lo: -4, tw: 0.18, rl: -0.1, x: -1.4, hd: 0 }], [0.74, { ra: -14, rk: 34, ro: 10, la: 28, lk: 40, lo: -2, tw: 0.42, rl: 0.06, x: -0.6, hd: 0.05 }], [1, { ra: 4, rk: 52, ro: -2, rw: -20, la: -8, lk: 36, lo: 10, tw: 0.3, rl: 0.14, x: 0, hd: 0.5, Lr: 1.3, Rr: 0.9 }]] },
    // ---- v451 passes: in his stride, off the weaker foot, with a man on his back, pinged with a whip and a short low finish, slid through with the body opened up
    passrun: { d: 0.78, c: 0.36, k: [[0, { ra: -24, rk: 48, ro: 8, rw: 24, la: 32, lk: 18, tw: 0.35, yw: -0.1, Lp: -0.6, Lr: 0.55, Le: 0.8, Rp: 0.6, Rr: 0.4, Re: 1.0, ln: 0.24, hd: 0.45 }], [0.17, { ra: -38, rk: 82, ro: 15, rw: 62, rt: 46, la: 14, lk: 30, tw: 0.55, yw: -0.3, Lp: -0.8, Lr: 0.9, Rp: 0.7, rl: 0.1, hd: 0.6 }], [0.36, { ra: 20, rk: 40, ro: 12, rw: 84, rt: 72, rf: -0.18, la: -8, lk: 28, tw: -0.08, yw: 0, Lp: 0.1, Rp: -0.2, ln: 0.3, rl: 0.1 }], [0.54, { ra: 54, rk: 22, ro: 2, rw: 56, rt: 40, la: -28, lk: 34, tw: -0.45, yw: 0.15, Lp: 0.7, Lr: 0.5, Rp: -0.7, ln: 0.3, hd: 0.1, up: 1.2, rl: 0 }], [0.76, { ra: 16, rk: 20, ro: 4, rw: 12, rt: 0, rf: 0, la: -20, lk: 84, tw: -0.2, Lp: 0.4, Rp: -0.4, up: 0.2 }], [1, { ra: -22, rk: 34, ro: 5, rw: 8, la: 38, lk: 58, tw: 0.2, yw: 0, Lp: -0.5, Lr: 0.3, Le: 1.2, Rp: 0.5, Rr: 0.3, Re: 1.2, ln: 0.26, up: 0, hd: 0 }]] },
    passweak: { d: 0.86, c: 0.42, k: [[0, { ra: -6, rk: 22, ro: 11, rw: 30, la: 16, lk: 18, tw: 0.12, Lp: 0, Lr: 1.05, Le: 0.3, Rp: 0.1, Rr: 0.9, Re: 0.35, ln: 0.14, hd: 0.6 }], [0.2, { ra: -24, rk: 44, ro: 18, rw: 72, rt: 56, rf: -0.1, la: 8, lk: 28, tw: 0.25, yw: -0.25, Lp: -0.25, Lr: 1.4, Rp: 0.2, Rr: 1.2, rl: 0.1, hd: 0.7 }], [0.42, { ra: 16, rk: 44, ro: 13, rw: 86, rt: 76, rf: -0.2, la: -2, lk: 22, tw: -0.04, yw: 0, Lp: 0.05, Lr: 1.45, Rp: -0.05, Rr: 1.25, ln: 0.1, rl: 0.1 }], [0.6, { ra: 40, rk: 32, ro: 9, rw: 72, rt: 58, la: -6, lk: 14, tw: -0.2, yw: 0.1, Lp: 0.25, Rp: -0.2, ln: 0.02, hd: 0.25, rl: -0.05 }], [0.8, { ra: 20, rk: 26, ro: 9, rw: 20, rt: 8, rf: 0, la: -12, lk: 24, Lr: 0.9, Rr: 1.1, rl: -0.08, ln: 0.1, hd: 0 }], [1, { ra: 6, rk: 18, ro: 5, rw: 8, rt: 0, la: -6, lk: 24, tw: 0, yw: 0, rl: 0, Lp: 0.1, Lr: 0.35, Rp: 0.1, Rr: 0.35, ln: 0.1 }]] },
    passheld: { d: 0.7, c: 0.38, k: [[0, { ra: 2, rk: 46, ro: 10, rw: 36, la: 10, lk: 44, ln: 0.42, hd: 0.5, tw: 0.15, rl: 0.1, Lp: 0.2, Lr: 0.9, Le: 0.8, Rp: 0.1, Rr: 1.0, Re: 0.7 }], [0.18, { ra: -12, rk: 62, ro: 16, rw: 76, rt: 60, la: 6, lk: 52, tw: 0.3, yw: -0.25, rl: 0.2, Lr: 1.2, Rr: 1.2, ln: 0.46 }], [0.38, { ra: 18, rk: 46, ro: 12, rw: 86, rt: 74, rf: -0.2, la: 0, lk: 46, tw: -0.05, yw: 0, rl: 0.2, ln: 0.42, hd: 0.6 }], [0.56, { ra: 40, rk: 36, ro: 4, rw: 64, rt: 50, la: -8, lk: 42, tw: -0.25, yw: 0.15, Lp: 0.5, Rp: -0.2, ln: 0.36, hd: 0.1 }], [0.78, { ra: 14, rk: 30, ro: 8, rw: 16, rt: 0, rf: 0, la: 10, lk: 40, rl: 0.05 }], [1, { ra: 6, rk: 24, ro: 5, rw: 8, la: -8, lk: 30, tw: 0, yw: 0, rl: 0, Lp: 0.1, Lr: 0.4, Le: 0.7, Rp: 0.1, Rr: 0.4, Re: 0.7, ln: 0.2, hd: 0 }]] },
    ping: { d: 1.02, c: 0.42, k: [[0, { ra: -20, rk: 38, ro: 9, la: 38, lk: 8, tw: 0.45, yw: -0.25, Lp: -0.5, Lr: 0.95, Le: 0.25, Rp: 0.5, Rr: 0.45, Re: 0.8, ln: 0.04, hd: 0.5, rl: 0.06 }], [0.2, { ra: -52, rk: 104, ro: 17, rw: 20, la: 16, lk: 26, tw: 0.85, yw: -0.45, Lp: -0.95, Lr: 1.4, Le: 0.12, Rp: 0.75, ln: 0.06, hd: 0.65, rl: 0.18 }], [0.33, { ra: 8, rk: 92, ro: 14, rw: 34, rt: 26, la: 3, lk: 38, tw: 0.35, yw: -0.1, Lp: -0.4, Rp: 0.2, ln: 0.24, rl: 0.2 }], [0.42, { ra: 24, rk: 24, ro: 9, rw: 40, rt: 30, rf: 0.5, la: -5, lk: 30, tw: -0.12, yw: 0.1, Lp: 0.15, Lr: 1.2, Rp: -0.3, ln: 0.36, hd: 0.7, rl: 0.16 }], [0.52, { ra: 44, rk: 12, ro: 3, rw: 26, rt: 16, rf: 0.4, la: -12, lk: 24, tw: -0.38, yw: 0.2, Lp: 0.45, Rp: -0.5, ln: 0.4 }], [0.66, { ra: 42, rk: 30, ro: 2, rw: 14, rt: 6, rf: 0.1, la: -18, lk: 34, tw: -0.36, Lp: 0.5, Lr: 0.8, Rp: -0.45, ln: 0.34, hd: 0.1, rl: 0.04, up: 0.6 }], [0.84, { ra: 18, rk: 26, ro: 4, rf: 0, la: -20, lk: 48, tw: -0.12, yw: 0.05, up: 0, rl: 0, ln: 0.24, hd: -0.05 }], [1, { ra: -2, rk: 22, ro: 5, rw: 8, rt: 0, la: 16, lk: 36, tw: 0, yw: 0, Lp: -0.1, Lr: 0.3, Le: 0.8, Rp: 0.1, Rr: 0.3, Re: 0.8, ln: 0.16, hd: 0 }]] },
    thru: { d: 1.02, c: 0.42, k: [[0, { ra: -14, rk: 32, ro: 10, rw: 24, la: 30, lk: 12, tw: 0.3, yw: -0.25, Lp: -0.35, Lr: 0.8, Le: 0.3, Rp: 0.4, Rr: 0.5, Re: 0.6, ln: 0.1, hd: 0.15, rl: 0.05 }], [0.2, { ra: -40, rk: 70, ro: 22, rw: 70, rt: 56, la: 12, lk: 30, tw: 0.62, yw: -0.6, Lp: -0.7, Lr: 1.2, Rp: 0.55, ln: 0.14, hd: 0.55, rl: 0.18 }], [0.33, { ra: 2, rk: 60, ro: 18, rw: 80, rt: 68, la: 3, lk: 38, tw: 0.2, yw: -0.3, Lp: -0.3, Rp: 0.15, ln: 0.22, rl: 0.2 }], [0.42, { ra: 20, rk: 40, ro: 13, rw: 82, rt: 70, rf: -0.18, la: -4, lk: 32, tw: -0.08, yw: -0.05, Lp: 0.1, Lr: 1.1, Rp: -0.2, ln: 0.28, hd: 0.62 }], [0.6, { ra: 66, rk: 12, ro: 4, rw: 62, rt: 46, rf: -0.1, la: -18, lk: 34, tw: -0.45, yw: 0.2, Lp: 0.6, Lr: 0.9, Rp: -0.7, Rr: 0.8, ln: 0.26, hd: 0, rl: 0.08 }], [0.76, { ra: 44, rk: 30, ro: 3, rw: 26, rt: 14, rf: 0, la: -26, lk: 36, tw: -0.4, yw: 0.18, Lp: 0.9, Le: 0.1, ln: 0.18, hd: -0.12, rl: 0 }], [1, { ra: 6, rk: 20, ro: 5, rw: 8, rt: 0, la: -6, lk: 28, tw: 0, yw: 0, Lp: 0.1, Lr: 0.35, Le: 0.5, Rp: 0.1, Rr: 0.35, Re: 0.5, ln: 0.12, hd: 0 }]] },
    power: { d: 1.06, c: 0.4, k: [[0, { ra: -26, rk: 40, ro: 10, la: 46, lk: 6, lf: 0.25, rl: 0.1, yw: -0.3, tw: 0.6, Lp: -0.7, Lr: 1.2, Le: 0.2, Rp: 0.7, Rr: 0.45, Re: 0.8, ln: -0.08, hd: 0.4, up: 0.5 }], [0.18, { ra: -68, rk: 126, ro: 18, la: 20, lk: 24, lf: 0, rl: 0.26, yw: -0.55, tw: 1.15, Lp: -1.2, Lr: 1.65, Le: 0.08, Rp: 0.95, ln: -0.22, hd: 0.6, up: 0 }], [0.3, { ra: 4, rk: 108, ro: 12, la: 4, lk: 38, tw: 0.5, yw: -0.05, Lp: -0.6, Lr: 1.6, Rp: 0.25, ln: 0.08, rl: 0.26 }], [0.4, { ra: 28, rk: 18, ro: 6, rf: 0.95, la: -6, lk: 30, tw: -0.2, yw: 0.26, Lp: 0.2, Lr: 1.3, Rp: -0.4, ln: 0.36, hd: 0.65, rl: 0.22 }], [0.47, { ra: 54, rk: 2, ro: -2, rf: 0.9, tw: -0.6, yw: 0.4, Lp: 0.7, Rp: -0.8, ln: 0.42, up: 1.4, lk: 14 }], [0.6, { ra: 104, rk: 8, ro: -20, rf: 0.6, la: -30, lk: 26, lf: 0.7, tw: -1.05, yw: 0.5, Lp: 1.3, Lr: 0.75, Le: 0.5, Rp: -1.2, Rr: 0.8, Re: 0.3, ln: 0.3, up: 5.2, hd: 0.1, rl: 0.1 }], [0.74, { ra: 52, rk: 16, ro: -6, rf: 0.1, la: -44, lk: 78, tw: -0.6, yw: 0.25, Lp: 0.7, Rp: -0.7, ln: 0.36, up: 2.4 }], [0.85, { ra: 20, rk: 46, ro: 2, rf: 0, la: -34, lk: 82, lf: 0, tw: -0.2, yw: 0.08, Lp: 0.25, Rp: -0.2, ln: 0.42, up: 0, hd: -0.1, rl: 0 }], [1, { ra: -4, rk: 26, ro: 5, la: 24, lk: 44, tw: 0, yw: 0, ln: 0.24, hd: -0.05, Lp: -0.1, Lr: 0.35, Le: 1.0, Rp: 0.1, Rr: 0.35, Re: 1.0 }]] },
    lowdr: { d: 0.9, c: 0.42, k: [[0, { ra: -20, rk: 44, ro: 7, la: 34, lk: 12, rl: 0.06, yw: -0.2, tw: 0.5, Lp: -0.5, Lr: 1.1, Le: 0.3, Rp: 0.5, Rr: 0.5, Re: 0.8, ln: 0.12, hd: 0.5 }], [0.2, { ra: -50, rk: 118, ro: 10, la: 14, lk: 34, tw: 0.9, yw: -0.4, Lp: -0.9, Lr: 1.5, Le: 0.15, Rp: 0.7, ln: 0.18, hd: 0.7, rl: 0.14, up: -0.6 }], [0.33, { ra: 8, rk: 98, ro: 7, la: 2, lk: 44, tw: 0.35, Lp: -0.4, Lr: 1.4, Rp: 0.15, ln: 0.42, rl: 0.14 }], [0.42, { ra: 22, rk: 26, ro: 5, rf: 0.95, la: -8, lk: 42, tw: -0.15, yw: 0.18, Lp: 0.2, Lr: 1.2, Rp: -0.35, ln: 0.6, hd: 0.8, rl: 0.12, up: -0.8 }], [0.56, { ra: 50, rk: 4, ro: -8, rf: 0.9, la: -20, lk: 34, tw: -0.65, yw: 0.36, Lp: 0.85, Lr: 0.8, Rp: -0.85, Rr: 0.7, ln: 0.66, hd: 0.3, rl: 0.05, up: -0.3 }], [0.74, { ra: 40, rk: 24, ro: -4, rf: 0.2, la: -32, lk: 60, tw: -0.4, yw: 0.18, Lp: 0.5, Rp: -0.45, ln: 0.5, hd: -0.1, up: 0.6 }], [1, { ra: 2, rk: 24, ro: 5, rf: 0, la: 18, lk: 40, tw: 0, yw: 0, rl: 0, ln: 0.24, hd: 0, up: 0, Lp: -0.1, Lr: 0.35, Le: 1.0, Rp: 0.1, Rr: 0.35, Re: 1.0 }]] },
    stretch: { d: 0.82, c: 0.36, k: [[0, { ra: 0, rk: 60, ro: 6, la: 6, lk: 34, tw: 0.3, Lp: -0.4, Lr: 0.9, Le: 0.4, Rp: 0.4, Rr: 0.8, Re: 0.6, ln: 0.2, hd: 0.45 }], [0.2, { ra: 40, rk: 62, la: -14, lk: 48, tw: 0.1, Lp: -0.6, Lr: 1.2, Rp: 0.3, ln: 0.06, up: -1 }], [0.36, { ra: 74, rk: 6, ro: 3, rf: 0.3, la: -36, lk: 62, tw: -0.25, yw: 0.12, Lp: 0.4, Lr: 1.35, Rp: -0.6, Rr: 1.1, ln: -0.18, hd: 0.55, up: -2 }], [0.56, { ra: 84, rk: 4, rf: 0.1, la: -44, lk: 86, ln: -0.3, Lp: 0.6, Rp: -0.9, Rr: 1.3, hd: 0.35, up: -2.4 }], [0.78, { ra: 46, rk: 52, rf: 0, la: -24, lk: 78, ln: 0.22, Lp: 0.5, Lr: 0.8, Rp: 0.1, Rr: 0.8, hd: 0, up: -1 }], [1, { ra: 8, rk: 26, ro: 5, la: 4, lk: 32, tw: 0, yw: 0, ln: 0.18, up: 0, Lp: 0.1, Lr: 0.35, Rp: 0.1, Rr: 0.35, hd: 0 }]] },
    // ---- v436: first touches, throw-ins, the keeper's catch, reactions and full time
    trapc: { d: 0.52, k: [[0, { la: 6, lk: 26, ra: 40, rk: 20, ro: 14, rw: 62, rf: -0.25, ln: -0.02, hd: 0.42, tw: 0.3, Lp: 0.5, Lr: 0.8, Le: 0.5, Rp: -0.2, Rr: 0.7, Re: 0.6 }], [0.38, { ra: -2, rk: 48, lk: 40, ln: 0.24, hd: 0.6, tw: 0.05, up: -1.2, Lr: 1.15, Rr: 1.05 }], [0.7, { ra: -4, rk: 30, ro: 6, rw: 30, lk: 22, ln: 0.12, hd: 0.3 }], [1, { ra: 8, rk: 14, ro: 4, rw: 8, rf: 0, la: 2, lk: 12, ln: 0.06, hd: 0.1, tw: 0, Lp: 0.15, Rp: 0.15, Lr: 0.35, Rr: 0.35 }]] },
    thighc: { d: 0.5, k: [[0, { la: 2, lk: 12, ra: 62, rk: 78, ro: 6, rf: 0.4, ln: -0.12, hd: 0.4, Lp: 0.7, Lr: 1.0, Le: 0.5, Rp: -0.3, Rr: 1.0, Re: 0.5 }], [0.3, { ra: 74, rk: 88, ln: -0.06, hd: 0.5, lk: 18 }], [0.65, { ra: 30, rk: 60, ln: 0.1, lk: 24 }], [1, { ra: 6, rk: 14, ro: 4, rf: 0, ln: 0.06, hd: 0.15, lk: 12, Lp: 0.15, Rp: 0.15, Lr: 0.35, Rr: 0.35 }]] },
    chestc: { d: 0.56, k: [[0, { la: 10, lk: 26, lo: 7, ra: -12, rk: 30, ro: 7, ln: -0.3, hd: 0.45, Lp: -0.2, Rp: -0.2, Lr: 1.1, Rr: 1.1, Le: 0.7, Re: 0.7 }], [0.26, { ln: -0.46, up: 1.4, lk: 14, rk: 18, Lp: -0.5, Rp: -0.5, Lr: 1.35, Rr: 1.35, hd: 0.6 }], [0.55, { ln: 0.1, up: 0, lk: 34, rk: 38, Lp: 0.4, Rp: 0.4, Lr: 0.8, Rr: 0.8 }], [1, { la: 6, ra: 0, lk: 14, rk: 14, ln: 0.08, hd: 0.2, Lp: 0.15, Rp: 0.15, Lr: 0.35, Rr: 0.35 }]] },
    brake: { d: 0.44, k: [[0, { la: 34, lk: 16, lo: 8, lf: 0.35, ra: 4, rk: 40, ro: 8, ln: -0.2, hd: 0.1, up: -1, Lp: 0.7, Rp: -0.5, Lr: 0.7, Rr: 0.7, Le: 0.7, Re: 0.7 }], [0.4, { la: 28, lk: 48, ra: 12, rk: 62, ln: -0.08, Lp: 0.4, Rp: 0.2, Lr: 0.9, Rr: 0.9 }], [1, { la: 8, lk: 18, lf: 0, ra: 0, rk: 18, up: 0, ln: 0.08, Lp: 0.1, Rp: 0.1, Lr: 0.35, Rr: 0.35 }]] },
    tiready: { d: 1.5, loop: 1, k: [[0, { la: 14, lk: 10, lo: 5, ra: -12, rk: 16, ro: 5, ln: -0.06, hd: -0.05, Lp: 3.0, Rp: 3.0, Lr: 0.14, Rr: 0.14, Le: 0.35, Re: 0.35, Lc: 0.15, Rc: 0.15 }], [0.5, { ln: -0.14, lk: 14, Lp: 3.2, Rp: 3.2, Le: 0.65, Re: 0.65 }], [1, { ln: -0.06, lk: 10, Lp: 3.0, Rp: 3.0, Le: 0.35, Re: 0.35 }]] },
    tithrow: { d: 0.62, c: 0.3, k: [[0, { la: 16, lk: 16, lo: 5, ra: -16, rk: 26, ro: 5, ln: -0.34, hd: -0.2, Lp: 3.5, Rp: 3.5, Lr: 0.14, Rr: 0.14, Le: 1.0, Re: 1.0 }], [0.3, { la: 12, lk: 12, ra: -20, rk: 18, rf: 0.6, ln: 0.12, hd: 0, Lp: 2.4, Rp: 2.4, Le: 0.1, Re: 0.1 }], [0.55, { la: 20, lk: 34, ra: -8, rk: 40, ln: 0.5, hd: -0.2, Lp: 1.1, Rp: 1.1 }], [1, { la: 6, lk: 14, ra: 2, rk: 14, rf: 0, ln: 0.08, hd: 0, Lp: 0.2, Rp: 0.2, Lr: 0.3, Rr: 0.3, Le: 0.4, Re: 0.4 }]] },
    catchb: { d: 0.62, k: [[0, { la: 62, lk: 92, lo: 8, ra: -8, rk: 14, ro: 8, up: 4.2, rf: 0.6, ln: 0.02, hd: -0.15, Lp: 2.2, Rp: 2.2, Lr: 0.12, Rr: 0.12, Le: 0.1, Re: 0.1, Lc: 0.25, Rc: 0.25 }], [0.42, { ln: 0.42, la: 20, lk: 56, ra: 6, rk: 54, up: 0, rf: 0, hd: 0.5, Lp: 0.85, Rp: 0.85, Le: 1.25, Re: 1.25, Lc: 0.5, Rc: 0.5 }], [1, { la: 6, lk: 14, ra: 2, rk: 12, ln: 0.08, hd: -0.05, Lp: 0.62, Rp: 0.62, Le: 1.3, Re: 1.3, Lc: 0.35, Rc: 0.35 }]] },
    headhands: { d: 2.2, loop: 1, k: [[0, { la: 8, lk: 10, lo: 7, ra: -4, rk: 10, ro: 7, ln: -0.12, hd: -0.3, Lp: 2.35, Rp: 2.35, Lr: 0.75, Rr: 0.75, Le: 2.1, Re: 2.1, Lc: 0.7, Rc: 0.7 }], [0.5, { ln: 0.14, hd: 0.4, lk: 22, rk: 22, rl: 0.05 }], [1, { ln: -0.12, hd: -0.3, lk: 10, rk: 10, rl: 0 }]] },
    kneel: { d: 2.8, loop: 1, k: [[0, { la: 20, lk: 112, lo: 6, lf: 1.2, ra: 16, rk: 112, ro: 6, rf: 1.2, ln: 0.42, hd: 0.75, Lp: 0.35, Rp: 0.35, Lr: 0.2, Rr: 0.2, Le: 0.3, Re: 0.3 }], [0.5, { ln: 0.52, hd: 0.9 }], [1, { ln: 0.42, hd: 0.75 }]] },
    bent: { d: 1.5, loop: 1, k: [[0, { la: 14, lk: 28, lo: 9, ra: 10, rk: 28, ro: 9, ln: 0.82, hd: 0.2, Lp: 0.95, Rp: 0.95, Lr: 0.2, Rr: 0.2, Le: 0.15, Re: 0.15 }], [0.5, { ln: 0.88, hd: 0.35, up: -0.5 }], [1, { ln: 0.82, hd: 0.2, up: 0 }]] },
    fistpump: { d: 0.96, loop: 1, k: [[0, { la: 16, lk: 48, lo: 8, ra: 4, rk: 46, ro: 8, ln: 0.36, tw: -0.5, hd: 0.25, Rp: -0.5, Rr: 0.4, Re: 1.9, Lp: 0.9, Lr: 0.6, Le: 1.2 }], [0.26, { la: -10, lk: 12, ra: 70, rk: 96, ln: -0.12, tw: 0.5, up: 5.4, hd: -0.35, Rp: 2.7, Rr: 0.25, Re: 0.45, Lp: -0.5, Le: 1.6, lf: 0.6 }], [0.46, { la: 0, lk: 26, ra: 58, rk: 100, up: 6.6, Rp: 2.95, Re: 0.2 }], [0.66, { la: 16, lk: 40, ra: 10, rk: 46, up: 0, lf: 0, ln: 0.3, tw: 0.1, hd: 0.1, Rp: 1.5, Re: 1.5, Lp: 0.4 }], [1, { la: 16, lk: 48, ra: 4, rk: 46, ln: 0.36, tw: -0.5, hd: 0.25, Rp: -0.5, Rr: 0.4, Re: 1.9, Lp: 0.9, Lr: 0.6, Le: 1.2 }]] },
  };
  for (const n in CLIPS) {                                                       // fill in what a key pose leaves out, then work out smooth slopes for every joint
    const c = CLIPS[n], F = []; let cur = C0; c.k.forEach(([u, o]) => { cur = Object.assign({}, cur, o); F.push([u, cur]); }); c.T = F.map(f => f[0]); c.ch = {};
    const slopes = v => { const T = c.T, m = v.length, d = [], out = new Array(m).fill(0); for (let i = 0; i < m - 1; i++) d.push((v[i + 1] - v[i]) / (T[i + 1] - T[i])); for (let i = 1; i < m - 1; i++) if (d[i - 1] * d[i] > 0) { const h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; out[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); } return out; };
    for (const k in C0) { const v = F.map(f => f[1][k]); c.ch[k] = [v, slopes(v)]; }
    if (c.b) { const T0 = c.T; c.T = c.b.map(q => q[0]); c.bt = c.T; c.bx = [1, 2].map(j => { const v = c.b.map(q => q[j]); return [v, slopes(v)]; }); c.T = T0; }
  }
  const herm = (T, q, u) => { const [v, m] = q; if (u <= T[0]) return v[0]; const n = T.length; if (u >= T[n - 1]) return v[n - 1]; let i = 0; while (u > T[i + 1]) i++; const h = T[i + 1] - T[i], t = (u - T[i]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * v[i] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * v[i + 1] + (t3 - t2) * h * m[i + 1]; };
  /** One frame of a clip as a pose. mir: left-footed. sty: a player's own touch (bigger backswing, more lean ...). */
  function clipPose(name, u, mir, sty) {
    const c = CLIPS[name] || CLIPS.pass, g = k => herm(c.T, c.ch[k], u), D = Math.PI / 180, q = {}; for (const k in C0) q[k] = g(k);
    if (sty) { const b = sty.back || 1, f = sty.follow || 1; if (q.ra < 0) q.ra *= b; if (q.ra > 30) q.ra = 30 + (q.ra - 30) * f; q.rk *= 0.5 + 0.5 * b; q.ln += sty.lean || 0; q.rl += sty.tilt || 0; q.Lr *= sty.arms || 1; q.Rr *= sty.arms || 1; q.up *= sty.hop != null ? sty.hop : 1; q.tw *= sty.hips || 1; }
    const leg = (a, k, o) => { a *= D; k *= D; o *= D; const y = Math.cos(a) * B.thigh + Math.cos(a - k) * B.shin; return { y: y * Math.cos(o), x: y * Math.sin(o), z: Math.sin(a) * B.thigh + Math.sin(a - k) * B.shin }; };
    const l = leg(q.la, q.lk, q.lo), r = leg(q.ra, q.rk, q.ro), hip = B.ankle + Math.log(Math.exp(l.y * 1.4) + Math.exp(r.y * 1.4)) / 1.4 - (Math.abs(l.y - r.y) < 1 ? 0.3 : 0), hy = Math.min(B.hipH, hip) + q.up, W = B.hipW;
    const p = { pelvis: V(q.x, hy, q.z), lean: q.ln, roll: q.rl, yaw: q.yw, twist: q.tw, head: { down: q.hd }, footL: { x: q.x + W + l.x, y: hy - l.y, z: q.z + l.z, pitch: q.lf, yaw: q.lw * D, turn: q.lt * D }, footR: { x: q.x - W - r.x, y: hy - r.y, z: q.z + r.z, pitch: q.rf, yaw: -q.rw * D, turn: -q.rt * D },
      armL: { pitch: q.Lp, roll: q.Lr, elbow: q.Le, wrist: q.Lh, cross: q.Lc }, armR: { pitch: q.Rp, roll: q.Rr, elbow: q.Re, wrist: q.Rh, cross: q.Rc }, spin: q.sp, flip: q.fl, dv: q.dv, hp: q.hp };
    if (!mir) return p;
    const m = f => ({ x: -f.x, y: f.y, z: f.z, pitch: f.pitch, yaw: -f.yaw, turn: -(f.turn || 0) }); return Object.assign(p, { pelvis: V(-p.pelvis.x, hy, q.z), roll: -p.roll, yaw: -p.yaw, twist: -p.twist, spin: -q.sp, flip: -q.fl, footL: m(p.footR), footR: m(p.footL), armL: p.armR, armR: p.armL });
  }
  /** Where a skill keeps the ball, in body units: [left, forward]. */
  const clipBall = (name, u, mir) => { const c = CLIPS[name]; if (!c || !c.bx) return null; const x = herm(c.bt, c.bx[0], u); return [mir ? -x : x, herm(c.bt, c.bx[1], u)]; };
  const clipInfo = name => CLIPS[name] || null;

  /** The pose of an animation at a continuous time (no frame steps). */
  function poseAt(L, anim, t) {
    const sv = L.r6 !== false ? Object.assign({}, B) : null; if (sv) Object.assign(B, R6B);
    try {
      if (BODY[anim]) { const p = runPose(anim, t, L); if (!(L.lf && anim === 'dribble')) return p; const m = f => ({ x: -f.x, y: f.y, z: f.z, pitch: f.pitch, yaw: -f.yaw, turn: -(f.turn || 0) }); return Object.assign(p, { pelvis: V(-p.pelvis.x, p.pelvis.y, p.pelvis.z), roll: -p.roll, yaw: -p.yaw, twist: -p.twist, footL: m(p.footR), footR: m(p.footL), armL: p.armR, armR: p.armL }); }   // a left-footer pushes the ball with his left
      if (anim === 'gkready') {                                                  // v415: on his toes: knees soft, hands open in front, weight rocking from foot to foot with a small hop
        const s = Math.sin(TAU * t), h = Math.abs(Math.cos(TAU * t)); return { pelvis: V(1.1 * s, B.hipH - 4.4 + 0.9 * h, 0), lean: 0.34, roll: 0.05 * s, yaw: 0, twist: 0.05 * s, head: { down: -0.12 }, footL: { x: 6.0, y: B.ankle + Math.max(0, s) * 0.9, z: 0.8, pitch: 0.12, yaw: 0.34 }, footR: { x: -6.0, y: B.ankle + Math.max(0, -s) * 0.9, z: 0.8, pitch: 0.12, yaw: -0.34 }, armL: { pitch: 0.72 + 0.08 * h, roll: 0.62, elbow: 0.95 - 0.08 * s }, armR: { pitch: 0.72 + 0.08 * h, roll: 0.62, elbow: 0.95 + 0.08 * s } }; }
      const p = motionPose(anim, t, !!L.gloves, L.run ? Object.assign({ stride: 1, lean: 0, arm: 1 }, L.star, { run: L.run }) : L.star);
      if (/^(pass|chip|outside|clear)/.test(anim)) {   // v413: a pass goes through the whole body: hips open, weight rolls over the standing foot, eyes up to follow the ball
        const u = clamp(t, 0, 1), w = Math.sin(Math.PI * u), th = ease(clamp((u - 0.42) / 0.4, 0, 1)) * (1 - ease(clamp((u - 0.82) / 0.18, 0, 1)));
        p.twist = (p.twist || 0) * 1.35; p.yaw = (p.yaw || 0) * 1.2; p.lean += 0.05 * w - 0.05 * th; p.pelvis.y += 0.9 * th; p.pelvis.z = (p.pelvis.z || 0) + 1.8 * th; p.head.down -= 0.5 * th; p.armL.roll += 0.22 * w; p.armR.roll += 0.12 * w; p.armL.pitch += 0.25 * th; p.armR.pitch -= 0.3 * th; }
      if (anim.startsWith('dive_')) { const u = clamp(t, 0, 1), str = ease(clamp((u - 0.12) / 0.16, 0, 1)) * (1 - ease(clamp((u - 0.5) / 0.16, 0, 1))), rec = ease(clamp((u - 0.56) / 0.12, 0, 1)) * (1 - ease(clamp((u - 0.74) / 0.16, 0, 1)));      // full stretch in the air: the top arm reaches further, the trailing leg kicks, then he gathers the ball in
        p.armL.elbow *= 1 - 0.8 * str; p.armR.elbow *= 1 - 0.55 * str; p.armL.pitch += 0.2 * str; p.footR.pitch += 0.5 * str; p.footL.pitch += 0.35 * str; p.footR.y += 2.6 * str; p.twist = (p.twist || 0) + 0.22 * str; p.armL.elbow += 1.1 * rec; p.armR.elbow += 1.1 * rec; p.head.down += 0.35 * rec; }
      return p;
    } finally { if (sv) Object.assign(B, sv); }
  }

  /** Raster → canvas, with depth-edge lines between overlapping parts and the soft dark outline. */
  function toCanvas(R) {
    const { W, H } = R;
    const c = document.createElement('canvas'); c.width = W; c.height = H; c.ox = R.ox; c.oy = R.oy;
    const g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data, col = R.col, z = R.z, id = R.id;
    d.set(col);
    const edge = 3.2;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, o = i * 4;
      if (col[o + 3]) {
        // a part sitting clearly behind its neighbour gets a darker edge (arms over the shirt, far leg behind near leg)
        let behind = false;
        for (const j of [i - 1, i + 1, i - W, i + W]) {
          if (j < 0 || j >= W * H || !col[j * 4 + 3]) continue;
          if (id[j] !== id[i] && z[j] > z[i] + edge) { behind = true; break; }
        }
        if (behind) { d[o] *= 0.62; d[o + 1] *= 0.62; d[o + 2] *= 0.66; }
      } else {
        const near = (x > 0 && col[o - 1]) || (x < W - 1 && col[o + 7]) || (y > 0 && col[o - W * 4 + 3]) || (y < H - 1 && col[o + W * 4 + 3]);
        if (near) { d[o] = 24; d[o + 1] = 20; d[o + 2] = 34; d[o + 3] = 205; }
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }


  /** v407 'pop': make the outline solid and dark, light the top-left rim of every part of the silhouette. In place; ox/oy are kept. */
  function pop(c) {
    if (!POP || c.width < 6 || c.height < 6) return c;
    const w = c.width, h = c.height, g = c.getContext('2d'), im = g.getImageData(0, 0, w, h), d = im.data, N = w * h;
    const solid = new Uint8Array(N), ink = new Uint8Array(N);
    for (let i = 0; i < N; i++) { const o = i * 4, a = d[o + 3]; if (a < 40) continue; solid[i] = 1; if (a < 255 && 0.299 * d[o] + 0.587 * d[o + 1] + 0.114 * d[o + 2] < 90) { d[o + 3] = 255; d[o] *= 0.75; d[o + 1] *= 0.75; d[o + 2] *= 0.8; } if (d[o + 3] === 255 && 0.299 * d[o] + 0.587 * d[o + 1] + 0.114 * d[o + 2] < 70) ink[i] = 1; }
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x; if (!solid[i] || ink[i]) continue; const o = i * 4;
      const l = solid[i - 1] && !ink[i - 1], u = solid[i - w] && !ink[i - w];
      if (!l || !u) { d[o] = Math.min(255, d[o] * 1.13 + 7); d[o + 1] = Math.min(255, d[o + 1] * 1.13 + 7); d[o + 2] = Math.min(255, d[o + 2] * 1.1 + 7); }                        // lit rim
      else if (ink[i + 1] || ink[i + w]) { d[o] *= 0.9; d[o + 1] *= 0.9; d[o + 2] *= 0.92; }                                                                              // a touch of shade before the contour
    }
    g.putImageData(im, 0, 0); return c;
  }

  /** HD sprites: filter the 1.4x canvas down to device size (smooth edges, fine detail survives). ox/oy follow. */
  function downsample(src) {
    const w = Math.max(1, Math.round(src.width / SS)), h = Math.max(1, Math.round(src.height / SS));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    try { g.filter = POP ? 'contrast(1.2) saturate(1.2) brightness(1.04)' : 'contrast(1.14) saturate(1.08)'; } catch (e) { /* no canvas filters: stays as filtered */ }
    g.drawImage(src, 0, 0, src.width, src.height, 0, 0, w, h);
    c.ox = Math.round(src.ox / SS); c.oy = Math.round(src.oy / SS);
    return c;
  }

  // ---------------------------------------------------------------------------
  // public API
  // ---------------------------------------------------------------------------
  const cache = new Map(), CACHE_MAX = 6000;
  /** Frame index for an animation time t (0..1). */
  function frameOf(anim, t) {
    const n = FRAMES[anim] || 1;
    if (anim === 'pass' || anim === 'shot' || anim === 'tackle' || anim === 'slide' || anim === 'touch') return Math.min(n - 1, Math.floor(clamp(t, 0, 1) * n));
    return ((Math.floor(t * n) % n) + n) % n;
  }
  /** Scales snap to 6% steps so nearby sizes share a cached sprite. */
  const snapScale = s => Math.pow(1.12, Math.round(Math.log(clamp(s, 0.15, 4)) / Math.log(1.12)));
  /**
   * Cached sprite canvas; canvas.ox / canvas.oy are where the feet are.
   * anim: idle | gkready | walk | jog | sprint | dribble | pass | shot | tackle | slide | stumble | up | cross | save | down
   * t: 0..1 through the animation; yaw: radians the player faces (0 = toward the camera, +PI/2 = screen right);
   * scale: pixels per unit (1 = card size, ~53 px tall).
   */
  function sprite(L, anim, t, yaw, scale) {
    anim = FRAMES[anim] ? anim : 'idle';
    yaw = yaw || 0;
    const s = snapScale(scale || 1);
    const f = frameOf(anim, t || 0), n = FRAMES[anim];
    const key = L.key + '#' + anim + '#' + f + '#' + Math.round(yaw * 100) + '#' + s.toFixed(3) + (HD ? 'h' : '');
    let c = cache.get(key);
    if (c) { cache.delete(key); cache.set(key, c); return c; }
    const tq = (anim === 'argue' || anim === 'poke' || anim === 'poke_m' || anim === 'tackle_m' || anim === 'volley_m' || anim === 'heel' || anim === 'clear' || anim === 'clear_m' || anim === 'outside' || anim === 'outside_m' || anim === 'fk' || anim === 'pass_m' || anim === 'shot_m' || anim === 'chip_m' || anim === 'pass' || anim === 'chip' || anim === 'shot' || anim === 'tackle' || anim === 'slide' || anim === 'roll' || anim === 'roll_m' || anim === 'step' || anim === 'step_m' || anim === 'feint' || anim === 'feint_m' || anim === 'knock' || anim === 'header' || anim === 'volley' || anim === 'trap' || anim === 'touch' || anim === 'celeb_siu' || anim === 'celeb_slide' || anim === 'celeb_bow') ? f / Math.max(1, n - 1) : (f + 0.5) / n;
    if (anim === 'down') {                                                                   // lying on the grass: side view turned flat
      const src = toCanvas(renderFigure(L, 'idle', 0.25, Math.PI / 2, !!L.gloves, s));
      c = document.createElement('canvas'); c.width = src.height; c.height = src.width;              // a quarter turn: swap the sides
      const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
      g.translate(0, src.width); g.rotate(-Math.PI / 2); g.drawImage(src, 0, 0);                     // pixel-exact, head to the left
      c.ox = Math.round(src.oy - 24 * s); c.oy = src.width - 1;                                      // anchor under the hips
    } else if (HD && s >= 0.6) c = downsample(toCanvas(renderFigure(L, anim, tq, yaw, !!L.gloves, s * SS)));
    else c = toCanvas(renderFigure(L, anim, tq, yaw, !!L.gloves, s));
    pop(c); cache.set(key, c);
    if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
    return c;
  }

  /** idle stance for a position: CB, fullbacks, CDM, CM/CAM, wide midfielders and wingers, strikers (keepers use gkready). */
  const IDLE_BY_POS = { CB: 'idle_cb', LB: 'idle_fb', RB: 'idle_fb', LWB: 'idle_fb', RWB: 'idle_fb', CDM: 'idle_dm', CM: 'idle_cm', CAM: 'idle_cm',
    LW: 'idle_w', RW: 'idle_w', LM: 'idle_w', RM: 'idle_w', ST: 'idle_st', CF: 'idle_st', LF: 'idle_st', RF: 'idle_st', GK: 'gkready' };
  const idleFor = pos => IDLE_BY_POS[pos] || 'idle';

  /** v259: a card pose picked from the player's name: [animation, time 0..1, view angle]. Keepers get keeper poses. */
  const CARD_POSES_OUT = [['idle_st', 0.1, -0.45], ['idle_cm', 0.1, -0.45], ['idle_w', 0.1, -0.45], ['idle_fb', 0.1, -0.45], ['idle_dm', 0.1, -0.45], ['feint', 0.5, -0.45], ['step', 0.55, -0.45],
    ['shield', 0.5, -0.5], ['up', 0.25, -0.45], ['cross', 0.5, -0.45], ['jog', 0.3, -0.5], ['dribble', 0.3, -0.5], ['idle_cb', 0.1, -0.5]];   // v259: no straight-arms (T-pose) ones: not wide, shot, header, chest, trap, pass, volley, dance
  const CARD_POSES_GK = [['gkready', 0.1, -0.45], ['save', 0.5, -0.45], ['cross', 0.5, -0.45], ['gkready', 0.6, -0.55]];
  function cardPose(card) {
    let h = 7; for (let i = 0; i < card.name.length; i++) h = (h * 31 + card.name.charCodeAt(i)) >>> 0;
    const pool = card.position === 'GK' ? CARD_POSES_GK : CARD_POSES_OUT;
    return pool[h % pool.length];
  }
  const figCache = {};
  /** PNG data URL of a card's figure (used by main.js on cards): a three-quarter view, idle or a signature pose. 77 px, shown at 2x. */
  function cardFigure(card, pose) {
    const ca = RUT.CardArt && RUT.CardArt.img(card); if (ca) return ca;   // v422: the pixel portraits
    const R2 = RUT.Rig2DGame, rf = R2 && R2.cardFigure(card, pose); if (rf) return rf;   // v403: the supplied 2.5D player, same art and kit as the match
    const kit = RUT.DB.kitFor(card.club);
    const key = card.name + '|' + card.club + '|' + card.position + '|' + (pose || 'idle');
    if (figCache[key]) return figCache[key];
    const L0 = lookFor(card.name, kit, card.position === 'GK', 0, { club: card.club, number: card.details && card.details.number, strength: card.sub && card.sub.strength });
    const L = Object.assign({}, L0, { r6: false, flat: true, key: L0.key + '|oldflat' });   // v281 (JODIO): card figures are a flat 2D drawing of the old v260 body
    let anim = pose === 'up' ? 'up' : pose === 'cross' ? 'cross' : idleFor(card.position), t = anim === 'up' ? 0.25 : 0.1, yaw = -0.45;
    if (!pose || pose === 'idle') { const pz = cardPose(card); anim = pz[0]; t = pz[1]; yaw = pz[2]; }
    yaw *= 0.5;   // v281: nearly front view   // v259 (JODIO): every player strikes his own pose on his card
    return (figCache[key] = sprite(L, anim, t, yaw, 77 * 2.5 / BASE).toDataURL());   // v164: drawn at 2.5x so the card shows a smooth figure, not big pixels
  }

  RUT.PixelArt = { trace, runFor, clipPose, clipBall, clipInfo, playerStyle, poseAt, mixPose: numMix, setHD: v => { HD = !!v; }, setPop: v => { POP = !!v; }, setJoints: v => { JOINTS = !!v; }, isPop: () => POP, isHD: () => HD, idleFor, BASE, CLUB_KITS, FRAMES, lookFor, sprite, cardFigure, shade, lum };
})();
