import { Button, Text } from '@mantine/core'
import { ApiError, useV1ResendConfirmationCreate } from '@innos/api'
import { notifications } from '../../shared/notifications/notify'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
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
      // The IP-level throttle (3/hr) sends a real Retry-After header (see
      // ApiError.retryAfterSeconds) — anything else falls back to the same
      // 60s window the per-account cooldown uses server-side.
      start(error instanceof ApiError ? error.retryAfterSeconds : undefined)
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
