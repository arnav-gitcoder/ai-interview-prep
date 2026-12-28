import { createBrowserRouter, Navigate } from "react-router";
import Login from "./features/auth/pages/Login";
import Register from "./features/auth/pages/Register";
import ForgotPassword from "./features/auth/pages/ForgotPassword";
import ResetPassword from "./features/auth/pages/ResetPassword";
import Protected from "./features/auth/components/Protected";
import Page from "./components/Page";
import DemoPage from "./components/DemoPage";
import ErrorPage from "./pages/ErrorPage";
import { Home, Interview, Progress, Account, Privacy } from "./app.pages";


export const router = createBrowserRouter([
    {
        element: <Page />,
        errorElement: <ErrorPage />,
        children: [
            {
                path: "/login",
                element: <Login />
            },
            {
                path: "/register",
                element: <Register />
            },
            {
                path: "/forgot-password",
                element: <ForgotPassword />
            },
            {
                path: "/reset-password",
                element: <ResetPassword />
            },
            {
                path: "/demo",
                element: <DemoPage><Interview isDemo /></DemoPage>
            },
            {
                path: "/demo/progress",
                element: <DemoPage><Progress isDemo /></DemoPage>
            },
            {
                path: "/privacy",
                element: <Privacy />
            },
            {
                path: "/",
                element: <Protected><Home /></Protected>
            },
            {
                path: "/interview/:interviewId",
                element: <Protected><Interview /></Protected>
            },
            {
                path: "/progress",
                element: <Protected><Progress /></Protected>
            },
            {
                path: "/account",
                element: <Protected><Account /></Protected>
            },
            {
                path: "*",
                element: <Navigate to="/" replace />
            }
        ]
    }
])
