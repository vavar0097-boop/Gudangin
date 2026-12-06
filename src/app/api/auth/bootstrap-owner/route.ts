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
  isValidPassword,
  normalizeEmail,
} from "@/lib/auth-validation";
import { createSession, setSessionCookie } from "@/lib/auth-session";
import { hashPassword } from "@/lib/password";
import { getPrismaClient } from "@/lib/prisma";
import { isUniqueConstraintError } from "@/lib/prisma-errors";
import { verifyOwnerSetupToken } from "@/lib/setup-token";

class OwnerSetupClosedError extends Error {}
class EmailAlreadyExistsError extends Error {}

function redirectToSetup(request: Request, error: string) {
  const url = new URL("/setup/owner", request.url);
  url.searchParams.set("error", error);
  return NextResponse.redirect(url, 303);
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return new Response("Forbidden", { status: 403 });
  }

  if (!process.env.DATABASE_URL || !process.env.OWNER_SETUP_TOKEN) {
    return redirectToSetup(request, "configuration");
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return redirectToSetup(request, "invalid");
  }

  const fullName = getFormText(formData, "fullName").trim();
  const email = normalizeEmail(getFormText(formData, "email"));
  const password = getFormText(formData, "password");
  const setupToken = getFormText(formData, "setupToken");

  if (
    fullName.length < 2 ||
    fullName.length > 100 ||
    !isValidEmail(email) ||
    !isValidPassword(password) ||
    setupToken.length < 32 ||
    setupToken.length > 256
  ) {
    return redirectToSetup(request, "invalid");
  }

  const clientIp = request.headers.get("cf-connecting-ip") ?? "unknown";
  const throttleKey = await makeThrottleKey("owner-setup", clientIp);
  if (!(await reserveAuthAttempt(throttleKey))) {
    return redirectToSetup(request, "rate-limited");
  }

  const tokenIsValid = await verifyOwnerSetupToken(
    process.env.OWNER_SETUP_TOKEN,
    setupToken,
  );
  if (!tokenIsValid) {
    return redirectToSetup(request, "invalid");
  }

  const prisma = getPrismaClient();
  const passwordHash = await hashPassword(password);
  let userId: string;

  try {
    const user = await prisma.$transaction(async (transaction) => {
      const state = await transaction.authSetupState.updateMany({
        where: { key: "first-owner", completedAt: null },
        data: { completedAt: new Date() },
      });

      if (state.count !== 1) {
        throw new OwnerSetupClosedError();
      }

      const configuredOwnerCount = await transaction.userProfile.count({
        where: {
          role: "OWNER",
          isActive: true,
          passwordHash: { not: null },
        },
      });
      if (configuredOwnerCount > 0) {
        throw new OwnerSetupClosedError();
      }

      const existingProfile = await transaction.userProfile.findUnique({
        where: { email },
        select: { id: true, passwordHash: true },
      });
      if (existingProfile?.passwordHash) {
        throw new EmailAlreadyExistsError();
      }

      if (existingProfile) {
        return transaction.userProfile.update({
          where: { id: existingProfile.id },
          data: { fullName, passwordHash, role: "OWNER", isActive: true },
          select: { id: true },
        });
      }

      return transaction.userProfile.create({
        data: { fullName, email, passwordHash, role: "OWNER" },
        select: { id: true },
      });
    });
    userId = user.id;
  } catch (error) {
    if (error instanceof OwnerSetupClosedError) {
      return redirectToSetup(request, "closed");
    }
    if (error instanceof EmailAlreadyExistsError) {
      return redirectToSetup(request, "email");
    }
    if (isUniqueConstraintError(error)) {
      return redirectToSetup(request, "email");
    }
    throw error;
  }

  await clearAuthFailures(throttleKey);
  const session = await createSession(userId);
  const response = NextResponse.redirect(new URL("/", request.url), 303);
  return setSessionCookie(response, session.token, session.expiresAt);
}
