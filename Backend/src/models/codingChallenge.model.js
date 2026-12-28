const mongoose = require("mongoose")

const LANGUAGES = [ "javascript", "python", "java", "cpp" ]

const ratingSchema = new mongoose.Schema({
    rating: { type: Number, min: 0, max: 4, required: true },
    comment: { type: String, required: true }
}, {
    _id: false
})

const feedbackSchema = new mongoose.Schema({
    score: { type: Number, min: 0, max: 100, required: true },
    criteria: {
        correctness: { type: ratingSchema, required: true },
        edgeCases: { type: ratingSchema, required: true },
        efficiency: { type: ratingSchema, required: true },
        readability: { type: ratingSchema, required: true }
    },
    strengths: [ String ],
    improvements: [ String ]
}, {
    _id: false
})

/**
 * A coding problem for one report, with the user's latest code.
 */
const codingChallengeSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users",
        required: true,
        index: true
    },
    report: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "InterviewReport",
        required: true,
        index: true
    },
    language: { type: String, enum: LANGUAGES, required: true },
    difficulty: { type: String, enum: [ "easy", "medium", "hard" ], required: true },
    title: { type: String, required: true },
    statement: { type: String, required: true },
    examples: [ {
        _id: false,
        input: { type: String, required: true },
        output: { type: String, required: true },
        explanation: { type: String }
    } ],
    constraints: [ String ],
    starterCode: { type: String, required: true },
    // Shown with the feedback, never before.
    solution: { type: String, required: true },
    approach: { type: String, required: true },
    code: { type: String, default: "" },
    // Null until the AI has rated the code.
    feedback: { type: feedbackSchema, default: null }
}, {
    timestamps: true
})

module.exports = mongoose.model("CodingChallenge", codingChallengeSchema)
module.exports.LANGUAGES = LANGUAGES
