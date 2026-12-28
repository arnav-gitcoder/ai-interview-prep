const mongoose = require('mongoose');


const technicalQuestionSchema = new mongoose.Schema({
    question: {
        type: String,
        required: [ true, "Technical question is required" ]
    },
    intention: {
        type: String,
        required: [ true, "Intention is required" ]
    },
    answer: {
        type: String,
        required: [ true, "Answer is required" ]
    },
    // Missing in reports made before this field existed.
    basedOn: {
        type: String
    }
}, {
    _id: false
})

const behavioralQuestionSchema = new mongoose.Schema({
    question: {
        type: String,
        required: [ true, "Behavioral question is required" ]
    },
    intention: {
        type: String,
        required: [ true, "Intention is required" ]
    },
    answer: {
        type: String,
        required: [ true, "Answer is required" ]
    },
    // Missing in reports made before this field existed.
    basedOn: {
        type: String
    }
}, {
    _id: false
})

const skillGapSchema = new mongoose.Schema({
    skill: {
        type: String,
        required: [ true, "Skill is required" ]
    },
    severity: {
        type: String,
        enum: [ "low", "medium", "high" ],
        required: [ true, "Severity is required" ]
    }
}, {
    _id: false
})

const matchCriterionSchema = new mongoose.Schema({
    rating: {
        type: Number,
        min: 0,
        max: 4,
        required: [ true, "Rating is required" ]
    },
    reason: {
        type: String,
        required: [ true, "Reason is required" ]
    }
}, {
    _id: false
})

const preparationPlanSchema = new mongoose.Schema({
    day: {
        type: Number,
        required: [ true, "Day is required" ]
    },
    focus: {
        type: String,
        required: [ true, "Focus is required" ]
    },
    tasks: [ {
        type: String,
        required: [ true, "Task is required" ]
    } ]
})

const quizQuestionSchema = new mongoose.Schema({
    // Missing in questions written before this field existed.
    topic: {
        type: String
    },
    question: {
        type: String,
        required: [ true, "Quiz question is required" ]
    },
    options: [ String ],
    correctIndex: {
        type: Number,
        min: 0,
        max: 3,
        required: [ true, "Correct option is required" ]
    },
    explanation: {
        type: String,
        required: [ true, "Explanation is required" ]
    }
})

const interviewReportSchema = new mongoose.Schema({
    jobDescription: {
        type: String,
        required: [ true, "Job description is required" ]
    },
    resume: {
        type: String,
    },
    selfDescription: {
        type: String,
    },
    matchScore: {
        type: Number,
        min: 0,
        max: 100,
    },
    // What the score is made of. Missing in reports made before this field existed.
    matchCriteria: {
        skills: matchCriterionSchema,
        experience: matchCriterionSchema,
        projects: matchCriterionSchema,
        qualifications: matchCriterionSchema
    },
    technicalQuestions: [ technicalQuestionSchema ],
    behavioralQuestions: [ behavioralQuestionSchema ],
    skillGaps: [ skillGapSchema ],
    preparationPlan: [ preparationPlanSchema ],
    // Empty until the user asks for a quiz.
    quizQuestions: [ quizQuestionSchema ],
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users",
        required: true
    },
    title: {
        type: String,
        required: [ true, "Job title is required" ]
    }
}, {
    timestamps: true
})


// Serves a user's list of reports, newest first.
interviewReportSchema.index({ user: 1, createdAt: -1 })

const interviewReportModel = mongoose.model("InterviewReport", interviewReportSchema);

module.exports = interviewReportModel;  