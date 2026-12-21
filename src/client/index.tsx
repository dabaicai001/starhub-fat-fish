/**
 * Browser half: the sidebar balance widget and the Settings page that stores
 * the API keys on the Host side.
 *
 * @module @starhub/dsh-fat-fish/client
 */

import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-connection/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
import { NAMESPACE } from '../shared/protocol.ts'
import { SlotBoundary } from './boundary.tsx'
import { messages } from './locale.ts'
import { FatFishSettings, SidebarWidget } from './widget.tsx'
import type { FatFishConfig, WidgetProps } from './widget.tsx'
import { PetRegistry, petRegistry } from './pets.tsx'
import { FatFishStore } from './store.ts'

/** Sidebar entry id. */
export const ENTRY_ID = 'fat-fish'

declare module '@deepseek-ai/cordis' {
  interface Context {
    /**
     * Register a companion for another model provider.
     *
     * ```ts
     * ctx.fatFishPets.register({ id: 'acme', providers: ['acme'], avatar: url, ... })
     * ```
     */
    fatFishPets: PetRegistry
  }
}

/** Services required by every contribution of this plugin. */
export const inject = ['slots', 'locale', 'sessions', 'connection', 'configForms']

/**
 * Put the balance widget at the sidebar foot and the key form into Settings.
 * @param ctx - browser plugin context.
 */
export function apply(ctx: Context): void {
  const store = new FatFishStore(ctx)
  const form = ctx.configForms.get<FatFishConfig>(NAMESPACE)
  ctx.effect(() => () => { store.dispose() }, 'fat-fish: balance store')
  ctx.effect(() => store.watchForm(form), 'fat-fish: follow settings edits')
  ctx.provide('fatFishPets', petRegistry)

  const language = (): string => ctx.locale.getSnapshot().active

  const guardedWidget = (props: WidgetProps): JSX.Element =>
    <SlotBoundary label={messages(language()).panel}><SidebarWidget {...props} /></SlotBoundary>

  ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
    name: 'sidebar.footer.action',
    id: ENTRY_ID,
    order: 5,
    inject: () => ({ store, locale: ctx.locale, form }),
  }, guardedWidget as never))

  ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section',
    id: NAMESPACE,
    order: 34,
    label: () => messages(language()).panel,
  }, (() => <SlotBoundary label={messages(language()).panel}>
    <FatFishSettings form={form} locale={ctx.locale} store={store} />
  </SlotBoundary>) as never))
}
