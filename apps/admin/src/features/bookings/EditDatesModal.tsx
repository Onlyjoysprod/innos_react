import { Button, Group, Loader, Modal, NumberInput, Select, Stack, Text } from '@mantine/core'
import { DatePickerInput } from '@mantine/dates'
import { notifications } from '../../shared/notifications/notify'
import {
  getV1RatePlansCalendarRetrieveQueryOptions,
  useV1BookingsOccupancyRetrieve,
  useV1BookingsPricePreviewRetrieve,
  useV1RatePlansList,
  type V1RatePlansCalendarRetrieve200,
} from '@innos/api'
import { useQueries } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { extractErrorMessage } from '../../shared/api/error'
import { currencySymbol, formatMoney } from '../../shared/utils/currency'
import { addDays, toIsoDate } from '../../shared/utils/date'
import { useSyncEffect } from '../../shared/utils/useSyncEffect'
import { useResizeBooking } from './api'

const RESIZE_HORIZON_DAYS = 365
// Sentinel-значение Select для "Без тарифа" — Select из Mantine трактует
// значение `null` как "ничего не выбрано", а не как активно выбранный
// вариант, поэтому выбору "без тарифа" нужна собственная непустая строка,
// чтобы вести себя как обычный выбираемый пункт (подсветка, сравнение и
// т.д.), а не как пустое состояние.
const NO_TARIFF_OPTION = '__none__'

interface EditDatesModalProps {
  opened: boolean
  onClose: () => void
  bookingId: number
  unitId: number
  checkIn: string
  checkOut: string
  /** Пресет от жеста drag-resize на шахматке — имеет приоритет над [checkIn, checkOut], пока задан. */
  initialRangeOverride?: [string, string] | null
  /** Пресет от top-drag на шахматке (перемещение в другой юнит) — имеет приоритет над `unitId`, пока задан. */
  initialUnitOverride?: { unitId: number; unitName: string } | null
  currentTotalPrice: string
  currency: string
  /** ТЕКУЩИЙ тариф брони — null, если у неё его (пока) нет. В любом случае
   * селектор ниже всегда предлагает все тарифы, покрывающие целевой
   * юнит/даты, плюс "Без тарифа", так что безтарифная бронь может подобрать
   * себе тариф при перемещении так же легко, как тарифная может потерять
   * или сменить свой. */
  ratePlanId: number | null
}

function rangeFullyPriced(
  calendar: V1RatePlansCalendarRetrieve200 | undefined,
  unitId: number,
  rangeStart: string,
  rangeEnd: string,
): boolean {
  const unitCalendar = calendar?.[String(unitId)]
  if (!unitCalendar) return false
  for (let d = rangeStart; d < rangeEnd; d = addDays(d, 1)) {
    const day = unitCalendar[d]
    if (!day || day.price == null || day.sales_closed) return false
  }
  return true
}

