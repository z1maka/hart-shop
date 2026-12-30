'use server'

import { z } from 'zod'
import { readAdminSession } from '@/features/admin'
import { validationFailed } from '@/features/admin/model/validation-hints'
import { MAX_DELIVERY_NOTE_NUMBER } from '@/features/invoices/model/delivery-note'
import { isCalendarDay } from '@/features/invoices/model/invoice'
import { deliveryNoteService } from '@/features/invoices/services/delivery-note-service'
import { actionError, actionOk, toActionError, type ActionResult } from '@/lib/action-result'
import { isValidTaxId } from '@/lib/tax-id'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const DIGITS = /^\d+$/

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null)

const IssueSchema = z.object({
  orderId: z.uuid(),
  number: z
    .string()
    .trim()
    .regex(DIGITS, 'только цифры')
    .transform(Number)
    .pipe(z.number().int().min(1).max(MAX_DELIVERY_NOTE_NUMBER)),
  // Any day: a note may be made out for goods sent earlier.
  issuedOn: z.string().regex(ISO_DATE).refine(isCalendarDay, 'такой даты нет'),
  payeeIban: z.string().trim().min(1),
  buyerName: z.string().trim().min(3).max(200),
  taxId: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || isValidTaxId(value),
      'нужен ЄДРПОУ из 8 цифр или РНОКПП из 10 с верной контрольной цифрой',
    )
    .transform((value) => value || null),
  address: optionalText(300),
  phone: optionalText(32),
})

const VoidSchema = z.object({ noteId: z.uuid() })

export async function issueDeliveryNoteAction(input: unknown): Promise<ActionResult<number>> {
  const session = await readAdminSession()
  if (!session) return actionError('UNAUTHORIZED', 'Sign in again.')

  const parsed = IssueSchema.safeParse(input)
  if (!parsed.success) return validationFailed(parsed.error)

  const { orderId, number, issuedOn, payeeIban, buyerName, taxId, address, phone } = parsed.data
  try {
    const note = await deliveryNoteService.issue(orderId, {
      number,
      issuedOn,
      payeeIban,
      buyer: { name: buyerName, taxId, address, phone },
    })
    return actionOk(note.number)
  } catch (error) {
    return toActionError(error)
  }
}

export async function voidDeliveryNoteAction(input: unknown): Promise<ActionResult<number>> {
  const session = await readAdminSession()
  if (!session) return actionError('UNAUTHORIZED', 'Sign in again.')

  const parsed = VoidSchema.safeParse(input)
  if (!parsed.success) return actionError('VALIDATION_FAILED', 'noteId')

  try {
    const note = await deliveryNoteService.void(parsed.data.noteId)
    return actionOk(note.number)
  } catch (error) {
    return toActionError(error)
  }
}
