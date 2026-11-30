/**
 * Hand-drawn SVG companions. Every character is a plain React component so a
 * provider plugin can register its own artwork without touching the panel.
 *
 * All artwork here is original: a sleepy chibi in a maid headdress with a
 * chubby fish mascot, a plain fish, and a jellyfish fallback.
 *
 * @module @starhub/dsh-fat-fish/client/character
 */

import { useId } from 'react'
import type { ReactNode } from 'react'
import style from './character.module.css'

/** How the companion feels about the current reading. */
export type PetMood = 'idle' | 'happy' | 'worried' | 'panic' | 'sleepy'

/** Props every character receives. */
export interface CharacterProps {
  /** Mood derived from the quota reading and the current model. */
  mood: PetMood
  /** Rendered square edge in pixels. */
  size: number
}

/**
 * The sleepy chibi: blue hair, a maid headdress, half-lidded eyes, and a chubby
 * fish in her arms. Original artwork, drawn for this panel.
 * @param props - mood and requested size.
 * @returns the character.
 */
export function Chibi({ mood, size }: CharacterProps): ReactNode {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/gu, '')
  const hair = `ch-hair-${uid}`
  const skin = `ch-skin-${uid}`
  const cloth = `ch-cloth-${uid}`
  const fish = `ch-fish-${uid}`
  return <svg className={style.character} viewBox="0 0 128 128" width={size} height={size}
    role="img" aria-hidden="true" data-mood={mood}>
    <defs>
      <linearGradient id={hair} x1="0.2" y1="0" x2="0.8" y2="1">
        <stop offset="0%" stopColor="#7b9bea" />
        <stop offset="52%" stopColor="#4a68b8" />
        <stop offset="100%" stopColor="#2f4787" />
      </linearGradient>
      <linearGradient id={skin} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#ffeade" />
        <stop offset="100%" stopColor="#ffdcc9" />
      </linearGradient>
      <linearGradient id={cloth} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="100%" stopColor="#e6ecfb" />
      </linearGradient>
      <linearGradient id={fish} x1="0" y1="0" x2="0.7" y2="1">
        <stop offset="0%" stopColor="#8ef7e2" />
        <stop offset="100%" stopColor="#2b93c9" />
      </linearGradient>
    </defs>

    <g className={style.chibiFloat}>
      {/* back hair */}
      <path d="M64 16 C92 16 108 36 108 62 C108 84 104 104 100 122 C96 124 90 122 89 116
               C92 96 94 78 92 62 C90 42 80 32 64 32 C48 32 38 42 36 62 C34 78 36 96 39 116
               C38 122 32 124 28 122 C24 104 20 84 20 62 C20 36 36 16 64 16 Z"
        fill={`url(#${hair})`} />

      {/* neck + shoulders */}
      <path d="M57 84 h14 v12 h-14 z" fill={`url(#${skin})`} />
      <path d="M34 128 C36 104 48 94 64 94 C80 94 92 104 94 128 Z" fill={`url(#${cloth})`} stroke="#c9d6f2" strokeWidth="1.2" />
      <path d="M46 100 Q64 112 82 100" fill="none" stroke="#c9d6f2" strokeWidth="1.6" strokeLinecap="round" />
      {/* collar + bow */}
      <path d="M52 96 Q64 106 76 96 L72 92 Q64 98 56 92 Z" fill="#2c3e73" />
      <path d="M62 104 l3 -4 3 4 -3 4 z" fill="#5aa8f0" />
      <path d="M64 108 c-6 -5 -12 -3 -12 3 c0 5 6 6 12 1 z" fill="#2c3e73" />
      <path d="M64 108 c6 -5 12 -3 12 3 c0 5 -6 6 -12 1 z" fill="#2c3e73" />
      <circle cx="64" cy="112" r="3.4" fill="#3d5b9e" />

      {/* face */}
      <path d="M35 52 C35 32 48 22 64 22 C80 22 93 32 93 52 C93 74 82 92 64 92 C46 92 35 74 35 52 Z"
        fill={`url(#${skin})`} />

      {/* blush */}
      <ellipse cx="43" cy="72" rx="6.4" ry="3.4" fill="#ff9fb5" opacity="0.5" />
      <ellipse cx="85" cy="72" rx="6.4" ry="3.4" fill="#ff9fb5" opacity="0.5" />

      <ChibiFace mood={mood} />

      {/* front hair: bangs + side locks */}
      <g className={style.chibiHair}>
        <path d="M30 58 C30 30 44 18 64 18 C84 18 98 30 98 58
                 C94 46 90 38 86 33 C82 42 76 45 72 38 C68 47 62 48 58 40
                 C53 46 47 44 44 35 C38 40 34 48 30 58 Z"
          fill={`url(#${hair})`} />
        <path d="M30 56 C25 76 26 98 30 118 C34 120 39 117 39 111 C34 94 34 76 38 60 Z" fill={`url(#${hair})`} />
        <path d="M98 56 C103 76 102 98 98 118 C94 120 89 117 89 111 C94 94 94 76 90 60 Z" fill={`url(#${hair})`} />
        {/* ahoge */}
        <path className={style.chibiAhoge} d="M62 19 C60 8 70 4 76 9 C70 8 66 12 68 20 Z" fill={`url(#${hair})`} />
      </g>

      {/* headdress */}
      <g className={style.chibiRibbon}>
        <path d="M36 32 C44 20 84 20 92 32 C86 26 78 24 64 24 C50 24 42 26 36 32 Z" fill="#ffffff" stroke="#c9d6f2" strokeWidth="1.2" />
        <path d="M40 28 q4 -7 9 -2 q4 -7 9 -2 q4 -7 9 -2 q4 -7 9 -2 q4 -7 9 -2 q3 -6 8 -1" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" />
        <path d="M40 28 q4 -7 9 -2 q4 -7 9 -2 q4 -7 9 -2 q4 -7 9 -2 q4 -7 9 -2 q3 -6 8 -1" fill="none" stroke="#e3eaf9" strokeWidth="1.1" strokeLinecap="round" />
        <path d="M90 30 l3 -5 3 5 -3 5 z" fill="#4f8ef7" />
      </g>

      {/* mascot fish */}
      <g className={style.chibiFish} transform="translate(92 96) scale(0.62)">
        <path d="M20 10 C30 -2 40 2 34 10 C40 18 30 22 20 10 Z" fill="#2b93c9" stroke="#123b48" strokeWidth="2" />
        <ellipse cx="8" cy="10" rx="14" ry="11" fill={`url(#${fish})`} stroke="#123b48" strokeWidth="2" />
        <circle cx="4" cy="7" r="2.6" fill="#123b48" />
        <circle cx="5" cy="6" r="0.9" fill="#ffffff" />
        <path d="M0 14 q3 2 6 0" fill="none" stroke="#123b48" strokeWidth="1.4" strokeLinecap="round" />
      </g>

      {mood === 'worried' && <path className={style.drop} d="M104 44 q4 9 0 11 q-4 -2 0 -11" fill="#8fd4ff" stroke="#2c3e73" strokeWidth="1.4" />}
      {mood === 'sleepy' && <text className={style.zzz} x="100" y="26" fontSize="15" fontWeight="700" fill="#7aa8c9">z</text>}
      {mood === 'happy' && <g className={style.sparkle} fill="#ffd166" stroke="#c98b16" strokeWidth="1">
        <path d="M18 34 l2.6 5.4 5.4 2.6 -5.4 2.6 -2.6 5.4 -2.6 -5.4 -5.4 -2.6 5.4 -2.6 z" />
        <path d="M110 66 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2 z" />
      </g>}
    </g>
  </svg>
}

