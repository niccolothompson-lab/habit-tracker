// =========================================================
//  pet-art.js: drawing the bird (and the egg) with SVG.
//
//  SVG = shapes described in code: <ellipse>, <path>, <circle>...
//  Because it's code, we can change it any time: different eyes for
//  each mood, smaller for a chick, spots on the wings when grown,
//  and CSS can animate parts (flapping wings, blinking).
//
//  The drawing area ("viewBox") is 200 wide × 180 tall.
// =========================================================

const COLORS = {
  back:   '#c99a8b',  // pinkish-brown back
  belly:  '#f7efe4',  // cream belly
  wing:   '#8c6a56',  // brown wings
  spot:   '#6e5040',  // wing spots
  feet:   '#e7b3a3',
  cheek:  '#f2a3a8',
  eye:    '#3d2f2a',
  beak:   '#5b463d',
  line:   '#6e4f42',  // soft brown outline, like the ink lines in a painting
  light:  '#fff1d6',  // warm light from the window, on the bird's top edge
};

// =========================================================
//  Shading & texture: what makes the bird look round and soft (3D).
//
//  Painters fake 3D with a few kinds of light, and we do the same:
//    • key light   → the bright side, facing the light (top-left)
//    • core shadow → the dark side, facing away (bottom-right)
//    • bounce      → warm light reflected up from the floor
//    • rim light   → a glow on the top edge from the window behind
//    • highlight   → a soft shine where the light hits directly
//  Each is a blurred shape laid over the body and cut to the body's
//  outline with a clipPath. Noise filters add feather texture and
//  fluffy, feathery edges.
// =========================================================
const SHADING_DEFS = `
  <defs>
    <radialGradient id="b-body" cx="0.36" cy="0.3" r="0.78">
      <stop offset="0" stop-color="#f4d3c1"/>
      <stop offset="0.35" stop-color="#d9a68f"/>
      <stop offset="0.72" stop-color="#b3785f"/>
      <stop offset="1" stop-color="#7a4b36"/>
    </radialGradient>
    <radialGradient id="b-belly" cx="0.42" cy="0.3" r="0.8">
      <stop offset="0" stop-color="#fffdf8"/>
      <stop offset="0.5" stop-color="#f6ece0"/>
      <stop offset="0.85" stop-color="#e0cab5"/>
      <stop offset="1" stop-color="#c4a68d"/>
    </radialGradient>
    <linearGradient id="b-wing" x1="0" y1="0" x2="0.3" y2="1">
      <stop offset="0" stop-color="#ad886f"/>
      <stop offset="0.6" stop-color="#7d5b48"/>
      <stop offset="1" stop-color="#553b2e"/>
    </linearGradient>
    <radialGradient id="b-eye" cx="0.5" cy="0.68" r="0.62">
      <stop offset="0" stop-color="#7a5444"/>
      <stop offset="0.5" stop-color="#2a1c16"/>
      <stop offset="1" stop-color="#0f0907"/>
    </radialGradient>
    <linearGradient id="b-beak" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#93725f"/>
      <stop offset="1" stop-color="#36251e"/>
    </linearGradient>
    <radialGradient id="b-foot" cx="0.4" cy="0.3" r="0.85">
      <stop offset="0" stop-color="#f8d3c6"/>
      <stop offset="1" stop-color="#c4877a"/>
    </radialGradient>

    <!-- clipPaths: "only paint inside this shape" -->
    <clipPath id="b-body-clip"><ellipse cx="100" cy="108" rx="55" ry="52"/></clipPath>
    <clipPath id="b-belly-clip"><ellipse cx="100" cy="120" rx="41" ry="37"/></clipPath>

    <!-- fluff: random noise nudges the edge pixels around, so edges look like soft feathers -->
    <filter id="b-fluff" x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="7" result="noise"/>
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="3.5" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <!-- feather texture: stretched noise (streaks), only its darkest / lightest bits are kept -->
    <filter id="b-feathers" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.3 0.07" numOctaves="3" seed="4"/>
      <feColorMatrix type="matrix" values="0 0 0 0 0.3  0 0 0 0 0.19  0 0 0 0 0.14  2.2 0 0 0 -1.05"/>
    </filter>
    <filter id="b-feathers-light" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.34 0.08" numOctaves="3" seed="11"/>
      <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 0.94  0 0 0 0 0.86  2.2 0 0 0 -1.12"/>
    </filter>
    <!-- accessories cast a little shadow on the bird, so they sit ON it -->
    <filter id="b-on-bird" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur in="SourceAlpha" stdDeviation="2" result="soft"/>
      <!-- inner shadow on the bottom-right edges -->
      <feOffset in="soft" dx="-2" dy="-3" result="up"/>
      <feComposite in="SourceAlpha" in2="up" operator="out" result="shadowMask"/>
      <feFlood flood-color="#3a241c" flood-opacity="0.4"/>
      <feComposite in2="shadowMask" operator="in" result="innerShadow"/>
      <!-- inner light on the top-left edges -->
      <feOffset in="soft" dx="2" dy="3" result="down"/>
      <feComposite in="SourceAlpha" in2="down" operator="out" result="lightMask"/>
      <feFlood flood-color="#fff6ea" flood-opacity="0.5"/>
      <feComposite in2="lightMask" operator="in" result="innerLight"/>
      <!-- the shadow it casts onto the bird -->
      <feGaussianBlur in="SourceAlpha" stdDeviation="1.3" result="castBlur"/>
      <feOffset in="castBlur" dx="1" dy="2" result="castOffset"/>
      <feFlood flood-color="#4a2f27" flood-opacity="0.35"/>
      <feComposite in2="castOffset" operator="in" result="cast"/>
      <feMerge>
        <feMergeNode in="cast"/><feMergeNode in="SourceGraphic"/><feMergeNode in="innerShadow"/><feMergeNode in="innerLight"/>
      </feMerge>
    </filter>
    <filter id="b-blur2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2"/></filter>
    <filter id="b-blur5" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
    <filter id="b-blur9" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>
  </defs>`;

