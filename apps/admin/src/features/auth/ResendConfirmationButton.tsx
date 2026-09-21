import { Button, Text } from '@mantine/core'
import { useV1ResendConfirmationCreate } from '@innos/api'
import { notifications } from '../../shared/notifications/notify'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage, extractRetryAfterSeconds } from '../../shared/api/error'
import { useResendCooldown } from './useResendCooldown'

interface ResendConfirmationButtonProps {
  email: string
}

export function ResendConfirmationButton({ email }: ResendConfirmationButtonProps) {
  const { t } = useTranslation()
  const { secondsRemaining, start } = useResendCooldown(email)
  const resendMutation = useV1ResendConfirmationCreate()

  const handleResend = async () => {
    try {
      await resendMutation.mutateAsync({ data: { email } })
      start()
      notifications.show({ color: 'green', message: t('auth.resendConfirmationSuccessMessage') })
    } catch (error) {
      // И per-account cooldown (400), и IP-level throttle (429) теперь
      // возвращают настоящий retry_after в теле ответа — откат к локальному
      // значению по умолчанию только если ни того, ни другого нет.
      start(extractRetryAfterSeconds(error))
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  if (secondsRemaining > 0) {
    return (
      <Text size="sm" c="dimmed" ta="center">
        {t('auth.resendConfirmationCooldown', { seconds: secondsRemaining })}
      </Text>
    )
  }

  return (
    <Button variant="subtle" size="sm" onClick={handleResend} loading={resendMutation.isPending}>
      {t('auth.resendConfirmationButton')}
    </Button>
  )
}