/** Eyes and mouth for the chibi, one variant per mood. */
function ChibiFace({ mood }: { mood: PetMood }): ReactNode {
  if (mood === 'sleepy') {
    return <g>
      <path d="M45 66 q7 6 14 0" fill="none" stroke="#2a3d73" strokeWidth="2.7" strokeLinecap="round" />
      <path d="M69 66 q7 6 14 0" fill="none" stroke="#2a3d73" strokeWidth="2.7" strokeLinecap="round" />
      <ellipse cx="64" cy="79" rx="3" ry="2.6" fill="#e2798f" opacity="0.8" />
    </g>
  }
  if (mood === 'happy') {
    return <g>
      <path d="M45 67 q7 -8 14 0" fill="none" stroke="#2a3d73" strokeWidth="2.9" strokeLinecap="round" />
      <path d="M69 67 q7 -8 14 0" fill="none" stroke="#2a3d73" strokeWidth="2.9" strokeLinecap="round" />
      <path d="M58 77 q6 7 12 0 q-6 3 -12 0" fill="#e2798f" stroke="#c9607a" strokeWidth="1.2" strokeLinejoin="round" />
    </g>
  }
  if (mood === 'panic') {
    return <g>
      <circle cx="52" cy="66" r="6.2" fill="#ffffff" stroke="#2a3d73" strokeWidth="1.8" />
      <circle cx="52" cy="66" r="2.6" fill="#2a3d73" />
      <circle cx="76" cy="66" r="6.2" fill="#ffffff" stroke="#2a3d73" strokeWidth="1.8" />
      <circle cx="76" cy="66" r="2.6" fill="#2a3d73" />
      <ellipse cx="64" cy="80" rx="4.4" ry="5" fill="#2a3d73" />
      <path d="M44 55 q6 -4 12 -1" fill="none" stroke="#2a3d73" strokeWidth="2" strokeLinecap="round" />
      <path d="M84 55 q-6 -4 -12 -1" fill="none" stroke="#2a3d73" strokeWidth="2" strokeLinecap="round" />
    </g>
  }
  // idle and worried share half-lidded eyes; worried adds brows.
  return <g>
    <g className={style.blink}>
      <ellipse cx="52" cy="66" rx="7.2" ry="7.6" fill="#ffffff" />
      <ellipse cx="76" cy="66" rx="7.2" ry="7.6" fill="#ffffff" />
      <ellipse cx="52.5" cy="67.6" rx="5.2" ry="5.8" fill="#3a56a3" />
      <ellipse cx="76.5" cy="67.6" rx="5.2" ry="5.8" fill="#3a56a3" />
      <circle cx="51" cy="65" r="2.2" fill="#ffffff" />
      <circle cx="75" cy="65" r="2.2" fill="#ffffff" />
      <circle cx="54.6" cy="69.6" r="1.1" fill="#ffffff" opacity="0.75" />
      <circle cx="78.6" cy="69.6" r="1.1" fill="#ffffff" opacity="0.75" />
      {/* heavy upper lids: the sleepy look */}
      <path d="M43.6 60.6 q8.4 -5 16.8 0 l0 3.2 q-8.4 -4 -16.8 0 z" fill="#2a3d73" />
      <path d="M67.6 60.6 q8.4 -5 16.8 0 l0 3.2 q-8.4 -4 -16.8 0 z" fill="#2a3d73" />
      {/* lashes */}
      <path d="M43 59 l-4 -2.4" stroke="#2a3d73" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M85 59 l4 -2.4" stroke="#2a3d73" strokeWidth="1.8" strokeLinecap="round" />
    </g>
    {mood === 'worried'
      ? <path d="M58 80 q3 -3 6 0 q3 3 6 0" fill="none" stroke="#2a3d73" strokeWidth="1.8" strokeLinecap="round" />
      : <path d="M59 78 q5 4 10 0" fill="none" stroke="#c9607a" strokeWidth="2" strokeLinecap="round" />}
  </g>
}

