const mongoose = require("mongoose")
const interviewReportModel = require("../models/interviewReport.model")
const practiceAnswerModel = require("../models/practiceAnswer.model")
const mockInterviewModel = require("../models/mockInterview.model")
const quizResultModel = require("../models/quizResult.model")
const codingChallengeModel = require("../models/codingChallenge.model")
const HttpError = require("../utils/httpError")

/**
 * @description Finds a report only if it belongs to the logged in user.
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
 * @description Saves something the AI wrote for a report. The AI can take minutes, and
 * the user may have deleted the report or the account in that time.
 */
async function createForReport(model, data) {
    await findOwnReport(data.report, data.user, "_id")

    return model.create(data)
}

// Everything that belongs to a report
const PRACTICE_MODELS = [ practiceAnswerModel, mockInterviewModel, quizResultModel, codingChallengeModel ]

/**
 * @description Deletes one report with everything the user practiced on it.
 */
async function deleteReport(reportId) {
    // The report goes last. If something fails before that, the user can try again.
    await Promise.all(PRACTICE_MODELS.map((model) => model.deleteMany({ report: reportId })))
    await interviewReportModel.deleteOne({ _id: reportId })
}

/**
 * @description Deletes everything a user has created.
 */
async function deleteAllReports(userId) {
    await Promise.all(PRACTICE_MODELS.map((model) => model.deleteMany({ user: userId })))
    await interviewReportModel.deleteMany({ user: userId })
}

module.exports = { findOwnReport, createForReport, deleteReport, deleteAllReports }
