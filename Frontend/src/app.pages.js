import { lazy } from "react";

// Loaded when first opened, so that the login page appears quickly.
export const Home = lazy(() => import("./features/interview/pages/Home"));
export const Interview = lazy(() => import("./features/interview/pages/Interview"));
export const Progress = lazy(() => import("./features/interview/pages/Progress"));
export const Account = lazy(() => import("./features/auth/pages/Account"));
export const Privacy = lazy(() => import("./pages/Privacy"));
