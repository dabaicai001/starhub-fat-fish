/**
 * Character registry: which avatar represents the active model provider.
 *
 * The default companion is the community whale girl (大肥鱼 / DeepSeek娘), used
 * for DeepSeek and OpenCode Go. Other plugins can register their own.
 *
 * @module @starhub/dsh-fat-fish/client/pets
 */

import type { ReactNode } from 'react'
import { Jellyfish } from './character.tsx'
import type { PetMood } from './character.tsx'
import avatarUrl from './assets/whale-girl-avatar.webp'

/** One provider family's companion. */
export interface PetCharacter {
  /** Stable id; also the default balance source this companion pairs with. */
  id: string
  /** Display name, used in accessible labels. */
  name: string
  /** Model provider ids this character claims, such as `opencode-go`. */
  providers: readonly string[]
  /** Accent color of the meter bars and the summary badge. */
  accent: string
  /** Softer accent used for glows. */
  accentSoft: string
  /** Raster avatar (data URL after bundling); preferred over `render`. */
  avatar?: string
  /** SVG fallback when no raster artwork exists. */
  render?: (props: { mood: PetMood; size: number }) => ReactNode
}

/** Root-scoped registry injected as `ctx.fatFishPets`. */
export class PetRegistry {
  private readonly pets = new Map<string, PetCharacter>()
  private readonly fallback: PetCharacter

  constructor(fallback: PetCharacter, builtins: readonly PetCharacter[]) {
    this.fallback = fallback
    for (const pet of builtins) this.pets.set(pet.id, pet)
  }

  /**
   * Add or replace one character.
   * @param pet - character to register.
   * @returns disposer restoring the previous character, if any.
   */
  register(pet: PetCharacter): () => void {
    const previous = this.pets.get(pet.id)
    this.pets.set(pet.id, pet)
    return () => {
      if (previous === undefined) this.pets.delete(pet.id)
      else this.pets.set(pet.id, previous)
    }
  }

  /** Registered characters, in registration order. */
  list(): PetCharacter[] {
    return [...this.pets.values()]
  }

  /**
   * Resolve the character for one model provider id.
   * @param provider - model provider, such as `opencode-go`.
   * @returns the claiming character, or the neutral fallback.
   */
  forProvider(provider: string | undefined): PetCharacter {
    if (provider !== undefined) {
      const match = this.list().find(pet => pet.providers.includes(provider))
      if (match !== undefined) return match
    }
    return this.fallback
  }
}

/** The community whale girl: DeepSeek's blue whale, personified. */
export const WHALE_GIRL_PET: PetCharacter = {
  id: 'whale-girl',
  name: '大肥鱼',
  providers: [
    'opencode-go', 'opencode',
    'deepseek', 'deepseek-account', 'deepseek-api',
    'minimax-cn', 'minimax', 'minimax-intl',
    'moonshot', 'moonshot-intl', 'kimi', 'kimi-coding',
    'openrouter',
  ],
  accent: '#3aa7e8',
  accentSoft: '#c6e6fb',
  avatar: avatarUrl,
}

/** Neutral companion for providers without artwork of their own. */
export const JELLYFISH_PET: PetCharacter = {
  id: 'fallback',
  name: 'Companion',
  providers: [],
  accent: '#a78bfa',
  accentSoft: '#f0d9ff',
  render: ({ mood, size }) => <Jellyfish mood={mood} size={size} />,
}

/** Process-wide registry handed to other client plugins through `ctx.fatFishPets`. */
export const petRegistry = new PetRegistry(JELLYFISH_PET, [WHALE_GIRL_PET])
