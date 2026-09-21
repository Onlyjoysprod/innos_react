import './apiConfig'
import { mountInnosBookingButton, mountInnosWidget } from './mount'

// Совпадает со сниппетом бэкенда (widget/views.py WidgetViewSet.embed_code)
// для booking/catalog:
//   <div data-innos-widget="{widget_key}" data-widget-type="{widget_type}"></div>
//   <script src=".../embed.js" data-widget-key="{widget_key}" async></script>
// И точка монтирования, и widget_key берутся из атрибута `data-innos-widget`
// самого div — `data-widget-key` на теге script в этом сниппете избыточен и
// намеренно здесь не читается.
function mountAllWidgets(): void {
  const containers = document.querySelectorAll<HTMLElement>('[data-innos-widget]')
  containers.forEach((container) => {
    const widgetKey = container.dataset.innosWidget
    if (!widgetKey) return
    mountInnosWidget(container, widgetKey)
  })
}

// Отдельный сниппет для виджетов типа `button` («кнопка на юнит») — только
// тег script, без контейнера, размещается один раз (обычно в <head>):
//   <script src=".../embed.js" data-innos-button-key="{widget_key}" async></script>
// Дальше владелец сайта сам расставляет по странице любые элементы с
// `data-innos-book-unit="<unit_id>"` — по клику на них открывается модальное
// окно бронирования конкретного юнита (см. mountInnosBookingButton). Клики
// обрабатываются через делегирование на document, а не отдельным листенером
// на каждый элемент — это работает и для кнопок, добавленных в DOM уже после
// загрузки страницы (например, конструктором сайта или CMS), без
// MutationObserver.
function getDefaultButtonKey(): string | undefined {
  const script = document.querySelector<HTMLScriptElement>('script[data-innos-button-key]')
  return script?.dataset.innosButtonKey
}

let bookingButtonClickHandlerInstalled = false

function installBookingButtonClickHandler(): void {
  if (bookingButtonClickHandlerInstalled) return
  bookingButtonClickHandlerInstalled = true

  document.addEventListener('click', (event) => {
    const target = event.target
    if (!(target instanceof Element)) return

    const button = target.closest<HTMLElement>('[data-innos-book-unit]')
    if (!button) return

    const unitId = Number(button.dataset.innosBookUnit)
    if (!Number.isFinite(unitId)) return

    // На самой кнопке можно явно указать `data-innos-button-key`, если на
    // странице встроено несколько разных ключей сайта — иначе берётся
    // единственный ключ страницы из тега script в <head>.
    const buttonKey = button.dataset.innosButtonKey || getDefaultButtonKey()
    if (!buttonKey) return

    mountInnosBookingButton(buttonKey, unitId)
  })
}

function init(): void {
  mountAllWidgets()
  if (getDefaultButtonKey() || document.querySelector('[data-innos-book-unit]')) {
    installBookingButtonClickHandler()
  }
}

// Тег <script>, загружающий этот файл, обычно `async` (как в обоих сниппетах
// бэкенда) — он может выполниться до или после разбора остальной разметки
// страницы-хоста (включая div `data-innos-widget` или сами кнопки), поэтому
// оба случая обрабатываются явно, а не в предположении, что DOMContentLoaded
// ещё не наступил.
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init)
} else {
  init()
}
