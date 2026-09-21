import { DatesProvider } from '@mantine/dates'
import { createInstance } from 'i18next'
import { useMemo, type ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import 'dayjs/locale/ru'
import en from './locales/en.json'
import ru from './locales/ru.json'

interface WidgetI18nProviderProps {
  /** Widget.default_language from the public config — a plain, non-inherited field (no live fallback-to-owner-profile semantics, unlike Hotel/Unit.language). */
  language: string
  children: ReactNode
}

const RESOURCES = { ru: { translation: ru }, en: { translation: en } }

// A separate, isolated i18next instance per rendered widget — deliberately
// NOT the host app's ambient i18next singleton (apps/admin has its own full
// one; apps/widget's embed bundle can't assume the host page has any i18next
// at all). Forced to `language`, never browser/navigator-detected and never
// runtime-switchable from within the widget itself — the owner picks the
// widget's language once, in the admin form (see WidgetFormModal.tsx).
//
// Deliberately does NOT `.use(initReactI18next)` on this instance.
// `<I18nextProvider i18n={instance}>` already makes every `useTranslation()`
// inside `children` resolve against THIS instance via React context — that
// part doesn't need the plugin at all. `initReactI18next.init()` has a
// second, much less obvious effect: it calls react-i18next's own internal
// `setI18n(instance)`, a MODULE-LEVEL (not React-context-scoped) global
// used as the fallback for every OTHER `useTranslation()` call in the
// entire app that isn't wrapped in its own provider — i.e. apps/admin's own
// pages. Registering the plugin here would silently hijack that global
// fallback the instant this component ever rendered anywhere (confirmed
// live: opening any widget's edit form broke translations app-wide, on
// every other page, until a hard refresh — because admin's own root
// `app/i18n.ts` had already called the exact same `setI18n()` once at
// startup, and this component's `useMemo` re-firing overwrote it).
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
