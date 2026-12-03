// 브랜드 로고 원. logo가 있으면 이미지, 없으면 영문 이니셜 2글자를 회색 점선 원 안에 보여준다.
import type { Brand } from "@/types/fitmap";

const SIZE = {
  card: { box: "h-20 w-20", text: "text-lg", pad: "p-1.5" },
  detail: { box: "h-24 w-24", text: "text-2xl", pad: "p-2" },
} as const;

/** 이니셜이 데이터에 없으면 영문명에서 만든다(두 단어 이상이면 단어 첫 글자, 한 단어면 앞 두 글자) */
export const brandInitials = (b: Pick<Brand, "nameEn" | "initials">) => {
  if (b.initials) return b.initials;
  const words = b.nameEn.trim().split(/\s+/);
  return (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase();
};

export default function BrandLogo({
  brand,
  size = "card",
}: {
  brand: Pick<Brand, "name" | "nameEn" | "logo" | "logoBg" | "initials">;
  size?: keyof typeof SIZE;
}) {
  const s = SIZE[size];
  if (brand.logo) {
    return (
      <span
        className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full border ${s.box} ${s.pad}`}
        style={{ backgroundColor: brand.logoBg ?? "#ffffff", borderColor: brand.logoBg ?? "#e5e5e5" }}
      >
        {/* 로컬 파일이라 next/image 없이 기본 img를 쓴다 */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={brand.logo} alt={`${brand.name} 로고`} className="h-full w-full object-contain" />
      </span>
    );
  }
  return (
    <span
      role="img"
      aria-label={`${brand.name} 로고`}
      className={`flex shrink-0 items-center justify-center rounded-full border border-dashed border-neutral-300 bg-neutral-50 font-bold tracking-wide text-neutral-500 ${s.box} ${s.text}`}
    >
      {brandInitials(brand)}
    </span>
  );
}