// How each growth stage looks
const STAGE_LOOKS = {
  chick:     { scale: 0.62, wings: 0.45, spots: false, tuft: true },
  fluffball: { scale: 0.82, wings: 0.75, spots: false, tuft: true },
  grown:     { scale: 1.00, wings: 1.00, spots: true,  tuft: false },
};

// The eyes change with the mood. Open eyes are glossy domes:
// lighter at the bottom (light passing through), two reflections on top.
function eyesSVG(mood) {
  // a soft shadow around each eye, so the eyes sit IN the face
  const sockets = `
    <ellipse cx="80" cy="93" rx="9.5" ry="10" fill="#b58f7c" opacity="0.28" filter="url(#b-blur2)"/>
    <ellipse cx="120" cy="93" rx="9.5" ry="10" fill="#b58f7c" opacity="0.28" filter="url(#b-blur2)"/>`;
  const line = d => `<path d="${d}" stroke="#2a1c16" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;
  if (mood === 'love')   return sockets + line('M72 95 q8 -9 16 0') + line('M112 95 q8 -9 16 0');   // ^ ^
  if (mood === 'sleepy') return sockets + line('M72 92 q8 5 16 0') + line('M112 92 q8 5 16 0');     // droopy

  const up = mood === 'waiting' ? -3 : 0;   // waiting: looking up hopefully
  const eye = x => `
      <ellipse cx="${x}" cy="${92 + up}" rx="6" ry="7.5" fill="url(#b-eye)"/>
      <path d="M${x - 4.5} ${96 + up} q4.5 3 9 0" stroke="#a07c68" stroke-width="1" fill="none" opacity="0.7"/>
      <ellipse cx="${x + 2.2}" cy="${88.6 + up}" rx="2.5" ry="2.9" fill="#fff"/>
      <circle cx="${x - 2.2}" cy="${95.2 + up}" r="1.1" fill="#fff" opacity="0.75"/>`;
  return `${sockets}<g class="eyes">${eye(80)}${eye(120)}</g>`;
}

// One wing. `side` is -1 (left) or 1 (right): the right wing is a mirror image.
// A teardrop tucked against the body, with rows of feathers drawn as light and dark lines.
function wingSVG(side, look) {
  const x = n => 100 + side * n;   // helper: distance from the middle, mirrored
  const spots = !look.spots ? '' : `
    <ellipse cx="${x(60)}" cy="110" rx="3" ry="2" fill="#4a3125" opacity="0.85"/>
    <ellipse cx="${x(63)}" cy="120" rx="3" ry="2" fill="#4a3125" opacity="0.85"/>
    <ellipse cx="${x(61)}" cy="130" rx="2.5" ry="1.8" fill="#4a3125" opacity="0.85"/>`;
  // the wing pivots at the shoulder, so flapping looks natural (see pet.css)
  return `
    <g class="wing wing-${side < 0 ? 'left' : 'right'}"
       style="transform-origin: ${x(46)}px 94px; scale: ${look.wings}">
      <g filter="url(#b-fluff)">
        <path d="M${x(42)} 90 Q${x(76)} 98 ${x(66)} 142 Q${x(52)} 134 ${x(42)} 126 Z"
              fill="url(#b-wing)" stroke="#4a3226" stroke-width="1.2" stroke-opacity="0.5"/>
        <path d="M${x(47)} 99 Q${x(67)} 106 ${x(63)} 134" stroke="#caa68d" stroke-width="2" fill="none" opacity="0.5" stroke-linecap="round"/>
        <path d="M${x(45)} 112 Q${x(58)} 118 ${x(57)} 132" stroke="#3a271e" stroke-width="1.6" fill="none" opacity="0.45" stroke-linecap="round"/>
        ${spots}
      </g>
    </g>`;
}

// The whole bird. `outfit` says what it's wearing, e.g. { head: 'bow', face: 'glasses' }
function birdSVG(stage, mood, outfit = {}) {
  const look = STAGE_LOOKS[stage];
  const tuft = !look.tuft ? '' : `
    <path d="M95 60 q1 -15 9 -5 q3 -11 8 3" stroke="#a8786a" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M96 59 q1 -12 8 -4 q3 -9 7 3" stroke="#e8c6b9" stroke-width="1.8" fill="none" stroke-linecap="round" opacity="0.8"/>`;
  const zzz = mood !== 'sleepy' ? '' :
    `<text class="zzz" x="142" y="62" font-size="20" fill="#a58fb8">z<tspan dy="-8" font-size="14">z</tspan><tspan dy="-6" font-size="10">z</tspan></text>`;
  const cheek = mood === 'sleepy' ? 0.3 : 0.6;

  return `
    <svg class="bird stage-${stage} mood-${mood}" viewBox="0 0 200 180" role="img"
         aria-label="Your bird, looking ${mood}">
      ${SHADING_DEFS}
      <!-- shadows on the ground: a wide soft one + a dark one right under the body -->
      <ellipse cx="100" cy="166" rx="${54 * look.scale}" ry="9" fill="rgba(60, 38, 25, 0.3)" filter="url(#b-blur5)"/>
      <ellipse cx="100" cy="164" rx="${34 * look.scale}" ry="4" fill="rgba(45, 28, 18, 0.45)" filter="url(#b-blur2)"/>

      <!-- everything inside this group grows with the stage (scaled from the feet) -->
      <g class="bird-body" style="transform-origin: 100px 165px; scale: ${look.scale}">
        ${wingSVG(-1, look)}
        ${wingSVG(1, look)}

        <!-- BODY: everything in this group gets fluffy, feathery edges -->
        <g filter="url(#b-fluff)">
          <ellipse cx="100" cy="108" rx="55" ry="52" fill="url(#b-body)"/>
          <g clip-path="url(#b-body-clip)">
            <rect x="40" y="52" width="120" height="112" filter="url(#b-feathers)" opacity="0.5"/>
            <rect x="40" y="52" width="120" height="112" filter="url(#b-feathers-light)" opacity="0.25"/>
            <!-- core shadow (bottom-right), bounce light (bottom), rim light (top), highlight (top-left) -->
            <ellipse cx="134" cy="140" rx="46" ry="40" fill="#4a2f27" opacity="0.3" filter="url(#b-blur9)"/>
            <ellipse cx="100" cy="168" rx="46" ry="12" fill="#f2b28e" opacity="0.35" filter="url(#b-blur5)"/>
            <path d="M48 104 A55 52 0 0 1 152 104" stroke="#fff3da" stroke-width="7" fill="none" opacity="0.45" filter="url(#b-blur2)"/>
            <ellipse cx="76" cy="74" rx="20" ry="11" fill="#fff" opacity="0.3" filter="url(#b-blur5)" transform="rotate(-30 76 74)"/>
          </g>
          <ellipse cx="100" cy="120" rx="41" ry="37" fill="url(#b-belly)"/>
          <g clip-path="url(#b-belly-clip)">
            <rect x="58" y="82" width="84" height="76" filter="url(#b-feathers)" opacity="0.22"/>
            <ellipse cx="120" cy="150" rx="34" ry="22" fill="#8f6c55" opacity="0.3" filter="url(#b-blur9)"/>
            <ellipse cx="88" cy="106" rx="17" ry="10" fill="#fff" opacity="0.55" filter="url(#b-blur5)"/>
          </g>
          ${tuft}
        </g>

        <!-- feet -->
        <!-- 🦶 secret: tap the feet and the toes wiggle (see pet.js) -->
        <g class="feet" data-toes>
          <ellipse cx="86" cy="160" rx="8.5" ry="5" fill="url(#b-foot)"/>
          <ellipse cx="114" cy="160" rx="8.5" ry="5" fill="url(#b-foot)"/>
          <path d="M82.5 161.5 v2.5 M86 162.5 v2.5 M89.5 161.5 v2.5 M110.5 161.5 v2.5 M114 162.5 v2.5 M117.5 161.5 v2.5"
                stroke="#b27667" stroke-width="1.2" stroke-linecap="round" opacity="0.7"/>
          <rect x="70" y="148" width="60" height="20" fill="transparent"/>
        </g>

        <!-- face: blurred blush, glossy eyes, a shaded beak with its own little shadow -->
        <ellipse cx="69" cy="107" rx="10" ry="6.5" fill="${COLORS.cheek}" opacity="${cheek}" filter="url(#b-blur2)"/>
        <ellipse cx="131" cy="107" rx="10" ry="6.5" fill="${COLORS.cheek}" opacity="${cheek}" filter="url(#b-blur2)"/>
        ${eyesSVG(mood)}
        <ellipse cx="101" cy="111" rx="7" ry="3" fill="#7a5545" opacity="0.3" filter="url(#b-blur2)"/>
        <path d="M93.5 100 Q100 98 106.5 100 L100.8 109.5 Q100 110.6 99.2 109.5 Z" fill="url(#b-beak)"/>
        <path d="M96 100.7 Q100 99.7 103.5 100.7" stroke="#d1b2a2" stroke-width="1" fill="none" opacity="0.8" stroke-linecap="round"/>

        <!-- outfit: drawn last so it sits on top; it casts a small shadow on the bird -->
        <g filter="url(#b-on-bird)">
          ${wearSVG(outfit.neck)}
          ${wearSVG(outfit.face)}
          ${wearSVG(outfit.head)}
        </g>
        ${zzz}
      </g>
    </svg>`;
}

