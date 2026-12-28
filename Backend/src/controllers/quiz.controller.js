const { z } = require("zod")
const { generateQuiz } = require("../services/ai.service")
const { findOwnReport } = require("../services/report.service")
const { useAiRequest } = require("../services/usage.service")
const { findWeakAreas } = require("../services/weakAreas.service")
const interviewReportModel = require("../models/interviewReport.model")
const quizResultModel = require("../models/quizResult.model")
const HttpError = require("../utils/httpError")
const validate = require("../utils/validate")

// The quiz draws from the newest questions.
const MAX_QUIZ_QUESTIONS = 60

const quizRequestSchema = z.object({
    focus: z.enum([ "all", "weak" ], "Please choose what to practice.").default("all")
})

const resultSchema = z.object({
    answers: z.array(z.object({
        questionId: z.string("This question could not be found.").max(50, "This question could not be found."),
        option: z.string("Please choose an option.").max(1000, "Please choose an option.")
    }), "Please answer the questions first.").min(1, "Please answer the questions first.").max(20, "A round has at most 20 questions.")
})


/**
 * @description Controller to write new quiz questions and add them to the report.
 */
async function generateQuizController(req, res) {
    const { focus } = validate(quizRequestSchema, req.body)
    const report = await findOwnReport(
        req.params.interviewId, req.user.id,
        "resume selfDescription jobDescription quizQuestions skillGaps technicalQuestions behavioralQuestions"
    )
    const { _id, resume, selfDescription, jobDescription, quizQuestions = [] } = report

    const weakAreas = focus === "weak" ? await findWeakAreas(report) : []

    await useAiRequest(req.user.id)

    const newQuestions = await generateQuiz({
        userId: req.user.id,
        resume,
        selfDescription,
        jobDescription,
        weakAreas,
        earlierQuestions: quizQuestions.map((item) => item.question)
    })

    const updated = await interviewReportModel.findOneAndUpdate(
        { _id },
        { $push: { quizQuestions: { $each: newQuestions, $slice: -MAX_QUIZ_QUESTIONS } } },
        { returnDocument: "after", runValidators: true }
    ).select("quizQuestions")

    if (!updated) {
        throw new HttpError(404, "Interview report not found.")
    }

    res.status(201).json({
        message: "Quiz questions written.",
        quizQuestions: updated.quizQuestions
    })
}


/**
 * @description Controller to save a finished round. The browser sends which options
 * were chosen, and the server decides which of them were right.
 */
async function saveQuizResultController(req, res) {
    const { answers } = validate(resultSchema, req.body)
    const { _id, quizQuestions = [] } = await findOwnReport(req.params.interviewId, req.user.id, "quizQuestions")

    const chosen = new Map(answers.map(({ questionId, option }) => [ questionId, option ]))

    const checked = quizQuestions
        .filter((item) => chosen.has(String(item._id)))
        .map((item) => ({ topic: item.topic, correct: item.options[ item.correctIndex ] === chosen.get(String(item._id)) }))

    if (checked.length === 0) {
        throw new HttpError(404, "These questions could not be found.")
    }

    const score = Math.round(checked.filter(({ correct }) => correct).length / checked.length * 100)

    await quizResultModel.create({ user: req.user.id, report: _id, score, answers: checked })

    res.status(201).json({
        message: "Result saved.",
        score
    })
}

module.exports = { generateQuizController, saveQuizResultController }
