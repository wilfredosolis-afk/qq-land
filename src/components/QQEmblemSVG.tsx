import { memo } from 'react';
import type { QQCreature } from '../game/types';
import { RARITY_META } from '../game/types';

/**
 * Bespoke world-matched inline SVG Title Emblem Lockup for QQ LAND.
 */
export const QQLandTitleEmblem = memo(function QQLandTitleEmblem() {
  return (
    <svg
      viewBox="0 0 360 112"
      className="w-[310px] sm:w-[356px] h-auto select-none"
      role="img"
      aria-label="QQ Land"
    >
      <defs>
        <filter id="qqTitleShadow" x="-15%" y="-15%" width="130%" height="140%">
          <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#0b1214" floodOpacity="0.72" />
        </filter>
      </defs>

      {/* Ornate botanical crest arch behind letters */}
      <g opacity="0.92" filter="url(#qqTitleShadow)">
        <path
          d="M 28 20 Q 180 2 332 20"
          fill="none"
          stroke="#e8c77b"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M 52 96 Q 180 108 308 96"
          fill="none"
          stroke="#e8c77b"
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.8"
        />
        {/* Sanctuary lantern diamond centerpiece at top */}
        <polygon points="180,4 188,14 180,24 172,14" fill="#f7d57c" stroke="#1c272b" strokeWidth="1.5" />
        <circle cx="152" cy="14" r="2.5" fill="#9de8c4" />
        <circle cx="208" cy="14" r="2.5" fill="#9de8c4" />

        {/* Stylized QQ LAND display wordmark */}
        <text
          x="180"
          y="74"
          textAnchor="middle"
          fill="#fbf5e4"
          stroke="#182226"
          strokeWidth="6"
          paintOrder="stroke fill"
          style={{
            fontFamily: 'Fraunces, Georgia, serif',
            fontWeight: 700,
            fontSize: '56px',
            letterSpacing: '0.04em',
          }}
        >
          QQ LAND
        </text>
      </g>
    </svg>
  );
});

/**
 * Code-authored procedural SVG creature portrait matching a QQ's exact 3D DNA colors,
 * archetype silhouette, antlers/wings/halo, and rarity border.
 */
