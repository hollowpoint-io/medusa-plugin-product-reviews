import type { MedusaContainer } from "@medusajs/framework/types"
import { PRODUCT_REVIEW_MODULE } from "../../modules/product-review"
import type ProductReviewService from "../../modules/product-review/service"
import type { ReviewRating } from "../../modules/product-review/service"
import { visibleReviewProducts } from "./access"

export async function getStoreReviewSummary(container: MedusaContainer, salesChannelIds: string[]): Promise<ReviewRating> {
  const summary: ReviewRating = { average: 0, count: 0, distribution: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 } }
  if (!salesChannelIds.length) return summary
  const service = container.resolve<ProductReviewService>(PRODUCT_REVIEW_MODULE)
  const productIds = await service.listRatedProductIds()
  let total = 0
  for (let offset = 0; offset < productIds.length; offset += 100) {
    const products = await visibleReviewProducts(container, productIds.slice(offset, offset + 100), salesChannelIds)
    const ratings = await service.getProductRatings(products.map((product) => product.id))
    for (const rating of Object.values(ratings)) {
      for (const [stars, count] of Object.entries(rating.distribution)) {
        summary.distribution[stars] += count
        summary.count += count
        total += Number(stars) * count
      }
    }
  }
  summary.average = summary.count ? Number((total / summary.count).toFixed(2)) : 0
  return summary
}
