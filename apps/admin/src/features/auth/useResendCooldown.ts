import { useEffect, useState } from 'react'

const STORAGE_PREFIX = 'innos:resendConfirmationCooldownUntil:'

// Mirrors the backend's RESEND_COOLDOWN_SECONDS (accounts/views.py,
// ResendConfirmationView) — the account-level cooldown response is an
// untyped 400 with the wait time only embedded in a translated sentence
// (no structured field), so instead of parsing that prose we track our own
// client-driven 60s window from the moment of each successful/attempted
// request. Persisted in localStorage so it survives a page reload.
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

  useEffect(() => {
    setSecondsRemaining(remainingSeconds(email))
  }, [email])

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
