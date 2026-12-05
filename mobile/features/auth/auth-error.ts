import { ApiError } from "../../services/api";

/** Keep server and transport diagnostics out of learner-visible forms. */
export function authErrorMessage(cause: unknown, action: "sign-in" | "register" | "verify" | "resend" | "recover" | "reset" | "change") {
  if (cause instanceof ApiError) {
    if (cause.status === undefined) return "Check your connection and try again.";
    switch (cause.code) {
      case "INVALID_CREDENTIALS": return action === "change" ? "The current password is incorrect." : "The email or password is incorrect.";
      case "EMAIL_TAKEN": return "An account with this email already exists.";
      case "UNAUTHORIZED": return "Your session expired. Please sign in again.";
      case "TOKEN_EXPIRED":
      case "INVALID_TOKEN": return action === "reset" ? "Request a new password reset token and try again." : "Request a new verification token and try again.";
      case "VALIDATION_ERROR": return "Check the information you entered and try again.";
    }
  }
  return "Something went wrong. Please try again.";
}