/**
 * The chubby fish mascot on its own, kept as a small piece of artwork other
 * providers can reuse.
 * @param props - mood and requested size.
 * @returns the character.
 */
export function FatFish({ mood, size }: CharacterProps): ReactNode {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/gu, '')
  const body = `ff-body-${uid}`
  const belly = `ff-belly-${uid}`
  return <svg className={style.character} viewBox="0 0 128 128" width={size} height={size}
    role="img" aria-hidden="true" data-mood={mood}>
    <defs>
      <linearGradient id={body} x1="0" y1="0" x2="0.6" y2="1">
        <stop offset="0%" stopColor="#7df3dd" />
        <stop offset="55%" stopColor="#39c9d6" />
        <stop offset="100%" stopColor="#2b93c9" />
      </linearGradient>
      <linearGradient id={belly} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
        <stop offset="100%" stopColor="#d9fbff" stopOpacity="0.55" />
      </linearGradient>
    </defs>

    <g className={mood === 'sleepy' ? `${style.float} ${style.sleepy}` : style.float}>
      <g className={style.tail}>
        <path d="M96 64 C114 46 124 52 112 64 C124 76 114 82 96 64 Z"
          fill="#2b93c9" stroke="#123b48" strokeWidth="2.5" strokeLinejoin="round" />
      </g>

      <path d="M58 34 Q66 18 78 30" fill="none" stroke="#123b48" strokeWidth="3" strokeLinecap="round" />
      <ellipse className={style.body} cx="62" cy="66" rx="36" ry="31"
        fill={`url(#${body})`} stroke="#123b48" strokeWidth="2.8" />
      <ellipse cx="62" cy="78" rx="26" ry="15" fill={`url(#${belly})`} />

      <path d="M50 44 Q60 30 70 44" fill="none" stroke="#123b48" strokeWidth="2.2" strokeLinecap="round" opacity="0.5" />

      <Eyes mood={mood} />
      <Mouth mood={mood} />

      <ellipse cx="34" cy="70" rx="6" ry="4" fill="#ff9ec4" opacity="0.55" />
      <ellipse cx="90" cy="70" rx="6" ry="4" fill="#ff9ec4" opacity="0.55" />

      <g className={style.bubble}>
        <circle cx="103" cy="26" r="14" fill="#ffffff" stroke="#123b48" strokeWidth="2.2" />
        <text x="103" y="30.5" textAnchor="middle" fontFamily="ui-rounded, system-ui, sans-serif"
          fontSize="11" fontWeight="800" fill="#f97316" letterSpacing="0.5">GO</text>
      </g>

      {mood === 'worried' && <path d="M92 40 q3 8 0 10 q-3 -2 0 -10" fill="#8fd4ff" stroke="#123b48" strokeWidth="1.4" className={style.drop} />}
      {mood === 'sleepy' && <text x="98" y="18" className={style.zzz} fontSize="15" fontWeight="700" fill="#7aa8c9">z</text>}
      {mood === 'happy' && <g className={style.sparkle} fill="#ffd166" stroke="#c98b16" strokeWidth="1">
        <path d="M24 34 l3 6 6 3 -6 3 -3 6 -3 -6 -6 -3 6 -3 z" />
        <path d="M104 82 l2.4 5 5 2.4 -5 2.4 -2.4 5 -2.4 -5 -5 -2.4 5 -2.4 z" />
      </g>}
    </g>
  </svg>
}

