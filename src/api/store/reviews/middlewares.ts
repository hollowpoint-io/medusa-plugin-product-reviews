import { validateAndTransformBody, validateAndTransformQuery, type MiddlewareRoute } from "@medusajs/framework/http"
import { SubmitReviewSchema, StoreReviewsQuery, AggregateReviewsQuery, HighlightsQuery, AdminReviewsQuery, ModerateReviewsSchema, ImportReviewsSchema } from "../../../lib/product-reviews/schemas"
import { requireReviewsEnabled, throttleReviewSubmission } from "../../../lib/product-reviews/middleware"

export const productReviewsMiddlewares: MiddlewareRoute[] = [
  { matcher: "/store/reviews*", middlewares: [requireReviewsEnabled] },
  { matcher: "/admin/reviews*", middlewares: [requireReviewsEnabled] },
  { matcher: "/store/reviews", method: "POST", bodyParser: { sizeLimit: "20kb" }, middlewares: [throttleReviewSubmission, validateAndTransformBody(SubmitReviewSchema)] },
  { matcher: "/store/reviews", method: "GET", middlewares: [validateAndTransformQuery(StoreReviewsQuery, {})] },
  { matcher: "/store/reviews/aggregates", method: "GET", middlewares: [validateAndTransformQuery(AggregateReviewsQuery, {})] },
  { matcher: "/store/reviews/highlights", method: "GET", middlewares: [validateAndTransformQuery(HighlightsQuery, {})] },
  { matcher: "/admin/reviews", method: "GET", middlewares: [validateAndTransformQuery(AdminReviewsQuery, {})] },
  { matcher: "/admin/reviews/status", method: "POST", middlewares: [validateAndTransformBody(ModerateReviewsSchema)] },
  { matcher: "/admin/reviews/import", method: "POST", bodyParser: { sizeLimit: "1mb" }, middlewares: [validateAndTransformBody(ImportReviewsSchema)] },
]
