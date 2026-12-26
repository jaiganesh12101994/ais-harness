/** Decorative icon of the sidebar entry. */
import { IconAgentsOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'

/**
 * Render the icon at the size the sidebar asks for.
 * @param props - the sidebar's icon share.
 * @returns the icon.
 */
export function AssistantsIcon({ size }: PropsRuntime<'sidebar.panellist'>) {
  return <IconAgentsOutlineRegular size={size} />
}
