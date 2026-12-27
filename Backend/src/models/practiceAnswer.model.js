const mongoose = require("mongoose")

const ratingSchema = new mongoose.Schema({
    rating: { type: Number, min: 0, max: 4, required: true },
    comment: { type: String, required: true }
}, {
    _id: false
})

const feedbackSchema = new mongoose.Schema({
    score: { type: Number, min: 0, max: 100, required: true },
    criteria: {
        relevance: { type: ratingSchema, required: true },
        substance: { type: ratingSchema, required: true },
        detail: { type: ratingSchema, required: true },
        structure: { type: ratingSchema, required: true }
    },
    strengths: [ String ],
    improvements: [ String ]
}, {
    _id: false
})

/**
 * A user's latest answer to one question of a report.
 */
const practiceAnswerSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users",
        required: true,
        index: true
    },
    report: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "InterviewReport",
        required: true
    },
    section: {
        type: String,
        enum: [ "technical", "behavioral" ],
        required: true
    },
    questionIndex: {
        type: Number,
        min: 0,
        required: true
    },
    answer: {
        type: String,
        required: true
    },
    // Null until the AI has rated the answer.
    feedback: {
        type: feedbackSchema,
        default: null
    }
}, {
    timestamps: true
})

practiceAnswerSchema.index({ report: 1, section: 1, questionIndex: 1 }, { unique: true })

module.exports = mongoose.model("PracticeAnswer", practiceAnswerSchema)
