/**
 * Browser half: the sidebar fish, the quota panel it opens, and the settings
 * page that stores the API key on the Host side.
 *
 * @module @starhub/dsh-fat-fish/client
 */

import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-connection/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
import { NAMESPACE } from '../shared/protocol.ts'
import { FishIcon } from './character.tsx'
import { messages } from './locale.ts'
import { FatFishPanel, FatFishSettings } from './panel.tsx'
import type { FatFishConfig } from './panel.tsx'
import { PetRegistry, petRegistry } from './pets.tsx'
import { FatFishStore } from './store.ts'

/** Main-panel key and sidebar entry id; they must match. */
export const PANEL_ID = 'fat-fish'

declare module '@deepseek-ai/cordis' {
  interface Context {
    /**
     * Register a companion for another model provider.
     *
     * ```ts
     * ctx.fatFishPets.register({ id: 'acme', providers: ['acme'], ... })
     * ```
     */
    fatFishPets: PetRegistry
  }
}

/** Services required by every contribution of this plugin. */
export const inject = ['slots', 'locale', 'sessions', 'connection', 'configForms']

/**
 * Contribute the sidebar entry, its main panel, and the Settings page.
 * @param ctx - browser plugin context.
 */
export function apply(ctx: Context): void {
  const store = new FatFishStore(ctx)
  const form = ctx.configForms.get<FatFishConfig>(NAMESPACE)
  ctx.effect(() => () => { store.dispose() }, 'fat-fish: panel store')
  ctx.provide('fatFishPets', petRegistry)

  const language = (): string => ctx.locale.getSnapshot().active

  ctx.slots.inject('main', () => ctx.slots.register({
    name: 'main',
    key: PANEL_ID,
    inject: () => ({ store, form, locale: ctx.locale }),
  }, FatFishPanel))

  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist',
    id: PANEL_ID,
    order: 30,
    label: () => messages(language()).panel,
  }, FishIcon))

  ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section',
    id: NAMESPACE,
    order: 34,
    label: () => messages(language()).panel,
  }, () => <FatFishSettings form={form} locale={ctx.locale} />))
}
