import { useState } from 'react'
import { Link } from 'react-router'
import "../auth.form.scss"
import { forgotPassword } from '../services/auth.api'
import { getErrorMessage } from '../../../services/api'

const ForgotPassword = () => {

    const [ email, setEmail ] = useState("")
    const [ notice, setNotice ] = useState("")
    const [ error, setError ] = useState("")
    const [ submitting, setSubmitting ] = useState(false)

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError("")
        setSubmitting(true)
        try {
            const data = await forgotPassword({ email })
            setNotice(data.message)
        } catch (err) {
            setError(await getErrorMessage(err))
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <main className='auth-page'>
            <div className="form-container">
                <h1>Forgot your password?</h1>
                {notice ? (
                    <p className='form-notice' role='status'>{notice} Look in your spam folder too.</p>
                ) : (
                    <form onSubmit={handleSubmit}>
                        <p className='form-hint'>Enter the email address of your account, and we'll send you a link to set a new password.</p>
                        <div className="input-group">
                            <label htmlFor="email">Email</label>
                            <input
                                value={email}
                                onChange={(e) => { setEmail(e.target.value) }}
                                type="email" id="email" name='email' placeholder='Enter email address'
                                autoComplete='email' required />
                        </div>
                        {error && <p className='form-error' role='alert'>{error}</p>}
                        <button className='button primary-button' disabled={submitting}>
                            {submitting ? "Sending..." : "Send the link"}
                        </button>
                    </form>
                )}
                <p><Link to="/login">Back to login</Link></p>
            </div>
        </main>
    )
}

export default ForgotPassword