/** Eyes for each mood; the neutral pair blinks on its own. */
function Eyes({ mood }: { mood: PetMood }): ReactNode {
  if (mood === 'sleepy') {
    return <g fill="none" stroke="#123b48" strokeWidth="3" strokeLinecap="round">
      <path d="M44 60 q6 6 12 0" />
      <path d="M68 60 q6 6 12 0" />
    </g>
  }
  if (mood === 'panic') {
    return <g stroke="#123b48" strokeWidth="3.2" strokeLinecap="round">
      <path d="M46 55 l10 10 M56 55 l-10 10" />
      <path d="M68 55 l10 10 M78 55 l-10 10" />
    </g>
  }
  return <g className={style.blink}>
    <circle cx="50" cy="60" r="6.4" fill="#123b48" />
    <circle cx="74" cy="60" r="6.4" fill="#123b48" />
    <circle cx="52.4" cy="57.6" r="2.1" fill="#ffffff" />
    <circle cx="76.4" cy="57.6" r="2.1" fill="#ffffff" />
    {mood === 'happy' && <>
      <circle cx="50" cy="60" r="2.6" fill="#ffe066" />
      <circle cx="74" cy="60" r="2.6" fill="#ffe066" />
    </>}
    {mood === 'worried' && <g stroke="#123b48" strokeWidth="2.2" strokeLinecap="round">
      <path d="M43 50 l12 -4" />
      <path d="M69 46 l12 4" />
    </g>}
  </g>
}

