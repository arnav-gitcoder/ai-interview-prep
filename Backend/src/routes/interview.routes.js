const express = require("express")
const authMiddleware = require("../middlewares/auth.middleware")
const interviewController = require("../controllers/interview.controller")
const mockInterviewController = require("../controllers/mockInterview.controller")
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
 * @route POST /api/interview/report/:interviewId/quiz
 * @description write new multiple-choice questions for a report.
 * @access private
 */
interviewRouter.post("/report/:interviewId/quiz", authMiddleware.authUser, aiLimiter, interviewController.generateQuizController)


/**
 * @route POST /api/interview/report/:interviewId/mock-interviews
 * @description start a mock interview with random questions of a report, without using the AI.
 * @access private
 */
interviewRouter.post("/report/:interviewId/mock-interviews", authMiddleware.authUser, mockInterviewController.startMockInterviewController)


/**
 * @route POST /api/interview/mock-interviews/:mockInterviewId/answers
 * @description answer the current question, expects questionIndex, part and answer.
 * @access private
 */
interviewRouter.post("/mock-interviews/:mockInterviewId/answers", authMiddleware.authUser, aiLimiter, mockInterviewController.answerMockInterviewController)


/**
 * @route POST /api/interview/mock-interviews/:mockInterviewId/finish
 * @description end a mock interview and rate it.
 * @access private
 */
interviewRouter.post("/mock-interviews/:mockInterviewId/finish", authMiddleware.authUser, aiLimiter, mockInterviewController.finishMockInterviewController)


/**
 * @route GET /api/interview/usage
 * @description get the AI requests left and the tokens used today.
 * @access private
 */
interviewRouter.get("/usage", authMiddleware.authUser, interviewController.getUsageController)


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