// The egg. `progress` goes from 0 (just laid) to 1 (about to hatch):
// more cracks appear as it gets closer. Shaded like the bird, so it looks round.
function eggSVG(progress) {
  const crack = d => `
    <path d="${d}" stroke="#6e5040" stroke-width="2.5" fill="none" stroke-linejoin="round"/>
    <path d="${d}" stroke="#fff8ee" stroke-width="1" fill="none" stroke-linejoin="round" transform="translate(0.8 1.2)" opacity="0.8"/>`;
  const crack1 = progress >= 0.5 ? crack('M70 100 l10 -6 l8 8 l9 -7 l7 6') : '';
  const crack2 = progress >= 0.8 ? crack('M112 84 l8 7 l9 -5 l7 8') : '';
  const shell = 'M100 38 C138 38 148 100 146 124 C144 152 124 164 100 164 C76 164 56 152 54 124 C52 100 62 38 100 38 Z';
  const speck = (x, y, rx, ry) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${COLORS.back}" opacity="0.75" filter="url(#e-soft)"/>`;
  return `
    <svg class="egg-svg" viewBox="0 0 200 180" role="img" aria-label="An egg">
      <defs>
        <radialGradient id="e-shell" cx="0.38" cy="0.3" r="0.8">
          <stop offset="0" stop-color="#fffefb"/>
          <stop offset="0.5" stop-color="#f6ecdd"/>
          <stop offset="0.85" stop-color="#dcc7b0"/>
          <stop offset="1" stop-color="#b99f86"/>
        </radialGradient>
        <clipPath id="e-clip"><path d="${shell}"/></clipPath>
        <filter id="e-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="0.6"/></filter>
        <filter id="e-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
      </defs>
      <ellipse cx="100" cy="165" rx="44" ry="8" fill="rgba(60, 38, 25, 0.3)" filter="url(#e-blur)"/>
      <path d="${shell}" fill="url(#e-shell)"/>
      <g clip-path="url(#e-clip)">
        <ellipse cx="128" cy="140" rx="34" ry="40" fill="#8a6a55" opacity="0.25" filter="url(#e-blur)"/>
        <ellipse cx="100" cy="170" rx="40" ry="10" fill="#f2b28e" opacity="0.3" filter="url(#e-blur)"/>
        <ellipse cx="82" cy="70" rx="12" ry="20" fill="#fff" opacity="0.6" filter="url(#e-blur)" transform="rotate(-15 82 70)"/>
      </g>
      <!-- pinkish-brown speckles: a hint of who's inside -->
      ${speck(84, 72, 5, 3.5)}${speck(118, 66, 4, 3)}${speck(124, 118, 6, 4)}${speck(78, 132, 4, 3)}${speck(102, 146, 3, 2)}
      ${crack1}
      ${crack2}
    </svg>`;
}

// ---------- Outfits ----------
// Each item is drawn in the same 200 × 180 space as the bird, so it lands
// in the right spot: the top of the head is around y = 56, the eyes at y = 92.
const OUTFIT_COLORS = { pink: '#f08aa6', lilac: '#b9a3dd', mint: '#a8d8bf', cream: '#fff6e8', ink: '#5b463d' };

// A little 5-petal flower (used by the flower crown)
function flowerSVG(x, y, color) {
  let petals = '';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    petals += `<circle cx="${x + Math.cos(a) * 4}" cy="${y + Math.sin(a) * 4}" r="3.6" fill="${color}"/>`;
  }
  return petals + `<circle cx="${x}" cy="${y}" r="2.6" fill="#f6d36b"/>`;
}

