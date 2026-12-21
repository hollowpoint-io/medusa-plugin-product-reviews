import type { MedusaStoreRequest, MedusaResponse } from "@medusajs/framework/http"
import { getStoreReviewSummary } from "../../../../lib/product-reviews/summary"

export async function GET(req: MedusaStoreRequest, res: MedusaResponse) {
  res.json({ rating: await getStoreReviewSummary(req.scope, req.publishable_key_context?.sales_channel_ids || []) })
}
