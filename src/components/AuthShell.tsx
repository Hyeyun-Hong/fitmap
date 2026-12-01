import type { ReactNode } from "react";
import { LogoMark } from "./Logo";

/** 로그인·회원가입 화면 공통 틀: 로고, 소개 문구, 아래 안내 */
export default function AuthShell({ title, children, footer }: { title?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <main className="flex flex-1 flex-col px-6 pb-8 pt-10">
      <div className="flex flex-col items-center text-center">
        <LogoMark size={64} />
        <h1 className="mt-4 text-xl font-black tracking-[0.25em]">FIT MAP</h1>
        <p className="mt-2 text-sm text-neutral-500">
          {title ?? (
            <>
              만족했던 옷 한 벌이면
              <br />
              다른 브랜드 옷의 핏도 가늠할 수 있어요
            </>
          )}
        </p>
      </div>
      {children}
      {footer ? <p className="mt-auto pt-10 text-center text-[11px] leading-relaxed text-neutral-400">{footer}</p> : null}
    </main>
  );
}

export const inputClass = "w-full rounded-xl border border-neutral-200 px-4 py-3 text-[15px]";
export const primaryButton = "w-full rounded-xl bg-neutral-900 py-3.5 text-[15px] font-bold text-white disabled:opacity-30";