// A heart centred on (x, y) (used by the heart sunglasses)
function heartPath(x, y) {
  return `M${x} ${y + 9} C${x - 15} ${y - 1} ${x - 9} ${y - 13} ${x} ${y - 5} C${x + 9} ${y - 13} ${x + 15} ${y - 1} ${x} ${y + 9} Z`;
}

const OUTFIT_ART = {
  // --- head ---
  bow: () => `
    <g transform="rotate(-12 120 60)">
      <path d="M120 62 L103 51 L105 73 Z" fill="${OUTFIT_COLORS.pink}" stroke="#d96b8b" stroke-width="2" stroke-linejoin="round"/>
      <path d="M120 62 L137 51 L135 73 Z" fill="${OUTFIT_COLORS.pink}" stroke="#d96b8b" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="120" cy="62" r="5" fill="#d96b8b"/>
    </g>`,
  'flower-crown': () => {
    const colors = [OUTFIT_COLORS.pink, OUTFIT_COLORS.lilac, OUTFIT_COLORS.cream, OUTFIT_COLORS.lilac, OUTFIT_COLORS.pink];
    let out = '';
    [-145, -117, -90, -63, -35].forEach((deg, i) => {
      const a = deg * Math.PI / 180;
      const x = 100 + 50 * Math.cos(a), y = 108 + 47 * Math.sin(a);
      out += `<ellipse cx="${x + 7}" cy="${y + 2}" rx="5" ry="2.5" fill="#8cc5a2" transform="rotate(${deg + 90} ${x + 7} ${y + 2})"/>`;
      out += flowerSVG(x, y, colors[i]);
    });
    return out;
  },
  beanie: () => `
    <path d="M57 80 Q60 40 100 38 Q140 40 143 80 Q100 70 57 80 Z" fill="${OUTFIT_COLORS.mint}"/>
    <path d="M70 72 Q72 50 84 44 M100 68 L100 40 M130 72 Q128 50 116 44" stroke="#8fc4a9" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M57 80 Q100 70 143 80" stroke="#8fc4a9" stroke-width="10" fill="none" stroke-linecap="round"/>
    <circle cx="100" cy="35" r="9" fill="${OUTFIT_COLORS.cream}" stroke="#eadfcd" stroke-width="2"/>`,
  'top-hat': () => `
    <g transform="rotate(12 112 58)">
      <rect x="100" y="28" width="24" height="29" rx="3" fill="#4a3a3f"/>
      <rect x="100" y="47" width="24" height="5" fill="${OUTFIT_COLORS.pink}"/>
      <ellipse cx="112" cy="57" rx="19" ry="4.5" fill="#4a3a3f"/>
    </g>`,

  // --- face ---
  glasses: () => `
    <circle cx="80" cy="92" r="11" fill="rgba(255,255,255,0.18)" stroke="${OUTFIT_COLORS.ink}" stroke-width="2.5"/>
    <circle cx="120" cy="92" r="11" fill="rgba(255,255,255,0.18)" stroke="${OUTFIT_COLORS.ink}" stroke-width="2.5"/>
    <path d="M91 91 Q100 86 109 91" stroke="${OUTFIT_COLORS.ink}" stroke-width="2.5" fill="none"/>`,
  'heart-shades': () => `
    <path d="${heartPath(80, 93)}" fill="#e0607e" stroke="#b8445f" stroke-width="2" stroke-linejoin="round"/>
    <path d="${heartPath(120, 93)}" fill="#e0607e" stroke="#b8445f" stroke-width="2" stroke-linejoin="round"/>
    <path d="M89 89 Q100 85 111 89" stroke="#b8445f" stroke-width="2.5" fill="none"/>
    <circle cx="75" cy="89" r="2" fill="#fff" opacity="0.8"/><circle cx="115" cy="89" r="2" fill="#fff" opacity="0.8"/>`,
  freckles: () => [[64, 104], [70, 101], [74, 107], [126, 107], [130, 101], [136, 104]]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#b5776a"/>`).join(''),

  // --- neck ---
  scarf: () => `
    <path d="M53 126 Q100 146 147 126 L146 138 Q100 158 54 138 Z" fill="${OUTFIT_COLORS.lilac}"/>
    <path d="M75 136 L73 147 M100 141 L100 152 M125 136 L127 147" stroke="#a48ccc" stroke-width="3" stroke-linecap="round"/>
    <path d="M118 142 L134 140 L132 166 L120 166 Z" fill="${OUTFIT_COLORS.lilac}"/>
    <path d="M121 166 L121 171 M126 166 L126 171 M131 166 L131 171" stroke="#a48ccc" stroke-width="2" stroke-linecap="round"/>`,
  bowtie: () => `
    <path d="M100 127 L85 119 L85 135 Z" fill="#9d86c9" stroke="#8670b5" stroke-width="2" stroke-linejoin="round"/>
    <path d="M100 127 L115 119 L115 135 Z" fill="#9d86c9" stroke="#8670b5" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="100" cy="127" r="4" fill="#8670b5"/>`,
  pearls: () => {
    let out = '';
    for (let i = 0; i <= 12; i++) {
      const t = i / 12; // walk along a curve from one side of the chest to the other
      const x = (1 - t) ** 2 * 60 + 2 * (1 - t) * t * 100 + t ** 2 * 140;
      const y = (1 - t) ** 2 * 120 + 2 * (1 - t) * t * 148 + t ** 2 * 120;
      out += `<circle cx="${x}" cy="${y}" r="3.4" fill="#fffaf2" stroke="#e3d3c3" stroke-width="1.2"/>`;
    }
    return out;
  },
};

