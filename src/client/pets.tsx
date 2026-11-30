/**
 * Character registry.
 *
 * The panel asks the registry which companion renders for the active model
 * provider. Built-ins cover OpenCode Go and a neutral fallback; other client
 * plugins add their own through `ctx.fatFishPets.register(...)`.
 *
 * @module @starhub/dsh-fat-fish/client/pets
 */

import type { ReactNode } from 'react'
import { FatFish, Jellyfish } from './character.tsx'
import type { PetMood } from './character.tsx'

/** One provider family's companion. */
export interface PetCharacter {
  /** Stable id shared with the Host balance source. */
  id: string
  /** Display name, used in accessible labels. */
  name: string
  /** Model provider ids this character claims, such as `opencode-go`. */
  providers: readonly string[]
  /** Accent color of the panel glow and meter rings. */
  accent: string
  /** Second accent, used for gradients. */
  accentSoft: string
  /** Renders the artwork for one mood. */
  render: (props: { mood: PetMood; size: number }) => ReactNode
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

/** The chubby fish, claiming OpenCode Go. */
export const FAT_FISH_PET: PetCharacter = {
  id: 'opencode-go',
  name: 'OpenCode Go',
  providers: ['opencode-go', 'opencode'],
  accent: '#2fc4d4',
  accentSoft: '#7df3dd',
  render: ({ mood, size }) => <FatFish mood={mood} size={size} />,
}

/** Neutral companion for providers without artwork of their own. */
export const JELLYFISH_PET: PetCharacter = {
  id: 'fallback',
  name: 'Companion',
  providers: [],
  accent: '#a78bfa',
  accentSoft: '#f5d0fe',
  render: ({ mood, size }) => <Jellyfish mood={mood} size={size} />,
}

/** Process-wide registry handed to other client plugins through `ctx.fatFishPets`. */
export const petRegistry = new PetRegistry(JELLYFISH_PET, [FAT_FISH_PET])
