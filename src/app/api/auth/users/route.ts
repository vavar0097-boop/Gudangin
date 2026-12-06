import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth-session";
import {
  getFormText,
  isSameOriginRequest,
  isValidEmail,
  isValidPassword,
  normalizeEmail,
} from "@/lib/auth-validation";
import { hashPassword } from "@/lib/password";
import { getPrismaClient } from "@/lib/prisma";
import { isUniqueConstraintError } from "@/lib/prisma-errors";
import { UserRole } from "@/generated/prisma/enums";

const assignableRoles = [
  UserRole.OWNER,
  UserRole.SALES,
  UserRole.SALES_ADMIN,
  UserRole.FINANCE,
  UserRole.COLLECTION,
  UserRole.DELIVERY,
  UserRole.WAREHOUSE,
] as const;

function isAssignableRole(
  value: string,
): value is (typeof assignableRoles)[number] {
  return assignableRoles.some((role) => role === value);
}

function redirectToUsers(request: Request, error: string) {
  const url = new URL("/users", request.url);
  url.searchParams.set("error", error);
  return NextResponse.redirect(url, 303);
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return new Response("Forbidden", { status: 403 });
  }

  const creator = await getAuthenticatedUser();
  if (!creator) {
    return NextResponse.redirect(new URL("/sign-in", request.url), 303);
  }
  if (creator.role !== UserRole.OWNER) {
    return new Response("Forbidden", { status: 403 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return redirectToUsers(request, "invalid");
  }

  const fullName = getFormText(formData, "fullName").trim();
  const email = normalizeEmail(getFormText(formData, "email"));
  const password = getFormText(formData, "password");
  const role = getFormText(formData, "role");

  if (
    fullName.length < 2 ||
    fullName.length > 100 ||
    !isValidEmail(email) ||
    !isValidPassword(password) ||
    !isAssignableRole(role)
  ) {
    return redirectToUsers(request, "invalid");
  }

  const prisma = getPrismaClient();
  const passwordHash = await hashPassword(password);

  try {
    const existingProfile = await prisma.userProfile.findUnique({
      where: { email },
      select: { id: true, passwordHash: true },
    });

    if (existingProfile?.passwordHash) {
      return redirectToUsers(request, "email");
    }

    if (existingProfile) {
      await prisma.userProfile.update({
        where: { id: existingProfile.id },
        data: { fullName, passwordHash, role, isActive: true },
      });
    } else {
      await prisma.userProfile.create({
        data: { fullName, email, passwordHash, role },
      });
    }
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return redirectToUsers(request, "email");
    }
    throw error;
  }

  const url = new URL("/users", request.url);
  url.searchParams.set("created", "1");
  return NextResponse.redirect(url, 303);
}
