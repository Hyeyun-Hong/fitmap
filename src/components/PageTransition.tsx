"use client";
import { ViewTransition, useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * 화면 이동 모션(앱처럼). 레이아웃에서 페이지를 감싼다.
 * - 들어가기(push): 새 화면이 오른쪽에서 밀려 들어오고 이전 화면은 왼쪽으로 조금 밀리며 어두워진다.
 * - 뒤로(back, ‹ 버튼): 지금 화면이 오른쪽으로 빠지고 이전 화면이 드러난다.
 * - 같은 메뉴 안 같은 깊이(카테고리 탭, 상품 → 다른 상품)·홈·그 밖에 코드로 옮길 때: 살짝 겹쳐 바뀐다.
 * 링크·router.push 이동은 React <ViewTransition>(Next 화면 이동이 곧 전환)으로, ‹ 버튼의 뒤로 가기는
 * React 전환 밖이라 backWithMotion()이 직접 View Transition을 연다. 방향은 <html data-nav>로 정하고 모양은 globals.css에 있다.
 * 지원하지 않는 브라우저, 동작 줄이기 설정, 브라우저 뒤로 가기·스와이프는 모션 없이 바뀐다.
 */
const segs = (path: string) => path.split("/").filter(Boolean);

function kindOf(from: string, to: string): "push" | "fade" {
  if (to === "/") return "fade";
  const a = segs(from);
  const b = segs(to);
  if (a.length === b.length && a[0] === b[0]) return "fade";
  return "push";
}

const canAnimate = () => "startViewTransition" in document && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** ‹ 버튼 뒤로 가기에 모션 붙이기. 전환 중에는 requestAnimationFrame이 멈추므로 타이머로 화면이 바뀌길 기다린다 */
export function backWithMotion(goBack: () => void) {
  if (!canAnimate()) return goBack();
  const root = document.documentElement;
  const from = location.pathname;
  root.dataset.nav = "back";
  const t = document.startViewTransition(
    () =>
      new Promise<void>((resolve) => {
        const start = Date.now();
        const tick = () => {
          if (location.pathname !== from) return void setTimeout(resolve, 60);
          if (Date.now() - start > 1500) return resolve();
          setTimeout(tick, 16);
        };
        goBack();
        tick();
      }),
  );
  t.finished.finally(() => {
    if (root.dataset.nav === "back") delete root.dataset.nav;
  });
}

export default function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      root.dataset.nav = kindOf(location.pathname, url.pathname);
    };
    // iOS Safari는 터치 리스너가 있어야 :active(눌림 모션)가 보인다
    const noop = () => {};
    document.addEventListener("click", onClick, true);
    document.addEventListener("touchstart", noop, { passive: true });
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("touchstart", noop);
    };
  }, []);

  // 이동이 끝나면 방향 표시를 지운다(코드로 옮기는 이동은 표시가 없어 살짝 겹쳐 바뀐다)
  useEffect(() => {
    const t = setTimeout(() => delete document.documentElement.dataset.nav, 600);
    return () => clearTimeout(t);
  }, [pathname]);

  return (
    <ViewTransition key={pathname} enter="fm-in" exit="fm-out" default="none">
      <div className="flex flex-1 flex-col bg-white">{children}</div>
    </ViewTransition>
  );
}
