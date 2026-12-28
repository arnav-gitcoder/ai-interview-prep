const express = require("express")
const authMiddleware = require("../middlewares/auth.middleware")
const interviewController = require("../controllers/interview.controller")
const { upload } = require("../middlewares/file.middleware")
const { aiLimiter } = require("../middlewares/rateLimit.middleware")

const interviewRouter = express.Router()



/**
 * @route POST /api/interview/
 * @description generate new interview report on the basis of job description plus a resume (PDF or DOCX), a self description, or both.
 * @access private
 */
interviewRouter.post("/", authMiddleware.authUser, aiLimiter, upload.single("resume"), interviewController.generateInterViewReportController)

/**
 * @route POST /api/interview/job-description
 * @description read the text of a job description file (PDF or DOCX), without using the AI.
 * @access private
 */
interviewRouter.post("/job-description", authMiddleware.authUser, aiLimiter, upload.single("jobDescription"), interviewController.readJobDescriptionController)

/**
 * @route GET /api/interview/report/:interviewId
 * @description get interview report by interviewId.
 * @access private
 */
interviewRouter.get("/report/:interviewId", authMiddleware.authUser, interviewController.getInterviewReportByIdController)


/**
 * @route DELETE /api/interview/report/:interviewId
 * @description delete a report and its practice answers.
 * @access private
 */
interviewRouter.delete("/report/:interviewId", authMiddleware.authUser, interviewController.deleteInterviewReportController)


/**
 * @route POST /api/interview/report/:interviewId/answers
 * @description save a practice answer to a question and rate it, expects section, questionIndex and answer.
 * @access private
 */
interviewRouter.post("/report/:interviewId/answers", authMiddleware.authUser, aiLimiter, interviewController.submitAnswerController)


/**
 * @route GET /api/interview/
 * @description get all interview reports of logged in user.
 * @access private
 */
interviewRouter.get("/", authMiddleware.authUser, interviewController.getAllInterviewReportsController)


/**
 * @route POST /api/interview/resume/pdf/:interviewReportId
 * @description generate resume pdf on the basis of user self description, resume content and job description.
 * @access private
 */
interviewRouter.post("/resume/pdf/:interviewReportId", authMiddleware.authUser, aiLimiter, interviewController.generateResumePdfController)



module.exports = interviewRouter