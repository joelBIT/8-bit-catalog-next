import { ReactElement, Suspense } from "react";
import ResetForm from "@/app/_components/auth/ResetForm";

import "./page.css";

/**
 * Change an account password that has been reset. The form reads the reset token from the URL, which needs a Suspense
 * boundary around the component that reads it (see ResetForm). The fallback keeps the page's own layout while that component loads.
 */
export default function ResetPasswordPage(): ReactElement {
    return (
        <Suspense fallback={<main id="resetPasswordPage" />}>
            <ResetForm />
        </Suspense>
    );
}