export function EditDatesModal({
  opened,
  onClose,
  bookingId,
  unitId,
  checkIn,
  checkOut,
  initialRangeOverride,
  initialUnitOverride,
  currentTotalPrice,
  currency,
  ratePlanId,
}: EditDatesModalProps) {
  const { t } = useTranslation()
  // Ленивый инициализатор (а не просто [checkIn, checkOut]), чтобы свежий
  // mount уже отражал предустановленный override с самого начала — эта
  // модалка теперь иногда монтируется свежей с уже заданным override
  // (ChessboardMoveConfirmModal, после drag на шахматке), где собственное
  // правило useSyncEffect "доверяй начальному состоянию, не срабатывай при
  // mount" иначе молча его проигнорировало бы: его зависимости делают
  // снимок самого себя на этом же первом рендере, поэтому он никогда не
  // видит "изменения" для синхронизации.
  const [range, setRange] = useState<[string | null, string | null]>(() => initialRangeOverride ?? [checkIn, checkOut])
  // Хранит ТОЛЬКО явный ручной override — предлагаемое значение по
  // умолчанию (текущая цена для "без тарифа", загруженное превью после
  // появления числа от тарифа) — это обычное производное значение ниже
  // (suggestedPrice), пересчитываемое заново на каждом рендере из живых
  // props/данных запроса. Намеренно НЕ синхронизируется в state через
  // эффект: эффект, завязанный на "изменилось ли значение предложения", —
  // это именно то, что здесь раньше молча устаревало — например,
  // isTariffless читается как `true` и до того, как проверка покрытия
  // разрешилась, И после того, как она устаканилась на "подтверждено, что
  // ни один тариф это не покрывает", поэтому эффект, реагирующий только на
  // изменение, мог не увидеть разницы, на которую нужно реагировать, и
  // никогда не сработать заново; производное значение не может так
  // устареть, поскольку оно безусловно пересчитывается на каждом рендере.
  const [customPrice, setCustomPrice] = useState<number | ''>('')
  // Как только админ сам вводит значение в поле цены (или нажимает "прежняя
  // цена"), производное предложение выше перестаёт определять, что
  // показывается/сохраняется — та же конвенция "явное значение всегда
  // побеждает", что и в собственной обработке total_price на backend.
  const [priceTouched, setPriceTouched] = useState(false)
  // undefined — явного выбора ещё нет, используется автовычисленное
  // значение по умолчанию (текущий тариф, если он всё ещё совместим с
  // целевым юнитом/датами, иначе первый другой совместимый, иначе "без
  // тарифа"). null сам по себе — валидный явный выбор ("без тарифа" выбран
  // намеренно) — держится отдельно от undefined, чтобы effectiveRatePlanId
  // ниже мог отличить "никогда не трогали" от "выбрали отсутствие".
  const [ratePlanOverride, setRatePlanOverride] = useState<number | null | undefined>(undefined)
  const mutation = useResizeBooking(bookingId)

  // Ожидающее перемещение юнита (top-drag на шахматке) проверяет доступность
  // относительно ЦЕЛЕВОГО юнита, а не текущего юнита брони — это тот юнит, в
  // котором эти даты реально окажутся при сохранении.
  const effectiveUnitId = initialUnitOverride?.unitId ?? unitId

  const todayIso = useMemo(() => toIsoDate(new Date()), [])
  // Resize также может переместить даты брони в прошлое (задним числом
  // оформленная ручная запись) — нужно смотреть и назад от "сегодня", иначе
  // прошедшие даты по умолчанию считались бы "свободными" просто потому что
  // они никогда не загружались.
  const { data: occupancy } = useV1BookingsOccupancyRetrieve(
    {
      unit_ids: String(effectiveUnitId),
      start_date: addDays(todayIso, -RESIZE_HORIZON_DAYS),
      end_date: addDays(todayIso, RESIZE_HORIZON_DAYS),
    },
    { query: { enabled: opened } },
  )
  // Собственные даты тоже показываются как занятые (эта бронь всё ещё их
  // держит) — исключаются по booking_id, чтобы resize внутри/вокруг текущего
  // диапазона не блокировался самой бронью. Неактуально (нечего исключать),
  // как только меняется сам юнит, поскольку эта бронь никогда не занимала
  // там дни.
  const occupiedDates = useMemo(() => {
    const dates = new Set<string>()
    for (const [date, info] of Object.entries(occupancy?.[String(effectiveUnitId)] ?? {})) {
      if (info != null && info.booking_id !== bookingId) dates.add(date)
    }
    return dates
  }, [occupancy, effectiveUnitId, bookingId])
  // get_occupancy_by_unit намеренно НЕ добавляет лишний день для
  // requested_early_checkin (в отличие от late_checkout, который добавляет
  // check_out) — конфликт приходится на собственный день check_in соседа,
  // который в любом случае уже занят как его первая ночь. Этого достаточно,
  // чтобы заблокировать его как обычное НАЧАЛО, но роль КОНЦА/checkout ниже
  // проверяет только ночи строго *до* этой даты, никогда саму конечную дату
  // — поэтому она иначе пропустила бы именно этот конфликт
  // (is_available_for_dates отклоняет checkout, попадающий на check_in
  // соседа, когда там одобрен ранний заезд).
  const earlyCheckinArrivalDates = useMemo(() => {
    const dates = new Set<string>()
    for (const [date, info] of Object.entries(occupancy?.[String(effectiveUnitId)] ?? {})) {
      if (info != null && info.booking_id !== bookingId && info.check_in === date && info.requested_early_checkin) {
        dates.add(date)
      }
    }
    return dates
  }, [occupancy, effectiveUnitId, bookingId])

  useSyncEffect([opened, checkIn, checkOut, initialRangeOverride], () => {
    if (opened) {
      setRange(initialRangeOverride ?? [checkIn, checkOut])
      setCustomPrice('')
      setPriceTouched(false)
      setRatePlanOverride(undefined)
    }
  })

  // Checkout не потребляет ночь, поэтому дату, заблокированную собственным
  // check-in соседней брони, всё ещё можно выбрать как КОНЕЦ этого
  // диапазона, пока ни одна ночь строго между выбранным началом и ей самой
  // не заблокирована, и сама конечная дата не является днём заезда соседа с
  // ранним check-in.
  const [rangeStart, rangeEnd] = range
  const isSelectingEnd = rangeStart != null && rangeEnd == null
  const excludeDate = (date: string) => {
    if (!isSelectingEnd) return occupiedDates.has(date)
    if (date <= rangeStart) return true
    if (earlyCheckinArrivalDates.has(date)) return true
    for (let d = rangeStart; d < date; d = addDays(d, 1)) {
      if (occupiedDates.has(d)) return true
    }
    return false
  }

  // Совместимость с тарифом теперь проверяется безусловно — безтарифная
  // бронь может подобрать себе тариф при перемещении точно так же, как
  // тарифная может сменить или сбросить свой, поэтому отдельной ветки
  // "заморачиваться только если он уже был" больше нет (см. заметку об
  // унификации у ratePlanId выше).
  const { data: ratePlansData } = useV1RatePlansList({ page: 1 }, { query: { enabled: opened } })
  // Покрыть это может только АКТИВНЫЙ тарифный план, привязанный к
  // ЦЕЛЕВОМУ юниту. is_active важен здесь именно потому, что поле rate_plan
  // на backend (и у BookingSerializer, и у action price_preview) принимает
  // только активные тарифы — бронь всё ещё может ссылаться на неактивный,
  // если он был деактивирован после её создания, но эту ссылку больше нельзя
  // ни переизбрать, ни предпросмотреть, поэтому он полностью исключается из
  // кандидатов, а не предлагается как вариант, который затем не сохранится.
  const candidateRatePlans = useMemo(
    () => (ratePlansData?.results ?? []).filter((rp) => rp.is_active && rp.unit_ids.includes(effectiveUnitId)),
    [ratePlansData, effectiveUnitId],
  )
  const calendarQueries = useQueries({
    queries: candidateRatePlans.map((rp) =>
      getV1RatePlansCalendarRetrieveQueryOptions(
        rp.id,
        { unit_ids: String(effectiveUnitId), start_date: rangeStart ?? '', end_date: rangeEnd ?? '' },
        { query: { enabled: opened && Boolean(rangeStart) && Boolean(rangeEnd) } },
      ),
    ),
  })
  const compatibleRatePlans = rangeStart && rangeEnd
    ? candidateRatePlans.filter((_, index) => {
        const query = calendarQueries[index]
        return query?.isSuccess && rangeFullyPriced(query.data, effectiveUnitId, rangeStart, rangeEnd)
      })
    : []
  const isCheckingCoverage =
    Boolean(rangeStart) && Boolean(rangeEnd) && (ratePlansData === undefined || calendarQueries.some((q) => q.isLoading))

  // Выбор по умолчанию: текущий тариф брони, если он всё ещё совместим с
  // целевым юнитом/датами; иначе первый другой совместимый — но ТОЛЬКО
  // когда у брони изначально уже был какой-то тариф. Бронь, начавшаяся
  // безтарифной, остаётся по умолчанию на "без тарифа", даже если у цели
  // случайно есть совместимые варианты — подбор тарифа это то, на что админ
  // явно соглашается через селектор, а не то, что происходит с бронью
  // просто потому что перемещение попало куда-то продаваемое. Явный выбор
  // (ratePlanOverride, включая явное "без тарифа" — это `null`, отдельно от
  // `undefined`/"никогда не трогали") соблюдается, пока остаётся валидным, и
  // молча откатывается к этому же значению по умолчанию в момент, когда
  // редактирование диапазона/юнита делает его невалидным, вместо отправки
  // теперь уже невалидного id тарифного плана.
  const overrideIsValid =
    ratePlanOverride !== undefined && (ratePlanOverride === null || compatibleRatePlans.some((rp) => rp.id === ratePlanOverride))
  const defaultRatePlanId =
    ratePlanId == null
      ? null
      : compatibleRatePlans.some((rp) => rp.id === ratePlanId)
        ? ratePlanId
        : (compatibleRatePlans[0]?.id ?? null)
  const effectiveRatePlanId = overrideIsValid ? ratePlanOverride : defaultRatePlanId
  const isTariffless = effectiveRatePlanId == null

  // Превью того, сколько будет стоить эта бронь при effectiveRatePlanId для
  // целевого юнита/дат — позволяет полю цены показывать реальное число
  // вместо того, чтобы оставаться пустым до сохранения, и перезагружается
  // (через ключ запроса) каждый раз, когда админ переключает тарифы в
  // селекторе выше, так что сравнение кандидатов не требует реального
  // сохранения каждого из них, чтобы увидеть его цену.
  const previewEnabled =
    opened && !isCheckingCoverage && !isTariffless && Boolean(rangeStart) && Boolean(rangeEnd)
  const { data: pricePreview } = useV1BookingsPricePreviewRetrieve(
    bookingId,
    { rate_plan_id: effectiveRatePlanId ?? 0, unit_id: effectiveUnitId, check_in: rangeStart ?? '', check_out: rangeEnd ?? '' },
    { query: { enabled: previewEnabled } },
  )

  // Предлагаемое значение по умолчанию для того, во что сейчас разрешается
  // выбор — обычное производное значение (не синхронизируется в state), так
  // что оно никогда не может устареть: пересчитывается заново на каждом
  // рендере прямо из живых props/данных запроса, без вопроса про
  // dependency-array/"действительно ли эффект перезапустился", в котором
  // можно ошибиться. Это заменило более раннюю версию с useSyncEffect,
  // у которой была именно эта ошибка: isTariffless читается как `true` и до
  // того, как проверка покрытия разрешилась, И после того, как она
  // устаканилась на "подтверждено, что ни один тариф это не покрывает" —
  // всякий раз когда реальный ответ совпадал с начальной догадкой,
  // dependency-array видимо не менялся, поэтому эффект молча никогда не
  // перезапускался, и поле оставалось показывать устаревшее/пустое значение
  // (та самая баг-репорт "цена не всегда подставляется"). '' — пока
  // покрытие ещё определяется (не мелькать догадкой раньше реального
  // ответа), предыдущий итог для "без тарифа" (нечего пересчитывать), либо
  // загруженное превью, как только число от тарифа реально пришло (всё ещё
  // '' на короткое окно между разрешением тарифа и завершением его превью).
  const suggestedPrice: number | '' = isCheckingCoverage
    ? ''
    : isTariffless
      ? Number(currentTotalPrice)
      : pricePreview
        ? Number(pricePreview.total_price)
        : ''
  // Что реально показывается/отправляется — собственное введённое значение
  // админа, как только он тронул поле (или нажал "прежняя цена"), иначе
  // живое предложение.
  const displayedPrice = priceTouched ? customPrice : suggestedPrice

  const handleSubmit = async () => {
    if (!range[0] || !range[1]) return
    try {
      await mutation.mutateAsync({
        check_in: range[0],
        check_out: range[1],
        ...(initialUnitOverride ? { unit: initialUnitOverride.unitId } : {}),
        rate_plan: effectiveRatePlanId,
        ...(displayedPrice !== '' ? { total_price: String(displayedPrice) } : {}),
      })
      notifications.show({
        color: 'green',
        message: t(initialUnitOverride ? 'bookings.moveSuccessMessage' : 'bookings.resizeSuccessMessage'),
      })
      onClose()
    } catch (error) {
      notifications.show({ color: 'red', message: extractErrorMessage(error) })
    }
  }

  const ratePlanSelectOptions = [
    { value: NO_TARIFF_OPTION, label: t('bookings.ratePlanNoneOption') },
    ...compatibleRatePlans.map((rp) => ({ value: String(rp.id), label: rp.name })),
  ]

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t(initialUnitOverride ? 'bookings.moveBookingTitle' : 'bookings.editDatesTitle')}
    >
      <Stack gap="sm">
        {initialUnitOverride && (
          <Text size="sm" c="blue">
            {t('bookings.newUnitLabel', { name: initialUnitOverride.unitName })}
          </Text>
        )}
        <DatePickerInput
          type="range"
          valueFormat="DD.MM.YYYY"
          label={`${t('bookings.form.checkInLabel')} — ${t('bookings.form.checkOutLabel')}`}
          description={t('bookings.editDatesOccupancyHint')}
          value={range}
          onChange={setRange}
          excludeDate={excludeDate}
          // Без этого всплывающий календарь открывается на месяце
          // "сегодня" независимо от `value` — безобидно при редактировании
          // брони в текущем месяце, но после того как drag на шахматке
          // задаёт предустановленный диапазон в ДРУГОМ месяце
          // (initialRangeOverride), текстовое поле показывает правильные
          // даты, а сам календарь всё равно открылся бы на неправильном
          // месяце, так что даже не подсветил бы выбранный диапазон.
          defaultDate={range[0] ?? undefined}
        />

        {isCheckingCoverage ? (
          <Group gap="xs">
            <Loader size="xs" />
            <Text size="sm" c="dimmed">
              {t('bookings.ratePlanSelectLabel')}…
            </Text>
          </Group>
        ) : (
          <Select
            label={t('bookings.ratePlanSelectLabel')}
            data={ratePlanSelectOptions}
            value={effectiveRatePlanId != null ? String(effectiveRatePlanId) : NO_TARIFF_OPTION}
            onChange={(value) => {
              // Явное переключение тарифа всегда должно показывать
              // собственную цену этого тарифа — перекрывает ранее введённую
              // произвольную цену так же, как это сделал бы выбор другого
              // тарифа с нуля, поэтому сравнение кандидатов остаётся
              // осмысленным.
              setPriceTouched(false)
              setRatePlanOverride(value === NO_TARIFF_OPTION || !value ? null : Number(value))
            }}
            allowDeselect={false}
          />
        )}

        <Stack gap={4}>
          <Text size="sm" fw={500}>
            {t('bookings.customPriceLabel')}
          </Text>
          <Text size="xs" c="dimmed">
            {isTariffless
              ? t('bookings.customPriceHintNoTariff', { current: formatMoney(currentTotalPrice, currency) })
              : pricePreview
                ? t('bookings.customPriceHintWithPreview', {
                    current: formatMoney(currentTotalPrice, currency),
                    suggested: formatMoney(pricePreview.total_price, currency),
                  })
                : t('bookings.customPriceHintCurrentOnly', { current: formatMoney(currentTotalPrice, currency) })}
          </Text>
          <Group justify="flex-end">
            <Button
              variant="subtle"
              size="compact-xs"
              onClick={() => {
                setPriceTouched(true)
                setCustomPrice(Number(currentTotalPrice))
              }}
            >
              {t('bookings.usePreviousPriceButton')}
            </Button>
          </Group>
          <NumberInput
            placeholder={t('bookings.customPricePlaceholder')}
            value={displayedPrice}
            onChange={(value) => {
              setPriceTouched(true)
              setCustomPrice(value === '' ? '' : Number(value))
            }}
            min={0}
            decimalScale={2}
            suffix={` ${currencySymbol(currency)}`}
            required={isTariffless}
          />
        </Stack>
        <Group justify="flex-end" mt="xs">
          <Button variant="default" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!range[0] || !range[1] || isCheckingCoverage || (isTariffless && displayedPrice === '')}
            loading={mutation.isPending}
          >
            {t('common.save')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}
