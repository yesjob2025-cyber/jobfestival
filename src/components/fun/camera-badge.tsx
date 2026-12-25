"use client";

import type { useCameraSource } from "./camera-source";

type Cam = Pick<ReturnType<typeof useCameraSource>, "notice" | "label" | "count">;

/** 카메라 화면 위 알림 — 웹캠을 꽂거나 카메라를 바꾸면 잠깐 이름을 보여 줘요 */
export function CamNotice({ cam }: { cam: Cam }) {
  if (!cam.notice) return null;
  return (
    <p role="status" className="pointer-events-none absolute inset-x-0 bottom-4 z-10 mx-auto w-fit max-w-[90%] truncate rounded-full bg-black/70 px-4 py-2 text-sm font-bold text-white">
      {cam.notice}
    </p>
  );
}

/** 카메라가 여러 대일 때 지금 쓰는 카메라 이름 */
export function CamLabel({ cam, className = "" }: { cam: Cam; className?: string }) {
  if (cam.count < 2 || !cam.label) return null;
  return <p className={`mt-2 text-center text-xs font-bold text-ink-muted ${className}`}>📷 지금 카메라: {cam.label} · 🔄 전환을 누르면 다음 카메라로</p>;
}
