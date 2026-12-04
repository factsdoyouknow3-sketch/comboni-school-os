import { getSessionUser } from "@/lib/auth";
import { AuthGate } from "@/components/app/auth-gate";

export default async function Page() {
  // AuthGate renders the app from the server session cookie, or bootstraps
  // from the client token when cookies are unavailable (iframe previews).
  // Never let a session-resolution failure break the entry screen: without
  // a session this page renders the login gate either way.
  let user = null;
  try {
    user = await getSessionUser();
  } catch {
    user = null;
  }
  return <AuthGate serverUser={user} />;
}
