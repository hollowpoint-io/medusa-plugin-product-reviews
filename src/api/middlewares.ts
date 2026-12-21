import { authenticate, defineMiddlewares } from "@medusajs/framework/http"
import { productReviewsMiddlewares } from "./store/reviews/middlewares"

const adminAuth = authenticate("user", ["session", "bearer"])

export default defineMiddlewares({
  routes: [
    { matcher: "/admin/reviews*", middlewares: [adminAuth] },
    ...productReviewsMiddlewares,
  ],
})
