import mantineCoreStyles from '@mantine/core/styles.css?inline'
import mantineDatesStyles from '@mantine/dates/styles.css?inline'
import { MantineProvider } from '@mantine/core'
import { PortalTargetContext } from '@innos/widget-ui'
import widgetUiStyles from '@innos/widget-ui/widget.css?inline'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { ButtonBookingModal } from './ButtonBookingModal'
import { EmbeddedWidget } from './EmbeddedWidget'

// Собраны один раз как строки (Vite-импорт `?inline`, см. vite-env.d.ts) — не
// попадают в `<head>` самого документа, а вставляются прямо в каждый shadow
// root. Статические стили Mantine определяют CSS custom properties через
// селектор `:root`, который внутри shadow root никогда не совпадёт с хостом
// (`:root` всегда означает настоящий корневой элемент документа, независимо
// от того, где физически лежит сам стиль). Замена на `:host, :root` сохраняет
// то же самое правило рабочим что внутри shadow-дерева, что вне его — без
// изменения поведения для обычного случая `:root`.
const SHADOW_CSS = [mantineCoreStyles, mantineDatesStyles, widgetUiStyles]
  .join('\n')
  .replace(/:root/g, ':host, :root')

// Один общий QueryClient на весь модуль — если один и тот же widget_key
// встроен на странице дважды (или собственный код владельца сайта
// перерисовывает сниппет), запросы за одинаковыми данными дедуплицируются
// вместо повторных обращений к серверу.
const queryClient = new QueryClient()

interface ShadowMount {
  /** Единственный узел ВНУТРИ shadow root, который передаётся Mantine в
   *  getRootElement — на него React DOM ставит атрибуты, на которые ссылаются
   *  селекторы Mantine (см. комментарий ниже). */
  rootWrapper: HTMLDivElement
  /** Цель для порталов (Popover/Select/Modal) — вложена внутрь rootWrapper,
   *  а не просто соседний узел, по той же причине, что и сам rootWrapper. */
  portalTarget: HTMLDivElement
  mountPoint: HTMLDivElement
}

/**
 * Общий бутстрап Shadow DOM для любого React-дерева, которое должно быть
 * полностью изолировано от стилей страницы-хоста — как для полноценного
 * встроенного виджета (mountInnosWidget), так и для модального окна
 * бронирования, открываемого по клику на кнопку владельца (см.
 * mountInnosBookingButton).
 */
function createShadowMount(container: HTMLElement): ShadowMount {
  const shadow = container.attachShadow({ mode: 'open' })

  const styleEl = document.createElement('style')
  styleEl.textContent = SHADOW_CSS
  shadow.appendChild(styleEl)

  // Один wrapper, содержащий И точку монтирования React, И цель для
  // порталов — передаётся в getRootElement ниже. Mantine пишет
  // `data-mantine-color-scheme="light"` именно на то, что вернёт
  // getRootElement(), а многие его же стили (например, фон выпадающего
  // списка Popover/Select) заданы через простой селектор-предок
  // `[data-mantine-color-scheme] .foo`. Такой селектор по атрибуту не
  // пересекает границу shadow DOM (в отличие от `:host`), поэтому атрибут
  // обязан висеть на узле ВНУТРИ этого shadow root — если повесить его на
  // сам `shadow.host` (в light DOM страницы-хоста), все такие правила молча
  // перестают совпадать, и содержимое рендерится без стилей.
  const rootWrapper = document.createElement('div')
  shadow.appendChild(rootWrapper)

  const portalTarget = document.createElement('div')
  rootWrapper.appendChild(portalTarget)

  const mountPoint = document.createElement('div')
  rootWrapper.appendChild(mountPoint)

  return { rootWrapper, portalTarget, mountPoint }
}

/**
 * Монтирует один экземпляр виджета в `container`, полностью изолированный
 * через Shadow DOM — это и есть гарантия изоляции стилей, ради которой всё
 * приложение существует: CSS страницы-хоста никогда не проникнет внутрь
 * shadow-дерева (кроме горстки всегда наследуемых свойств вроде
 * font-family/color — как и для любого другого элемента), а собственные
 * стили Mantine этого виджета никогда не просочатся наружу на страницу
 * хоста, поскольку они целиком живут в `<style>` внутри shadow root, а не в
 * настоящем `<head>` документа.
 */
export function mountInnosWidget(container: HTMLElement, widgetKey: string): void {
  const { rootWrapper, portalTarget, mountPoint } = createShadowMount(container)

  createRoot(mountPoint).render(
    <StrictMode>
      <MantineProvider getRootElement={() => rootWrapper} cssVariablesSelector=":host">
        <QueryClientProvider client={queryClient}>
          <PortalTargetContext.Provider value={portalTarget}>
            <EmbeddedWidget widgetKey={widgetKey} />
          </PortalTargetContext.Provider>
        </QueryClientProvider>
      </MantineProvider>
    </StrictMode>,
  )
}

/**
 * Открывает модальное окно бронирования конкретного юнита поверх страницы
 * владельца, не привязанное ни к какому виджету-контейнеру на странице —
 * вызывается по клику на элемент с `data-innos-book-unit` (см. embed.ts).
 * Хост-элемент создаётся на лету и добавляется в конец `<body>`; при закрытии
 * модального окна React-дерево размонтируется, а хост-элемент удаляется, чтобы
 * повторные клики не оставляли за собой висящие DOM-узлы.
 */
export function mountInnosBookingButton(buttonKey: string, unitId: number): void {
  const hostEl = document.createElement('div')
  document.body.appendChild(hostEl)

  const { rootWrapper, portalTarget, mountPoint } = createShadowMount(hostEl)
  const root: Root = createRoot(mountPoint)

  const handleClose = () => {
    root.unmount()
    hostEl.remove()
  }

  root.render(
    <StrictMode>
      <MantineProvider getRootElement={() => rootWrapper} cssVariablesSelector=":host">
        <QueryClientProvider client={queryClient}>
          <PortalTargetContext.Provider value={portalTarget}>
            <ButtonBookingModal widgetKey={buttonKey} unitId={unitId} onClose={handleClose} />
          </PortalTargetContext.Provider>
        </QueryClientProvider>
      </MantineProvider>
    </StrictMode>,
  )
}
