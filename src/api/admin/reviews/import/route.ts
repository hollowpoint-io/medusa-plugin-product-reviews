import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import type { ImportReviewsInput } from "../../../../lib/product-reviews/schemas"
import { importProductReviewsWorkflow } from "../../../../workflows/import-product-reviews"

export async function POST(req: AuthenticatedMedusaRequest<ImportReviewsInput>, res: MedusaResponse) {
  const { result } = await importProductReviewsWorkflow(req.scope).run({
    input: { ...req.validatedBody, actor_id: req.auth_context.actor_id },
  })
  res.json(result)
}
