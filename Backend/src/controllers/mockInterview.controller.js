const mongoose = require("mongoose")
const { z } = require("zod")
const { askFollowUp, reviewInterview } = require("../services/ai.service")
const { findOwnReport } = require("../services/report.service")
const { useAiRequest } = require("../services/usage.service")
const mockInterviewModel = require("../models/mockInterview.model")
const HttpError = require("../utils/httpError")
const log = require("../utils/log")
const { pickRandom } = require("../utils/random")
const validate = require("../utils/validate")

const TECHNICAL_COUNT = 3
const BEHAVIORAL_COUNT = 2

const answerSchema = z.object({
    questionIndex: z.int("This question could not be found.").min(0, "This question could not be found."),
    part: z.enum([ "answer", "followUpAnswer" ], "This question could not be found."),
    // Empty when the user skips the question
    answer: z.string("Please write an answer.").trim()
        .max(5000, "The answer can have at most 5000 characters.")
})


/**
 * What the user has to answer next, or null when the interview is over.
 */
function findNextStep(questions) {
    for (const [ questionIndex, item ] of questions.entries()) {
        if (item.answer === null) return { questionIndex, part: "answer" }
        if (item.followUp && item.followUpAnswer === null) return { questionIndex, part: "followUpAnswer" }
    }

    return null
}

/**
 * The interview as the browser gets it. Model answers come with the results.
 */
function forBrowser({ _id, createdAt, questions, feedback }) {
    return {
        _id,
        createdAt,
        feedback,
        nextStep: feedback ? null : findNextStep(questions),
        questions: questions.map(({ section, question, modelAnswer, answer, reply, followUp, followUpAnswer }) => ({
            section, question, answer, reply, followUp, followUpAnswer,
            ...(feedback && { modelAnswer })
        }))
    }
}

async function findOwnInterview(mockInterviewId, userId) {
    const interview = mongoose.isValidObjectId(mockInterviewId)
        ? await mockInterviewModel.findOne({ _id: mockInterviewId, user: userId }).lean()
        : null

    if (!interview) {
        throw new HttpError(404, "Interview not found.")
    }

    return interview
}


/**
 * @description Controller to start a mock interview with random questions of a report.
 * An unfinished interview on the same report is replaced.
 */
async function startMockInterviewController(req, res) {
    const report = await findOwnReport(req.params.interviewId, req.user.id, "technicalQuestions behavioralQuestions")

    const take = (section, items = [], count) => pickRandom(items, count).map(({ question, intention, answer }) => ({
        section, question, intention, modelAnswer: answer
    }))

    const questions = pickRandom([
        ...take("technical", report.technicalQuestions, TECHNICAL_COUNT),
        ...take("behavioral", report.behavioralQuestions, BEHAVIORAL_COUNT)
    ], TECHNICAL_COUNT + BEHAVIORAL_COUNT)

    if (questions.length === 0) {
        throw new HttpError(400, "This plan has no questions to ask.")
    }

    await mockInterviewModel.deleteMany({ report: report._id, feedback: null })
    const interview = await mockInterviewModel.create({ user: req.user.id, report: report._id, questions })

    res.status(201).json({
        message: "Interview started.",
        mockInterview: forBrowser(interview)
    })
}


/**
 * Lets the interviewer react to an answer. An interview has to go on, so when the
 * AI is slow, fails or is over its limit, the next question simply follows.
 */
async function react(userId, { section, question, intention }, answer) {
    try {
        await useAiRequest(userId)
        return await askFollowUp({ userId, section, question, intention, answer })
    } catch (err) {
        log.warn("follow_up_skipped", { reason: err.name })
        return { reply: null, followUp: null }
    }
}

/**
 * @description Controller to save the answer to the current question, and get the next one.
 */
async function answerMockInterviewController(req, res) {
    const { questionIndex, part, answer } = validate(answerSchema, req.body)
    const interview = await findOwnInterview(req.params.mockInterviewId, req.user.id)

    const step = interview.feedback ? null : findNextStep(interview.questions)
    const field = `questions.${questionIndex}.${part}`

    // The filter on null stops a second click or tab from replacing the answer.
    const isCurrent = step?.questionIndex === questionIndex && step.part === part
    const { matchedCount } = isCurrent
        ? await mockInterviewModel.updateOne({ _id: interview._id, [ field ]: null }, { $set: { [ field ]: answer } })
        : { matchedCount: 0 }

    if (matchedCount === 0) {
        throw new HttpError(409, "This question was already answered. Please refresh the page.")
    }

    const item = interview.questions[ questionIndex ]
    item[ part ] = answer

    if (part === "answer" && answer) {
        const { reply, followUp } = await react(req.user.id, item, answer)

        Object.assign(item, { reply, followUp })
        await mockInterviewModel.updateOne({ _id: interview._id }, {
            $set: { [ `questions.${questionIndex}.reply` ]: reply, [ `questions.${questionIndex}.followUp` ]: followUp }
        })
    }

    res.status(200).json({
        message: "Answer saved.",
        mockInterview: forBrowser(interview)
    })
}


/**
 * @description Controller to end a mock interview and have the AI rate it. Questions
 * that weren't reached are left out, and skipped questions count as zero.
 */
async function finishMockInterviewController(req, res) {
    const interview = await findOwnInterview(req.params.mockInterviewId, req.user.id)

    if (!interview.feedback) {
        const questions = interview.questions.filter((item) => item.answer !== null)

        if (!questions.some((item) => item.answer)) {
            throw new HttpError(400, "Please answer at least one question first.")
        }

        await useAiRequest(req.user.id)
        const feedback = await reviewInterview({ userId: req.user.id, questions })

        await mockInterviewModel.updateOne({ _id: interview._id }, { $set: { questions, feedback } }, { runValidators: true })
        Object.assign(interview, { questions, feedback })
    }

    res.status(200).json({
        message: "Interview rated.",
        mockInterview: forBrowser(interview)
    })
}

module.exports = {
    forBrowser,
    startMockInterviewController,
    answerMockInterviewController,
    finishMockInterviewController
}
