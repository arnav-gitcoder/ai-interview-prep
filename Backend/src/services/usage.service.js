const usageModel = require("../models/usage.model")
const HttpError = require("../utils/httpError")
const log = require("../utils/log")
const { AI_DAILY_LIMIT_PER_USER, AI_DAILY_LIMIT_TOTAL } = require("../config/env")

const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000

async function addOne(key) {
    const add = () => usageModel.findOneAndUpdate(
        { _id: key },
        { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + TWO_DAYS_MS) } },
        { upsert: true, returnDocument: "after" }
    )

    try {
        return (await add()).count
    } catch (err) {
        // Two first requests at the same moment: the entry exists now.
        if (err.code === 11000) return (await add()).count
        throw err
    }
}

/**
 * @description Counts one AI request, or refuses it when a daily limit is reached.
 *
 * The counts are in the database, so they survive restarts and hold across
 * several servers. The site-wide limit caps the bill if someone opens many accounts.
 */
async function useAiRequest(userId) {
    const day = new Date().toISOString().slice(0, 10)

    if (await addOne(`${day}:${userId}`) > AI_DAILY_LIMIT_PER_USER) {
        throw new HttpError(429, `You have used today's ${AI_DAILY_LIMIT_PER_USER} AI requests. Please come back tomorrow.`)
    }

    if (await addOne(`${day}:total`) > AI_DAILY_LIMIT_TOTAL) {
        log.warn("ai_total_limit_reached", { limit: AI_DAILY_LIMIT_TOTAL })
        throw new HttpError(503, "The AI has reached its limit for today. Please come back tomorrow.")
    }
}

module.exports = { useAiRequest }
