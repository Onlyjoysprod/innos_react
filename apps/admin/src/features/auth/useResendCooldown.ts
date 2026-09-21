import { useEffect, useState } from 'react'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'

const STORAGE_PREFIX = 'innos:resendConfirmationCooldownUntil:'

// Используется только как fallback после *успешного* resend — этот ответ 200
// (ResendConfirmationResponse) несёт только `detail`, без retry_after, поэтому
// нет ничего от сервера, от чего можно было бы отталкивать cooldown. Отражает
// backend'ный RESEND_COOLDOWN_SECONDS (accounts/views.py). Пути ошибок 400
// (cooldown) и 429 (throttle) теперь приходят с настоящим retry_after в теле
// ответа вместо угадывания — см. ResendConfirmationButton.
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