function wearSVG(itemId) {
  return itemId && OUTFIT_ART[itemId] ? OUTFIT_ART[itemId]() : '';
}


// ---------- The coin ----------
// Our own take on an old ring coin: thick gold ring, a hole in the middle,
// little notches in the rim and a shine on the top-left.
function coinSVG(size = 20) {
  const notches = [0, 90, 180, 270].map(deg =>
    `<line x1="20" y1="3" x2="20" y2="6.5" transform="rotate(${deg + 45} 20 20)" stroke="#8a5a2b" stroke-width="1.6" stroke-linecap="round"/>`
  ).join('');
  return `
    <svg class="coin" width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true">
      <!-- a ring = a circle with a very thick outline -->
      <circle cx="20" cy="20" r="11.3" fill="none" stroke="#e6b955" stroke-width="11.5"/>
      <circle cx="20" cy="20" r="11.3" fill="none" stroke="#c8923c" stroke-width="1.3" stroke-dasharray="2.5 2.5"/>
      <circle cx="20" cy="20" r="17" fill="none" stroke="#8a5a2b" stroke-width="2"/>
      <circle cx="20" cy="20" r="5.5" fill="none" stroke="#8a5a2b" stroke-width="2"/>
      ${notches}
      <path d="M8.5 15 A12.5 12.5 0 0 1 15 8.5" stroke="#fff3c4" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    </svg>`;
}


