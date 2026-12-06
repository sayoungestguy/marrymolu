import Link from "next/link";
import { RequestResetForm } from "@/features/auth/components/ResetForms";

export default function ResetPasswordPage() {
  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl">Reset password</h1>
      <RequestResetForm />
      <p className="text-center text-sm"><Link href="/login" className="text-primary">Back to log in</Link></p>
    </div>
  );
}
