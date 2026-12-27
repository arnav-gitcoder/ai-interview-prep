import { createBrowserRouter, Navigate } from "react-router";
import Login from "./features/auth/pages/Login";
import Register from "./features/auth/pages/Register";
import Protected from "./features/auth/components/Protected";
import Page from "./components/Page";
import ErrorPage from "./pages/ErrorPage";
import { Home, Interview, Account, Privacy } from "./app.pages";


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
