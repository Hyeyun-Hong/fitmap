"use client";
// 찜(하트) 버튼. 저장은 storage.ts가 한다. 카드 링크 안에 넣어도 상품 상세로 이동하지 않는다.
// 찜은 회원 기능이라 비회원이 누르면 로그인 안내를 띄운다.
import { useState } from "react";
import { addLike, removeLike, useLikes } from "@/lib/storage";
import { useAccount } from "@/lib/auth";
import MemberOnlySheet, { LIKE_GUEST_TEXT, LIKE_GUEST_TITLE } from "./MemberOnlySheet";

export default function LikeButton({ productId, className = "h-11 w-11" }: { productId: string; className?: string }) {
  const likes = useLikes();
  const account = useAccount();
  const member = account?.mode === "member";
  const liked = member && (likes?.includes(productId) ?? false);
  const [ask, setAsk] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={liked ? "찜 해제" : "찜하기"}
        aria-pressed={liked}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (account === undefined) return;
          if (!member) return setAsk(true);
          if (liked) removeLike(productId);
          else addLike(productId);
        }}
        className={`flex shrink-0 items-center justify-center rounded-full bg-white/90 shadow-sm transition active:scale-90 ${className}`}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill={liked ? "#e11d48" : "none"} stroke={liked ? "#e11d48" : "#525252"} strokeWidth="2">
          <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" strokeLinejoin="round" />
        </svg>
      </button>
      <MemberOnlySheet open={ask} onClose={() => setAsk(false)} title={LIKE_GUEST_TITLE} text={LIKE_GUEST_TEXT} />
    </>
  );
}
