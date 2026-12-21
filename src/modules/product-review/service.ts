import { InjectManager, MedusaContext, MedusaService } from "@medusajs/framework/utils"
import type { Context } from "@medusajs/framework/types"
import type { EntityManager } from "@medusajs/framework/mikro-orm/knex"
import ProductReview from "./models/review"

export type ReviewRating = { average: number; count: number; distribution: Record<string, number> }

export default class ProductReviewService extends MedusaService({ ProductReview }) {
  @InjectManager()
  async listRatedProductIds(@MedusaContext() context?: Context<EntityManager>): Promise<string[]> {
    const rows = await context!.manager!.execute(
      "SELECT DISTINCT product_id FROM product_review WHERE product_id IS NOT NULL AND status = 'approved' AND deleted_at IS NULL ORDER BY product_id",
    )
    return rows.map((row: { product_id: string }) => row.product_id)
  }

  @InjectManager()
  async getProductRatings(productIds: string[], @MedusaContext() context?: Context<EntityManager>): Promise<Record<string, ReviewRating>> {
    if (!productIds.length) return {}
    const placeholders = productIds.map(() => "?").join(",")
    const rows = await context!.manager!.execute(
      `SELECT product_id, rating, COUNT(*) AS count FROM product_review WHERE product_id IN (${placeholders}) AND status = 'approved' AND deleted_at IS NULL GROUP BY product_id, rating`,
      productIds,
    )
    const ratings: Record<string, ReviewRating> = Object.fromEntries(productIds.map((productId) => [
      productId, { average: 0, count: 0, distribution: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 } },
    ]))
    for (const row of rows) {
      const rating = ratings[row.product_id]
      const count = Number(row.count)
      rating.count += count
      rating.average += Number(row.rating) * count
      rating.distribution[String(row.rating)] = count
    }
    for (const rating of Object.values(ratings)) {
      rating.average = rating.count ? Number((rating.average / rating.count).toFixed(2)) : 0
    }
    return ratings
  }
}
