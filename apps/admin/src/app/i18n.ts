import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { widgetUiLocaleEn, widgetUiLocaleRu } from '@innos/widget-ui'
import en from '../locales/en.json'
import ru from '../locales/ru.json'

export const SUPPORTED_LANGUAGES = ['ru', 'en'] as const
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number]

const STORAGE_KEY = 'innos-admin-language'

function getStoredLanguage(): SupportedLanguage {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored === 'ru' || stored === 'en') return stored
  return 'ru'
}

export function setLanguage(language: SupportedLanguage): void {
  localStorage.setItem(STORAGE_KEY, language)
  void i18n.changeLanguage(language)
}

// The live widget preview (rendered inside this app's own CRUD form) reuses
// @innos/widget-ui's components/copy as-is — `widgets.preview`/`widgets.
// booking`/part of `widgets.form.embed` live ONLY in that package now (single
// source of truth shared with the real apps/widget embed bundle) rather than
// being duplicated in this app's own locale JSON.
function mergeWidgetUiLocale<T extends typeof ru | typeof en>(
  base: T,
  widgetUi: typeof widgetUiLocaleRu | typeof widgetUiLocaleEn,
) {
  return {
    ...base,
    widgets: {
      ...base.widgets,
      form: { ...base.widgets.form, embed: { ...base.widgets.form.embed, ...widgetUi.widgets.form.embed } },
      preview: widgetUi.widgets.preview,
      booking: widgetUi.widgets.booking,
    },
  }
}

void i18n.use(initReactI18next).init({
  resources: {
    ru: { translation: mergeWidgetUiLocale(ru, widgetUiLocaleRu) },
    en: { translation: mergeWidgetUiLocale(en, widgetUiLocaleEn) },
  },
  lng: getStoredLanguage(),
  fallbackLng: 'ru',
  interpolation: {
    escapeValue: false,
  },
})

export default i18n
