import {
  CARD_PAYMENT_MODE_KEY,
  parseCardPaymentMode,
  type CardPaymentMode,
} from '@/config/payments'
import { logger } from '@/lib/logger'
import { readShopSetting, writeShopSetting } from '@/lib/shop-settings'

export const paymentSettingsAdminService = {
  async readCardMode(): Promise<CardPaymentMode> {
    return parseCardPaymentMode(await readShopSetting<string>(CARD_PAYMENT_MODE_KEY))
  },

  async setCardMode(mode: CardPaymentMode): Promise<void> {
    await writeShopSetting(CARD_PAYMENT_MODE_KEY, mode)
    logger.info('Card payment mode changed', { mode })
  },
}
