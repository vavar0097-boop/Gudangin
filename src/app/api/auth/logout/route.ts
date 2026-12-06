import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  deleteSession,
  SESSION_COOKIE_NAME,
} from "@/lib/auth-session";
import { isSameOriginRequest } from "@/lib/auth-validation";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return new Response("Forbidden", { status: 403 });
  }

  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  await deleteSession(token);

  const response = NextResponse.redirect(new URL("/sign-in", request.url), 303);
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    maxAge: 0,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}