// ---------- Treat drawings (for treats without a fitting emoji) ----------
// A round chocolate truffle peeking out of red foil with twisted ends.
// width/height "1.1em" = it gets as big as the text around it, just like an emoji.
function chocoBallSVG() {
  return `
    <svg class="treat-svg" width="1.1em" height="1.1em" viewBox="0 0 40 40" aria-hidden="true">
      <!-- twisted foil ends -->
      <path d="M9 21 L1 13 L3 21 L1 29 Z" fill="#c21f35"/>
      <path d="M31 21 L39 13 L37 21 L39 29 Z" fill="#c21f35"/>
      <!-- the chocolate ball -->
      <circle cx="20" cy="20" r="12" fill="#6b3b22"/>
      <path d="M12 15 Q15 9 21 8.5" stroke="#9a5c38" stroke-width="2" fill="none" stroke-linecap="round"/>
      <!-- foil wrapped around the bottom, with a crinkly top edge -->
      <path d="M8 20 L11 17.5 L14 20 L17 17.5 L20 20 L23 17.5 L26 20 L29 17.5 L32 20
               A12 12 0 0 1 8 20 Z" fill="#d6283b"/>
      <path d="M13 24 L14 30 M20 22 L20 31 M27 24 L26 30" stroke="#a81a2d" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M11 23 Q12 27 15 29" stroke="#ff8a96" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    </svg>`;
}


// A pastel teacup on a saucer, with a heart and two curls of steam.
function teaCupSVG() {
  return `
    <svg class="treat-svg" width="1.1em" height="1.1em" viewBox="0 0 40 40" aria-hidden="true">
      <!-- steam (it drifts up, see .steam in pet.css) -->
      <path class="steam" d="M16 12 q-3 -3 0 -6 q3 -3 0 -6" stroke="#c9b8d8" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <path class="steam steam-2" d="M23 12 q-3 -3 0 -6 q3 -3 0 -6" stroke="#c9b8d8" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <!-- saucer -->
      <ellipse cx="20" cy="34" rx="16" ry="3.5" fill="#fbe3ea" stroke="#e7a9b8" stroke-width="1.2"/>
      <!-- handle -->
      <path d="M31 19 q7 0 6 6 q-1 5 -8 5" stroke="#f4b6c2" stroke-width="3" fill="none" stroke-linecap="round"/>
      <!-- cup -->
      <path d="M7 16 L33 16 Q33 32 20 33 Q7 32 7 16 Z" fill="#f4b6c2" stroke="#e399ab" stroke-width="1.2" stroke-linejoin="round"/>
      <!-- the tea -->
      <ellipse cx="20" cy="16" rx="13" ry="2.6" fill="#b5703f" stroke="#e399ab" stroke-width="1.2"/>
      <!-- little heart on the cup -->
      <path d="M20 27 C15 23.5 16.5 20 20 22.3 C23.5 20 25 23.5 20 27 Z" fill="#fff"/>
    </svg>`;
}


// =========================================================
//  The cozy kitchen corner where the bird lives.
//  Drawn in LAYERS, like a theatre stage:
//    1. roomBackSVG  → wall, window, table, rug, back of the basket-bed
//    2. the pet      → placed on top by pet.js / pet.css
//    3. roomFrontSVG → the front of the basket, so the bird sits INSIDE it
//  The room is 360 wide × 240 tall.
// =========================================================

// What the window shows at each time of day
const SKIES = {
  morning: { top: '#ffd9c2', bottom: '#ffeedd' },
  day:     { top: '#a9d8f2', bottom: '#e3f4fd' },
  evening: { top: '#f39fa3', bottom: '#cfa3dc' },
  night:   { top: '#283463', bottom: '#4a4f8c' },
};

