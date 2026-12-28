const { test, before, beforeEach, after, mock } = require("node:test")
const assert = require("node:assert/strict")
const {
    ai, userModel, blacklistModel, reportModel, answerModel, usageModel, mockInterviewModel, quizResultModel, codingChallengeModel,
    loginCookie, query, startServer
} = require("./helpers")
const { aiLimiter, quizResultLimiter } = require("../src/middlewares/rateLimit.middleware")

const OWNER = "64b000000000000000000001"
const STRANGER = "64b000000000000000000002"
const REPORT_ID = "64b0000000000000000000aa"
const CHALLENGE_ID = "64b0000000000000000000cc"

const plan = {
    _id: REPORT_ID,
    title: "React Developer",
    skillGaps: [ { skill: "GraphQL", severity: "high" } ],
    technicalQuestions: [ { question: "How do hooks work?", basedOn: "Hooks" }, { question: "What is JSX?" } ],
    behavioralQuestions: [],
    quizQuestions: [ 1, 2, 3 ].map((n) => ({ _id: `q${n}`, topic: n === 3 ? "state" : "State", options: [ "a", "b", "c", "d" ], correctIndex: 1 }))
}

let server
let report
let usage
let challenge

before(async () => {
    server = await startServer()
    mock.method(blacklistModel, "exists", async () => null)
    mock.method(userModel, "exists", async () => true)
    mock.method(usageModel, "findOneAndUpdate", async () => ({ count: usage }))
    mock.method(reportModel, "findOne", ({ user }) => query(user === OWNER ? report : null))
    mock.method(reportModel, "findOneAndUpdate", () => query({ quizQuestions: [] }))
    mock.method(reportModel, "find", () => query([ report ]))
    mock.method(codingChallengeModel, "create", async (data) => {
        challenge = { _id: CHALLENGE_ID, code: "", feedback: null, ...data }
        return challenge
    })
    mock.method(codingChallengeModel, "findOneAndUpdate", ({ user }, { $set }) => {
        if (user !== OWNER) return query(null)
        Object.assign(challenge, $set)
        return query({ ...challenge })
    })
    mock.method(codingChallengeModel, "updateOne", async ({ code }, { $set }) => { if (code === challenge.code) Object.assign(challenge, $set) })
})

beforeEach(() => {
    aiLimiter.resetKey(OWNER)
    quizResultLimiter.resetKey(OWNER)
    usage = 1
    report = structuredClone(plan)
    mock.method(answerModel, "find", () => query([]))
    mock.method(mockInterviewModel, "find", () => query([]))
    mock.method(quizResultModel, "find", () => query([]))
    Object.values(ai).forEach((method) => method.mock.resetCalls())
})

after(() => server.close())

