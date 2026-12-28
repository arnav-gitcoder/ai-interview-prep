import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import "../auth.form.scss"
import { useAuth } from '../hooks/useAuth'
import { getErrorMessage } from '../../../services/api'

/**
 * Opened from the link in the email, which carries the token after the "#".
 */
const ResetPassword = () => {

    const { handleResetPassword } = useAuth()
    const token = useLocation().hash.slice(1)
    const navigate = useNavigate()

    const [ password, setPassword ] = useState("")
    const [ error, setError ] = useState("")
    const [ submitting, setSubmitting ] = useState(false)

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError("")
        setSubmitting(true)
        try {
            await handleResetPassword({ token, password })
            navigate('/login', { replace: true })
        } catch (err) {
            setError(await getErrorMessage(err))
            setSubmitting(false)
        }
    }

    return (
        <main className='auth-page'>
            <div className="form-container">
                <h1>Set a new password</h1>
                {token ? (
                    <form onSubmit={handleSubmit}>
                        <div className="input-group">
                            <label htmlFor="password">New password</label>
                            <input
                                value={password}
                                onChange={(e) => { setPassword(e.target.value) }}
                                type="password" id="password" name='password' placeholder='At least 8 characters'
                                autoComplete='new-password' minLength={8} required />
                        </div>
                        {error && <p className='form-error' role='alert'>{error}</p>}
                        <button className='button primary-button' disabled={submitting}>
                            {submitting ? "Saving..." : "Save password"}
                        </button>
                    </form>
                ) : (
                    <p className='form-error' role='alert'>This link is not complete. Please open it from the email again.</p>
                )}
                <p><Link to="/forgot-password">Ask for a new link</Link></p>
            </div>
        </main>
    )
}

export default ResetPassword
