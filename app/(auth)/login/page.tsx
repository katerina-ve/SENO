import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/session";
import { VetiverLogo } from "@/components/vetiver/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Вход",
};

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/");

  return (
    <main className="flex flex-1 items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-sm space-y-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <VetiverLogo />
          <p className="text-sm text-muted-foreground">
            Операционная система контента студии
          </p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
