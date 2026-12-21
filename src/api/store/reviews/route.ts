import type { MedusaStoreRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { PRODUCT_REVIEW_MODULE } from "../../../modules/product-review"
import type ProductReviewService from "../../../modules/product-review/service"
import { submitProductReviewWorkflow } from "../../../workflows/product-reviews"
import { publicReview } from "../../../lib/product-reviews/contract"
import { visibleReviewProducts } from "../../../lib/product-reviews/access"
import { StoreReviewsQuery, type SubmitReviewInput } from "../../../lib/product-reviews/schemas"

export async function POST(req: MedusaStoreRequest<SubmitReviewInput>, res: MedusaResponse) {
  const { result } = await submitProductReviewWorkflow(req.scope).run({
    input: { ...req.validatedBody, sales_channel_ids: req.publishable_key_context?.sales_channel_ids || [] },
  })
  res.status(202).json(result)
}

export async function GET(req: MedusaStoreRequest, res: MedusaResponse) {
  const { product_id, limit, offset } = StoreReviewsQuery.parse(req.validatedQuery)
  const products = await visibleReviewProducts(req.scope, [product_id], req.publishable_key_context?.sales_channel_ids || [])
  if (!products.length) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This product is not available.")
  const service = req.scope.resolve<ProductReviewService>(PRODUCT_REVIEW_MODULE)
  const [[reviews, count], ratings] = await Promise.all([
    service.listAndCountProductReviews({ product_id, status: "approved" }, { take: limit, skip: offset, order: { reviewed_at: "DESC", id: "DESC" } }),
    service.getProductRatings([product_id]),
  ])
  res.json({ reviews: reviews.map(publicReview), count, limit, offset, rating: ratings[product_id] })
}
