const mongoose = require("mongoose")
const interviewReportModel = require("../models/interviewReport.model")
const practiceAnswerModel = require("../models/practiceAnswer.model")
const mockInterviewModel = require("../models/mockInterview.model")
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
 * @description Deletes one report with its practice answers and mock interviews.
 */
async function deleteReport(reportId) {
    // The report goes last. If something fails before that, the user can try again.
    await practiceAnswerModel.deleteMany({ report: reportId })
    await mockInterviewModel.deleteMany({ report: reportId })
    await interviewReportModel.deleteOne({ _id: reportId })
}

/**
 * @description Deletes everything a user has created.
 */
async function deleteAllReports(userId) {
    await practiceAnswerModel.deleteMany({ user: userId })
    await mockInterviewModel.deleteMany({ user: userId })
    await interviewReportModel.deleteMany({ user: userId })
}

module.exports = { findOwnReport, deleteReport, deleteAllReports }
