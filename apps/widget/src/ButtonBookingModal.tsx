import { useWidgetConfigRetrieve, ApiError } from '@innos/api'
import { WidgetBookingModal, WidgetI18nProvider } from '@innos/widget-ui'
import { useEffect } from 'react'

interface ButtonBookingModalProps {
  widgetKey: string
  unitId: number
  onClose: () => void
}

// Тонкая обёртка вокруг уже полностью самодостаточного WidgetBookingModal —
// ему нужны только widgetKey/unitId, он сам загружает конфиг/доступность/цены
// (см. WidgetBookingModal.tsx). Единственное, чего ему не хватает как
// самостоятельному компоненту — это язык интерфейса, который в обычном
// встраивании виджета задаёт EmbeddedWidget через WidgetI18nProvider. Здесь
// делаем то же самое: пока конфиг не загружен, используем 'ru' по умолчанию
// (запрос дедуплицируется React Query с таким же запросом внутри самого
// WidgetBookingModal — лишнего похода в сеть нет).
export function ButtonBookingModal({ widgetKey, unitId, onClose }: ButtonBookingModalProps) {
  const configQuery = useWidgetConfigRetrieve(widgetKey)

  // Домен не разрешён (403) или ключ не найден/неактивен (404) — молча
  // закрываемся, ничего не показывая поверх страницы владельца. Сама кнопка
  // на странице при этом остаётся как есть — это её код, не наш. Закрытие —
  // побочный эффект (unmount родителя), поэтому не может произойти прямо во
  // время рендера.
  const denied =
    configQuery.isError &&
    configQuery.error instanceof ApiError &&
    [403, 404].includes(configQuery.error.status)

  useEffect(() => {
    if (denied) onClose()
  }, [denied, onClose])

  if (denied) return null

  const language = configQuery.data?.default_language || 'ru'

  return (
    <WidgetI18nProvider language={language}>
      <WidgetBookingModal widgetKey={widgetKey} unitId={unitId} opened onClose={onClose} />
    </WidgetI18nProvider>
  )
}
