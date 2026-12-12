import type { CardPaymentMode } from '@/config/payments'
import { requireAdminSession } from '@/features/admin/session-cookie'
import { paymentSettingsAdminService } from '@/features/admin/services/payment-settings-admin'
import { isMonoConfigured } from '@/lib/mono'

export type PaymentSettingsBoardView = {
  readonly cardMode: CardPaymentMode
  // Without the acquirer's token checkout has no card payment to offer, so
  // the switch alone would promise something the site cannot do.
  readonly isCardConfigured: boolean
}

export async function getPaymentSettingsBoard(): Promise<PaymentSettingsBoardView> {
  await requireAdminSession()

  return {
    cardMode: await paymentSettingsAdminService.readCardMode(),
    isCardConfigured: isMonoConfigured(),
  }
}
