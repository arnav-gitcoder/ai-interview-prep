import { api, AI_TIMEOUT } from "../../../services/api"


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

    const response = await api.post("/api/interview/", formData, { timeout: AI_TIMEOUT })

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
    const response = await api.post(`/api/interview/report/${interviewId}/answers`, { section, questionIndex, answer }, {
        timeout: AI_TIMEOUT
    })

    return response.data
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
    const response = await api.post(`/api/interview/resume/pdf/${interviewReportId}`, null, {
        responseType: "blob",
        timeout: AI_TIMEOUT
    })

    return response.data
}
