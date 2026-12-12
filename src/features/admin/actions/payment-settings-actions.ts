'use server'

import { z } from 'zod'
import { CardPaymentMode } from '@/config/payments'
import { readAdminSession } from '@/features/admin/session-cookie'
import { paymentSettingsAdminService } from '@/features/admin/services/payment-settings-admin'
import { actionError, actionOk, toActionError, type ActionResult } from '@/lib/action-result'
import { logger } from '@/lib/logger'

const CardModeSchema = z.object({ mode: z.enum([CardPaymentMode.On, CardPaymentMode.Off]) })

// Checkout reads the switch on every visit and nothing cached shows it, so
// there is no tag to invalidate.
export async function setCardPaymentModeAction(input: unknown): Promise<ActionResult<null>> {
  const session = await readAdminSession()
  if (!session) return actionError('UNAUTHORIZED', 'Sign in again.')

  const parsed = CardModeSchema.safeParse(input)
  if (!parsed.success) return actionError('VALIDATION_FAILED', 'Unknown mode.')

  try {
    await paymentSettingsAdminService.setCardMode(parsed.data.mode)
    logger.info('Card payment switch saved', { admin: session.email, mode: parsed.data.mode })

    return actionOk(null)
  } catch (error) {
    return toActionError(error)
  }
}
