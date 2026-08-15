import { createContext, useContext } from 'react'

// Every Mantine portal-based component used in this package (Modal, Popover,
// Select/Combobox) reads this to know where to render its portaled content.
// `undefined` (the default — apps/admin's own live-preview usage never
// provides one) falls back to Mantine's normal document.body portaling.
// apps/widget's Shadow DOM mount provides an element living INSIDE the
// shadow root instead, so portaled dropdowns/modals stay within the
// isolated style boundary rather than escaping to the host page's body.
export const PortalTargetContext = createContext<HTMLElement | undefined>(undefined)

export function useWidgetPortalTarget(): HTMLElement | undefined {
  return useContext(PortalTargetContext)
}
