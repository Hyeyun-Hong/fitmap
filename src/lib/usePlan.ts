"use client";
// 화면에서 쓰는 요금제 훅: 로그인 상태 + 저장된 요금제 + 비회원 사용량을 합친다. 계산은 grade.ts
import { useMemo } from "react";
import { useAccount } from "./auth";
import { usePlanState, useCompareUsage, useReferences } from "./storage";
import { GUEST, guestCompareLeft, planStatus, refsReadOnly } from "./grade";
import type { GuestUsage, PlanState, PlanStatus } from "./grade";

export interface PlanView {
  member: boolean;
  state: PlanState;
  status: PlanStatus;
  guestUsage: GuestUsage;
  /** 지금 쓸 수 있는 남은 핏 비교. 회원은 요금제, 비회원은 평생 1회 중 남은 횟수. null이면 무제한 */
  compareLeft: number | null;
  /** 기준 의류 등록 한도(상의+하의 합계). 회원은 요금제, 비회원은 1개. null이면 무제한 */
  refLimit: number | null;
  /** 이 비교(compareKey)를 이미 열었는지 */
  isOpened: (key: string) => boolean;
}

/** 확인 중(서버 렌더링 · 로그인 확인 중)이면 null */
export function usePlan(): PlanView | null {
  const state = usePlanState();
  const usage = useCompareUsage();
  const account = useAccount();
  return useMemo(() => {
    if (state === null || usage === null || account === undefined) return null;
    const member = account?.mode === "member";
    const status = planStatus(state);
    return {
      member,
      state,
      status,
      guestUsage: usage,
      compareLeft: member ? status.compareLeft : guestCompareLeft(usage),
      refLimit: member ? status.refLimit : GUEST.refLimit,
      isOpened: (key: string) => (member ? state.opened : usage.opened).includes(key),
    };
  }, [state, usage, account]);
}

/** 기준 의류 읽기 전용인지(비교 횟수 0회, 또는 한도보다 많이 등록됨). 확인 중이면 false */
export function useRefsReadOnly(): boolean {
  const plan = usePlan();
  const refs = useReferences();
  return plan !== null && refs !== null && refsReadOnly(plan.compareLeft, plan.refLimit, refs);
}
