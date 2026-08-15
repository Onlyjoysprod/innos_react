// Ключи и дефолты 1:1 с backend DEFAULT_WIDGET_THEME (widget/theme.py) — схема
// API не описывает форму `theme` (типизирована `unknown`), это единственный
// источник истины. Бэкенд отклоняет любые ключи вне этого набора.
//
// Два независимых раздела, каждый со своей зоной ответственности:
// - container: внешняя оболочка виджета — фон/рамка, плюс text_color (текст
//   юнита в карточках каталога И подписи полей формы поиска бронирования)
// - button: кнопка "Показать наличие" / "Посмотреть даты" (внешний вид общий,
//   текст настраивается только для booking — см. Widget.search_button_text)
//
// Всплывающие окна (календарь, попап гостей) сознательно НЕ читают тему —
// только скругление углов у полей-триггеров наследуется от container.

export interface WidgetContainerTheme {
  background_color: string
  border_color: string
  border_width: number
  border_radius: number
  /** Text color — catalog card content (name/hotel/description) and the booking search form's field labels ("Заезд-Выезд"/"Кол-во гостей"). */
  text_color: string
}

export interface WidgetButtonTheme {
  background_color: string
  background_hover_color: string
  text_color: string
  text_hover_color: string
  border_color: string
  border_hover_color: string
  border_width: number
  border_radius: number
}

export interface WidgetThemeConfig {
  container: WidgetContainerTheme
  button: WidgetButtonTheme
}

export const DEFAULT_WIDGET_THEME: WidgetThemeConfig = {
  container: {
    background_color: '#FFFFFF',
    border_color: '#E0E0E0',
    border_width: 1,
    border_radius: 8,
    text_color: '#1A1A1A',
  },
  button: {
    background_color: '#2F80ED',
    background_hover_color: '#1C6DD0',
    text_color: '#FFFFFF',
    text_hover_color: '#FFFFFF',
    border_color: '#2F80ED',
    border_hover_color: '#1C6DD0',
    border_width: 0,
    border_radius: 8,
  },
}

export const WIDGET_CONTAINER_COLOR_KEYS = [
  'background_color',
  'border_color',
  'text_color',
] as const satisfies readonly (keyof WidgetContainerTheme)[]

export const WIDGET_BUTTON_COLOR_KEYS = [
  'background_color',
  'background_hover_color',
  'text_color',
  'text_hover_color',
  'border_color',
  'border_hover_color',
] as const satisfies readonly (keyof WidgetButtonTheme)[]

export const WIDGET_HEX_COLOR_REGEX = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/

function mergeSection<T extends object>(defaults: T, overrides: unknown): T {
  const parsed = (overrides && typeof overrides === 'object' ? overrides : {}) as Partial<T>
  return { ...defaults, ...parsed }
}

export function mergeWidgetTheme(theme: unknown): WidgetThemeConfig {
  const raw = (theme && typeof theme === 'object' ? theme : {}) as {
    container?: unknown
    button?: unknown
  }
  return {
    container: mergeSection(DEFAULT_WIDGET_THEME.container, raw.container),
    button: mergeSection(DEFAULT_WIDGET_THEME.button, raw.button),
  }
}

function diffSection<T extends object>(current: T, defaults: T): Partial<T> {
  const override: Partial<T> = {}
  for (const key of Object.keys(defaults) as (keyof T)[]) {
    if (current[key] !== defaults[key]) {
      override[key] = current[key]
    }
  }
  return override
}

/**
 * Бэкенд делает {...DEFAULTS, ...theme[section]} по каждому разделу — значит
 * хранить/слать нужно только реально отличающиеся от дефолта ключи, иначе
 * "сброс" поля станет невозможен. Раздел целиком опускается, если ничего не
 * изменено.
 */
export function buildWidgetThemeOverride(theme: WidgetThemeConfig): {
  container?: Partial<WidgetContainerTheme>
  button?: Partial<WidgetButtonTheme>
} {
  const override: ReturnType<typeof buildWidgetThemeOverride> = {}
  const container = diffSection(theme.container, DEFAULT_WIDGET_THEME.container)
  const button = diffSection(theme.button, DEFAULT_WIDGET_THEME.button)
  if (Object.keys(container).length > 0) override.container = container
  if (Object.keys(button).length > 0) override.button = button
  return override
}