export const QQPortraitSVG = memo(
  function QQPortraitSVG({ qq, size = 48 }: { qq: QQCreature; size?: number }) {
  const meta = RARITY_META[qq.rarity];
  const {
    primaryColor,
    secondaryColor,
    accentColor,
    eyeColor,
    archetype,
    hasHalo,
    hasWings,
    hasAntlers,
    divineFinish,
  } = qq.dna;
  const safeId = qq.id.replace(/[^a-zA-Z0-9_-]/g, '');
  const gradId = `qq-bg-${safeId}`;
  const rainbowRingId = `qq-rb-${safeId}`;
  const ringStroke =
    divineFinish === 'rainbow'
      ? `url(#${rainbowRingId})`
      : divineFinish === 'fire'
        ? '#ff6b2b'
        : divineFinish === 'silver'
          ? '#e2e8f0'
          : divineFinish === 'bronze'
            ? '#d98a4a'
            : divineFinish === 'gold'
              ? '#facc15'
              : meta.color;

  const renderSoulfulEyes = (lx: number, rx: number, y: number, r = 3.1) => (
    <g>
      {/* Left eye: dark lash ring -> luminous iris -> deep pupil -> dual catchlights */}
      <circle cx={lx} cy={y} r={r + 0.5} fill="#14181c" />
      <circle cx={lx} cy={y} r={r} fill={eyeColor} />
      <circle cx={lx} cy={y + 0.2} r={r * 0.56} fill="#0c1014" />
      <circle cx={lx + r * 0.36} cy={y - r * 0.38} r={r * 0.32} fill="#ffffff" />
      <circle cx={lx - r * 0.32} cy={y + r * 0.34} r={r * 0.16} fill="#ffffff" opacity="0.8" />
      {/* Right eye */}
      <circle cx={rx} cy={y} r={r + 0.5} fill="#14181c" />
      <circle cx={rx} cy={y} r={r} fill={eyeColor} />
      <circle cx={rx} cy={y + 0.2} r={r * 0.56} fill="#0c1014" />
      <circle cx={rx + r * 0.36} cy={y - r * 0.38} r={r * 0.32} fill="#ffffff" />
      <circle cx={rx - r * 0.32} cy={y + r * 0.34} r={r * 0.16} fill="#ffffff" opacity="0.8" />
    </g>
  );

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className="shrink-0"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={gradId} cx="38%" cy="30%" r="68%">
          <stop offset="0%" stopColor={accentColor} stopOpacity="0.28" />
          <stop offset="100%" stopColor={meta.bgTint} stopOpacity="0.98" />
        </radialGradient>
        {divineFinish === 'rainbow' && (
          <linearGradient id={rainbowRingId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ff595e" />
            <stop offset="25%" stopColor="#ffca3a" />
            <stop offset="50%" stopColor="#52e5a8" />
            <stop offset="75%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#d946ef" />
          </linearGradient>
        )}
      </defs>

      {/* Rarity backdrop medallion */}
      <circle cx="32" cy="32" r="30" fill={`url(#${gradId})`} stroke={ringStroke} strokeWidth="2.4" />

      {/* Halo for Legendary / Divine */}
      {hasHalo && (
        <ellipse
          cx="32"
          cy="10"
          rx="13.5"
          ry="3.4"
          fill="none"
          stroke={accentColor}
          strokeWidth="2.1"
        />
      )}

      {/* Feathered / Silken Wings */}
      {hasWings && (
        <g>
          <path
            d="M 19 35 C 7 22, 5 35, 11 44 C 15 47, 19 43, 22 40 Z"
            fill={accentColor}
            fillOpacity="0.88"
            stroke="#162024"
            strokeWidth="0.9"
          />
          <path
            d="M 45 35 C 57 22, 59 35, 53 44 C 49 47, 45 43, 42 40 Z"
            fill={accentColor}
            fillOpacity="0.88"
            stroke="#162024"
            strokeWidth="0.9"
          />
        </g>
      )}

      {/* Branching Antlers */}
      {hasAntlers && (
        <g stroke={accentColor} strokeWidth="2.1" strokeLinecap="round" fill="none">
          <path d="M 24 21 C 21 15, 18 11, 15 9 M 20 15 L 14 14 M 22 13 L 23 8" />
          <path d="M 40 21 C 43 15, 46 11, 49 9 M 44 15 L 50 14 M 42 13 L 41 8" />
        </g>
      )}

      {/* Anatomically Distinct Species Silhouettes */}
      {archetype === 'cloud_puff' ? (
        <g>
          {/* Moth-like silk antennae */}
          <path d="M 27 21 Q 22 12 18 14" fill="none" stroke={accentColor} strokeWidth="1.7" strokeLinecap="round" />
          <path d="M 37 21 Q 42 12 46 14" fill="none" stroke={accentColor} strokeWidth="1.7" strokeLinecap="round" />
          {/* Layered wool puffs */}
          <circle cx="21" cy="36" r="9.5" fill={primaryColor} />
          <circle cx="43" cy="36" r="9.5" fill={primaryColor} />
          <circle cx="32" cy="25" r="10.5" fill={secondaryColor} />
          <ellipse cx="32" cy="40" rx="16.5" ry="11.5" fill={primaryColor} />
          <ellipse cx="32" cy="38" rx="11.5" ry="8.5" fill={secondaryColor} opacity="0.82" />
          {renderSoulfulEyes(26, 38, 33, 3.0)}
          {/* Satin pink button nose & tiny smile */}
          <ellipse cx="32" cy="36.8" rx="2.1" ry="1.4" fill="#f39ab3" />
          <path d="M 29.8 39 Q 32 40.8 34.2 39" fill="none" stroke="#423942" strokeWidth="1.1" strokeLinecap="round" />
        </g>
      ) : archetype === 'moss_turtle' ? (
        <g>
          {/* Glowing moss sprout on carapace crown */}
          <path d="M 32 19 L 32 11" stroke="#4f8f4d" strokeWidth="2" strokeLinecap="round" />
          <path d="M 32 13 Q 26 9 25 14 Q 29 16 32 14 Z" fill="#82dc7d" />
          <path d="M 32 12 Q 38 8 39 13 Q 35 15 32 13 Z" fill="#a2f09c" />
          {/* Sculpted domed scute carapace */}
          <path d="M 15 41 Q 15 19 32 19 Q 49 19 49 41 Z" fill={accentColor} stroke="#1b2a22" strokeWidth="1.2" />
          <path d="M 23 23 L 26 32 L 38 32 L 41 23" fill="none" stroke="#1b2a22" strokeWidth="1" opacity="0.5" />
          <path d="M 18 33 L 26 32 M 38 32 L 46 33 M 26 32 L 24 40 M 38 32 L 40 40" fill="none" stroke="#1b2a22" strokeWidth="1" opacity="0.45" />
          {/* Plastron rim & sturdy turtle head */}
          <ellipse cx="32" cy="42.5" rx="17" ry="6.2" fill={secondaryColor} />
          <ellipse cx="32" cy="37" rx="10.2" ry="8.8" fill={primaryColor} stroke="#182420" strokeWidth="1" />
          {renderSoulfulEyes(27, 37, 35.5, 2.8)}
          <path d="M 29 40.5 Q 32 42.2 35 40.5" fill="none" stroke="#1c2c24" strokeWidth="1.1" strokeLinecap="round" />
        </g>
      ) : archetype === 'crystal_owl' ? (
        <g>
          {/* Fierce feathered ear-tuft plumes */}
          <polygon points="21,23 15,12 27,19" fill={primaryColor} />
          <polygon points="43,23 49,12 37,19" fill={primaryColor} />
          <polygon points="19,18 16,13 23,17" fill={accentColor} />
          <polygon points="45,18 48,13 41,17" fill={accentColor} />
          {/* Plump feathered body & folded wings */}
          <ellipse cx="32" cy="37" rx="15" ry="16" fill={primaryColor} />
          {/* Heart-shaped facial disc */}
          <path
            d="M 32 39 C 22 39, 19 29, 25 24 C 28 22, 31 24, 32 27 C 33 24, 36 22, 39 24 C 45 29, 42 39, 32 39 Z"
            fill={secondaryColor}
          />
          {/* Faceted breast crystal */}
          <polygon points="32,41 36,46 32,51 28,46" fill={accentColor} stroke="#19242c" strokeWidth="0.9" />
          {renderSoulfulEyes(26, 38, 30.5, 3.3)}
          {/* Hooked golden raptor beak */}
          <polygon points="32,38 29.2,33.2 34.8,33.2" fill="#e6b04d" stroke="#241c10" strokeWidth="0.8" />
        </g>
      ) : archetype === 'celestial_wyrm' ? (
        <g>
          {/* Sinuous scaled coil & dorsal fin */}
          <path
            d="M 16 47 C 21 55, 44 54, 48 44 C 50 37, 42 35, 36 37 C 27 39, 20 35, 22 27"
            fill="none"
            stroke={primaryColor}
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M 18 47 C 24 53, 42 52, 46 44"
            fill="none"
            stroke={secondaryColor}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          {/* Dragon horns & jewel crest */}
          <path d="M 26 22 L 21 11 M 38 22 L 43 11" stroke={accentColor} strokeWidth="2.4" strokeLinecap="round" />
          <polygon points="32,14 29,21 35,21" fill={accentColor} />
          {/* Sculpted dragon head & snout */}
          <ellipse cx="32" cy="29" rx="11.5" ry="9.5" fill={primaryColor} />
          <ellipse cx="32" cy="34" rx="7.5" ry="4.5" fill={secondaryColor} />
          {/* Flowing whiskers */}
          <path d="M 24 34 Q 14 35 12 31" fill="none" stroke={accentColor} strokeWidth="1.4" strokeLinecap="round" />
          <path d="M 40 34 Q 50 35 52 31" fill="none" stroke={accentColor} strokeWidth="1.4" strokeLinecap="round" />
          {renderSoulfulEyes(26.5, 37.5, 28, 3.0)}
          <circle cx="30" cy="34" r="0.9" fill="#1d2226" />
          <circle cx="34" cy="34" r="0.9" fill="#1d2226" />
        </g>
      ) : archetype === 'divine_phoenix' ? (
        <g>
          {/* Radiant 3-plume phoenix tail ribbons */}
          <path d="M 22 49 Q 12 56 10 46" fill="none" stroke={accentColor} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M 42 49 Q 52 56 54 46" fill="none" stroke={accentColor} strokeWidth="2.6" strokeLinecap="round" />
          {/* Royal 3-plume forehead crown crest */}
          <path d="M 32 22 Q 32 12 32 10" stroke={accentColor} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M 27 23 Q 21 15 18 14" stroke={accentColor} strokeWidth="2" strokeLinecap="round" />
          <path d="M 37 23 Q 43 15 46 14" stroke={accentColor} strokeWidth="2" strokeLinecap="round" />
          <circle cx="32" cy="10" r="2.3" fill={secondaryColor} />
          <circle cx="18" cy="14" r="1.8" fill={secondaryColor} />
          <circle cx="46" cy="14" r="1.8" fill={secondaryColor} />
          {/* Sculpted feathered chest & neck */}
          <ellipse cx="32" cy="45.5" rx="13" ry="9.5" fill={primaryColor} />
          <ellipse cx="32" cy="46" rx="8.2" ry="6.2" fill={secondaryColor} opacity="0.92" />
          {/* Sleek phoenix head & hooked golden beak */}
          <ellipse cx="32" cy="30" rx="10.8" ry="9.4" fill={primaryColor} />
          {renderSoulfulEyes(26.2, 37.8, 29.5, 3.0)}
          <polygon points="32,39 28.6,33.2 35.4,33.2" fill="#f5c961" stroke="#2c1d0a" strokeWidth="0.8" />
        </g>
      ) : archetype === 'star_fawn' ? (
        <g>
          {/* Slender neck & dappled shoulders */}
          <ellipse cx="32" cy="46" rx="13.5" ry="9" fill={primaryColor} />
          <rect x="27.5" y="34" width="9" height="12" rx="4" fill={primaryColor} />
          {/* Soft dappled star spots */}
          <circle cx="24" cy="45" r="1.5" fill={secondaryColor} opacity="0.85" />
          <circle cx="40" cy="46" r="1.4" fill={secondaryColor} opacity="0.85" />
          {/* Cupped deer ears */}
          <path d="M 23 27 Q 13 20 16 14 Q 24 17 26 24 Z" fill={primaryColor} />
          <path d="M 41 27 Q 51 20 48 14 Q 40 17 38 24 Z" fill={primaryColor} />
          <path d="M 22 25 Q 16 20 18 16 Q 23 19 24 23 Z" fill={secondaryColor} />
          <path d="M 42 25 Q 48 20 46 16 Q 41 19 40 23 Z" fill={secondaryColor} />
          {/* Delicate cervid head & tapered muzzle */}
          <ellipse cx="32" cy="30" rx="10.5" ry="9.5" fill={primaryColor} />
          <ellipse cx="32" cy="35.5" rx="5.8" ry="4.6" fill={secondaryColor} />
          {renderSoulfulEyes(26.5, 37.5, 29.5, 3.0)}
          {/* Glossy dark fawn nose */}
          <ellipse cx="32" cy="36.2" rx="2.3" ry="1.6" fill="#1c191a" />
          <circle cx="32.7" cy="35.7" r="0.6" fill="#ffffff" opacity="0.7" />
        </g>
      ) : archetype === 'hero_otter' ? (
        <g>
          {/* Flowing teal Hero Cape behind sleek river otter shoulders */}
          <path
            d="M 16 42 C 13 48, 17 55, 25 53 L 39 53 C 47 55, 51 48, 48 42 L 42 36 L 22 36 Z"
            fill={accentColor}
            stroke="#13262c"
            strokeWidth="1.1"
          />
          {/* Sleek otter chest & cream throat bib */}
          <ellipse cx="32" cy="46" rx="12.5" ry="9" fill={primaryColor} />
          <ellipse cx="32" cy="45" rx="7.2" ry="6.2" fill={secondaryColor} />
          {/* Brass hero cape clasp */}
          <circle cx="32" cy="39.5" r="2.2" fill="#f5c961" stroke="#2e220c" strokeWidth="0.8" />
          {/* Rounded water-otter ears */}
          <circle cx="21" cy="24" r="4.2" fill={primaryColor} />
          <circle cx="43" cy="24" r="4.2" fill={primaryColor} />
          <circle cx="21" cy="24" r="2.2" fill={secondaryColor} />
          <circle cx="43" cy="24" r="2.2" fill={secondaryColor} />
          {/* Sculpted river otter head */}
          <ellipse cx="32" cy="29.5" rx="12.2" ry="10.2" fill={primaryColor} />
          {/* Hero teal forehead crest band */}
          <path d="M 21 24.5 Q 32 21.5 43 24.5 L 42 27.5 Q 32 25 22 27.5 Z" fill={accentColor} />
          <polygon points="32,21.5 34.4,24.8 32,27.5 29.6,24.8" fill="#fef08a" />
          {/* Plush cream whisker cheeks */}
          <ellipse cx="27.2" cy="34.2" rx="4.6" ry="3.4" fill={secondaryColor} />
          <ellipse cx="36.8" cy="34.2" rx="4.6" ry="3.4" fill={secondaryColor} />
          {/* 6 crisp whiskers */}
          <g stroke="#f1efe6" strokeWidth="1" strokeLinecap="round" opacity="0.9">
            <line x1="23" y1="33.2" x2="14" y2="31.5" />
            <line x1="23" y1="34.5" x2="13.5" y2="34.8" />
            <line x1="23.5" y1="35.8" x2="15" y2="37.5" />
            <line x1="41" y1="33.2" x2="50" y2="31.5" />
            <line x1="41" y1="34.5" x2="50.5" y2="34.8" />
            <line x1="40.5" y1="35.8" x2="49" y2="37.5" />
          </g>
          {renderSoulfulEyes(26.2, 37.8, 29.8, 2.9)}
          {/* Glossy diamond otter nose */}
          <polygon points="32,35.6 29.2,33 32,31.6 34.8,33" fill="#181718" />
          <circle cx="32.6" cy="32.8" r="0.6" fill="#ffffff" opacity="0.8" />
        </g>
      ) : archetype === 'qq_cat' ? (
        <g>
          {/* Upright curled cat tail */}
          <path
            d="M 43 49 C 53 45, 55 31, 49 23"
            fill="none"
            stroke={primaryColor}
            strokeWidth="4.4"
            strokeLinecap="round"
          />
          <circle cx="49" cy="23" r="2.4" fill={secondaryColor} />
          {/* Tall pointed cat ears with soft pink inner triangles */}
          <polygon points="19,29 16,13 29,21" fill={primaryColor} />
          <polygon points="45,29 48,13 35,21" fill={primaryColor} />
          <polygon points="20.5,26 18.5,17 26,21.5" fill="#f4b6c2" />
          <polygon points="43.5,26 45.5,17 38,21.5" fill="#f4b6c2" />
          {/* Chest, collar & brass bell */}
          <ellipse cx="32" cy="46.5" rx="12.5" ry="8.5" fill={primaryColor} />
          <ellipse cx="32" cy="45.5" rx="6.8" ry="5.5" fill={secondaryColor} />
          <path d="M 22 40.5 Q 32 43.5 42 40.5" fill="none" stroke={accentColor} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="32" cy="43.2" r="2.5" fill="#f5c961" stroke="#362810" strokeWidth="0.8" />
          {/* Rounded kitty head + forehead tabby stripes */}
          <ellipse cx="32" cy="30.5" rx="13.2" ry="10.8" fill={primaryColor} />
          <g stroke="#2a222c" strokeWidth="1.2" strokeLinecap="round" opacity="0.55">
            <line x1="29" y1="21.5" x2="29.5" y2="25" />
            <line x1="32" y1="20.8" x2="32" y2="25.2" />
            <line x1="35" y1="21.5" x2="34.5" y2="25" />
          </g>
          {/* Plush whisker cheeks, whiskers, satin pink nose & :3 smile */}
          <ellipse cx="27.8" cy="35" rx="4.2" ry="3" fill={secondaryColor} />
          <ellipse cx="36.2" cy="35" rx="4.2" ry="3" fill={secondaryColor} />
          <g stroke="#f5f1ea" strokeWidth="0.95" strokeLinecap="round" opacity="0.9">
            <line x1="23" y1="34" x2="13.5" y2="32.5" />
            <line x1="23" y1="35.5" x2="13.5" y2="36" />
            <line x1="41" y1="34" x2="50.5" y2="32.5" />
            <line x1="41" y1="35.5" x2="50.5" y2="36" />
          </g>
          {renderSoulfulEyes(25.8, 38.2, 30, 3.1)}
          <polygon points="32,35 29.8,33 34.2,33" fill="#f490a2" />
          <path d="M 28.5 36.8 Q 30.2 38.6 32 36.8 Q 33.8 38.6 35.5 36.8" fill="none" stroke="#2c242b" strokeWidth="1.15" strokeLinecap="round" />
        </g>
      ) : archetype === 'qq_puffer' ? (
        <g>
          {/* Fluttering translucent pectoral fins */}
          <path d="M 16 33 C 7 25, 6 38, 15 40 Z" fill={accentColor} fillOpacity="0.88" stroke="#18242c" strokeWidth="0.9" />
          <path d="M 48 33 C 57 25, 58 38, 49 40 Z" fill={accentColor} fillOpacity="0.88" stroke="#18242c" strokeWidth="0.9" />
          {/* Radial puffer spines around inflated orb */}
          <g fill={secondaryColor} stroke="#1d2b30" strokeWidth="0.7">
            <polygon points="32,12 29.5,19 34.5,19" />
            <polygon points="20,16 20,23 25,20" />
            <polygon points="44,16 39,20 44,23" />
            <polygon points="13,26 19,27 17,32" />
            <polygon points="51,26 47,32 45,27" />
            <polygon points="16,45 21,42 23,46" />
            <polygon points="48,45 41,46 43,42" />
          </g>
          {/* Plump pearlescent puffer orb + pale belly */}
          <circle cx="32" cy="34" r="15.5" fill={primaryColor} stroke="#1a262c" strokeWidth="1.1" />
          <path d="M 18 39 Q 32 51 46 39 Q 32 43 18 39 Z" fill={secondaryColor} opacity="0.92" />
          {renderSoulfulEyes(24.5, 39.5, 31.5, 3.4)}
          {/* Adorable puckered O lips */}
          <ellipse cx="32" cy="37.5" rx="3.8" ry="2.8" fill="#f49d97" stroke="#2a1d1f" strokeWidth="0.9" />
          <ellipse cx="32" cy="37.5" rx="1.6" ry="1.2" fill="#251a1d" />
        </g>
      ) : archetype === 'qq_crocodile' ? (
        <g>
          {/* Sweeping scaly tail & dorsal ridge scutes */}
          <path
            d="M 44 46 C 53 45, 56 36, 51 30"
            fill="none"
            stroke={primaryColor}
            strokeWidth="5.2"
            strokeLinecap="round"
          />
          <circle cx="24" cy="21" r="2.2" fill={accentColor} />
          <circle cx="32" cy="19.5" r="2.4" fill={accentColor} />
          <circle cx="40" cy="21" r="2.2" fill={accentColor} />
          {/* Sturdy croc shoulders & pale belly */}
          <ellipse cx="32" cy="46.5" rx="15" ry="7.8" fill={primaryColor} />
          <ellipse cx="32" cy="47.5" rx="10" ry="4.5" fill={secondaryColor} />
          {/* Raised crocodile brow domes */}
          <circle cx="25" cy="26.5" r="5.5" fill={primaryColor} />
          <circle cx="39" cy="26.5" r="5.5" fill={primaryColor} />
          {/* Broad sculpted crocodile snout & lower jaw */}
          <ellipse cx="32" cy="35" rx="15.5" ry="9.2" fill={primaryColor} stroke="#16281c" strokeWidth="1" />
          <path d="M 18 38.5 Q 32 43.5 46 38.5 Q 32 46.5 18 38.5 Z" fill={secondaryColor} />
          {/* Cute peeking ivory fangs */}
          <polygon points="22.5,39.5 24,43 25.5,39.5" fill="#fff7dc" stroke="#202820" strokeWidth="0.6" />
          <polygon points="28,40.8 29.4,44 30.8,40.8" fill="#fff7dc" stroke="#202820" strokeWidth="0.6" />
          <polygon points="33.2,40.8 34.6,44 36,40.8" fill="#fff7dc" stroke="#202820" strokeWidth="0.6" />
          <polygon points="38.5,39.5 40,43 41.5,39.5" fill="#fff7dc" stroke="#202820" strokeWidth="0.6" />
          {/* Twin snout nostrils */}
          <circle cx="27.5" cy="35.5" r="1.4" fill="#132217" />
          <circle cx="36.5" cy="35.5" r="1.4" fill="#132217" />
          {renderSoulfulEyes(25.2, 38.8, 27, 3.1)}
        </g>
      ) : archetype === 'qq_axolotl' ? (
        <g>
          {/* Shimmering translucent aqua-rose dorsal tail fin */}
          <path
            d="M 43 48 C 54 44, 57 32, 50 25 C 46 28, 45 36, 42 43 Z"
            fill={accentColor}
            fillOpacity="0.86"
            stroke="#1b2a30"
            strokeWidth="0.9"
          />
          {/* Six feathery rose-and-gold external axolotl gill fronds */}
          <g stroke={accentColor} strokeWidth="2.8" strokeLinecap="round" fill="none">
            <path d="M 19 25 Q 11 19 9 16" />
            <path d="M 18 30 Q 9 28 7 27" />
            <path d="M 19 35 Q 11 37 9 39" />
            <path d="M 45 25 Q 53 19 55 16" />
            <path d="M 46 30 Q 55 28 57 27" />
            <path d="M 45 35 Q 53 37 55 39" />
          </g>
          <g fill="#fde047">
            <circle cx="9" cy="16" r="1.6" />
            <circle cx="7" cy="27" r="1.6" />
            <circle cx="9" cy="39" r="1.5" />
            <circle cx="55" cy="16" r="1.6" />
            <circle cx="57" cy="27" r="1.6" />
            <circle cx="55" cy="39" r="1.5" />
          </g>
          {/* Pastel amphibious body & wide cheerful axolotl head */}
          <ellipse cx="32" cy="46.5" rx="12.5" ry="8.5" fill={primaryColor} />
          <ellipse cx="32" cy="46" rx="8.2" ry="5.5" fill={secondaryColor} opacity="0.9" />
          <ellipse cx="32" cy="31.5" rx="14.5" ry="11.2" fill={primaryColor} stroke="#2a1e28" strokeWidth="0.9" />
          <ellipse cx="22.5" cy="34.5" rx="2.6" ry="1.6" fill="#fb7185" opacity="0.55" />
          <ellipse cx="41.5" cy="34.5" rx="2.6" ry="1.6" fill="#fb7185" opacity="0.55" />
          {renderSoulfulEyes(25.2, 38.8, 30.2, 3.0)}
          {/* Wide endearing axolotl smile */}
          <path d="M 26.5 36.2 Q 32 40.5 37.5 36.2" fill="none" stroke="#362430" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      ) : archetype === 'qq_red_panda' ? (
        <g>
          {/* Fluffy russet-and-cream ringed tail peeking behind */}
          <path
            d="M 42 49 C 54 46, 57 33, 51 24"
            fill="none"
            stroke={primaryColor}
            strokeWidth="6.4"
            strokeLinecap="round"
          />
          <path
            d="M 47 44 C 52 40, 53 33, 52 28"
            fill="none"
            stroke="#3a231c"
            strokeWidth="6.4"
            strokeDasharray="3.2 3.8"
            strokeLinecap="butt"
          />
          {/* Rounded white-rimmed red panda ears */}
          <circle cx="20" cy="21.5" r="6.2" fill={secondaryColor} />
          <circle cx="44" cy="21.5" r="6.2" fill={secondaryColor} />
          <circle cx="20.8" cy="22.4" r="3.8" fill={primaryColor} />
          <circle cx="43.2" cy="22.4" r="3.8" fill={primaryColor} />
          {/* Tiny glowing emerald forest leaf crown */}
          <path d="M 32 19 Q 26 12 24 16 Q 28 19 32 19 Z" fill={accentColor} />
          <path d="M 32 19 Q 38 12 40 16 Q 36 19 32 19 Z" fill="#6ee7b7" />
          {/* Plush dark-chest body & russet head */}
          <ellipse cx="32" cy="46.5" rx="13" ry="8.5" fill="#3a231c" />
          <ellipse cx="32" cy="31.5" rx="14" ry="11.2" fill={primaryColor} />
          {/* Iconic white red-panda cheek flares, muzzle & adorable brow dots */}
          <ellipse cx="23.5" cy="35" rx="5.5" ry="3.8" fill={secondaryColor} />
          <ellipse cx="40.5" cy="35" rx="5.5" ry="3.8" fill={secondaryColor} />
          <ellipse cx="32" cy="36.2" rx="6.2" ry="4.4" fill={secondaryColor} />
          <circle cx="26" cy="25.5" r="1.9" fill={secondaryColor} />
          <circle cx="38" cy="25.5" r="1.9" fill={secondaryColor} />
          {renderSoulfulEyes(25.8, 38.2, 30.4, 3.0)}
          {/* Glossy dark button nose & warm smile */}
          <ellipse cx="32" cy="35.6" rx="2.3" ry="1.6" fill="#181414" />
          <path d="M 29.2 38 Q 32 40.2 34.8 38" fill="none" stroke="#2c1d19" strokeWidth="1.15" strokeLinecap="round" />
        </g>
      ) : archetype === 'qq_octopus' ? (
        <g>
          {/* Graceful swirling suction-cupped octopus tentacles framing the base */}
          <g fill="none" stroke={primaryColor} strokeWidth="4.4" strokeLinecap="round">
            <path d="M 22 40 C 12 43, 8 51, 13 55 C 16 57, 19 54, 17 51" />
            <path d="M 26 42 C 21 50, 20 56, 25 58" />
            <path d="M 38 42 C 43 50, 44 56, 39 58" />
            <path d="M 42 40 C 52 43, 56 51, 51 55 C 48 57, 45 54, 47 51" />
          </g>
          {/* Pearlescent peach suction cups along tentacle curves */}
          <g fill={secondaryColor}>
            <circle cx="13" cy="49" r="1.4" />
            <circle cx="17" cy="45" r="1.5" />
            <circle cx="23" cy="52" r="1.5" />
            <circle cx="41" cy="52" r="1.5" />
            <circle cx="47" cy="45" r="1.5" />
            <circle cx="51" cy="49" r="1.4" />
          </g>
          {/* Tiny coral starfish held by right tentacle */}
          <polygon
            points="52,40 53.5,43 56.5,43.2 54.2,45.2 55,48.2 52,46.6 49,48.2 49.8,45.2 47.5,43.2 50.5,43"
            fill="#ff8a5b"
          />
          {/* Sculpted pear-shaped reef octopus mantle & glowing bioluminescent rings */}
          <path
            d="M 19 34 C 17 22, 22 13, 32 13 C 42 13, 47 22, 45 34 C 44 41, 39 45, 32 45 C 25 45, 20 41, 19 34 Z"
            fill={primaryColor}
            stroke="#2a1240"
            strokeWidth="0.9"
          />
          {/* Iridescent scallop shell & pearl crown */}
          <path d="M 25 16 Q 32 9 39 16 Q 32 18 25 16 Z" fill="#fef1e8" stroke="#5eead4" strokeWidth="0.8" />
          <circle cx="32" cy="14.5" r="2.2" fill="#a5f3fc" />
          {/* Glowing turquoise chromatophore ocelli rings */}
          <circle cx="24" cy="22" r="2.4" fill="none" stroke={accentColor} strokeWidth="1.25" />
          <circle cx="40" cy="22" r="2.4" fill="none" stroke={accentColor} strokeWidth="1.25" />
          <circle cx="32" cy="20" r="1.8" fill="none" stroke={accentColor} strokeWidth="1.1" />
          {renderSoulfulEyes(25.2, 38.8, 31.8, 3.3)}
          <path d="M 28.5 38.2 Q 32 41 35.5 38.2" fill="none" stroke="#241030" strokeWidth="1.35" strokeLinecap="round" />
        </g>
      ) : archetype === 'qq_koala' ? (
        <g>
          {/* Giant round ash-grey koala ears with snowy-white fluffy ear fringes! */}
          <circle cx="15.5" cy="26" r="9.2" fill={primaryColor} />
          <circle cx="48.5" cy="26" r="9.2" fill={primaryColor} />
          <circle cx="17.2" cy="26.5" r="6.4" fill={secondaryColor} />
          <circle cx="46.8" cy="26.5" r="6.4" fill={secondaryColor} />
          <circle cx="17.8" cy="26.8" r="3.4" fill="#c29fa3" />
          <circle cx="46.2" cy="26.8" r="3.4" fill="#c29fa3" />
          {/* Cozy seated woolly torso & cream tummy patch */}
          <ellipse cx="32" cy="48" rx="13.5" ry="9" fill={primaryColor} />
          <ellipse cx="32" cy="47.5" rx="8.2" ry="6.2" fill={secondaryColor} />
          {/* Broad plush koala head */}
          <ellipse cx="32" cy="30.5" rx="14.2" ry="12.2" fill={primaryColor} />
          <ellipse cx="32" cy="39.2" rx="6.4" ry="3.2" fill={secondaryColor} />
          {/* Eucalyptus leaf sprout tucked behind left ear */}
          <path d="M 21 18 Q 14 11 19 10 Q 24 13 21 18 Z" fill="#5c9a86" />
          <path d="M 23 19 Q 25 11 29 14 Q 27 18 23 19 Z" fill="#84baa8" />
          <circle cx="22.5" cy="18" r="1.8" fill="#fde68a" />
          {renderSoulfulEyes(24.2, 39.8, 30.2, 2.8)}
          {/* Iconic sculpted oval velvety-black leathery koala nose */}
          <ellipse cx="32" cy="32.4" rx="3.8" ry="5.4" fill="#1e1c20" />
          <ellipse cx="30.8" cy="30.2" rx="1.1" ry="1.8" fill="#55525c" opacity="0.48" />
          {/* Fresh eucalyptus sprig cradled at chest */}
          <path d="M 23 47 Q 32 45 41 42" fill="none" stroke="#6b4e34" strokeWidth="1.5" strokeLinecap="round" />
          <ellipse cx="29" cy="44" rx="3.2" ry="1.8" transform="rotate(-24 29 44)" fill="#5c9a86" />
          <ellipse cx="36.5" cy="43" rx="3.2" ry="1.8" transform="rotate(18 36.5 43)" fill="#84baa8" />
          <circle cx="42" cy="41.5" r="2.1" fill="#fef08a" />
        </g>
      ) : archetype === 'qq_polar_bear' ? (
        <g>
          {/* Classic small rounded polar bear ears */}
          <circle cx="19" cy="18.5" r="5.5" fill={primaryColor} stroke="#94b8cf" strokeWidth="1.1" />
          <circle cx="45" cy="18.5" r="5.5" fill={primaryColor} stroke="#94b8cf" strokeWidth="1.1" />
          <circle cx="19.5" cy="19" r="2.9" fill="#d3e7f5" />
          <circle cx="44.5" cy="19" r="2.9" fill="#d3e7f5" />
          {/* Plush snow-white polar bear body & cozy winter berry-red scarf */}
          <ellipse cx="32" cy="47.5" rx="14.5" ry="9.5" fill={primaryColor} stroke="#94b8cf" strokeWidth="1" />
          <path d="M 19 41 Q 32 45 45 41 L 43 46 Q 32 49.5 21 46 Z" fill="#e11d48" />
          <path d="M 38 44 L 42 54 L 36 53 L 34 45 Z" fill="#0d9488" />
          <circle cx="32" cy="44.5" r="2.1" fill="#7dd3fc" />
          {/* Broad plush polar bear head & softly tapered muzzle */}
          <ellipse cx="32" cy="29.5" rx="14.2" ry="12.5" fill={primaryColor} stroke="#94b8cf" strokeWidth="1" />
          <ellipse cx="32" cy="34.5" rx="6.8" ry="5.0" fill="#ffffff" />
          {renderSoulfulEyes(24.8, 39.2, 28.2, 2.7)}
          {/* Glossy obsidian bear nose & warm smile */}
          <ellipse cx="32" cy="32.6" rx="3.5" ry="2.5" fill="#171b22" />
          <circle cx="30.9" cy="31.9" r="0.8" fill="#ffffff" opacity="0.7" />
          <path d="M 29.2 36.2 Q 32 38.4 34.8 36.2" fill="none" stroke="#1e293b" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      ) : archetype === 'qq_snake' ? (
        <g>
          {/* Coiled desert-jade & sun-gold serpent base with golden rattle tip */}
          <ellipse cx="32" cy="49.5" rx="16.5" ry="6.2" fill={primaryColor} stroke="#0f5c4d" strokeWidth="1.1" />
          <ellipse cx="32" cy="45.2" rx="13.0" ry="5.0" fill={primaryColor} stroke="#0f5c4d" strokeWidth="1.0" />
          <path d="M 22 46 Q 32 49.5 42 46" fill="none" stroke={secondaryColor} strokeWidth="2.4" strokeLinecap="round" />
          {/* Golden rattling tail beads curling up on right */}
          <circle cx="48.5" cy="42.5" r="2.3" fill="#f59e0b" />
          <circle cx="50.5" cy="38.5" r="2.0" fill="#fbbf24" />
          <circle cx="51.2" cy="34.8" r="1.7" fill="#fde047" />
          {/* Flared royal desert cobra hood with golden sun-eye markings */}
          <path
            d="M 18 33 C 16 21, 24 16, 32 16 C 40 16, 48 21, 46 33 C 44 40, 39 43, 32 43 C 25 43, 20 40, 18 33 Z"
            fill={primaryColor}
            stroke="#f59e0b"
            strokeWidth="1.4"
          />
          <ellipse cx="32" cy="36" rx="6.2" ry="7.4" fill={secondaryColor} />
          <circle cx="22.4" cy="28" r="2.1" fill="#fde047" />
          <circle cx="41.6" cy="28" r="2.1" fill="#fde047" />
          {/* Sculpted adorable desert serpent head & brass sun-circlet crown */}
          <ellipse cx="32" cy="24.5" rx="10.4" ry="8.4" fill={primaryColor} stroke="#0f5c4d" strokeWidth="1.0" />
          <path d="M 25.5 18.2 Q 32 14.5 38.5 18.2" fill="none" stroke="#fbbf24" strokeWidth="1.8" strokeLinecap="round" />
          <polygon points="32,12.5 34.4,16.4 32,18.2 29.6,16.4" fill="#2dd4bf" stroke="#fde047" strokeWidth="0.7" />
          {renderSoulfulEyes(26.5, 37.5, 24.4, 2.6)}
          {/* Cute smile & playful little forked coral tongue */}
          <path d="M 28.5 29.2 Q 32 31.2 35.5 29.2" fill="none" stroke="#0d3b32" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M 32 30.2 L 32 34.2 M 32 34.2 L 30.2 36.2 M 32 34.2 L 33.8 36.2" fill="none" stroke="#fb7185" strokeWidth="1.3" strokeLinecap="round" />
        </g>
      ) : archetype === 'qq_crystal_bat' ? (
        <g>
          {/* Scalloped 2-joint iridescent crystal bat wings with glowing cyan venation */}
          <path
            d="M 23 34 C 16 25, 9 22, 5 24 C 7 31, 9 36, 9 40 C 12 37, 15 37, 17 42 C 19 39, 21 39, 23 41 Z"
            fill="#8b5cf6"
            fillOpacity="0.9"
            stroke="#67e8f9"
            strokeWidth="1.2"
          />
          <path d="M 18 32 L 10 34 M 18 32 L 14 39" stroke="#a5f3fc" strokeWidth="0.8" opacity="0.85" />
          <path
            d="M 41 34 C 48 25, 55 22, 59 24 C 57 31, 55 36, 55 40 C 52 37, 49 37, 47 42 C 45 39, 43 39, 41 41 Z"
            fill="#8b5cf6"
            fillOpacity="0.9"
            stroke="#67e8f9"
            strokeWidth="1.2"
          />
          <path d="M 46 32 L 54 34 M 46 32 L 50 39" stroke="#a5f3fc" strokeWidth="0.8" opacity="0.85" />
          {/* Oversized concave cupped echo-ears with acoustic pleat lines */}
          <path d="M 19 25 C 12 19, 12 9, 17 8 C 22 9, 26 15, 27 20 Z" fill={primaryColor} stroke="#c084fc" strokeWidth="1.0" />
          <path d="M 20 22 C 16 18, 16 12, 18 11 C 21 12, 24 16, 24 20 Z" fill="#f5d0fe" />
          <path d="M 17 15 Q 20 14 22 16 M 18 18 Q 21 17 23 19" fill="none" stroke="#c084fc" strokeWidth="0.7" />
          <path d="M 45 25 C 52 19, 52 9, 47 8 C 42 9, 38 15, 37 20 Z" fill={primaryColor} stroke="#c084fc" strokeWidth="1.0" />
          <path d="M 44 22 C 48 18, 48 12, 46 11 C 43 12, 40 16, 40 20 Z" fill="#f5d0fe" />
          <path d="M 47 15 Q 44 14 42 16 M 46 18 Q 43 17 41 19" fill="none" stroke="#c084fc" strokeWidth="0.7" />
          {/* Plush twilight bat body & snowy-lavender Honduran-bat neck ruff */}
          <ellipse cx="32" cy="45" rx="9.8" ry="8.4" fill={primaryColor} />
          <ellipse cx="32" cy="46" rx="5.8" ry="5.5" fill={secondaryColor} />
          <path
            d="M 21 37 Q 24 42 28 39 Q 32 43 36 39 Q 40 42 43 37 Q 38 34 32 34 Q 26 34 21 37 Z"
            fill="#f5ecff"
          />
          <ellipse cx="32" cy="28.8" rx="11.6" ry="10.4" fill={primaryColor} />
          <polygon points="32,17.8 34.6,22.2 32,24.8 29.4,22.2" fill="#67e8f9" />
          {renderSoulfulEyes(26.8, 37.2, 29.2, 2.9)}
          {/* Heart-shaped leaf-nose & tiny ivory fangs */}
          <path d="M 32 30.8 C 30.2 30.8, 29.6 32.8, 32 34.4 C 34.4 32.8, 33.8 30.8, 32 30.8 Z" fill="#f5d0fe" />
          <path d="M 28.4 35.6 Q 32 37.8 35.6 35.6" fill="none" stroke="#1e1030" strokeWidth="1.1" strokeLinecap="round" />
          <polygon points="29.4,35.8 30.2,38.3 31.0,35.8" fill="#ffffff" />
          <polygon points="34.6,35.8 33.8,38.3 33.0,35.8" fill="#ffffff" />
        </g>
      ) : archetype === 'qq_glow_gecko' ? (
        <g>
          {/* Plump articulated leopard-gecko fat tail with glowing bioluminescent rings */}
          <path
            d="M 40 44 C 51 44, 55 34, 49 26 C 46 23, 43 26, 45 30"
            fill="none"
            stroke="#10b981"
            strokeWidth="6.0"
            strokeLinecap="round"
          />
          <circle cx="48.5" cy="27.5" r="4.4" fill="#6ee7b7" stroke="#67e8f9" strokeWidth="1.0" />
          <circle cx="48.5" cy="27.5" r="2.0" fill="#ecfdf5" />
          {/* Supple cave gecko body with glowing neon-mint & aqua ocelli rosettes + fanned toe pads */}
          <ellipse cx="29.5" cy="43.5" rx="11.8" ry="8.0" fill={primaryColor} />
          <circle cx="23.8" cy="42.8" r="2.1" fill="none" stroke="#6ee7b7" strokeWidth="1.1" />
          <circle cx="23.8" cy="42.8" r="0.9" fill="#a7f3d0" />
          <circle cx="30.5" cy="41.2" r="2.3" fill="none" stroke="#67e8f9" strokeWidth="1.1" />
          <circle cx="30.5" cy="41.2" r="1.0" fill="#ecfeff" />
          <circle cx="36.2" cy="43.8" r="1.8" fill="none" stroke="#6ee7b7" strokeWidth="1.0" />
          {/* Fanned 5-toe climbing pads */}
          <g fill="#6ee7b7">
            <circle cx="16.5" cy="48.5" r="1.3" />
            <circle cx="19.0" cy="50.0" r="1.4" />
            <circle cx="21.5" cy="49.2" r="1.3" />
            <circle cx="38.5" cy="49.2" r="1.3" />
            <circle cx="41.0" cy="50.0" r="1.4" />
            <circle cx="43.5" cy="48.5" r="1.3" />
          </g>
          {/* Sculpted crested-gecko head, eyelash brow fringes & big golden nocturnal eyes */}
          <path
            d="M 16.5 27.5 C 16.5 20, 22.5 17, 30 17 C 37.5 17, 43.5 20, 43.5 27.5 C 43.5 33.5, 37.5 37.2, 30 37.2 C 22.5 37.2, 16.5 33.5, 16.5 27.5 Z"
            fill={primaryColor}
            stroke="#67e8f9"
            strokeWidth="1.0"
          />
          <path d="M 20 21.5 L 18 19 M 23 20.2 L 22 17.6 M 40 21.5 L 42 19 M 37 20.2 L 38 17.6" stroke="#a7f3d0" strokeWidth="1.2" strokeLinecap="round" />
          <polygon points="30,14.5 32.6,18.8 30,20.8 27.4,18.8" fill="#67e8f9" />
          {renderSoulfulEyes(24.0, 36.0, 26.8, 3.4)}
          <path d="M 24.0 32.4 Q 30 36.0 36.0 32.4" fill="none" stroke="#062c28" strokeWidth="1.35" strokeLinecap="round" />
        </g>
      ) : archetype === 'qq_amethyst_pangolin' ? (
        <g>
          {/* Sovereign Legendary golden halo crown with floating crystal drops */}
          <ellipse cx="32" cy="11.5" rx="10.5" ry="2.8" fill="none" stroke="#fde047" strokeWidth="1.5" />
          <circle cx="20.5" cy="11.5" r="1.3" fill="#f0abfc" />
          <circle cx="43.5" cy="11.5" r="1.3" fill="#67e8f9" />
          {/* Overlapping curved artichoke-petal amethyst & rose-quartz armor scales */}
          <ellipse cx="32" cy="41" rx="17.2" ry="13.2" fill={primaryColor} stroke="#f0abfc" strokeWidth="1.1" />
          <path d="M 20 34 Q 25 26 30 34 Z" fill="#c084fc" stroke="#f5d0fe" strokeWidth="0.75" />
          <path d="M 27 33 Q 32 24.5 37 33 Z" fill="#f0abfc" stroke="#ffffff" strokeWidth="0.8" />
          <path d="M 34 34 Q 39 26 44 34 Z" fill="#c084fc" stroke="#f5d0fe" strokeWidth="0.75" />
          <path d="M 16 42 Q 22 33.5 28 42 Z" fill="#9333ea" stroke="#f5d0fe" strokeWidth="0.75" />
          <path d="M 26 42 Q 32 33 38 42 Z" fill="#e879f9" stroke="#ffffff" strokeWidth="0.8" />
          <path d="M 36 42 Q 42 33.5 48 42 Z" fill="#9333ea" stroke="#f5d0fe" strokeWidth="0.75" />
          {/* Velvety lavender belly & curved ivory fossorial digging claws */}
          <ellipse cx="32" cy="49" rx="10.5" ry="5.2" fill={secondaryColor} />
          <path d="M 20.5 50.5 Q 18.5 53 18.5 55 M 23.2 51 Q 21.8 53.8 21.8 55.5 M 43.5 50.5 Q 45.5 53 45.5 55 M 40.8 51 Q 42.2 53.8 42.2 55.5" fill="none" stroke="#fef3c7" strokeWidth="1.6" strokeLinecap="round" />
          {/* Smooth curved pangolin head, rose-quartz tiara scale & tapered snout */}
          <ellipse cx="32" cy="26.8" rx="9.8" ry="8.2" fill={secondaryColor} stroke="#c084fc" strokeWidth="1.0" />
          <path d="M 28.4 20.8 Q 32 14.5 35.6 20.8 Z" fill="#f0abfc" stroke="#fde047" strokeWidth="0.8" />
          {renderSoulfulEyes(27.0, 37.0, 25.8, 2.55)}
          <path d="M 27.6 29.5 Q 32 27.8 36.4 29.5 Q 35.2 34.4 32 34.8 Q 28.8 34.4 27.6 29.5 Z" fill={secondaryColor} />
          <ellipse cx="32" cy="33.0" rx="2.1" ry="1.6" fill="#2e1836" />
          <circle cx="32.6" cy="32.5" r="0.55" fill="#ffffff" opacity="0.75" />
        </g>
      ) : (
        <g>
          {/* Fox Sprig: bushy curled tail, plush ruff, tall cupped fox ears, slender snout */}
          <path
            d="M 42 48 C 53 45, 55 34, 48 31 C 45 35, 43 41, 39 44 Z"
            fill={primaryColor}
          />
          <path d="M 49 32 C 53 33, 53 38, 49 40 Z" fill={secondaryColor} />
          {/* Tall fox ears with dark tips & warm cream inner cups */}
          <polygon points="21,28 15,12 29,21" fill={primaryColor} />
          <polygon points="43,28 49,12 35,21" fill={primaryColor} />
          <polygon points="18,17 15,12 22,16" fill="#2b211e" />
          <polygon points="46,17 49,12 42,16" fill="#2b211e" />
          <polygon points="21,25 18,16 26,21" fill={secondaryColor} />
          <polygon points="43,25 46,16 38,21" fill={secondaryColor} />
          {/* Chest ruff & sculpted fox head */}
          <ellipse cx="32" cy="45" rx="13" ry="9.5" fill={primaryColor} />
          <path d="M 24 41 Q 32 49 40 41 Q 36 37 32 37 Q 28 37 24 41 Z" fill={secondaryColor} />
          <path d="M 20 31 Q 20 21 32 21 Q 44 21 44 31 Q 43 38 32 40 Q 21 38 20 31 Z" fill={primaryColor} />
          {/* White fox cheek flares & tapered muzzle */}
          <path d="M 20 33 Q 26 39 32 39 Q 38 39 44 33 Q 38 35 32 34 Q 26 35 20 33 Z" fill={secondaryColor} />
          {renderSoulfulEyes(26, 38, 30.5, 3.0)}
          {/* Wet glossy black fox nose */}
          <polygon points="32,37.8 29.7,35 34.3,35" fill="#181617" />
          <circle cx="32.6" cy="35.6" r="0.6" fill="#ffffff" opacity="0.75" />
        </g>
      )}
    </svg>
  );
  },
  (prev, next) => prev.qq.id === next.qq.id && prev.size === next.size && prev.qq.rarity === next.qq.rarity,
);

/**
 * Custom code-authored Vitality Heart socket with Full / Empty states.
 */
export const VitalityHeartSVG = memo(function VitalityHeartSVG({
  filled,
  className = 'w-6 h-6',
}: {
  filled: boolean;
  className?: string;
}) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 20.6l-1.45-1.32C5.4 14.66 2 11.58 2 7.8 2 4.72 4.42 2.3 7.5 2.3c1.74 0 3.41.81 4.5 2.09 1.09-1.28 2.76-2.09 4.5-2.09 3.08 0 5.5 2.42 5.5 5.5 0 3.78-3.4 6.86-8.55 11.49L12 20.6z"
        fill={filled ? '#e86a62' : 'rgba(20, 28, 30, 0.72)'}
        stroke={filled ? '#1a2024' : 'rgba(232, 206, 152, 0.45)'}
        strokeWidth="1.8"
      />
      {filled && (
        <path
          d="M7.4 5.8c-1.15 0-2.15.72-2.45 1.8"
          fill="none"
          stroke="#ffd4cf"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
});
