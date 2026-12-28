const { test, before, beforeEach, after, mock } = require("node:test")
const assert = require("node:assert/strict")
const { ai, userModel, blacklistModel, reportModel, usageModel, mockInterviewModel, loginCookie, query, startServer } = require("./helpers")
const { aiLimiter } = require("../src/middlewares/rateLimit.middleware")

const OWNER = "64b000000000000000000001"
const STRANGER = "64b000000000000000000002"
const REPORT_ID = "64b0000000000000000000aa"
const MOCK_ID = "64b0000000000000000000bb"

const questions = (name) => [ 1, 2, 3, 4, 5, 6 ].map((n) => ({ question: `${name} ${n}`, intention: "i", answer: "the model answer" }))

let server
let usage
let stored

before(async () => {
    server = await startServer()
    mock.method(blacklistModel, "exists", async () => null)
    mock.method(userModel, "exists", async () => true)
    mock.method(usageModel, "findOneAndUpdate", async () => ({ count: usage }))
    mock.method(reportModel, "findOne", ({ user }) => query(user === OWNER
        ? { _id: REPORT_ID, technicalQuestions: questions("technical"), behavioralQuestions: questions("behavioral") }
        : null))

    // Keeps one interview in memory
    mock.method(mockInterviewModel, "deleteMany", async () => {})
    mock.method(mockInterviewModel, "create", async (data) => {
        stored = new mockInterviewModel({ _id: MOCK_ID, ...data }).toObject()
        return structuredClone({ ...stored, _id: MOCK_ID })
    })
    mock.method(mockInterviewModel, "findOne", ({ user }) => query(user === OWNER ? structuredClone({ ...stored, _id: MOCK_ID, user, report: REPORT_ID }) : null))
    mock.method(mockInterviewModel, "updateOne", async (filter, { $set }) => {
        const read = (path) => path.split(".").reduce((value, key) => value[ key ], stored)
        if (Object.entries(filter).some(([ path, value ]) => path !== "_id" && read(path) !== (value.$type ? null : value))) return { matchedCount: 0 }

        for (const [ path, value ] of Object.entries($set)) {
            const keys = path.split(".")
            const last = keys.pop()
            keys.reduce((target, key) => target[ key ], stored)[ last ] = value
        }
        return { matchedCount: 1 }
    })
})

beforeEach(() => {
    aiLimiter.resetKey(OWNER)
    usage = 1
    Object.values(ai).forEach((method) => method.mock.resetCalls())
})

after(() => server.close())

