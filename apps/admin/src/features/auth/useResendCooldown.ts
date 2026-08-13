import { useEffect, useState } from 'react'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'

const STORAGE_PREFIX = 'innos:resendConfirmationCooldownUntil:'

// Only used as a fallback after a *successful* resend — that 200 response
// (ResendConfirmationResponse) carries just `detail`, no retry_after, so
// there's nothing server-provided to start the cooldown from. Mirrors the
// backend's RESEND_COOLDOWN_SECONDS (accounts/views.py). The 400 (cooldown)
// and 429 (throttle) error paths now come with a real retry_after in the
// response body instead of guessing — see ResendConfirmationButton.
const DEFAULT_COOLDOWN_SECONDS = 60

function readUntil(email: string): number {
  const raw = localStorage.getItem(STORAGE_PREFIX + email)
  const value = raw ? Number(raw) : 0
  return Number.isFinite(value) ? value : 0
}

function remainingSeconds(email: string): number {
  return Math.max(0, Math.ceil((readUntil(email) - Date.now()) / 1000))
}

export function useResendCooldown(email: string) {
  const [secondsRemaining, setSecondsRemaining] = useState(() => remainingSeconds(email))

  useSyncEffect([email], () => setSecondsRemaining(remainingSeconds(email)))

  useEffect(() => {
    if (secondsRemaining <= 0) return
    const interval = setInterval(() => setSecondsRemaining(remainingSeconds(email)), 1000)
    return () => clearInterval(interval)
  }, [secondsRemaining, email])

  const start = (seconds: number = DEFAULT_COOLDOWN_SECONDS) => {
    localStorage.setItem(STORAGE_PREFIX + email, String(Date.now() + seconds * 1000))
    setSecondsRemaining(seconds)
  }

  return { secondsRemaining, start }
}
