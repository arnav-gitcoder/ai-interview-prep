const mongoose = require("mongoose")
const { z } = require("zod")
const { generateCodingProblem, evaluateCode } = require("../services/ai.service")
const { findOwnReport, createForReport } = require("../services/report.service")
const { useAiRequest } = require("../services/usage.service")
const codingChallengeModel = require("../models/codingChallenge.model")
const HttpError = require("../utils/httpError")
const validate = require("../utils/validate")

const problemRequestSchema = z.object({
    language: z.enum(codingChallengeModel.LANGUAGES, "Please choose a language."),
    difficulty: z.enum([ "easy", "medium", "hard" ], "Please choose a difficulty.")
})

const codeSchema = z.object({
    // Spaces at the start of a line matter in code, so nothing is trimmed.
    code: z.string("Please write some code first.")
        .max(10000, "The code can have at most 10000 characters.")
        .refine((code) => code.trim(), "Please write some code first.")
})


/**
 * The challenge as the browser gets it. The solution comes with the feedback.
 */
function challengeForBrowser({ _id, createdAt, language, difficulty, title, statement, examples, constraints, starterCode, code, feedback, solution, approach }) {
    return {
        _id, createdAt, language, difficulty, title, statement, examples, constraints, starterCode, code, feedback,
        ...(feedback && { solution, approach })
    }
}


/**
 * @description Controller to have the AI write a coding problem for a report.
 */
async function createChallengeController(req, res) {
    const { language, difficulty } = validate(problemRequestSchema, req.body)
    const { _id, jobDescription } = await findOwnReport(req.params.interviewId, req.user.id, "jobDescription")

    const earlier = await codingChallengeModel.find({ report: _id }).select("title").sort({ createdAt: -1 }).limit(20).lean()

    await useAiRequest(req.user.id)

    const problem = await generateCodingProblem({
        userId: req.user.id,
        jobDescription,
        language,
        difficulty,
        earlierProblems: earlier.map(({ title }) => title)
    })

    const challenge = await createForReport(codingChallengeModel, { user: req.user.id, report: _id, language, difficulty, ...problem })

    res.status(201).json({
        message: "Coding problem written.",
        challenge: challengeForBrowser(challenge)
    })
}


/**
 * @description Controller to save the user's code and have the AI rate it.
 */
async function submitCodeController(req, res) {
    const { code } = validate(codeSchema, req.body)
    const { challengeId } = req.params

    // Save before asking the AI, so a failure there never loses the code.
    const challenge = mongoose.isValidObjectId(challengeId)
        ? await codingChallengeModel.findOneAndUpdate(
            { _id: challengeId, user: req.user.id },
            { $set: { code, feedback: null } },
            { returnDocument: "after" }
        ).lean()
        : null

    if (!challenge) {
        throw new HttpError(404, "This coding problem could not be found.")
    }

    let feedback

    try {
        await useAiRequest(req.user.id)
        feedback = await evaluateCode({ userId: req.user.id, challenge, code })
    } catch (err) {
        throw err instanceof HttpError ? new HttpError(err.status, `Your code is saved. ${err.message}`) : err
    }

    // Matching on the code keeps this feedback off newer code sent meanwhile.
    await codingChallengeModel.updateOne({ _id: challenge._id, code }, { $set: { feedback } }, { runValidators: true })

    res.status(200).json({
        message: "Code rated.",
        challenge: challengeForBrowser({ ...challenge, feedback })
    })
}

module.exports = { challengeForBrowser, createChallengeController, submitCodeController }
