import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AuthForm } from "@/components/auth-form";
import { hasConfiguredOwner } from "@/lib/auth-session";

type OwnerSetupPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function OwnerSetupPage({ searchParams }: OwnerSetupPageProps) {
  await connection();
  if (!process.env.DATABASE_URL) {
    redirect("/");
  }

  if (await hasConfiguredOwner()) {
    redirect("/sign-in");
  }

  const { error } = await searchParams;
  return <AuthForm mode="owner-setup" error={error} />;
}
