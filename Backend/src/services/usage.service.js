const usageModel = require("../models/usage.model")
const HttpError = require("../utils/httpError")
const log = require("../utils/log")
const { AI_DAILY_LIMIT_PER_USER, AI_DAILY_LIMIT_TOTAL } = require("../config/env")

const DAY_MS = 24 * 60 * 60 * 1000

// A day starts and ends at midnight UTC.
const today = () => new Date().toISOString().slice(0, 10)

const newEntry = () => ({ expiresAt: new Date(Date.now() + 2 * DAY_MS) })

async function addOne(key) {
    const add = () => usageModel.findOneAndUpdate(
        { _id: key },
        { $inc: { count: 1 }, $setOnInsert: newEntry() },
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
    const day = today()

    if (await addOne(`${day}:${userId}`) > AI_DAILY_LIMIT_PER_USER) {
        throw new HttpError(429, `You have used today's ${AI_DAILY_LIMIT_PER_USER} AI requests. Please come back tomorrow.`)
    }

    if (await addOne(`${day}:total`) > AI_DAILY_LIMIT_TOTAL) {
        log.warn("ai_total_limit_reached", { limit: AI_DAILY_LIMIT_TOTAL })
        throw new HttpError(503, "The AI has reached its limit for today. Please come back tomorrow.")
    }
}

/**
 * @description Adds the tokens of one AI answer to the user's count for today.
 */
async function recordTokens(userId, tokens) {
    try {
        await usageModel.updateOne(
            { _id: `${today()}:${userId}` },
            { $inc: { tokens }, $setOnInsert: newEntry() },
            { upsert: true }
        )
    } catch (err) {
        // The user has their answer. A wrong count isn't worth losing it.
        log.warn("tokens_not_recorded", { reason: err.name })
    }
}

/**
 * @description What a user has used today, and what is left.
 */
async function getUsage(userId) {
    const day = today()
    const entries = await usageModel.find({ _id: { $in: [ `${day}:${userId}`, `${day}:total` ] } }).lean()
    const find = (name) => entries.find((entry) => entry._id === `${day}:${name}`)

    const left = Math.min(
        AI_DAILY_LIMIT_PER_USER - (find(userId)?.count ?? 0),
        // The limit of the whole site can end the day earlier.
        AI_DAILY_LIMIT_TOTAL - (find("total")?.count ?? 0)
    )

    return {
        requestsLeft: Math.max(0, left),
        requestLimit: AI_DAILY_LIMIT_PER_USER,
        tokensUsed: find(userId)?.tokens ?? 0,
        resetsAt: new Date(Date.parse(day) + DAY_MS)
    }
}

module.exports = { useAiRequest, recordTokens, getUsage }