const post = (path, userId, body) => fetch(`${server.url}/api/interview${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: loginCookie(userId) },
    body: JSON.stringify(body)
})

const start = async (settings) => (await (await post(`/report/${REPORT_ID}/mock-interviews`, OWNER, settings)).json()).mockInterview
const answer = (questionIndex, part, text, userId = OWNER) => post(`/mock-interviews/${MOCK_ID}/answers`, userId, { questionIndex, part, answer: text })
const finish = (userId = OWNER) => post(`/mock-interviews/${MOCK_ID}/finish`, userId)

test("an interview asks 5 different random questions and hides the model answers", async () => {
    const orders = new Set()

    for (let i = 0; i < 10; i++) {
        const interview = await start()
        const asked = interview.questions.map((item) => item.question)

        assert.equal(new Set(asked).size, 5)
        assert.equal(interview.questions.filter((item) => item.section === "technical").length, 3)
        assert.ok(!JSON.stringify(interview).includes("the model answer"))
        orders.add(asked.join())
    }

    assert.ok(orders.size > 1)
})

test("strangers can't start, answer or finish an interview", async () => {
    await start()

    assert.equal((await post(`/report/${REPORT_ID}/mock-interviews`, STRANGER)).status, 404)
    assert.equal((await answer(0, "answer", "hello", STRANGER)).status, 404)
    assert.equal((await finish(STRANGER)).status, 404)
    assert.equal(stored.questions[ 0 ].answer, null)
})

test("a follow-up question comes before the next question", async () => {
    await start()

    const first = (await (await answer(0, "answer", "I used React.")).json()).mockInterview
    assert.equal(first.questions[ 0 ].followUp, "Why?")
    assert.deepEqual(first.nextStep, { questionIndex: 0, part: "followUpAnswer" })

    const second = (await (await answer(0, "followUpAnswer", "For its hooks.")).json()).mockInterview
    assert.deepEqual(second.nextStep, { questionIndex: 1, part: "answer" })
    assert.equal(ai.askFollowUp.mock.callCount(), 1)
})

test("answers can't be replaced or given out of order", async () => {
    await start()
    await answer(0, "answer", "first")

    for (const [ index, part ] of [ [ 0, "answer" ], [ 1, "answer" ], [ 4, "followUpAnswer" ], [ 99, "answer" ] ]) {
        assert.equal((await answer(index, part, "second")).status, 409)
    }

    assert.equal((await answer(0, "__proto__", "x")).status, 400)
    assert.equal((await answer(0, "followUpAnswer", { $gt: "" })).status, 400)
    assert.equal(stored.questions[ 0 ].answer, "first")
})

for (const problem of [ "the AI fails", "the daily limit is reached" ]) {
    test(`the interview goes on when ${problem}`, async () => {
        await start()
        if (problem === "the AI fails") ai.askFollowUp.mock.mockImplementationOnce(async () => { throw new Error("down") })
        else usage = 1000

        const res = await answer(0, "answer", "I used React.")

        assert.equal(res.status, 200)
        assert.deepEqual((await res.json()).mockInterview.nextStep, { questionIndex: 1, part: "answer" })
        assert.equal(stored.questions[ 0 ].answer, "I used React.")
    })
}

test("skipping a question doesn't use the AI", async () => {
    await start()

    assert.deepEqual((await (await answer(0, "answer", "")).json()).mockInterview.nextStep, { questionIndex: 1, part: "answer" })
    assert.equal(ai.askFollowUp.mock.callCount(), 0)
    assert.equal((await finish()).status, 400)
})

test("an interview that ends early is rated on the questions so far, once", async () => {
    await start()
    await answer(0, "answer", "I used React.")

    const { mockInterview } = await (await finish()).json()
    assert.equal(mockInterview.feedback.score, 60)
    assert.equal(mockInterview.questions.length, 1)
    assert.equal(mockInterview.questions[ 0 ].modelAnswer, "the model answer")

    await finish()
    assert.equal(ai.reviewInterview.mock.callCount(), 1)
    assert.equal((await answer(0, "followUpAnswer", "late")).status, 409)
})

test("answers are kept when the rating fails", async () => {
    const HttpError = require("../src/utils/httpError")
    await start()
    await answer(0, "answer", "I used React.")
    ai.reviewInterview.mock.mockImplementationOnce(async () => { throw new HttpError(502, "The AI is down.") })

    assert.equal((await finish()).status, 502)
    assert.equal(stored.questions[ 0 ].answer, "I used React.")
    assert.equal((await finish()).status, 200)
})

test("the settings choose the number and kind of questions", async () => {
    const technical = await start({ type: "technical", count: 3, secondsPerAnswer: 60 })

    assert.deepEqual(technical.questions.map(({ section }) => section), [ "technical", "technical", "technical" ])
    assert.equal(technical.settings.secondsPerAnswer, 60)

    const mixed = await start({ count: 8 })
    assert.equal(mixed.questions.filter(({ section }) => section === "technical").length, 5)
    assert.equal(ai.generateInterviewQuestions.mock.callCount(), 0)

    for (const wrong of [ { count: 500 }, { type: "x" }, { secondsPerAnswer: 1 }, { difficulty: { $gt: "" } } ]) {
        assert.equal((await post(`/report/${REPORT_ID}/mock-interviews`, OWNER, wrong)).status, 400)
    }
})

test("the AI writes the questions that the plan can't supply", async () => {
    for (const settings of [ { difficulty: "hard" }, { type: "technical", count: 10 } ]) {
        const interview = await start(settings)

        assert.equal(interview.questions.length, settings.count ?? 5)
        assert.match(interview.questions[ 0 ].question, /written/)
    }

    assert.equal(ai.generateInterviewQuestions.mock.callCount(), 2)
})

test("an unfinished interview survives when new questions can't be written", async () => {
    await start()
    mockInterviewModel.deleteMany.mock.resetCalls()
    ai.generateInterviewQuestions.mock.mockImplementationOnce(async () => { throw new Error("down") })

    assert.equal((await post(`/report/${REPORT_ID}/mock-interviews`, OWNER, { difficulty: "easy" })).status, 500)
    assert.equal(mockInterviewModel.deleteMany.mock.callCount(), 0)
})
