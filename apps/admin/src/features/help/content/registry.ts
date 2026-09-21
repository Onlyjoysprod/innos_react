export interface HelpSectionMeta {
  id: string
  order: number
}

export interface HelpArticleMeta {
  slug: string
  sectionId: string
  order: number
  tags: {
    ru: string[]
    en: string[]
  }
}

// Плоский порядок чтения по всем разделам — управляет футером prev/next на
// страницах статей, поэтому он остаётся корректным автоматически при добавлении статей.
export function getOrderedArticles(): HelpArticleMeta[] {
  const sectionOrder = new Map(HELP_SECTIONS.map((section) => [section.id, section.order]))
  return [...HELP_ARTICLES].sort((a, b) => {
    const sectionDiff = (sectionOrder.get(a.sectionId) ?? 0) - (sectionOrder.get(b.sectionId) ?? 0)
    return sectionDiff !== 0 ? sectionDiff : a.order - b.order
  })
}

export const HELP_SECTIONS: HelpSectionMeta[] = [
  { id: 'gettingStarted', order: 0 },
  { id: 'hotelsUnits', order: 1 },
  { id: 'ratePlans', order: 2 },
  { id: 'bookings', order: 3 },
  { id: 'guests', order: 4 },
  { id: 'widget', order: 5 },
  { id: 'payments', order: 6 },
  { id: 'staff', order: 7 },
  { id: 'emailTemplates', order: 8 },
  { id: 'profileSettings', order: 9 },
]

export const HELP_ARTICLES: HelpArticleMeta[] = [
  {
    slug: 'getting-started',
    sectionId: 'gettingStarted',
    order: 0,
    tags: {
      ru: ['регистрация', 'первый вход', 'выбор тарифа', 'начало работы', 'как начать', 'подтверждение почты'],
      en: ['registration', 'first login', 'choosing a tariff', 'getting started', 'how to start', 'email confirmation'],
    },
  },
  {
    slug: 'hotels-units',
    sectionId: 'hotelsUnits',
    order: 0,
    tags: {
      ru: ['отель', 'юнит', 'номер', 'категория номеров', 'создать отель', 'добавить номер', 'фото номера', 'вместимость'],
      en: ['hotel', 'unit', 'room', 'room category', 'create hotel', 'add room', 'room photos', 'capacity'],
    },
  },
  {
    slug: 'rate-plans',
    sectionId: 'ratePlans',
    order: 0,
    tags: {
      ru: ['тариф', 'цена', 'стоимость номера', 'цена за ночь', 'прайс', 'шахматка цен', 'ограничения тарифа', 'минимум ночей', 'календарь цен'],
      en: ['rate plan', 'price', 'room rate', 'nightly price', 'price calendar', 'rate plan restrictions', 'minimum nights'],
    },
  },
  {
    slug: 'bookings',
    sectionId: 'bookings',
    order: 0,
    tags: {
      ru: ['бронь', 'бронирование', 'шахматка', 'заселение', 'выселение', 'статус брони', 'создать бронь', 'перенос брони'],
      en: ['booking', 'reservation', 'chessboard', 'check-in', 'check-out', 'booking status', 'create booking', 'move booking'],
    },
  },
  {
    slug: 'guests',
    sectionId: 'guests',
    order: 0,
    tags: {
      ru: ['гость', 'контактный гость', 'данные гостя', 'паспорт', 'справочник гостей'],
      en: ['guest', 'contact guest', 'guest data', 'passport', 'guest directory'],
    },
  },
  {
    slug: 'widget',
    sectionId: 'widget',
    order: 0,
    tags: {
      ru: [
        'виджет',
        'встроить на сайт',
        'онлайн-бронирование',
        'embed',
        'бронирование с сайта',
        'код для сайта',
        'кнопка на юнит',
        'кнопка бронирования',
        'data-innos-book-unit',
      ],
      en: [
        'widget',
        'embed on site',
        'online booking',
        'embed code',
        'website booking',
        'booking button',
        'data-innos-book-unit',
      ],
    },
  },
  {
    slug: 'payments',
    sectionId: 'payments',
    order: 0,
    tags: {
      ru: ['оплата', 'платёж', 'сервисный сбор', 'баланс', 'возврат', 'депозит', 'история платежей'],
      en: ['payment', 'service fee', 'balance', 'refund', 'deposit', 'payment history'],
    },
  },
  {
    slug: 'staff',
    sectionId: 'staff',
    order: 0,
    tags: {
      ru: ['сотрудник', 'персонал', 'доступ', 'роли', 'менеджер', 'ограничение доступа'],
      en: ['staff', 'employee', 'access', 'roles', 'manager', 'access restriction'],
    },
  },
  {
    slug: 'email-templates',
    sectionId: 'emailTemplates',
    order: 0,
    tags: {
      ru: ['email', 'письмо гостю', 'шаблон письма', 'уведомление гостя'],
      en: ['email', 'guest email', 'email template', 'guest notification'],
    },
  },
  {
    slug: 'profile-settings',
    sectionId: 'profileSettings',
    order: 0,
    tags: {
      ru: ['профиль', 'настройки аккаунта', 'часовой пояс', 'валюта', 'юридические данные', 'смена пароля'],
      en: ['profile', 'account settings', 'timezone', 'currency', 'legal details', 'change password'],
    },
  },
]
