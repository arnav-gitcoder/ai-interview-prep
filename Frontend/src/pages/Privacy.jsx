import { Link } from "react-router"
import "../style/page.scss"

const Privacy = () => (
    <main className='text-page'>
        <h1>How we handle your data</h1>

        <h2>What we keep</h2>
        <ul>
            <li>Your username, email address and password. The password is stored only in a scrambled form that can't be turned back.</li>
            <li>The text of the resumes, self-descriptions and job descriptions you submit. The files themselves are not kept.</li>
            <li>Your interview plans, quiz questions and results, practice answers, mock interviews, the code you write in the coding round, and feedback.</li>
            <li>One cookie that keeps you logged in for up to 24 hours. We don't use tracking or advertising cookies.</li>
        </ul>

        <h2>Who else processes it</h2>
        <p>
            We send your resume text, self-description, job description, your answers and your code to Google Gemini, which writes your plan, quizzes, interview questions, coding problems, your feedback and your tailored resume.
            Depending on our plan with Google, it may use this text to improve its products. Leave out anything you don't want to share, such as your home address.
        </p>

        <p>If you ask for a new password, the email service Brevo receives your email address to send you the link.</p>

        <p>
            If you speak your answers in a mock interview, your browser turns the sound into text, and some browsers use their maker's online service for that.
            We only receive the text, never the sound. You can always type instead.
        </p>

        <h2>How long we keep it</h2>
        <p>
            We keep it until you delete it. You can delete a single plan on its page, or your whole account on the <Link to="/account">account page</Link>.
            Both take effect at once. Backups can hold a copy for a limited time after that.
        </p>

        <h2>About the AI's answers</h2>
        <p>Scores and feedback are written by AI and can be wrong. They are for practice, and they don't predict whether you will be hired. Check every line of a generated resume before you send it.</p>

        <p><Link to="/">Back to the app</Link></p>
    </main>
)

export default Privacy
