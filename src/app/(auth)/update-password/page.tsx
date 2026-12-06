import { UpdatePasswordForm } from "@/features/auth/components/ResetForms";

export default function UpdatePasswordPage() {
  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl">Choose a new password</h1>
      <UpdatePasswordForm />
    </div>
  );
}
