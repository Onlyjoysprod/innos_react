import { Container, Text, Title } from '@mantine/core'
import { useTranslation } from 'react-i18next'

// Public, unauthenticated route (see router.tsx — sibling of /login, outside
// RequireAuth) — linked from the widget's booking-consent checkbox
// (WidgetBookingModal.tsx), opened in a new tab. Placeholder content until
// the real policy text is provided.
export function PrivacyPolicyPage() {
  const { t } = useTranslation()

  return (
    <Container size="md" py="xl">
      <Title order={2} mb="md">
        {t('legal.privacyPolicy.title')}
      </Title>
      <Text c="dimmed">{t('legal.placeholderNotice')}</Text>
    </Container>
  )
}
