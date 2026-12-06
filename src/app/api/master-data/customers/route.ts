import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth-session";
import {
  getFormText,
  isSameOriginRequest,
  isValidEmail,
  normalizeEmail,
} from "@/lib/auth-validation";
import { canManageCustomers } from "@/lib/master-data-permissions";
import { redirectToMasterData } from "@/lib/master-data-redirect";
import { isValidMasterCode, isValidNonNegativeDecimal } from "@/lib/master-data-validation";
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
  if (!canManageCustomers(user.role)) {
    return new Response("Forbidden", { status: 403 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return redirectToMasterData(request, { error: "invalid-customer" });
  }

  const code = getFormText(formData, "code").trim().toUpperCase();
  const name = getFormText(formData, "name").trim();
  const emailText = getFormText(formData, "email").trim();
  const email = emailText ? normalizeEmail(emailText) : null;
  const phone = getFormText(formData, "phone").trim() || null;
  const taxId = getFormText(formData, "taxId").trim() || null;
  const billingAddress = getFormText(formData, "billingAddress").trim() || null;
  const shippingAddress = getFormText(formData, "shippingAddress").trim() || null;
  const paymentTermDaysText = getFormText(formData, "paymentTermDays").trim() || "0";
  const paymentTermDays = Number(paymentTermDaysText);
  const creditLimitText = getFormText(formData, "creditLimit").trim() || "0";

  if (
    !isValidMasterCode(code) ||
    name.length < 2 ||
    name.length > 160 ||
    (email !== null && !isValidEmail(email)) ||
    (phone !== null && phone.length > 40) ||
    (taxId !== null && taxId.length > 60) ||
    (billingAddress !== null && billingAddress.length > 4000) ||
    (shippingAddress !== null && shippingAddress.length > 4000) ||
    !/^\d+$/.test(paymentTermDaysText) ||
    !Number.isInteger(paymentTermDays) ||
    paymentTermDays < 0 ||
    paymentTermDays > 3650 ||
    !isValidNonNegativeDecimal(creditLimitText, 2)
  ) {
    return redirectToMasterData(request, { error: "invalid-customer" });
  }

  try {
    await getPrismaClient().customer.create({
      data: {
        code,
        name,
        email,
        phone,
        taxId,
        billingAddress,
        shippingAddress,
        paymentTermDays,
        creditLimit: creditLimitText,
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return redirectToMasterData(request, { error: "duplicate-customer" });
    }
    throw error;
  }

  return redirectToMasterData(request, { created: "customer" });
}
