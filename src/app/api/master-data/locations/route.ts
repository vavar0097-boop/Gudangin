import { LocationType } from "@/generated/prisma/enums";
import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth-session";
import { getFormText, isSameOriginRequest } from "@/lib/auth-validation";
import { canManageLocations } from "@/lib/master-data-permissions";
import { redirectToMasterData } from "@/lib/master-data-redirect";
import { isValidMasterCode } from "@/lib/master-data-validation";
import { getPrismaClient } from "@/lib/prisma";
import { isUniqueConstraintError } from "@/lib/prisma-errors";

const locationTypes = [
  LocationType.STORAGE,
  LocationType.RECEIVING,
  LocationType.SHIPPING,
  LocationType.QUARANTINE,
  LocationType.RETURNS,
] as const;

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return new Response("Forbidden", { status: 403 });
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.redirect(new URL("/sign-in", request.url), 303);
  }
  if (!canManageLocations(user.role)) {
    return new Response("Forbidden", { status: 403 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return redirectToMasterData(request, { error: "invalid-location" });
  }

  const warehouseId = getFormText(formData, "warehouseId");
  const code = getFormText(formData, "code").trim().toUpperCase();
  const name = getFormText(formData, "name").trim() || null;
  const typeValue = getFormText(formData, "type");
  const type = locationTypes.find((locationType) => locationType === typeValue);
  if (
    !warehouseId ||
    !isValidMasterCode(code, 24) ||
    (name !== null && name.length > 100) ||
    !type
  ) {
    return redirectToMasterData(request, { error: "invalid-location" });
  }

  const prisma = getPrismaClient();
  const warehouse = await prisma.warehouse.findFirst({
    where: { id: warehouseId, isActive: true },
    select: { id: true },
  });
  if (!warehouse) {
    return redirectToMasterData(request, { error: "invalid-location" });
  }

  try {
    await prisma.warehouseLocation.create({
      data: {
        warehouseId,
        code,
        name,
        type,
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return redirectToMasterData(request, { error: "duplicate-location" });
    }
    throw error;
  }

  return redirectToMasterData(request, { created: "location" });
}
