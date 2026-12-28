const mongoose = require("mongoose")

/**
 * A link that can set a new password once. Only a hash of its token is stored,
 * so nobody who can read the database can use it.
 */
const passwordResetSchema = new mongoose.Schema({
    _id: String,
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users",
        required: true,
        index: true
    },
    // MongoDB deletes the entry at this time.
    expiresAt: {
        type: Date,
        required: true,
        expires: 0
    }
}, {
    timestamps: { createdAt: true, updatedAt: false }
})

module.exports = mongoose.model("PasswordReset", passwordResetSchema)
