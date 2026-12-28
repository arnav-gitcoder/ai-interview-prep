const mongoose = require("mongoose")
const { z } = require("zod")
const { askFollowUp, reviewInterview, generateInterviewQuestions } = require("../services/ai.service")
const { findOwnReport, createForReport } = require("../services/report.service")
const { useAiRequest } = require("../services/usage.service")
const { findWeakAreas } = require("../services/weakAreas.service")
const mockInterviewModel = require("../models/mockInterview.model")
const HttpError = require("../utils/httpError")
const log = require("../utils/log")
const { pickRandom } = require("../utils/random")
const validate = require("../utils/validate")

// Share of technical questions in a mixed interview, which makes 3 of 5
const TECHNICAL_SHARE = 0.6

const oneOf = (values, message, fallback) => z.literal(values, message).default(fallback)

const settingsSchema = z.object({
    type: oneOf([ "mixed", "technical", "behavioral" ], "Please choose a type of interview.", "mixed"),
    count: oneOf([ 3, 5, 8, 10 ], "Please choose 3, 5, 8 or 10 questions.", 5),
    difficulty: oneOf([ "standard", "easy", "hard" ], "Please choose a difficulty.", "standard"),
    focus: oneOf([ "all", "weak" ], "Please choose what to practice.", "all"),
    secondsPerAnswer: oneOf([ 0, 60, 120, 180 ], "Please choose a time limit.", 0)
})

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
function forBrowser({ _id, createdAt, settings, questions, feedback }) {
    return {
        _id,
        createdAt,
        settings,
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
 * Random questions of the report in the wanted number, or null if it has too few.
 */
function takeFromReport(report, { type, count }) {
    const technicalCount = { mixed: Math.ceil(count * TECHNICAL_SHARE), technical: count, behavioral: 0 }[ type ]

    const take = (section, items = [], wanted) => pickRandom(items, wanted).map((item) => ({ ...item, section }))

    const questions = [
        ...take("technical", report.technicalQuestions, technicalCount),
        ...take("behavioral", report.behavioralQuestions, count - technicalCount)
    ]

    return questions.length === count ? pickRandom(questions, count) : null
}

/**
 * The questions for an interview. The AI writes them only when the report can't
 * supply them, which costs one request.
 */
async function chooseQuestions(report, userId, { type, count, difficulty, focus }) {
    const known = difficulty === "standard" && focus === "all" ? takeFromReport(report, { type, count }) : null

    if (known) return known

    const weakAreas = focus === "weak" ? await findWeakAreas(report) : []

    await useAiRequest(userId)

    return generateInterviewQuestions({
        userId,
        resume: report.resume,
        selfDescription: report.selfDescription,
        jobDescription: report.jobDescription,
        type,
        count,
        difficulty,
        weakAreas,
        earlierQuestions: [ ...report.technicalQuestions ?? [], ...report.behavioralQuestions ?? [] ].map((item) => item.question)
    })
}

/**
 * @description Controller to start a mock interview with the chosen settings.
 * An unfinished interview on the same report is replaced.
 */
async function startMockInterviewController(req, res) {
    const { count, ...settings } = validate(settingsSchema, req.body)
    const report = await findOwnReport(
        req.params.interviewId, req.user.id,
        "resume selfDescription jobDescription skillGaps technicalQuestions behavioralQuestions"
    )

    const questions = (await chooseQuestions(report, req.user.id, { count, ...settings })).map((
        { section, question, basedOn, intention, answer }
    ) => ({ section, question, basedOn, intention, modelAnswer: answer }))

    await mockInterviewModel.deleteMany({ report: report._id, feedback: null })
    const interview = await createForReport(mockInterviewModel, { user: req.user.id, report: report._id, settings, questions })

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

    // The filter stops a second click or tab from replacing the answer. A plain null
    // wouldn't: in a list, MongoDB also reads the index as a field name, which is missing.
    const isCurrent = step?.questionIndex === questionIndex && step.part === part
    const { matchedCount } = isCurrent
        ? await mockInterviewModel.updateOne({ _id: interview._id, [ field ]: { $type: "null" } }, { $set: { [ field ]: answer } })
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
