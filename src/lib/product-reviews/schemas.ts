import { z } from "@medusajs/framework/zod"

export const ReviewStatus = z.enum(["pending", "approved", "rejected"])
export const SubmitReviewSchema = z.object({
  product_id: z.string().trim().min(1).max(100),
  display_name: z.string().trim().min(1).max(80),
  email: z.string().trim().toLowerCase().email().max(254),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(150).default(""),
  content: z.string().trim().min(3).max(5000),
  website: z.string().max(200).default(""),
}).strict()

export type SubmitReviewInput = z.infer<typeof SubmitReviewSchema>
export const StoreReviewsQuery = z.object({
  product_id: z.string().min(1).max(100),
  limit: z.coerce.number().int().min(1).max(25).default(5),
  offset: z.coerce.number().int().min(0).max(100000).default(0),
}).strict()
export const AggregateReviewsQuery = z.object({
  product_ids: z.string().min(1).max(11000).transform((value) => [...new Set(value.split(",").filter(Boolean))]).pipe(z.array(z.string().max(100)).min(1).max(100)),
}).strict()
export const HighlightsQuery = z.object({
  limit: z.coerce.number().int().min(1).max(6).default(3),
}).strict()
export const AdminReviewsQuery = z.object({
  status: ReviewStatus.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).max(1000000).default(0),
}).strict()
export const ModerateReviewsSchema = z.object({
  ids: z.array(z.string().min(1).max(100)).min(1).max(100),
  status: ReviewStatus,
  reason: z.string().trim().max(500).default(""),
}).strict().refine((value) => value.status !== "rejected" || value.reason.length > 0, {
  message: "Give a reason for rejecting reviews.", path: ["reason"],
})
export type ModerateReviewsInput = z.infer<typeof ModerateReviewsSchema>

export const ImportReviewSchema = z.object({
  source_id: z.string().trim().min(1).max(150),
  source_product_id: z.string().trim().min(1).max(150),
  display_name: z.string().trim().min(1).max(80),
  email: z.string().trim().toLowerCase().email().max(254).nullable().default(null),
  title: z.string().trim().max(150).default(""),
  content: z.string().trim().min(1).max(5000),
  rating: z.number().int().min(1).max(5),
  status: ReviewStatus,
  reviewed_at: z.string().datetime({ offset: true }),
  verified: z.boolean().default(false),
}).strict()
export type ImportReviewInput = z.infer<typeof ImportReviewSchema>
export const ImportReviewsSchema = z.object({
  source: z.string().trim().min(1).max(60).regex(/^[a-z0-9][a-z0-9_-]*$/).refine((value) => value !== "native"),
  rows: z.array(z.unknown()).min(1).max(100),
  apply: z.boolean().default(false),
  approval_hash: z.string().length(64).optional(),
}).strict()
export type ImportReviewsInput = z.infer<typeof ImportReviewsSchema>
