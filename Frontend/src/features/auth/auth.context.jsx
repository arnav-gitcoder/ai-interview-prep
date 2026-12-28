import { useEffect, useState } from "react";
import { AuthContext } from "./hooks/useAuth";
import { login, register, logout, getMe, deleteAccount, resetPassword } from "./services/auth.api";
import { api } from "../../services/api";


export const AuthProvider = ({ children }) => {

    const [ user, setUser ] = useState(null)
    const [ loading, setLoading ] = useState(true)
    // Shown on the login page, for example when a session has ended.
    const [ notice, setNotice ] = useState("")

    useEffect(() => {
        getMe()
            .then((data) => setUser(data.user))
            .catch(() => setUser(null))
            .finally(() => setLoading(false))
    }, [])

    // A session can end while the app is open. Protected then shows the login page.
    useEffect(() => {
        const interceptor = api.interceptors.response.use(undefined, (error) => {
            if (error.response?.status === 401) {
                setUser((current) => {
                    if (current) setNotice("Your session has ended. Please log in again.")
                    return null
                })
            }
            return Promise.reject(error)
        })

        return () => api.interceptors.response.eject(interceptor)
    }, [])

    // These throw when the request fails, so the page can show the reason.
    const handleLogin = async (credentials) => {
        const data = await login(credentials)
        setNotice("")
        setUser(data.user)
    }

    const handleRegister = async (details) => {
        const data = await register(details)
        setNotice("")
        setUser(data.user)
    }

    const handleLogout = async () => {
        await logout()
        setUser(null)
    }

    // Ends all sessions, also the one in this browser.
    const handleResetPassword = async (details) => {
        const data = await resetPassword(details)
        setNotice(data.message)
        setUser(null)
    }

    const handleDeleteAccount = async (credentials) => {
        const data = await deleteAccount(credentials)
        setNotice(data.message)
        setUser(null)
    }

    return (
        <AuthContext.Provider value={{ user, loading, notice, handleLogin, handleRegister, handleLogout, handleResetPassword, handleDeleteAccount }} >
            {children}
        </AuthContext.Provider>
    )
}
