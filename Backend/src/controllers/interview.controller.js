const mongoose = require("mongoose")
const { z } = require("zod")
const { generateInterviewReport, generateResumePdf, evaluateAnswer } = require("../services/ai.service")
const { extractResumeText, extractJobDescriptionText } = require("../services/resume.service")
const { deleteReport } = require("../services/report.service")
const { useAiRequest } = require("../services/usage.service")
const interviewReportModel = require("../models/interviewReport.model")
const practiceAnswerModel = require("../models/practiceAnswer.model")
const HttpError = require("../utils/httpError")
const validate = require("../utils/validate")

// The browser never needs these back, so they stay on the server.
const WITHOUT_PRIVATE_TEXT = "-resume -selfDescription -jobDescription -user -__v"

const reportRequestSchema = z.object({
    jobDescription: z.string("Please add a job description.").trim()
        .min(1, "Please add a job description.")
        .max(10000, "The job description can have at most 10000 characters."),
    selfDescription: z.string("The self description must be text.").trim()
        .max(5000, "The self description can have at most 5000 characters.")
        .default("")
})

const answerRequestSchema = z.object({
    section: z.enum([ "technical", "behavioral" ], "This question could not be found."),
    questionIndex: z.int("This question could not be found.").min(0, "This question could not be found."),
    answer: z.string("Please write an answer.").trim()
        .min(20, "Please write at least a sentence or two.")
        .max(5000, "The answer can have at most 5000 characters.")
})


/**
 * Finds a report only if it belongs to the logged in user.
 */
async function findOwnReport(reportId, userId, fields) {
    const interviewReport = mongoose.isValidObjectId(reportId)
        ? await interviewReportModel.findOne({ _id: reportId, user: userId }).select(fields).lean()
        : null

    if (!interviewReport) {
        throw new HttpError(404, "Interview report not found.")
    }

    return interviewReport
}

/**
 * Fills in lists that a damaged record lacks, so the rest of it can still be shown.
 */
const withAllLists = (interviewReport) => ({
    technicalQuestions: [],
    behavioralQuestions: [],
    skillGaps: [],
    preparationPlan: [],
    ...interviewReport
})


/**
 * @description Controller to read the text of a job description file. Nothing is
 * stored: the text goes back into the form, where the user can check and edit it.
 */
async function readJobDescriptionController(req, res) {

    if (!req.file) {
        throw new HttpError(400, "Please choose a PDF or DOCX file.")
    }

    res.status(200).json({
        message: "Job description read successfully.",
        text: await extractJobDescriptionText(req.file.buffer)
    })
}


/**
 * @description Controller to generate interview report based on user self description, resume and job description.
 */
async function generateInterViewReportController(req, res) {

    const { jobDescription, selfDescription } = validate(reportRequestSchema, req.body)

    if (!req.file && !selfDescription) {
        throw new HttpError(400, "Please upload a resume or write a short self description.")
    }

    const resume = req.file ? await extractResumeText(req.file.buffer) : ""

    await useAiRequest(req.user.id)

    const interViewReportByAi = await generateInterviewReport({
        resume,
        selfDescription,
        jobDescription
    })

    const { _id } = await interviewReportModel.create({
        ...interViewReportByAi,
        user: req.user.id,
        resume,
        selfDescription,
        jobDescription
    })

    res.status(201).json({
        message: "Interview report generated successfully.",
        interviewReport: { _id }
    })

}

/**
 * @description Controller to get interview report by interviewId, with the user's practice answers.
 */
async function getInterviewReportByIdController(req, res) {

    const interviewReport = await findOwnReport(req.params.interviewId, req.user.id, WITHOUT_PRIVATE_TEXT)

    const answers = await practiceAnswerModel.find({ report: interviewReport._id })
        .select("section questionIndex answer feedback -_id").lean()

    res.status(200).json({
        message: "Interview report fetched successfully.",
        interviewReport: withAllLists(interviewReport),
        answers
    })
}


/** 
 * @description Controller to get all interview reports of logged in user.
 */
async function getAllInterviewReportsController(req, res) {
    const interviewReports = await interviewReportModel.find({ user: req.user.id }).sort({ createdAt: -1 }).select("title matchScore createdAt").lean()

    res.status(200).json({
        message: "Interview reports fetched successfully.",
        interviewReports
    })
}


/**
 * @description Controller to delete an interview report with its practice answers.
 */
async function deleteInterviewReportController(req, res) {
    const { _id } = await findOwnReport(req.params.interviewId, req.user.id, "_id")

    await deleteReport(_id)

    res.status(200).json({
        message: "Interview report deleted."
    })
}


/**
 * @description Controller to save a practice answer and have the AI rate it.
 */
async function submitAnswerController(req, res) {
    const { section, questionIndex, answer } = validate(answerRequestSchema, req.body)

    const report = await findOwnReport(req.params.interviewId, req.user.id, "technicalQuestions behavioralQuestions")

    const questions = section === "technical" ? report.technicalQuestions : report.behavioralQuestions
    const item = questions?.[ questionIndex ]

    if (!item) {
        throw new HttpError(404, "This question could not be found.")
    }

    // Save before asking the AI, so a failure there never loses the answer.
    const saved = await practiceAnswerModel.findOneAndUpdate(
        { report: report._id, section, questionIndex },
        { $set: { user: req.user.id, answer, feedback: null } },
        { upsert: true, returnDocument: "after", runValidators: true }
    )

    let feedback

    try {
        await useAiRequest(req.user.id)
        feedback = await evaluateAnswer({
            section,
            question: item.question,
            intention: item.intention,
            modelAnswer: item.answer,
            answer
        })
    } catch (err) {
        throw err instanceof HttpError ? new HttpError(err.status, `Your answer is saved. ${err.message}`) : err
    }

    // Matching on the answer keeps this feedback off a newer answer sent meanwhile.
    await practiceAnswerModel.updateOne({ _id: saved._id, answer }, { $set: { feedback } }, { runValidators: true })

    res.status(200).json({
        message: "Answer rated.",
        answer: { section, questionIndex, answer, feedback }
    })
}


/**
 * @description Controller to generate resume PDF based on user self description, resume and job description.
 */
async function generateResumePdfController(req, res) {

    const { _id, resume, jobDescription, selfDescription } = await findOwnReport(req.params.interviewReportId, req.user.id, "resume jobDescription selfDescription")

    await useAiRequest(req.user.id)

    const pdfBuffer = await generateResumePdf({ resume, jobDescription, selfDescription })

    res.set({
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename=resume_${_id}.pdf`
    })

    res.send(Buffer.from(pdfBuffer))
}

module.exports = {
    readJobDescriptionController,
    generateInterViewReportController,
    getInterviewReportByIdController,
    getAllInterviewReportsController,
    deleteInterviewReportController,
    submitAnswerController,
    generateResumePdfController
}
