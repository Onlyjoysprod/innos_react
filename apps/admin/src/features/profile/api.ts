import { httpClient } from '@innos/api'
import { useMutation } from '@tanstack/react-query'

export interface ChangePasswordPayload {
  old_password: string
  new_password: string
  new_password_confirm: string
}

function changePassword(payload: ChangePasswordPayload): Promise<{ detail: string }> {
  return httpClient<{ detail: string }>('/api/v1/users/me/change-password/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function useChangePassword() {
  return useMutation({ mutationFn: changePassword })
}
