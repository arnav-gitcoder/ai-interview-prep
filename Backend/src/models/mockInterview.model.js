const mongoose = require("mongoose")

const mockQuestionSchema = new mongoose.Schema({
    section: { type: String, enum: [ "technical", "behavioral" ], required: true },
    question: { type: String, required: true },
    intention: { type: String, required: true },
    modelAnswer: { type: String, required: true },
    // Null until the user answers. Empty when the user skips it.
    answer: { type: String, default: null },
    // What the interviewer says to the answer, and asks about it. Null if nothing.
    reply: { type: String, default: null },
    followUp: { type: String, default: null },
    followUpAnswer: { type: String, default: null }
}, {
    _id: false
})

const rating = { type: Number, min: 0, max: 4, required: true }

const questionFeedbackSchema = new mongoose.Schema({
    score: { type: Number, min: 0, max: 100, required: true },
    relevance: rating,
    substance: rating,
    detail: rating,
    structure: rating,
    comment: { type: String, required: true }
}, {
    _id: false
})

const interviewFeedbackSchema = new mongoose.Schema({
    score: { type: Number, min: 0, max: 100, required: true },
    // One entry for each question, in the same order.
    questions: [ questionFeedbackSchema ],
    strengths: [ String ],
    improvements: [ String ]
}, {
    _id: false
})

/**
 * A mock interview on one report. The questions are copied from the report.
 */
const mockInterviewSchema = new mongoose.Schema({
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
    questions: [ mockQuestionSchema ],
    // Null until the interview is over and the AI has rated it.
    feedback: {
        type: interviewFeedbackSchema,
        default: null
    }
}, {
    timestamps: true
})

mockInterviewSchema.index({ report: 1, createdAt: -1 })

module.exports = mongoose.model("MockInterview", mockInterviewSchema)
