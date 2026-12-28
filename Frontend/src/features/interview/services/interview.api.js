import { api, AI_TIMEOUT } from "../../../services/api"
import { refreshUsage } from "../usage"

/**
 * Sends a request that uses the AI, and updates the usage shown on the page.
 */
async function postToAi(url, body, config) {
    try {
        return await api.post(url, body, { timeout: AI_TIMEOUT, ...config })
    } finally {
        refreshUsage()
    }
}


/**
 * @description Service to generate interview report based on job description plus a resume, a self description, or both.
 */
export const generateInterviewReport = async ({ jobDescription, selfDescription, resumeFile }) => {

    const formData = new FormData()
    formData.append("jobDescription", jobDescription)
    formData.append("selfDescription", selfDescription)

    if (resumeFile) {
        formData.append("resume", resumeFile)
    }

    const response = await postToAi("/api/interview/", formData)

    return response.data

}


/**
 * @description Service to read the text of a job description file.
 */
export const readJobDescription = async (file) => {

    const formData = new FormData()
    formData.append("jobDescription", file)

    const response = await api.post("/api/interview/job-description", formData)

    return response.data.text
}


/**
 * @description Service to get interview report by interviewId.
 */
export const getInterviewReportById = async (interviewId) => {
    const response = await api.get(`/api/interview/report/${interviewId}`)

    return response.data
}


/**
 * @description Service to delete an interview report with its practice answers.
 */
export const deleteInterviewReport = async (interviewId) => {
    const response = await api.delete(`/api/interview/report/${interviewId}`)

    return response.data
}


/**
 * @description Service to save a practice answer and get feedback on it. section is "technical" or "behavioral".
 */
export const submitAnswer = async ({ interviewId, section, questionIndex, answer }) => {
    const response = await postToAi(`/api/interview/report/${interviewId}/answers`, { section, questionIndex, answer })

    return response.data
}


/**
 * @description Service to write new quiz questions for a report. Returns all its quiz questions.
 */
export const generateQuiz = async (interviewId) => {
    const response = await postToAi(`/api/interview/report/${interviewId}/quiz`)

    return response.data.quizQuestions
}


/**
 * @description Service to start a mock interview with random questions of a report.
 */
export const startMockInterview = async (interviewId) => {
    const response = await api.post(`/api/interview/report/${interviewId}/mock-interviews`)

    return response.data.mockInterview
}


/**
 * @description Service to answer the current question of a mock interview. An empty answer skips it.
 */
export const answerMockInterview = async ({ mockInterviewId, step, answer }) => {
    const response = await postToAi(`/api/interview/mock-interviews/${mockInterviewId}/answers`, { ...step, answer })

    return response.data.mockInterview
}


/**
 * @description Service to end a mock interview and get it rated.
 */
export const finishMockInterview = async (mockInterviewId) => {
    const response = await postToAi(`/api/interview/mock-interviews/${mockInterviewId}/finish`)

    return response.data.mockInterview
}


/**
 * @description Service to get all interview reports of logged in user.
 */
export const getAllInterviewReports = async () => {
    const response = await api.get("/api/interview/")

    return response.data
}


/**
 * @description Service to generate resume pdf based on user self description, resume content and job description.
 */
export const generateResumePdf = async ({ interviewReportId }) => {
    const response = await postToAi(`/api/interview/resume/pdf/${interviewReportId}`, null, { responseType: "blob" })

    return response.data
}
