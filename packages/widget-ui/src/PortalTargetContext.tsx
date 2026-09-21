import { createContext, useContext } from 'react'

// Каждый компонент из этого пакета, использующий портал Mantine (Modal, Popover,
// Select/Combobox), читает это, чтобы знать, куда рендерить свой портальный контент.
// `undefined` (значение по умолчанию — собственное использование live-preview в apps/admin
// никогда его не задаёт) откатывается к обычному порталу Mantine в document.body.
// Shadow DOM mount в apps/widget вместо этого предоставляет элемент, живущий ВНУТРИ
// shadow root, поэтому портальные дропдауны/модалки остаются внутри
// изолированной границы стилей, а не сбегают в body хост-страницы.
export const PortalTargetContext = createContext<HTMLElement | undefined>(undefined)

export function useWidgetPortalTarget(): HTMLElement | undefined {
  return useContext(PortalTargetContext)
}
