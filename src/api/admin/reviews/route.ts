import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { PRODUCT_REVIEW_MODULE } from "../../../modules/product-review"
import type ProductReviewService from "../../../modules/product-review/service"
import { AdminReviewsQuery } from "../../../lib/product-reviews/schemas"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { status, limit, offset } = AdminReviewsQuery.parse(req.validatedQuery)
  const service = req.scope.resolve<ProductReviewService>(PRODUCT_REVIEW_MODULE)
  const [reviews, count] = await service.listAndCountProductReviews(status ? { status } : {}, {
    take: limit, skip: offset, order: { reviewed_at: "DESC", id: "DESC" },
  })
  const productIds = [...new Set(reviews.map((review) => review.product_id).filter((value): value is string => Boolean(value)))]
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: products } = productIds.length ? await query.graph({
    entity: "product", fields: ["id", "title", "handle"], filters: { id: productIds }, pagination: { take: productIds.length },
  }) : { data: [] }
  const byId = new Map(products.map((product) => [product.id, product]))
  res.json({
    reviews: reviews.map(({ email: _email, submission_key: _key, source_hash: _hash, ...review }) => ({
      ...review, product: byId.get(review.product_id!) || null,
    })), count, limit, offset,
  })
}
