import {
  useV1StaffCreate,
  useV1StaffDestroy,
  useV1StaffList,
  useV1StaffPartialUpdate,
  useV1StaffSetHotelAccessCreate,
  useV1StaffSetUnitAccessCreate,
} from '@innos/api'
import { useQueryClient } from '@tanstack/react-query'

export const staffQueryKey = ['/api/v1/staff/']

export { useV1StaffList as useStaffList }

function useInvalidateStaff() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: staffQueryKey })
}

export function useCreateStaff() {
  const invalidate = useInvalidateStaff()
  return useV1StaffCreate({ mutation: { onSuccess: invalidate } })
}

export function useUpdateStaff() {
  const invalidate = useInvalidateStaff()
  return useV1StaffPartialUpdate({ mutation: { onSuccess: invalidate } })
}

export function useDeleteStaff() {
  const invalidate = useInvalidateStaff()
  return useV1StaffDestroy({ mutation: { onSuccess: invalidate } })
}

export function useSetStaffHotelAccess() {
  const invalidate = useInvalidateStaff()
  return useV1StaffSetHotelAccessCreate({ mutation: { onSuccess: invalidate } })
}

export function useSetStaffUnitAccess() {
  const invalidate = useInvalidateStaff()
  return useV1StaffSetUnitAccessCreate({ mutation: { onSuccess: invalidate } })
}