/** Mouth for each mood. */
function Mouth({ mood }: { mood: PetMood }): ReactNode {
  if (mood === 'sleepy') return <ellipse cx="62" cy="70" rx="3" ry="2.4" fill="#123b48" opacity="0.7" />
  if (mood === 'panic') return <ellipse cx="62" cy="71" rx="6" ry="5" fill="#123b48" />
  if (mood === 'happy') {
    return <path d="M54 68 q8 10 16 0 q-8 4 -16 0" fill="#123b48" stroke="#123b48" strokeWidth="1.4" strokeLinejoin="round" />
  }
  return <path d="M54 69 q8 7 16 0" fill="none" stroke="#123b48" strokeWidth="2.6" strokeLinecap="round" />
}

/**
 * A small monochrome-enough fish for the sidebar row: gradient body, one eye,
 * and a tail, readable at 18–22 pixels.
 * @param props - requested square edge in pixels.
 * @returns the sidebar glyph.
 */
export function FishIcon({ size }: { size: number }): ReactNode {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/gu, '')
  const body = `fi-body-${uid}`
  return <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" className={style.icon}>
    <defs>
      <linearGradient id={body} x1="0" y1="0" x2="0.7" y2="1">
        <stop offset="0%" stopColor="#7df3dd" />
        <stop offset="100%" stopColor="#2b93c9" />
      </linearGradient>
    </defs>
    <path d="M24 16 C27.5 11.5 30.5 12.8 28.4 16 C30.5 19.2 27.5 20.5 24 16 Z" fill="#2b93c9" stroke="#123b48" strokeWidth="1.5" strokeLinejoin="round" />
    <ellipse cx="15" cy="16" rx="10.5" ry="9" fill={`url(#${body})`} stroke="#123b48" strokeWidth="1.7" />
    <circle cx="12.6" cy="14.4" r="2.1" fill="#123b48" />
    <circle cx="13.3" cy="13.7" r="0.7" fill="#ffffff" />
    <path d="M7.5 18.5 q2.4 2 4.8 0" fill="none" stroke="#123b48" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M15 7.4 Q19 4 21 8" fill="none" stroke="#123b48" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
}

/**
 * Neutral companion used when no character claims the active provider.
 * @param props - mood and requested size.
 * @returns the character.
 */
export function Jellyfish({ mood, size }: CharacterProps): ReactNode {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/gu, '')
  const bell = `jf-bell-${uid}`
  return <svg className={style.character} viewBox="0 0 128 128" width={size} height={size}
    role="img" aria-hidden="true" data-mood={mood}>
    <defs>
      <linearGradient id={bell} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#f5d0fe" />
        <stop offset="100%" stopColor="#a78bfa" />
      </linearGradient>
    </defs>
    <g className={style.float}>
      <path d="M30 62 C30 34 98 34 98 62 C98 70 30 70 30 62 Z"
        fill={`url(#${bell})`} stroke="#3b2d63" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M30 62 Q38 74 46 62 T62 62 T78 62 T94 62" fill="#c4b5fd" stroke="#3b2d63" strokeWidth="2.4" strokeLinejoin="round" />
      <g className={style.tentacles} stroke="#8b5cf6" strokeWidth="3" strokeLinecap="round" fill="none">
        <path d="M42 66 q-4 12 2 20 q6 8 2 16" />
        <path d="M62 68 q-5 12 1 22 q5 8 1 14" />
        <path d="M82 66 q4 12 -2 20 q-6 8 -2 16" />
      </g>
      {mood === 'sleepy'
        ? <g stroke="#3b2d63" strokeWidth="2.8" strokeLinecap="round" fill="none">
          <path d="M50 52 q5 5 10 0" />
          <path d="M68 52 q5 5 10 0" />
        </g>
        : <g>
          <circle cx="55" cy="52" r="4.6" fill="#3b2d63" />
          <circle cx="73" cy="52" r="4.6" fill="#3b2d63" />
          <circle cx="56.6" cy="50.4" r="1.4" fill="#ffffff" />
          <circle cx="74.6" cy="50.4" r="1.4" fill="#ffffff" />
        </g>}
      <ellipse cx="45" cy="60" rx="4.4" ry="2.6" fill="#fb7185" opacity="0.5" />
      <ellipse cx="83" cy="60" rx="4.4" ry="2.6" fill="#fb7185" opacity="0.5" />
      {mood === 'sleepy' && <text x="100" y="40" className={style.zzz} fontSize="15" fontWeight="700" fill="#a78bfa">z</text>}
    </g>
  </svg>
}
