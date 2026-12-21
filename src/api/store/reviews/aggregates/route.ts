import type { MedusaStoreRequest, MedusaResponse } from "@medusajs/framework/http"
import { PRODUCT_REVIEW_MODULE } from "../../../../modules/product-review"
import type ProductReviewService from "../../../../modules/product-review/service"
import { visibleReviewProducts } from "../../../../lib/product-reviews/access"

export async function GET(req: MedusaStoreRequest, res: MedusaResponse) {
  const { product_ids } = req.validatedQuery as { product_ids: string[] }
  const products = await visibleReviewProducts(req.scope, product_ids, req.publishable_key_context?.sales_channel_ids || [])
  const service = req.scope.resolve<ProductReviewService>(PRODUCT_REVIEW_MODULE)
  res.json({ ratings: await service.getProductRatings(products.map((product) => product.id)) })
}
