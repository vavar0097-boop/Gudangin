import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth-session";
import { getFormText, isSameOriginRequest } from "@/lib/auth-validation";
import { canManageCatalogue } from "@/lib/master-data-permissions";
import { redirectToMasterData } from "@/lib/master-data-redirect";
import { isValidMasterCode } from "@/lib/master-data-validation";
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
    return redirectToMasterData(request, { error: "invalid-unit" });
  }

  const code = getFormText(formData, "code").trim().toUpperCase();
  const name = getFormText(formData, "name").trim();
  const decimalPlacesText = getFormText(formData, "decimalPlaces");
  const decimalPlaces = Number(decimalPlacesText);
  if (
    !isValidMasterCode(code, 12) ||
    name.length < 2 ||
    name.length > 100 ||
    !/^\d+$/.test(decimalPlacesText) ||
    !Number.isInteger(decimalPlaces) ||
    decimalPlaces < 0 ||
    decimalPlaces > 6
  ) {
    return redirectToMasterData(request, { error: "invalid-unit" });
  }

  try {
    await getPrismaClient().unitOfMeasure.create({
      data: { code, name, decimalPlaces },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return redirectToMasterData(request, { error: "duplicate-unit" });
    }
    throw error;
  }

  return redirectToMasterData(request, { created: "unit" });
}
