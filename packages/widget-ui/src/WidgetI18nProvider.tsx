import { DatesProvider } from '@mantine/dates'
import { createInstance } from 'i18next'
import { useMemo, type ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import 'dayjs/locale/ru'
import en from './locales/en.json'
import ru from './locales/ru.json'

interface WidgetI18nProviderProps {
  /** Widget.default_language из публичного конфига — обычное, ненаследуемое поле (без семантики живого фолбэка на профиль владельца, в отличие от Hotel/Unit.language). */
  language: string
  children: ReactNode
}

const RESOURCES = { ru: { translation: ru }, en: { translation: en } }

// Отдельный, изолированный экземпляр i18next для каждого отрендеренного виджета — намеренно
// НЕ общий singleton i18next хост-приложения (у apps/admin есть свой полноценный
// экземпляр; embed-бандл apps/widget не может предполагать, что на хост-странице вообще есть
// какой-либо i18next). Жёстко привязан к `language`, никогда не определяется браузером/navigator и никогда
// не переключается в рантайме изнутри самого виджета — владелец выбирает
// язык виджета один раз, в форме админки (см. WidgetFormModal.tsx).
//
// Намеренно НЕ вызывает `.use(initReactI18next)` на этом экземпляре.
// `<I18nextProvider i18n={instance}>` уже заставляет каждый `useTranslation()`
// внутри `children` разрешаться относительно ИМЕННО ЭТОГО экземпляра через React-контекст — для
// этой части плагин вообще не нужен. У `initReactI18next.init()` есть
// второй, гораздо менее очевидный эффект: он вызывает собственный внутренний
// `setI18n(instance)` react-i18next — глобальную переменную УРОВНЯ МОДУЛЯ (а не React-контекста),
// используемую как фолбэк для КАЖДОГО ДРУГОГО вызова `useTranslation()` во
// всём приложении, который не обёрнут в собственный провайдер — то есть для собственных
// страниц apps/admin. Регистрация плагина здесь незаметно перехватила бы этот глобальный
// фолбэк в момент первого же рендера этого компонента где угодно (подтверждено
// вживую: открытие формы редактирования любого виджета ломало переводы во всём приложении, на
// каждой другой странице, вплоть до жёсткой перезагрузки — потому что собственный корневой
// `app/i18n.ts` админки уже один раз вызвал точно такой же `setI18n()` при
// старте, а повторное срабатывание `useMemo` этого компонента перезаписывало его).
// Также задаёт локаль календаря (@mantine/dates DatesProvider) — это
// отдельный от i18next механизм (dayjs-локаль, а не react-i18next), иначе
// названия месяцев/дней недели в DatePicker остаются английскими независимо
// от языка виджета. apps/admin задаёт свой DatesProvider с фиксированной
// locale='ru' на уровне всего приложения (app/providers.tsx) — вложенный
// здесь просто переопределяет её для поддерева конкретного виджета, включая
// случай предпросмотра английского виджета внутри русской админки.
export function WidgetI18nProvider({ language, children }: WidgetI18nProviderProps) {
  const i18n = useMemo(() => {
    const instance = createInstance()
    void instance.init({
      resources: RESOURCES,
      lng: language,
      fallbackLng: 'ru',
      interpolation: { escapeValue: false },
    })
    return instance
  }, [language])

  return (
    <I18nextProvider i18n={i18n}>
      <DatesProvider settings={{ locale: language === 'en' ? 'en' : 'ru' }}>{children}</DatesProvider>
    </I18nextProvider>
  )
}
