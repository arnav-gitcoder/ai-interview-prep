const mongoose = require("mongoose")

/**
 * Counts AI requests per day: one entry per user, and one for the whole site.
 * Tokens are what Google measures AI use in. Only the entries of users count them.
 */
const usageSchema = new mongoose.Schema({
    // "2026-01-31:total" or "2026-01-31:<user id>"
    _id: String,
    count: {
        type: Number,
        default: 0
    },
    tokens: {
        type: Number,
        default: 0
    },
    // MongoDB deletes the entry at this time.
    expiresAt: {
        type: Date,
        required: true,
        expires: 0
    }
})

module.exports = mongoose.model("AiUsage", usageSchema)
