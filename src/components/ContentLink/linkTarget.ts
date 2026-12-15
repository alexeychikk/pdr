import { createContext, useContext } from 'react';

/**
 * True on screens a learner must not be taken away from (focus mode, review sessions): content
 * links there open in a new tab. Provided by `AppLayout` from the route handles.
 */
export const NewTabLinksContext = createContext(false);

export function useNewTabLinks(): boolean {
  return useContext(NewTabLinksContext);
}

export const NEW_TAB_PROPS = { target: '_blank', rel: 'noopener noreferrer' } as const;

/** Link attributes for the current screen: a new tab on screens that must not be left. */
export function useContentLinkProps(): Partial<typeof NEW_TAB_PROPS> {
  return useNewTabLinks() ? NEW_TAB_PROPS : {};
}
