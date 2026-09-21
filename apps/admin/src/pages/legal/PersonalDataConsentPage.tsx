import { Container, Text, Title } from '@mantine/core'
import { useTranslation } from 'react-i18next'

// Публичный, неавторизованный маршрут (см. router.tsx — соседний с /login, вне
// RequireAuth) — на него ссылается чекбокс согласия на бронирование в виджете
// (WidgetBookingModal.tsx), открывается в новой вкладке. Заглушка вместо
// контента до предоставления настоящего текста согласия.
export function PersonalDataConsentPage() {
  const { t } = useTranslation()

  return (
    <Container size="md" py="xl">
      <Title order={2} mb="md">
        {t('legal.personalDataConsent.title')}
      </Title>
      <Text c="dimmed">{t('legal.placeholderNotice')}</Text>
    </Container>
  )
}
