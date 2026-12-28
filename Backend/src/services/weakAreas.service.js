const practiceAnswerModel = require("../models/practiceAnswer.model")
const mockInterviewModel = require("../models/mockInterview.model")
const quizResultModel = require("../models/quizResult.model")
const HttpError = require("../utils/httpError")
const { summarizeTopics } = require("../utils/topics")

// Scores and shares of right answers below this count as weak.
const WEAK_BELOW = 60
const MAX_AREAS = 10
const MAX_ROUNDS = 20

const describe = ({ basedOn, question }) => basedOn || question

/**
 * @description What the user should practice for one report: first what they got
 * wrong, then the skills that the resume doesn't show.
 */
async function findWeakAreas(report) {
    const newest = (model) => model.find({ report: report._id }).sort({ createdAt: -1 }).limit(MAX_ROUNDS).lean()

    const [ answers, interviews, quizResults ] = await Promise.all([
        practiceAnswerModel.find({ report: report._id }).lean(),
        newest(mockInterviewModel),
        newest(quizResultModel)
    ])

    const weakTopics = summarizeTopics(quizResults)
        .filter(({ correct, total }) => correct / total * 100 < WEAK_BELOW)
        .map(({ topic }) => topic)

    const weakAnswers = answers
        .filter(({ feedback }) => feedback && feedback.score < WEAK_BELOW)
        .map(({ section, questionIndex }) => report[ `${section}Questions` ]?.[ questionIndex ])
        .filter(Boolean)
        .map(describe)

    const weakInterviewAnswers = interviews.flatMap(({ questions, feedback }) => (
        feedback ? questions.filter((item, index) => feedback.questions[ index ]?.score < WEAK_BELOW).map(describe) : []
    ))

    const gaps = (report.skillGaps ?? []).map(({ skill }) => skill)

    const areas = [ ...new Set([ ...weakTopics, ...weakAnswers, ...weakInterviewAnswers, ...gaps ]) ].slice(0, MAX_AREAS)

    if (areas.length === 0) {
        throw new HttpError(400, "No weak areas were found yet. Finish a quiz or a mock interview first.")
    }

    return areas
}

module.exports = { findWeakAreas }
