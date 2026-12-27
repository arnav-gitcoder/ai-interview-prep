const interviewReportModel = require("../models/interviewReport.model")
const practiceAnswerModel = require("../models/practiceAnswer.model")

/**
 * @description Deletes one report with its practice answers.
 */
async function deleteReport(reportId) {
    // The report goes last. If something fails before that, the user can try again.
    await practiceAnswerModel.deleteMany({ report: reportId })
    await interviewReportModel.deleteOne({ _id: reportId })
}

/**
 * @description Deletes everything a user has created.
 */
async function deleteAllReports(userId) {
    await practiceAnswerModel.deleteMany({ user: userId })
    await interviewReportModel.deleteMany({ user: userId })
}

module.exports = { deleteReport, deleteAllReports }
