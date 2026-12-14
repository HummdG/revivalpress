/** Shared with the browser form, so no server-only imports here. */
export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 128;

export function passwordProblem(password: string, email: string): string | null {
  if (password.length < PASSWORD_MIN) {
    return `Use at least ${PASSWORD_MIN} characters.`;
  }
  if (password.length > PASSWORD_MAX) {
    return `Use at most ${PASSWORD_MAX} characters.`;
  }
  if (password.trim().toLowerCase() === email.toLowerCase()) {
    return "Your password can't be your email address.";
  }
  if (new Set(password).size < 4) {
    return "That password is too easy to guess.";
  }
  return null;
}
