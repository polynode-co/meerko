// Why a sign-in didn't work, by the code in the page's address. Anyone can write an address, so the page only ever shows
// these sentences, never the text it was given. The codes come from the API's Google callback (apps/api app.ts `toLogin`)
// and this app's /auth/callback.

const MESSAGES = new Map([
  ["cancelled", "Sign-in was cancelled."],
  ["link_expired", "That sign-in link expired or came from another browser. Try again."],
  ["not_verified", "Your Google account's email isn't verified. Verify it with Google, then try again."],
  ["not_invited", "This email address hasn't been invited to Meerko yet."],
]);

export const signInError = (code: string) => MESSAGES.get(code) ?? "Sign-in didn't work. Try again.";
