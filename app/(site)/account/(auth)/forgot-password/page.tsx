import type { Metadata } from "next";
import { AuthCard } from "@/components/account/auth-card";
import { ForgotPasswordForm } from "@/components/account/auth-forms";
import { BackLink } from "@/components/ui/back-link";

export const metadata: Metadata = { title: "Forgot password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Forgot your password?"
      intro="Enter the email you signed up with and we will send you a link to choose a new one."
      footer={
        <BackLink href="/account/login">
          Back to sign in
        </BackLink>
      }
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
