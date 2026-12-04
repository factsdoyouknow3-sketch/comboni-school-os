import { getSessionUser } from "@/lib/auth";
import { AuthGate } from "@/components/app/auth-gate";

export default async function Page() {
  // Cloud resilience: if the database is briefly unavailable (storage
  // warm-up, instance restart), render the login gate instead of a 500
  // so visitors always see the app.
  let user: Awaited<ReturnType<typeof getSessionUser>> = null;
  try {
    user = await getSessionUser();
  } catch (error) {
    console.error("[page] session lookup failed:", error);
  }
  // AuthGate renders the app from the server session cookie, or bootstraps
  // from the client token when cookies are unavailable (iframe previews).
  return <AuthGate serverUser={user} />;
}
