import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth-session";
import { getFormText, isSameOriginRequest } from "@/lib/auth-validation";
import { canManageCatalogue } from "@/lib/master-data-permissions";
import { redirectToMasterData } from "@/lib/master-data-redirect";
import { getPrismaClient } from "@/lib/prisma";
import { isUniqueConstraintError } from "@/lib/prisma-errors";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return new Response("Forbidden", { status: 403 });
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.redirect(new URL("/sign-in", request.url), 303);
  }
  if (!canManageCatalogue(user.role)) {
    return new Response("Forbidden", { status: 403 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return redirectToMasterData(request, { error: "invalid-category" });
  }

  const name = getFormText(formData, "name").trim();
  const parentId = getFormText(formData, "parentId").trim() || null;
  if (name.length < 2 || name.length > 100) {
    return redirectToMasterData(request, { error: "invalid-category" });
  }

  const prisma = getPrismaClient();
  if (
    parentId &&
    !(await prisma.productCategory.findFirst({
      where: { id: parentId, isActive: true },
      select: { id: true },
    }))
  ) {
    return redirectToMasterData(request, { error: "invalid-category" });
  }

  try {
    await prisma.productCategory.create({
      data: { name, parentId },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return redirectToMasterData(request, { error: "duplicate-category" });
    }
    throw error;
  }

  return redirectToMasterData(request, { created: "category" });
}
