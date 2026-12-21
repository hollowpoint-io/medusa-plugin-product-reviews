import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

const attempts = new Map<string, { count: number; until: number }>()

export function requireReviewsEnabled(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  res.setHeader("Cache-Control", "no-store")
  if (process.env.REVIEWS_ENABLED === "false") {
    res.status(404).json({ message: "Reviews are not enabled." })
    return
  }
  next()
}

export function throttleReviewSubmission(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const now = Date.now()
  for (const [key, value] of attempts) {
    if (value.until <= now) attempts.delete(key)
  }
  const key = req.ip || req.socket.remoteAddress || "unknown"
  const current = attempts.get(key) || { count: 0, until: now + 600000 }
  if (current.count >= 20 || (!attempts.has(key) && attempts.size >= 10000)) {
    res.setHeader("Retry-After", "600")
    res.status(429).json({ message: "Please wait a few minutes before trying again." })
    return
  }
  current.count += 1
  attempts.set(key, current)
  next()
}