function skySVG(time) {
  if (time === 'night') {
    const stars = [[100, 50], [118, 40], [150, 58], [108, 88], [140, 96], [132, 46]]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3" fill="#fff8d6"/>`).join('');
    return `${stars}
      <circle cx="142" cy="74" r="9" fill="#fff4cc"/>
      <circle cx="146" cy="71" r="8" fill="${SKIES.night.top}" opacity="0.95"/>`;   // a crescent moon
  }
  const cloud = (x, y) => `<g fill="#fff" opacity="0.9"><ellipse cx="${x}" cy="${y}" rx="11" ry="5"/><ellipse cx="${x + 6}" cy="${y - 4}" rx="7" ry="5"/></g>`;
  if (time === 'morning') return `<circle cx="106" cy="104" r="12" fill="#ffc46b"/>${cloud(140, 60)}`;
  if (time === 'evening') return `<circle cx="125" cy="116" r="15" fill="#ff8f6b"/>${cloud(104, 66)}`;
  return `<circle cx="146" cy="52" r="10" fill="#ffe27a"/>${cloud(108, 62)}${cloud(138, 92)}`;  // day
}

// Furniture that unlocks at milestones (pet.js decides which ones she has)
const ROOM_ART = {
  lamp: (time) => `
    <circle cx="205" cy="62" r="${time === 'night' ? 80 : 55}" fill="url(#lamp-glow)" opacity="${time === 'night' ? 1 : 0.45}"/>
    <line x1="205" y1="12" x2="205" y2="42" stroke="#8a6a56" stroke-width="1.5"/>
    <path d="M190 56 Q205 34 220 56 Z" fill="#f4b6c2" stroke="#e399ab" stroke-width="1.2"/>
    <circle cx="205" cy="57" r="4" fill="#fff1c9"/>`,
  plant: () => `
    <ellipse cx="140" cy="96" rx="4" ry="9" fill="#8cc5a2" transform="rotate(-30 140 104)"/>
    <ellipse cx="140" cy="94" rx="4" ry="10" fill="#79b893"/>
    <ellipse cx="140" cy="96" rx="4" ry="9" fill="#8cc5a2" transform="rotate(30 140 104)"/>
    <path d="M132 104 L148 104 L145 116 L135 116 Z" fill="#e8a58f"/>`,
  shelf: () => `
    <rect x="252" y="78" width="96" height="5" rx="1" fill="#b98b6a"/>
    <path d="M262 83 l6 8 M338 83 l-6 8" stroke="#b98b6a" stroke-width="3"/>
    <rect x="258" y="58" width="14" height="20" rx="3" fill="#fde3c2" stroke="#e0c5a5"/>
    <rect x="257" y="55" width="16" height="4" rx="1" fill="#e8a58f"/>
    <rect x="278" y="63" width="12" height="15" rx="3" fill="#e3f0e6" stroke="#c4ddcd"/>
    <rect x="277" y="60" width="14" height="4" rx="1" fill="#b9a3dd"/>
    <path d="M298 69 L312 69 Q311 78 305 78 Q299 78 298 69 Z" fill="#f4b6c2"/><path d="M312 71 q4 1 0 5" stroke="#f4b6c2" stroke-width="2" fill="none"/>
    <path d="M320 69 L334 69 Q333 78 327 78 Q321 78 320 69 Z" fill="#bfe3d0"/><path d="M334 71 q4 1 0 5" stroke="#bfe3d0" stroke-width="2" fill="none"/>`,
  teapot: () => `
    <path d="M262 136 q-9 -2 -10 -10" stroke="#b9a3dd" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M290 128 q8 2 6 10 q-2 4 -6 2" stroke="#b9a3dd" stroke-width="3" fill="none"/>
    <ellipse cx="277" cy="136" rx="14" ry="10" fill="#cdb8e6"/>
    <ellipse cx="277" cy="127" rx="7" ry="2.5" fill="#b9a3dd"/><circle cx="277" cy="124" r="2" fill="#b9a3dd"/>
    <rect x="312" y="122" width="22" height="24" rx="6" fill="rgba(255,255,255,0.75)" stroke="#d9c6b5"/>
    <rect x="314" y="118" width="18" height="5" rx="2" fill="#e8a58f"/>
    <circle cx="319" cy="138" r="4" fill="#d9a066"/><circle cx="327" cy="133" r="4" fill="#c98f55"/><circle cx="324" cy="141" r="3.5" fill="#d9a066"/>`,
  portrait: () => `
    <rect x="22" y="44" width="46" height="54" rx="4" fill="#fff8ef" stroke="#c99a72" stroke-width="4"/>
    <ellipse cx="45" cy="76" rx="14" ry="13" fill="${COLORS.back}"/>
    <ellipse cx="45" cy="80" rx="10" ry="9" fill="${COLORS.belly}"/>
    <path d="M39 73 q2 -2 4 0 M47 73 q2 -2 4 0" stroke="${COLORS.eye}" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    <path d="M43.5 76 L46.5 76 L45 78.5 Z" fill="${COLORS.beak}"/>
    <path d="M45 58 C41 55 42 52 45 54 C48 52 49 55 45 58 Z" fill="#f08aa6"/>`,
};

