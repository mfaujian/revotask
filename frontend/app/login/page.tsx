import LoginForm from "../../components/LoginForm";

export const metadata = { title: "Log in | RevoTask" };

interface LoginPageProps {
  searchParams: Promise<{ reason?: string | string[] }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { reason } = await searchParams;
  const value = Array.isArray(reason) ? reason[0] : reason;
  return <LoginForm reason={value} />;
}
