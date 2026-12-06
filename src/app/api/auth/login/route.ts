import { NextResponse } from "next/server";
import {
  clearAuthFailures,
  makeThrottleKey,
  reserveAuthAttempt,
} from "@/lib/auth-throttle";
import {
  getFormText,
  isSameOriginRequest,
  isValidEmail,
  normalizeEmail,
} from "@/lib/auth-validation";
import { createSession, setSessionCookie } from "@/lib/auth-session";
import { DUMMY_PASSWORD_HASH, verifyPassword } from "@/lib/password";
import { getPrismaClient } from "@/lib/prisma";

function redirectToSignIn(request: Request, error: string) {
  const url = new URL("/sign-in", request.url);
  url.searchParams.set("error", error);
  return NextResponse.redirect(url, 303);
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return new Response("Forbidden", { status: 403 });
  }

  if (!process.env.DATABASE_URL) {
    return redirectToSignIn(request, "configuration");
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return redirectToSignIn(request, "invalid");
  }

  const email = normalizeEmail(getFormText(formData, "email"));
  const password = getFormText(formData, "password");
  if (!isValidEmail(email) || password.length === 0 || password.length > 128) {
    return redirectToSignIn(request, "invalid");
  }

  const clientIp = request.headers.get("cf-connecting-ip") ?? "unknown";
  const emailThrottleKey = await makeThrottleKey("login-email", email);
  const ipThrottleKey = await makeThrottleKey("login-ip", clientIp);
  if (
    !(await reserveAuthAttempt(emailThrottleKey)) ||
    !(await reserveAuthAttempt(ipThrottleKey, 30))
  ) {
    return redirectToSignIn(request, "rate-limited");
  }

  const user = await getPrismaClient().userProfile.findUnique({
    where: { email },
    select: { id: true, isActive: true, passwordHash: true, role: true },
  });
  const passwordMatches = await verifyPassword(
    password,
    user?.passwordHash ?? DUMMY_PASSWORD_HASH,
  );

  if (
    !user ||
    !user.isActive ||
    user.role === "PENDING" ||
    !user.passwordHash ||
    !passwordMatches
  ) {
    return redirectToSignIn(request, "invalid");
  }

  await Promise.all([
    clearAuthFailures(emailThrottleKey),
    clearAuthFailures(ipThrottleKey),
  ]);
  const session = await createSession(user.id);
  const response = NextResponse.redirect(new URL("/", request.url), 303);
  return setSessionCookie(response, session.token, session.expiresAt);
}
