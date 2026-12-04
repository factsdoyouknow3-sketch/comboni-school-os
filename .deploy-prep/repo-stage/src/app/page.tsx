import { AuthGate } from "@/components/app/auth-gate";

// The entry page is a static shell: the client gate resolves the session
// after hydration (/api/auth/me with the session cookie or the stored
// token — the app is designed to enter from every context, including
// cookie-less iframe previews). Keeping this page static makes cold starts
// instant on serverless hosts and removes any runtime dependency from the
// health-check path.
export default function Page() {
  return <AuthGate serverUser={null} />;
}
