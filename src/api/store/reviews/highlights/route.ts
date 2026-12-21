import type { MedusaStoreRequest, MedusaResponse } from "@medusajs/framework/http"
import { PRODUCT_REVIEW_MODULE } from "../../../../modules/product-review"
import type ProductReviewService from "../../../../modules/product-review/service"
import { visibleReviewProducts } from "../../../../lib/product-reviews/access"
import { HighlightsQuery } from "../../../../lib/product-reviews/schemas"
import { publicReview } from "../../../../lib/product-reviews/contract"

export async function GET(req: MedusaStoreRequest, res: MedusaResponse) {
  const { limit } = HighlightsQuery.parse(req.validatedQuery)
  const service = req.scope.resolve<ProductReviewService>(PRODUCT_REVIEW_MODULE)
  const reviews = await service.listProductReviews({ status: "approved", product_id: { $ne: null } }, { take: 100, order: { reviewed_at: "DESC", id: "DESC" } })
  const productIds = [...new Set(reviews.map((review) => review.product_id!))]
  const products = await visibleReviewProducts(req.scope, productIds, req.publishable_key_context?.sales_channel_ids || [])
  const byId = new Map(products.map((product) => [product.id, product]))
  res.json({ reviews: reviews.filter((review) => byId.has(review.product_id!)).slice(0, limit).map((review) => ({
    ...publicReview(review), product: byId.get(review.product_id!),
  })) })
}
