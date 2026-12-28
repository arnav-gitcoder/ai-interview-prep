import axios from "axios"
import { DemoError } from "../features/interview/demo"

const SECOND = 1000

export const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || "",
    withCredentials: true,
    timeout: 30 * SECOND,
})

/**
 * For requests that wait for the AI, which can take a few minutes when it is busy.
 */
export const AI_TIMEOUT = 240 * SECOND

/**
 * Turns a failed request into a message for the user.
 */
export async function getErrorMessage(error) {
    if (error instanceof DemoError) {
        return error.message
    }

    if (error.code === "ECONNABORTED") {
        return "This is taking too long. Please try again in a few minutes."
    }

    if (!error.response) {
        return "The server could not be reached. Please check your connection and try again."
    }

    let data = error.response.data

    // A failed PDF download delivers its error as a Blob.
    if (data instanceof Blob) {
        try {
            data = JSON.parse(await data.text())
        } catch {
            data = null
        }
    }

    return data?.message || "Something went wrong. Please try again."
}
