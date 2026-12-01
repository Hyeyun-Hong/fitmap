import type { Metadata } from "next";
import LoginView from "./LoginView";

export const metadata: Metadata = { title: "로그인 · FIT MAP" };

export default function LoginPage() {
  return <LoginView />;
}
