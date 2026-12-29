// Turns technical errors into a sentence that says what to do.

// Whoever put DevLog online has to connect an email service first. The README explains it.
const NO_EMAIL = "DevLog couldn't send the email. Please tell the person who set up DevLog to check its email service.";

const BY_CODE: Record<string, string> = {
    // Database
    "23503": "Something it belongs to was deleted.",
    "23505": "This already exists.",
    "23514": "Something you typed is too long or not allowed.",
    "42501": "You don't have access to this any more.",
    PGRST301: "You were signed out. Please sign in again.",
    PGRST303: "You were signed out. Please sign in again.",
    // Sign-in
    invalid_credentials: "The email or password is not right.",
    email_not_confirmed: "Please open the link in the email we sent you first.",
    user_already_exists: "This email already has an account. Sign in instead.",
    email_exists: "This email already has an account. Sign in instead.",
    weak_password: "Please choose a longer or less common password.",
    same_password: "This is already your password. Please choose a new one.",
    over_email_send_rate_limit: "Too many emails were asked for. Please wait a while and try again.",
    over_request_rate_limit: "Too many tries. Please wait a minute and try again.",
    mfa_verification_failed: "This code is not right. Wait for the next one and try again.",
    mfa_challenge_expired: "This took too long. Please try again.",
    insufficient_aal: "Please sign in again with your code first.",
    session_not_found: "You were signed out. Please sign in again.",
    otp_expired: "This link is too old or was already used. Ask for a new one.",
    email_address_invalid: "Please check the email address.",
    email_address_not_authorized: NO_EMAIL,
    signup_disabled: "New accounts are switched off for this DevLog.",
};

const NO_CONNECTION = /failed to fetch|networkerror|load failed|fetch failed|network request failed/i;

export function messageOf(error: unknown): string {
    const { code, message = "" } = (error ?? {}) as { code?: string; message?: string };
    if (NO_CONNECTION.test(message)) return "There is no connection to DevLog. Check your internet and try again.";
    if (/^error sending .*(email|mail)/i.test(message)) return NO_EMAIL;
    return (code && BY_CODE[code]) || message || "Something went wrong. Please try again.";
}
