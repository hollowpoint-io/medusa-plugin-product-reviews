import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { PRODUCT_REVIEW_MODULE } from "../modules/product-review"
import type ProductReviewService from "../modules/product-review/service"
import { SubmitReviewSchema, ModerateReviewsSchema, type SubmitReviewInput, type ModerateReviewsInput } from "../lib/product-reviews/schemas"
import { reviewSubmissionKey } from "../lib/product-reviews/contract"
import { assertReviewManager, visibleReviewProducts } from "../lib/product-reviews/access"

type SubmitInput = SubmitReviewInput & { sales_channel_ids: string[] }
export const submitProductReviewStep = createStep("submit-product-review", async (input: SubmitInput, { container }) => {
  const { sales_channel_ids, ...body } = input
  const data = SubmitReviewSchema.parse(body)
  if (data.website) return new StepResponse({ accepted: true }, null)
  const products = await visibleReviewProducts(container, [data.product_id], sales_channel_ids)
  if (!products.length) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This product is not available.")
  const service = container.resolve<ProductReviewService>(PRODUCT_REVIEW_MODULE)
  const submissionKey = reviewSubmissionKey(data.product_id, data.email)
  const [existing] = await service.listProductReviews({ submission_key: submissionKey }, { take: 1 })
  if (existing) return new StepResponse({ accepted: true }, null)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: customers } = await query.graph({
    entity: "customer",
    fields: ["id"],
    filters: { email: { $ilike: data.email.replace(/[\\%_]/g, "\\$&") } },
    pagination: { take: 1 },
  })
  let createdId: string
  try {
    const review = await service.createProductReviews({
      product_id: data.product_id,
      display_name: data.display_name,
      email: data.email,
      title: data.title || null,
      content: data.content,
      rating: data.rating,
      status: "pending",
      verified: customers.length > 0,
      verification_basis: customers.length ? "customer_email" : "none",
      reviewed_at: new Date(),
      source: "native",
      submission_key: submissionKey,
    })
    createdId = review.id
  } catch (error) {
    const [duplicate] = await service.listProductReviews({ submission_key: submissionKey }, { take: 1 })
    if (duplicate) return new StepResponse({ accepted: true }, null)
    throw error
  }
  return new StepResponse({ accepted: true }, createdId)
}, async (reviewId: string | null | undefined, { container }) => {
  if (reviewId) await container.resolve<ProductReviewService>(PRODUCT_REVIEW_MODULE).deleteProductReviews(reviewId)
})

export const submitProductReviewWorkflow = createWorkflow("submit-product-review", function (input: SubmitInput) {
  return new WorkflowResponse(submitProductReviewStep(input))
})

type ModerationInput = ModerateReviewsInput & { actor_id: string }
export const moderateProductReviewsStep = createStep("moderate-product-reviews", async (input: ModerationInput, { container }) => {
  await assertReviewManager(container, input.actor_id)
  const { actor_id, ...body } = input
  const data = ModerateReviewsSchema.parse(body)
  const service = container.resolve<ProductReviewService>(PRODUCT_REVIEW_MODULE)
  const ids = [...new Set(data.ids)]
  const previous = await service.listProductReviews({ id: ids }, { take: ids.length })
  if (previous.length !== ids.length) throw new MedusaError(MedusaError.Types.NOT_FOUND, "One or more reviews no longer exist.")
  await service.updateProductReviews(ids.map((id) => ({
    id, status: data.status, moderation_reason: data.reason || null, moderated_by: actor_id,
  })))
  return new StepResponse({ updated: ids.length }, previous.map((review) => ({
    id: review.id, status: review.status, moderation_reason: review.moderation_reason, moderated_by: review.moderated_by,
  })))
}, async (previous, { container }) => {
  if (previous?.length) await container.resolve<ProductReviewService>(PRODUCT_REVIEW_MODULE).updateProductReviews(previous)
})

export const moderateProductReviewsWorkflow = createWorkflow("moderate-product-reviews", function (input: ModerationInput) {
  return new WorkflowResponse(moderateProductReviewsStep(input))
})
