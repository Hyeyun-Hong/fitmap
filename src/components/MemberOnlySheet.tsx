"use client";
// 비회원이 회원 기능(찜 등)을 누르면 아래에서 올라오는 로그인 안내.
// 상품 카드 링크 안의 버튼에서도 열리므로 body에 붙이고, 클릭이 카드 링크까지 올라가지 않게 막는다.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createPortal } from "react-dom";

export default function MemberOnlySheet({ open, onClose, title, text }: { open: boolean; onClose: () => void; title: string; text: string }) {
  const pathname = usePathname();
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50 mx-auto max-w-md" onClick={(e) => e.stopPropagation()}>
      <button aria-label="닫기" onClick={onClose} className="absolute inset-0 bg-black/40" />
      <section role="dialog" aria-label={title} className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-neutral-200" />
        <h2 className="text-base font-bold">{title}</h2>
        <p className="mt-1.5 text-sm text-neutral-600">{text}</p>
        <div className="mt-5 space-y-2">
          <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="block rounded-xl bg-neutral-900 py-3 text-center text-sm font-bold text-white">
            로그인하기
          </Link>
          <button onClick={onClose} className="w-full py-2.5 text-sm text-neutral-500">
            다음에 할게요
          </button>
        </div>
      </section>
    </div>,
    document.body,
  );
}

export const LIKE_GUEST_TITLE = "찜은 회원만 쓸 수 있어요";
export const LIKE_GUEST_TEXT = "로그인하면 마음에 드는 상품과 브랜드를 찜해 두고 마이페이지에서 모아 볼 수 있어요.";
