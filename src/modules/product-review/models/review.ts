import { model } from "@medusajs/framework/utils"

const Review = model.define("product_review", {
  id: model.id({ prefix: "rev" }).primaryKey(),
  product_id: model.text().nullable(),
  display_name: model.text(),
  email: model.text().nullable(),
  title: model.text().nullable(),
  content: model.text(),
  rating: model.number(),
  status: model.enum(["pending", "approved", "rejected"]).default("pending"),
  verified: model.boolean().default(false),
  verification_basis: model.enum(["none", "customer_email", "source"]).default("none"),
  reviewed_at: model.dateTime(),
  source: model.text().default("native"),
  source_id: model.text().nullable(),
  source_hash: model.text().nullable(),
  submission_key: model.text().nullable(),
  moderation_reason: model.text().nullable(),
  moderated_by: model.text().nullable(),
}).indexes([
  { on: ["product_id", "status", "reviewed_at"] },
  { on: ["source", "source_id"], unique: true },
  { on: ["submission_key"], unique: true },
]).checks([{
  name: "product_review_rating_range",
  expression: (columns) => `${columns.rating} >= 1 AND ${columns.rating} <= 5`,
}])

export default Review
