const { rateLimit } = require("express-rate-limit")

const MINUTE = 60 * 1000

const createRateLimit = (message, options) => rateLimit({
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message },
    ...options
})

/**
 * A ceiling for everything, far above normal use.
 */
const apiLimiter = createRateLimit("Too many requests. Please wait a few minutes.", {
    windowMs: 15 * MINUTE,
    limit: 600
})

/**
 * Slows down password guessing. Successful logins don't count.
 */
const passwordLimiter = createRateLimit("Too many attempts. Please wait 15 minutes and try again.", {
    windowMs: 15 * MINUTE,
    limit: 20,
    skipSuccessfulRequests: true
})

/**
 * Stops one visitor from creating accounts in bulk.
 */
const registerLimiter = createRateLimit("Too many sign-ups from this network. Please try again in an hour.", {
    windowMs: 60 * MINUTE,
    limit: 20
})

/**
 * Stops one visitor from sending password emails in bulk.
 */
const resetMailLimiter = createRateLimit("Too many requests. Please try again in an hour.", {
    windowMs: 60 * MINUTE,
    limit: 10
})

/**
 * Smooths out bursts of AI requests and file reading. Runs after authUser and counts per account.
 * The daily limits, which control the cost, are in usage.service.js.
 */
const aiLimiter = createRateLimit("You are sending requests too quickly. Please wait a minute.", {
    windowMs: MINUTE,
    // Enough to skip through an interview with 10 questions
    limit: 30,
    keyGenerator: (req) => req.user.id
})

/**
 * Keeps one account from filling the database with quiz results, which use no AI
 * requests. Runs after authUser.
 */
const quizResultLimiter = createRateLimit("Too many quiz rounds. Please take a break and try again in an hour.", {
    windowMs: 60 * MINUTE,
    limit: 60,
    keyGenerator: (req) => req.user.id
})

module.exports = { quizResultLimiter, apiLimiter, passwordLimiter, registerLimiter, resetMailLimiter, aiLimiter }
