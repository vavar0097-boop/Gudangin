import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth-session";
import { getFormText, isSameOriginRequest } from "@/lib/auth-validation";
import { canManageCatalogue } from "@/lib/master-data-permissions";
import { redirectToMasterData } from "@/lib/master-data-redirect";
import { isValidNonNegativeDecimal, isValidSku } from "@/lib/master-data-validation";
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
    return redirectToMasterData(request, { error: "invalid-product" });
  }

  const sku = getFormText(formData, "sku").trim().toUpperCase();
  const barcode = getFormText(formData, "barcode").trim() || null;
  const name = getFormText(formData, "name").trim();
  const description = getFormText(formData, "description").trim() || null;
  const categoryId = getFormText(formData, "categoryId").trim() || null;
  const unitOfMeasureId = getFormText(formData, "unitOfMeasureId").trim();
  const defaultUnitPriceText = getFormText(formData, "defaultUnitPrice").trim();
  const reorderPointText = getFormText(formData, "reorderPoint").trim() || "0";
  const defaultUnitPrice =
    defaultUnitPriceText === ""
      ? null
      : isValidNonNegativeDecimal(defaultUnitPriceText, 2)
        ? defaultUnitPriceText
        : undefined;

  if (
    !isValidSku(sku) ||
    (barcode !== null && barcode.length > 128) ||
    name.length < 2 ||
    name.length > 160 ||
    (description !== null && description.length > 4000) ||
    !unitOfMeasureId ||
    defaultUnitPrice === undefined ||
    !isValidNonNegativeDecimal(reorderPointText, 3)
  ) {
    return redirectToMasterData(request, { error: "invalid-product" });
  }

  const prisma = getPrismaClient();
  const unit = await prisma.unitOfMeasure.findFirst({
    where: { id: unitOfMeasureId, isActive: true },
    select: { id: true },
  });
  if (!unit) {
    return redirectToMasterData(request, { error: "invalid-product-unit" });
  }

  if (
    categoryId &&
    !(await prisma.productCategory.findFirst({
      where: { id: categoryId, isActive: true },
      select: { id: true },
    }))
  ) {
    return redirectToMasterData(request, { error: "invalid-product-category" });
  }

  try {
    await prisma.product.create({
      data: {
        sku,
        barcode,
        name,
        description,
        categoryId,
        unitOfMeasureId,
        defaultUnitPrice,
        reorderPoint: reorderPointText,
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return redirectToMasterData(request, { error: "duplicate-product" });
    }
    throw error;
  }

  return redirectToMasterData(request, { created: "product" });
}
