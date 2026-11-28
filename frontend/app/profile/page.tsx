import { redirect } from "next/navigation";
import ProfileForm from "../../components/ProfileForm";
import { getCurrentUser } from "../../lib/serverAuth";

export const metadata = { title: "Profile | RevoTask" };

export default async function ProfilePage() {
  // This page loads no data of its own, so a session Flask rejects must be caught here
  // (FE-012). getCurrentUser is cached: the root layout's request is reused.
  if ((await getCurrentUser()) === null) {
    redirect("/login?reason=expired");
  }
  return <ProfileForm />;
}
