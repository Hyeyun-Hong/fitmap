"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut, useAccount } from "@/lib/auth";

export default function LogoutRow() {
  const auth = useAccount();
  const router = useRouter();
  if (auth === undefined) return <li className="h-[57px]" />;
  if (auth?.mode !== "member") {
    return (
      <li>
        <Link href="/login" className="flex items-center justify-between py-4 text-[15px]">
          <span>로그인</span>
          <span className="text-neutral-400">›</span>
        </Link>
      </li>
    );
  }
  return (
    <li>
      <button
        onClick={async () => {
          await signOut();
          router.replace("/login");
        }}
        className="flex w-full items-center justify-between py-4 text-left text-[15px]"
      >
        <span>로그아웃</span>
        <span className="text-xs text-neutral-400">{auth.email}</span>
      </button>
    </li>
  );
}
