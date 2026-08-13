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
      // Both the per-account cooldown (400) and the IP-level throttle (429)
      // now return a real retry_after in the body — falls back to the local
      // default only if neither is present.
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
