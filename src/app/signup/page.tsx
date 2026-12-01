import type { Metadata } from "next";
import SignupView from "./SignupView";

export const metadata: Metadata = { title: "회원가입 · FIT MAP" };

export default function SignupPage() {
  return <SignupView />;
}
