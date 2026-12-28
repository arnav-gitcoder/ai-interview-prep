import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router'
import "../auth.form.scss"
import { getOptions } from '../services/auth.api'
import { useAuth } from '../hooks/useAuth'
import { getErrorMessage } from '../../../services/api'
import Loading from '../../../components/Loading'

const Login = () => {

    const { user, loading, notice, handleLogin } = useAuth()

    const [ email, setEmail ] = useState("")
    const [ password, setPassword ] = useState("")
    const [ error, setError ] = useState("")
    const [ submitting, setSubmitting ] = useState(false)

    // Only sites that can send email offer a new password.
    const [ canReset, setCanReset ] = useState(false)

    useEffect(() => {
        getOptions().then((options) => setCanReset(options.passwordReset), () => {})
    }, [])

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError("")
        setSubmitting(true)
        try {
            await handleLogin({ email, password })
        } catch (err) {
            setError(await getErrorMessage(err))
        } finally {
            setSubmitting(false)
        }
    }

    if (loading) {
        return <Loading />
    }

    if (user) {
        return <Navigate to='/' replace />
    }


    return (
        <main className='auth-page'>
            <div className="form-container">
                <h1>Login</h1>
                {notice && <p className='form-notice' role='status'>{notice}</p>}
                <form onSubmit={handleSubmit}>
                    <div className="input-group">
                        <label htmlFor="email">Email</label>
                        <input
                            value={email}
                            onChange={(e) => { setEmail(e.target.value) }}
                            type="email" id="email" name='email' placeholder='Enter email address'
                            autoComplete='email' required />
                    </div>
                    <div className="input-group">
                        <label htmlFor="password">Password</label>
                        <input
                            value={password}
                            onChange={(e) => { setPassword(e.target.value) }}
                            type="password" id="password" name='password' placeholder='Enter password'
                            autoComplete='current-password' required />
                    </div>
                    {error && <p className='form-error' role='alert'>{error}</p>}
                    <button className='button primary-button' disabled={submitting}>
                        {submitting ? "Logging in..." : "Login"}
                    </button>
                </form>
                {canReset && <p><Link to="/forgot-password">Forgot your password?</Link></p>}
                <Link to="/demo" className='demo-link'>Try the demo, no account needed</Link>
                <p>Don't have an account? <Link to="/register">Register</Link> </p>
            </div>
        </main>
    )
}

export default Login