// Layer 1: everything behind the pet. `items` = unlocked furniture ids, `time` = morning/day/evening/night
function roomBackSVG(items, time) {
  const sky = SKIES[time];
  const has = id => items.includes(id) ? ROOM_ART[id](time) : '';
  const windowShape = 'M90 118 L90 62 A35 35 0 0 1 160 62 L160 118 Z';
  // darker room in the evening/night (the lamp brightens it again)
  const dim = { morning: 0, day: 0, evening: 0.1, night: 0.28 }[time];

  return `
    <svg class="room-back" viewBox="0 0 360 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <!-- patterns = tiny tiles that repeat, like wallpaper -->
        <pattern id="wallpaper" width="16" height="16" patternUnits="userSpaceOnUse">
          <rect width="16" height="16" fill="#fcf1e6"/><rect width="7" height="16" fill="#f8e5df"/>
        </pattern>
        <pattern id="gingham" width="10" height="10" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill="#fff"/>
          <rect width="5" height="10" fill="#f3b3c3" opacity="0.55"/><rect width="10" height="5" fill="#f3b3c3" opacity="0.55"/>
        </pattern>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="${sky.top}"/><stop offset="1" stop-color="${sky.bottom}"/>
        </linearGradient>
        <radialGradient id="lamp-glow">
          <stop offset="0" stop-color="#fff1c9" stop-opacity="0.85"/><stop offset="1" stop-color="#fff1c9" stop-opacity="0"/>
        </radialGradient>
        <clipPath id="window-glass"><path d="${windowShape}"/></clipPath>
      </defs>

      <!-- wall, ceiling beam, mint wall panels, wooden floor -->
      <rect width="360" height="165" fill="url(#wallpaper)"/>
      <rect width="360" height="12" fill="#b98b6a"/><rect y="12" width="360" height="2" fill="#a07656"/>
      <rect y="150" width="360" height="42" fill="#cfe6d8"/>
      <path d="${Array.from({ length: 12 }, (_, i) => `M${15 + i * 30} 157 V186`).join(' ')}" stroke="#b6d5c3" stroke-width="2"/>
      <rect y="147" width="360" height="5" fill="#b98b6a"/>
      <rect y="190" width="360" height="50" fill="#e0bd98"/>
      <path d="M0 206 H360 M0 222 H360 M60 190 V206 M170 190 V206 M290 190 V206 M20 206 V222 M120 206 V222 M240 206 V222 M90 222 V240 M210 222 V240 M330 222 V240"
            stroke="#cfa57f" stroke-width="1.5"/>

      <!-- the window: sky (cut to the window shape), frame, sill, curtains -->
      <g clip-path="url(#window-glass)">
        <rect x="85" y="20" width="80" height="100" fill="url(#sky)"/>
        ${skySVG(time)}
      </g>
      <path d="${windowShape}" fill="none" stroke="#fff8ef" stroke-width="6"/>
      <path d="M125 28 V118 M90 80 H160" stroke="#fff8ef" stroke-width="4"/>
      <rect x="82" y="116" width="86" height="8" rx="2" fill="#c99a72"/>
      <line x1="70" y1="28" x2="180" y2="28" stroke="#b98b6a" stroke-width="3" stroke-linecap="round"/>
      <path d="M76 28 L98 28 Q90 70 96 110 Q86 114 76 118 Z" fill="url(#gingham)" stroke="#efb2c0"/>
      <path d="M174 28 L152 28 Q160 70 154 110 Q164 114 174 118 Z" fill="url(#gingham)" stroke="#efb2c0"/>

      <!-- table with a checkered tablecloth -->
      <rect x="256" y="180" width="6" height="46" fill="#b98b6a"/><rect x="338" y="180" width="6" height="46" fill="#b98b6a"/>
      <path d="M244 146 L356 146 L352 186 L248 186 Z" fill="url(#gingham)" stroke="#efb2c0"/>

      <!-- rug -->
      <ellipse cx="190" cy="222" rx="72" ry="13" fill="#ddd0ee" stroke="#c7b5e0" stroke-width="3"/>
      <ellipse cx="190" cy="222" rx="60" ry="9" fill="none" stroke="#f6c3cf" stroke-width="2" stroke-dasharray="5 4"/>

      <!-- back half of the basket-bed, with a pink cushion -->
      <ellipse cx="62" cy="206" rx="47" ry="12" fill="#a87b58"/>
      <ellipse cx="62" cy="208" rx="40" ry="8" fill="#fbe3ea"/>

      ${has('plant')}${has('shelf')}${has('teapot')}${has('portrait')}

      <!-- evening/night: dim the room, then the lamp glows on top -->
      <rect width="360" height="240" fill="#262a55" opacity="${dim}"/>
      ${has('lamp')}
    </svg>`;
}

// Layer 3: in front of the pet (the front of the basket)
function roomFrontSVG() {
  return `
    <svg class="room-front" viewBox="0 0 360 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path d="M15 206 Q17 234 62 236 Q107 234 109 206 Q62 222 15 206 Z" fill="#c39a74"/>
      <path d="M26 216 Q62 228 98 216 M22 226 Q62 238 102 226" stroke="#a87b58" stroke-width="2" fill="none"/>
      <path d="M40 214 V232 M62 218 V236 M84 214 V232" stroke="#a87b58" stroke-width="1.5"/>
    </svg>`;
}
