import { unshippedOrdersService } from '@/features/orders'
import { runCron } from '@/lib/cron'

// Once a morning (vercel.json, 07:30 UTC: 09:30 in Kyiv's winter, 10:30 in
// summer), after the hourly parcel check has refreshed every waybill: the
// owner gets the boxes still with the workshop.
export async function GET(request: Request): Promise<Response> {
  return runCron(request, 'unshipped-orders', async () => ({
    reported: await unshippedOrdersService.remindOwner(new Date()),
  }))
}
