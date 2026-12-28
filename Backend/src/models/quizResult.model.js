const mongoose = require("mongoose")

/**
 * One finished round of multiple-choice questions.
 */
const quizResultSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users",
        required: true
    },
    report: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "InterviewReport",
        required: true,
        index: true
    },
    score: { type: Number, min: 0, max: 100, required: true },
    answers: [ {
        _id: false,
        // Missing for questions written before topics existed.
        topic: { type: String },
        correct: { type: Boolean, required: true }
    } ]
}, {
    timestamps: { createdAt: true, updatedAt: false }
})

quizResultSchema.index({ user: 1, createdAt: -1 })

module.exports = mongoose.model("QuizResult", quizResultSchema)
