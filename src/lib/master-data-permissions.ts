import { UserRole } from "@/generated/prisma/enums";

export function canManageCatalogue(role: UserRole) {
  return role === UserRole.OWNER || role === UserRole.SALES_ADMIN;
}

export function canManageCustomers(role: UserRole) {
  return (
    role === UserRole.OWNER ||
    role === UserRole.SALES ||
    role === UserRole.SALES_ADMIN
  );
}

export function canManageWarehouses(role: UserRole) {
  return role === UserRole.OWNER;
}

export function canManageLocations(role: UserRole) {
  return role === UserRole.OWNER || role === UserRole.WAREHOUSE;
}
