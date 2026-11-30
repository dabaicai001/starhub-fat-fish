/**
 * Hand-drawn SVG companions. Every character is a plain React component so a
 * provider plugin can register its own artwork without touching the panel.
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
 * The chubby fish: a round body, a fan tail, a bubble holding the plan name.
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
