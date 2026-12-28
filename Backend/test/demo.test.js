// The sample plan of the website has no server behind it, so nothing else would
// notice when it stops matching the real data.
const { test, before } = require("node:test")
const assert = require("node:assert/strict")
const vm = require("node:vm")
const { reportModel, answerModel, mockInterviewModel, codingChallengeModel } = require("./helpers")
const { weightedScore } = require("../src/utils/score")

const ID = "64b000000000000000000001"

let plan
let progress

before(async () => {
    ({ demoPlan: plan, demoProgress: progress } = await import("../../Frontend/src/features/interview/demoPlan.js"))
})

test("the sample fits the database models", async () => {
    // The sample ids are not valid in the database.
    const withoutId = (item) => ({ ...item, _id: undefined, user: ID, report: ID })
    const { quizQuestions, ...report } = plan.interviewReport

    await new reportModel({ ...withoutId(report), jobDescription: "j", quizQuestions: quizQuestions.map(withoutId) }).validate()
    for (const item of plan.answers) await new answerModel(withoutId(item)).validate()
    for (const item of plan.challenges) await new codingChallengeModel(withoutId(item)).validate()
    for (const item of plan.mockInterviews) {
        await new mockInterviewModel({ ...withoutId(item), questions: item.questions.map((question) => ({ ...question, intention: "i" })) }).validate()
    }
})

test("the scores of the sample follow the same rules as real ones", () => {
    const answerWeights = { relevance: 30, substance: 30, detail: 20, structure: 20 }

    assert.equal(plan.interviewReport.matchScore, weightedScore(plan.interviewReport.matchCriteria, { skills: 40, experience: 30, projects: 20, qualifications: 10 }))
    for (const { feedback } of plan.answers) assert.equal(feedback.score, weightedScore(feedback.criteria, answerWeights))
    for (const { feedback } of plan.challenges) {
        assert.equal(feedback.score, weightedScore(feedback.criteria, { correctness: 50, edgeCases: 15, efficiency: 20, readability: 15 }))
    }

    for (const { feedback, questions } of plan.mockInterviews) {
        assert.equal(feedback.questions.length, questions.length)
        for (const item of feedback.questions) {
            assert.equal(item.score, weightedScore(Object.fromEntries(Object.keys(answerWeights).map((name) => [ name, { rating: item[ name ] } ])), answerWeights))
        }
        assert.equal(feedback.score, Math.round(feedback.questions.reduce((sum, { score }) => sum + score, 0) / questions.length))
    }
})

test("the quiz of the sample has four different options, and enough questions for a round", () => {
    const { quizQuestions } = plan.interviewReport

    assert.ok(quizQuestions.length >= 10)
    assert.ok(quizQuestions.every(({ options }) => new Set(options).size === 4))
})

test("the progress of the sample adds up", () => {
    const rounds = progress.scores.filter(({ kind }) => kind === "quiz")
    const sum = (name) => progress.topics.reduce((total, topic) => total + topic[ name ], 0)

    assert.equal(sum("total"), rounds.length * 10)
    assert.equal(sum("correct"), rounds.reduce((total, { score }) => total + score / 10, 0))
})

test("the code of the sample does what its feedback says", () => {
    const [ { code, solution, examples } ] = plan.challenges
    const run = (source, input) => JSON.stringify(vm.runInNewContext(`${source}; mergeBookings(${input})`))

    for (const { input, output } of examples) {
        assert.equal(run(code, input), JSON.stringify(JSON.parse(output)))
        assert.equal(run(solution, input), JSON.stringify(JSON.parse(output)))
    }
    assert.equal(run(solution, "[]"), "[]")
    assert.equal(run(code, "[]"), "[null]")
})