const post = (path, userId, body) => fetch(`${server.url}/api/interview${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: loginCookie(userId) },
    body: JSON.stringify(body)
})

test("the server counts the right answers of a round itself", async () => {
    let saved
    mock.method(quizResultModel, "create", async (data) => { saved = data })

    const res = await post(`/report/${REPORT_ID}/quiz-results`, OWNER, {
        score: 100,
        answers: [ { questionId: "q1", option: "b" }, { questionId: "q1", option: "b" }, { questionId: "q2", option: "a" }, { questionId: "q3", option: "c" }, { questionId: "unknown", option: "b" } ]
    })

    assert.equal(res.status, 201)
    assert.equal(saved.score, 33)
    assert.deepEqual(saved.answers.map(({ correct }) => correct), [ true, false, false ])
    assert.equal((await post(`/report/${REPORT_ID}/quiz-results`, STRANGER, { answers: [ { questionId: "q1", option: "b" } ] })).status, 404)
    assert.equal((await post(`/report/${REPORT_ID}/quiz-results`, OWNER, { answers: [] })).status, 400)
})

test("weak areas come from mistakes first, then from skill gaps", async () => {
    const answers = (correct, wrong, topic) => [ ...Array(correct).fill({ topic, correct: true }), ...Array(wrong).fill({ topic, correct: false }) ]
    mock.method(quizResultModel, "find", () => query([ { answers: [ ...answers(1, 3, "State"), ...answers(4, 0, "Routing") ] } ]))
    mock.method(answerModel, "find", () => query([
        { section: "technical", questionIndex: 0, feedback: { score: 40 } },
        { section: "technical", questionIndex: 1, feedback: { score: 90 } },
        { section: "technical", questionIndex: 9, feedback: { score: 10 } },
        { section: "behavioral", questionIndex: 0, feedback: null }
    ]))
    mock.method(mockInterviewModel, "find", () => query([
        { questions: [ { question: "Old question" }, { question: "Fine" } ], feedback: { questions: [ { score: 0 }, { score: 80 } ] } },
        { questions: [ { question: "Unfinished" } ], feedback: null }
    ]))

    assert.equal((await post(`/report/${REPORT_ID}/quiz`, OWNER, { focus: "weak" })).status, 201)
    assert.deepEqual(ai.generateQuiz.mock.calls[ 0 ].arguments[ 0 ].weakAreas, [ "State", "Hooks", "Old question", "GraphQL" ])

    await post(`/report/${REPORT_ID}/quiz`, OWNER)
    assert.deepEqual(ai.generateQuiz.mock.calls[ 1 ].arguments[ 0 ].weakAreas, [])
})

test("without weak areas, no AI request is used", async () => {
    report.skillGaps = []

    const res = await post(`/report/${REPORT_ID}/quiz`, OWNER, { focus: "weak" })

    assert.equal(res.status, 400)
    assert.match((await res.json()).message, /Finish a quiz/)
    assert.equal(ai.generateQuiz.mock.callCount(), 0)
})

test("the solution of a coding problem comes only with the feedback", async () => {
    const created = await post(`/report/${REPORT_ID}/challenges`, OWNER, { language: "python", difficulty: "easy" })
    const text = await created.text()

    assert.equal(created.status, 201)
    assert.ok(!text.includes("the solution") && !text.includes("the approach"))

    const rated = await (await post(`/challenges/${CHALLENGE_ID}/code`, OWNER, { code: "  return 1\n" })).json()
    assert.equal(rated.challenge.code, "  return 1\n")
    assert.equal(rated.challenge.feedback.score, 80)
    assert.equal(rated.challenge.solution, "the solution")
})

test("strangers and wrong input can't reach a coding problem", async () => {
    const good = { language: "python", difficulty: "easy" }

    assert.equal((await post(`/report/${REPORT_ID}/challenges`, STRANGER, good)).status, 404)
    assert.equal((await post(`/report/${REPORT_ID}/challenges`, OWNER, { ...good, language: "cobol" })).status, 400)
    assert.equal((await post(`/challenges/${CHALLENGE_ID}/code`, STRANGER, { code: "x" })).status, 404)
    assert.equal((await post("/challenges/nonsense/code", OWNER, { code: "x" })).status, 404)
    assert.equal((await post(`/challenges/${CHALLENGE_ID}/code`, OWNER, { code: " \n" })).status, 400)
    assert.equal((await post(`/challenges/${CHALLENGE_ID}/code`, OWNER, { code: { $gt: "" } })).status, 400)
    assert.equal(ai.evaluateCode.mock.callCount(), 0)
})

test("code is kept when the rating fails", async () => {
    await post(`/report/${REPORT_ID}/challenges`, OWNER, { language: "java", difficulty: "hard" })
    usage = 1000

    const res = await post(`/challenges/${CHALLENGE_ID}/code`, OWNER, { code: "int x;" })

    assert.equal(res.status, 429)
    assert.match((await res.json()).message, /^Your code is saved\./)
    assert.equal(challenge.code, "int x;")
})

test("progress joins all scores by date, and skipped questions don't count as ratings", async () => {
    const day = (n) => new Date(Date.UTC(2026, 0, n))
    const ratings = (n) => ({ relevance: n, substance: n, detail: n, structure: n })
    const base = { report: REPORT_ID }
    mock.method(quizResultModel, "find", () => query([ { ...base, _id: 1, score: 50, createdAt: day(3), answers: [ { topic: "State", correct: true }, { topic: "state", correct: false }, { correct: true } ] } ]))
    mock.method(mockInterviewModel, "find", () => query([ {
        ...base, _id: 2, createdAt: day(1), questions: [ { answer: "a" }, { answer: "" } ], feedback: { score: 40, questions: [ ratings(4), ratings(0) ] }
    } ]))
    mock.method(codingChallengeModel, "find", () => query([ { ...base, _id: 3, updatedAt: day(2), feedback: { score: 70 } } ]))
    mock.method(answerModel, "find", () => query([ { feedback: { criteria: Object.fromEntries(Object.keys(ratings(0)).map((name) => [ name, { rating: 1 } ])) } } ]))

    const get = (cookie) => fetch(`${server.url}/api/interview/progress`, { headers: cookie ? { Cookie: cookie } : {} })
    const { progress } = await (await get(loginCookie(OWNER))).json()

    assert.deepEqual(progress.scores.map(({ kind, score, title }) => [ kind, score, title ]), [ [ "interview", 40, plan.title ], [ "coding", 70, plan.title ], [ "quiz", 50, plan.title ] ])
    assert.deepEqual(progress.topics, [ { topic: "State", correct: 1, total: 2 } ])
    assert.deepEqual(progress.criteria, ratings(2.5))
    for (const model of [ quizResultModel, mockInterviewModel, codingChallengeModel, answerModel, reportModel ]) {
        assert.equal(model.find.mock.calls[ 0 ].arguments[ 0 ].user, OWNER)
    }
    assert.equal((await get()).status, 401)
})

test("nothing is saved for a plan that was deleted while the AI was working", async () => {
    const deletePlan = (method, result) => method.mock.mockImplementationOnce(async () => {
        report = null
        return result
    })
    const create = mock.method(codingChallengeModel, "create", async () => assert.fail("saved"))

    deletePlan(ai.generateCodingProblem, {})
    assert.equal((await post(`/report/${REPORT_ID}/challenges`, OWNER, { language: "python", difficulty: "easy" })).status, 404)

    report = structuredClone(plan)
    mock.method(reportModel, "findOneAndUpdate", () => query(null))
    assert.equal((await post(`/report/${REPORT_ID}/quiz`, OWNER, {})).status, 404)
    assert.equal(create.mock.callCount(), 0)
})

test("quiz results are limited, because they use no AI requests", async () => {
    mock.method(quizResultModel, "create", async () => {})

    let status
    for (let i = 0; i < 61; i++) {
        status = (await post(`/report/${REPORT_ID}/quiz-results`, OWNER, { answers: [ { questionId: "q1", option: "b" } ] })).status
        if (i === 59) assert.equal(status, 201)
    }
    assert.equal(status, 429)
})
