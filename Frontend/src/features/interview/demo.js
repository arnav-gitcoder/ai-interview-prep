/**
 * The sample plan that visitors can open without an account. Its content is in
 * demoPlan.js. Every id in it starts with this one.
 */
export const DEMO_ID = "demo"

/**
 * Thrown when a visitor of the sample plan uses something that needs the AI.
 */
export class DemoError extends Error {
    constructor() {
        super("This is a sample, so the AI is off here. Create a free account to use it.")
    }
}
