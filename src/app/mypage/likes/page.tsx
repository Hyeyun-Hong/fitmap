"use client";
import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Header from "@/components/Header";
import SavedProducts from "@/components/SavedProducts";
import BrandCard from "@/components/BrandCard";
import { getBrand } from "@/lib/data";
import { removeBrandLike, useBrandLikes, useLikes } from "@/lib/storage";
import { useAccount } from "@/lib/auth";
import type { Brand } from "@/types/fitmap";

type Tab = "brand" | "product";

// /mypage/likes → 상품 탭, /mypage/likes?tab=brand → 브랜드 탭
export default function LikesPage() {
  return (
    <Suspense fallback={null}>
      <Likes />
    </Suspense>
  );
}

function Likes() {
  const router = useRouter();
  const account = useAccount();
  const likes = useLikes();
  const brandLikes = useBrandLikes();
  const tab: Tab = useSearchParams().get("tab") === "brand" ? "brand" : "product";
  // 탭을 주소에 남겨 두면 브랜드 페이지에 갔다가 뒤로 와도 같은 탭이 열린다
  const setTab = (t: Tab) => router.replace(t === "brand" ? "/mypage/likes?tab=brand" : "/mypage/likes", { scroll: false });
  const tabs: { key: Tab; label: string; count: number | undefined }[] = [
    // 데이터에서 빠진 브랜드 ID는 목록에 안 나오므로 개수에서도 뺀다
    { key: "brand", label: "브랜드", count: brandLikes?.filter((id) => getBrand(id)).length },
    { key: "product", label: "상품", count: likes?.length },
  ];

  // 찜은 회원 기능. 비회원에게는 이 기기에 남은 찜 기록도 보여주지 않는다
  if (account === undefined) return null;
  if (account?.mode !== "member") {
    return (
      <main className="flex-1">
        <Header title="찜" back="/mypage" />
        <div className="px-5 py-16 text-center">
          <p className="text-sm text-neutral-600">찜은 회원만 쓸 수 있어요.</p>
          <p className="mt-1 text-sm text-neutral-500">로그인하면 마음에 드는 상품과 브랜드를 모아 볼 수 있어요.</p>
          <Link
            href={`/login?next=${encodeURIComponent(tab === "brand" ? "/mypage/likes?tab=brand" : "/mypage/likes")}`}
            className="mt-4 inline-block rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white"
          >
            로그인하기
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1">
      <Header title="찜" back="/mypage" />
      <div role="tablist" className="grid grid-cols-2 border-b border-neutral-200 px-5">
        {tabs.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`-mb-px border-b-2 py-3 text-sm font-bold ${tab === t.key ? "border-neutral-900 text-neutral-900" : "border-transparent text-neutral-400"}`}
          >
            {t.label} {t.count ?? ""}
          </button>
        ))}
      </div>
      {tab === "product" ? (
        <SavedProducts ids={likes} empty="찜한 상품이 없어요. 상품의 하트를 눌러 담아 보세요." />
      ) : (
        <SavedBrands ids={brandLikes} />
      )}
    </main>
  );
}

/** 찜한 브랜드 목록. '편집'을 누르면 각 브랜드 왼쪽에 삭제 버튼이 나온다 */
function SavedBrands({ ids }: { ids: string[] | null }) {
  const items = useMemo(() => (ids ?? []).map(getBrand).filter((b): b is Brand => Boolean(b)), [ids]);
  const [editing, setEditing] = useState(false);
  if (ids === null) return null;
  if (items.length === 0) {
    return (
      <div className="px-5 py-16 text-center">
        <p className="text-sm text-neutral-500">찜한 브랜드가 없어요. 브랜드 페이지의 하트를 눌러 담아 보세요.</p>
        <Link href="/brands" className="mt-4 inline-block rounded-lg border border-neutral-300 px-4 py-2 text-sm">
          브랜드 보러 가기
        </Link>
      </div>
    );
  }
  return (
    <div className="px-5">
      <div className="flex items-center justify-between border-b border-neutral-100 py-3">
        <p className="text-sm text-neutral-500">
          찜한 브랜드 <span className="font-semibold text-neutral-900">{items.length}</span>
        </p>
        <button type="button" onClick={() => setEditing(!editing)} className="text-sm font-semibold text-neutral-700">
          {editing ? "완료" : "편집"}
        </button>
      </div>
      <ul className="grid grid-cols-2 gap-3 py-4">
        {items.map((b) => (
          <li key={b.id} className="relative">
            <BrandCard brand={b} className="h-full" />
            {editing ? (
              // 편집 중에는 실수로 브랜드 페이지로 넘어가거나 하트가 눌리지 않게 카드 위를 덮는다
              <div className="absolute inset-0 rounded-xl bg-white/50">
                <button
                  type="button"
                  onClick={() => removeBrandLike(b.id)}
                  aria-label={`${b.name} 찜 삭제`}
                  className="absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-white"
                >
                  <span className="block h-0.5 w-3 rounded bg-white" />
                </button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      {editing ? (
        <div className="py-4 text-center">
          <button
            type="button"
            onClick={() => {
              // 한 번에 다 지워지므로 한 번 더 묻는다
              if (!window.confirm(`찜한 브랜드 ${items.length}개를 모두 삭제할까요?`)) return;
              // 목록에 안 보이는 브랜드 ID(데이터에서 빠진 것)까지 같이 지운다
              for (const id of [...(ids ?? [])]) removeBrandLike(id);
              setEditing(false);
            }}
            className="text-xs text-neutral-400 underline"
          >
            전체 삭제
          </button>
        </div>
      ) : null}
    </div>
  );
}
