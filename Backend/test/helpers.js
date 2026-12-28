// Starts the real app with a pretend database and AI, so the tests need no
// accounts, keys or network.
const crypto = require("node:crypto")
const fs = require("node:fs")
const path = require("node:path")
const { mock } = require("node:test")

Object.assign(process.env, {
    NODE_ENV: "test",
    MONGO_URI: "mongodb://unused",
    JWT_SECRET: "test-secret-that-is-longer-than-32-characters",
    GOOGLE_GENAI_API_KEY: "unused",
    AI_DAILY_LIMIT_PER_USER: "40",
    AI_DAILY_LIMIT_TOTAL: "500"
})

const jwt = require("jsonwebtoken")
const aiService = require("../src/services/ai.service")

const question = { question: "q", basedOn: "b", intention: "i", answer: "a" }

const report = {
    title: "React Developer",
    matchScore: 72,
    technicalQuestions: [ question ],
    behavioralQuestions: [ question ],
    skillGaps: [ { skill: "GraphQL", severity: "low" } ],
    preparationPlan: [ { day: 1, focus: "Hooks", tasks: [ "Read the docs" ] } ]
}

const problem = {
    title: "Two sum", statement: "s", examples: [ { input: "i", output: "o", explanation: "" } ], constraints: [],
    starterCode: "function twoSum() {}", solution: "the solution", approach: "the approach"
}

// Replaced before the app loads, because the controllers keep a reference.
const ai = {
    generateInterviewReport: mock.method(aiService, "generateInterviewReport", async () => report),
    evaluateAnswer: mock.method(aiService, "evaluateAnswer", async () => ({ score: 75 })),
    generateQuiz: mock.method(aiService, "generateQuiz", async () => [ { question: "new", options: [ "a", "b", "c", "d" ], correctIndex: 1, explanation: "e" } ]),
    generateInterviewQuestions: mock.method(aiService, "generateInterviewQuestions", async ({ count }) => Array.from({ length: count }, (_, i) => ({ ...question, question: `written ${i}`, section: "technical" }))),
    generateCodingProblem: mock.method(aiService, "generateCodingProblem", async () => problem),
    evaluateCode: mock.method(aiService, "evaluateCode", async () => ({ score: 80 })),
    askFollowUp: mock.method(aiService, "askFollowUp", async () => ({ reply: "Thanks.", followUp: "Why?" })),
    reviewInterview: mock.method(aiService, "reviewInterview", async ({ questions }) => ({
        score: 60, strengths: [], improvements: [ "i" ], questions: questions.map(() => ({ score: 60, comment: "c" }))
    })),
    generateResumePdf: mock.method(aiService, "generateResumePdf", async () => Buffer.from("%PDF-test"))
}

const app = require("../src/app")
const userModel = require("../src/models/user.model")
const blacklistModel = require("../src/models/blacklist.model")
const reportModel = require("../src/models/interviewReport.model")
const answerModel = require("../src/models/practiceAnswer.model")
const usageModel = require("../src/models/usage.model")
const mockInterviewModel = require("../src/models/mockInterview.model")
const quizResultModel = require("../src/models/quizResult.model")
const codingChallengeModel = require("../src/models/codingChallenge.model")
const passwordResetModel = require("../src/models/passwordReset.model")

const fixture = (name) => fs.readFileSync(path.join(__dirname, "fixtures", name))

const loginCookie = (id) => `token=${jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "1h", jwtid: crypto.randomUUID() })}`

// Empty unless a test fills them
for (const model of [ quizResultModel, codingChallengeModel, passwordResetModel ]) {
    mock.method(model, "deleteMany", async () => {})
    mock.method(model, "find", () => query([]))
}

/** Mimics the mongoose calls that are chained onto a query. */
function query(result) {
    const chain = Promise.resolve(result)

    chain.select = chain.lean = chain.sort = chain.limit = () => chain
    chain.orFail = () => result ? chain : Promise.reject(new Error("not found"))

    return chain
}

async function startServer() {
    const server = app.listen(0)
    await new Promise((resolve) => server.once("listening", resolve))

    return {
        url: `http://127.0.0.1:${server.address().port}`,
        close: () => new Promise((resolve) => server.close(resolve))
    }
}

module.exports = { ai, question, userModel, blacklistModel, reportModel, answerModel, usageModel, mockInterviewModel, quizResultModel, codingChallengeModel, passwordResetModel, fixture, loginCookie, query, startServer }
