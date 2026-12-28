const interviewReportModel = require("../models/interviewReport.model")
const practiceAnswerModel = require("../models/practiceAnswer.model")
const mockInterviewModel = require("../models/mockInterview.model")
const quizResultModel = require("../models/quizResult.model")
const codingChallengeModel = require("../models/codingChallenge.model")
const { summarizeTopics } = require("../utils/topics")

// The newest results of each kind. Enough for a chart, and the page stays fast.
const MAX_RESULTS = 100
const CRITERIA = [ "relevance", "substance", "detail", "structure" ]

const average = (numbers) => numbers.reduce((sum, number) => sum + number, 0) / numbers.length

/**
 * @description The scores of a user over all reports, oldest first, with their
 * quiz topics and the average rating of their answers.
 */
async function getProgress(userId) {
    const newest = (model, filter, date = "createdAt") => (
        model.find({ user: userId, ...filter }).sort({ [ date ]: -1 }).limit(MAX_RESULTS).lean()
    )
    const rated = { feedback: { $ne: null } }

    const [ reports, quizResults, interviews, challenges, answers ] = await Promise.all([
        interviewReportModel.find({ user: userId }).select("title").lean(),
        newest(quizResultModel),
        newest(mockInterviewModel, rated),
        newest(codingChallengeModel, rated, "updatedAt"),
        newest(practiceAnswerModel, rated, "updatedAt")
    ])

    const titles = new Map(reports.map(({ _id, title }) => [ String(_id), title ]))

    const toScore = (kind, score, date, { _id, report }) => ({ id: _id, kind, score, date, reportId: report, title: titles.get(String(report)) ?? "" })

    const scores = [
        ...quizResults.map((item) => toScore("quiz", item.score, item.createdAt, item)),
        ...interviews.map((item) => toScore("interview", item.feedback.score, item.createdAt, item)),
        ...challenges.map((item) => toScore("coding", item.feedback.score, item.updatedAt, item))
    ].sort((a, b) => a.date - b.date)

    // One set of ratings for each answer. Skipped questions say nothing about a skill.
    const ratings = [
        ...answers.map(({ feedback }) => Object.fromEntries(CRITERIA.map((name) => [ name, feedback.criteria[ name ].rating ]))),
        ...interviews.flatMap(({ questions, feedback }) => feedback.questions.filter((item, index) => questions[ index ]?.answer))
    ]

    return {
        scores,
        topics: summarizeTopics(quizResults),
        answerCount: ratings.length,
        criteria: ratings.length === 0 ? null : Object.fromEntries(
            CRITERIA.map((name) => [ name, Math.round(average(ratings.map((item) => item[ name ])) * 10) / 10 ])
        )
    }
}

module.exports = { getProgress }
