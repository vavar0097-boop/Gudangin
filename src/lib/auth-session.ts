import "server-only";

import { cookies } from "next/headers";
import type { UserRole } from "@/generated/prisma/enums";
import { getPrismaClient } from "@/lib/prisma";

export const SESSION_COOKIE_NAME = "gudangin_session";
const SESSION_DURATION_MS = 12 * 60 * 60 * 1000;

export type AuthenticatedUser = {
  id: string;
  email: string | null;
  fullName: string | null;
  role: UserRole;
};

export async function hasConfiguredOwner() {
  const count = await getPrismaClient().userProfile.count({
    where: {
      role: "OWNER",
      isActive: true,
      passwordHash: { not: null },
    },
  });
  return count > 0;
}

function encodeBase64Url(value: Uint8Array) {
  let binary = "";
  for (const byte of value) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function hashSessionToken(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return encodeBase64Url(new Uint8Array(digest));
}

export async function createSession(userId: string) {
  const prisma = getPrismaClient();
  const token = encodeBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  await prisma.authSession.deleteMany({
    where: { expiresAt: { lte: new Date() } },
  });
  await prisma.authSession.create({
    data: {
      tokenHash: await hashSessionToken(token),
      userId,
      expiresAt,
    },
  });

  return { token, expiresAt };
}

export function setSessionCookie(
  response: import("next/server").NextResponse,
  token: string,
  expiresAt: Date,
) {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    expires: expiresAt,
    httpOnly: true,
    maxAge: SESSION_DURATION_MS / 1000,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}

export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!token || token.length > 128) {
    return null;
  }

  const prisma = getPrismaClient();
  const tokenHash = await hashSessionToken(token);
  const session = await prisma.authSession.findUnique({
    where: { tokenHash },
    select: {
      expiresAt: true,
      user: {
        select: {
          id: true,
          email: true,
          fullName: true,
          isActive: true,
          role: true,
        },
      },
    },
  });

  if (!session) {
    return null;
  }

  if (
    session.expiresAt <= new Date() ||
    !session.user.isActive ||
    session.user.role === "PENDING"
  ) {
    await prisma.authSession.deleteMany({ where: { tokenHash } });
    return null;
  }

  return {
    id: session.user.id,
    email: session.user.email,
    fullName: session.user.fullName,
    role: session.user.role,
  };
}

export async function deleteSession(token: string | undefined) {
  if (token) {
    await getPrismaClient().authSession.deleteMany({
      where: { tokenHash: await hashSessionToken(token) },
    });
  }
}
