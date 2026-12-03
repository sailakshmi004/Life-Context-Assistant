import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE_NAME, getSessionSecret } from "@/lib/auth/env";
import { verifySessionToken } from "@/lib/auth/token";
import { LandingPage } from "@/components/marketing/LandingPage";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const token = cookies().get(SESSION_COOKIE_NAME)?.value;
  const claims = await verifySessionToken(token, getSessionSecret());

  if (claims) redirect("/dashboard");

  return <LandingPage />;
}
