import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import type { ModerateReviewsInput } from "../../../../lib/product-reviews/schemas"
import { moderateProductReviewsWorkflow } from "../../../../workflows/product-reviews"

export async function POST(req: AuthenticatedMedusaRequest<ModerateReviewsInput>, res: MedusaResponse) {
  const { result } = await moderateProductReviewsWorkflow(req.scope).run({
    input: { ...req.validatedBody, actor_id: req.auth_context.actor_id },
  })
  res.json(result)
}
