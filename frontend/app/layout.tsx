import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AuthProvider } from "../context/AuthContext";
import AppHeader from "../components/AppHeader";
import { getCurrentUser } from "../lib/serverAuth";
import { Toaster } from "../lib/toast";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "RevoTask",
  description: "Task management boards for small teams.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Re-seeds the in-memory AuthContext after a full page load (OA-1). Never calls useAuth().
  const initialSession = await getCurrentUser();

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AuthProvider initialSession={initialSession}>
          <AppHeader />
          {children}
          <Toaster />
        </AuthProvider>
      </body>
    </html>
  );
}
