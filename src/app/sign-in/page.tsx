import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AuthForm } from "@/components/auth-form";
import { getAuthenticatedUser, hasConfiguredOwner } from "@/lib/auth-session";

type SignInPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function SignInPage({ searchParams }: SignInPageProps) {
  await connection();
  if (!process.env.DATABASE_URL) {
    redirect("/");
  }

  if (!(await hasConfiguredOwner())) {
    redirect("/setup/owner");
  }
  if (await getAuthenticatedUser()) {
    redirect("/");
  }

  const { error } = await searchParams;
  return <AuthForm mode="sign-in" error={error} />;
}
