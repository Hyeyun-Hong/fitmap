import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import AppHeader from "@/components/AppHeader";
import Splash from "@/components/Splash";
import PageTransition from "@/components/PageTransition";
import { brands } from "@/lib/data";

export const metadata: Metadata = {
  title: "FIT MAP",
  description: "내가 만족했던 옷을 기준으로 다른 브랜드 옷의 핏을 비교해요",
  // 수업 과제용 사이트: 검색 엔진에 노출하지 않는다(브랜드 사진·데이터 보호)
  robots: { index: false, follow: false },
};

// 로고 글자 폰트: Archivo Expanded Black(OFL, src/app/fonts/Archivo-OFL.txt). 로고에 쓰는 대문자만 남겨 2KB로 줄였다
const wordmark = localFont({ src: "./fonts/archivo-expanded-black-caps.woff2", variable: "--font-wordmark", weight: "900", display: "swap" });

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

const drawerBrands = brands.map((b) => ({ id: b.id, name: b.name, nameEn: b.nameEn }));

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`h-full antialiased ${wordmark.variable}`} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            // storage.ts의 SPLASH_KEY와 같은 키
            __html: `try{if(sessionStorage.getItem("fitmap.splashSeen"))document.documentElement.dataset.splash="seen"}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full bg-neutral-100 text-neutral-900">
        <Splash />
        <div className="mx-auto flex min-h-screen max-w-md flex-col bg-white pb-10 shadow-sm">
          <AppHeader brands={drawerBrands} />
          <PageTransition>{children}</PageTransition>
        </div>
      </body>
    </html>
  );
}
