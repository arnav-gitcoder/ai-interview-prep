import { useState } from "react"
import { Link } from "react-router"
import { useAuth } from "../hooks/useAuth"
import { getErrorMessage } from "../../../services/api"
import AiUsage from "../../interview/components/AiUsage"
import "../../../style/page.scss"

const Account = () => {
    const { user, handleDeleteAccount } = useAuth()

    const [ password, setPassword ] = useState("")
    const [ error, setError ] = useState("")
    const [ submitting, setSubmitting ] = useState(false)

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError("")
        setSubmitting(true)
        try {
            await handleDeleteAccount({ password })
        } catch (err) {
            setError(await getErrorMessage(err))
            setSubmitting(false)
        }
    }

    return (
        <main className='text-page'>
            <h1>Your account</h1>
            <p>{user.username} ({user.email})</p>
            <p><Link to="/privacy">How we handle your data</Link></p>

            <h2>AI usage</h2>
            <AiUsage />

            <section className='danger-zone'>
                <h2>Delete account</h2>
                <p>This deletes your account with all your plans, resumes and practice answers. It can't be undone.</p>
                <form onSubmit={handleSubmit}>
                    <label htmlFor='password'>Enter your password to confirm</label>
                    <input
                        value={password}
                        onChange={(e) => { setPassword(e.target.value) }}
                        type='password' id='password' name='password'
                        autoComplete='current-password' required />
                    {error && <p className='form-error' role='alert'>{error}</p>}
                    <button className='danger-button' disabled={submitting}>
                        {submitting ? "Deleting..." : "Delete my account"}
                    </button>
                </form>
            </section>
        </main>
    )
}

export default Account
