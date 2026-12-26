"use client";

import { useEffect, useRef, useState } from "react";

/**
 * 받기 페이지 — 휴대폰에 저장 · 카톡 등으로 공유
 *
 * 아이폰은 '버튼을 누른 그 순간'에만 공유 창(사진 저장)을 열어 줘서, 누른 뒤에 파일을 받기 시작하면
 * 받는 동안 그 순간이 지나가 첫 번째 누름이 실패합니다. 그래서 페이지가 열리자마자 파일을 미리 받아 둡니다.
 */
export function SaveButtons({ src, filename, type }: { src: string; filename: string; type: string }) {
  const [msg, setMsg] = useState("");
  const [ready, setReady] = useState(false);
  const fileRef = useRef<File | null>(null);
  const loading = useRef<Promise<File> | null>(null);
  const isVideo = type.startsWith("video/");
  const [inApp, setInApp] = useState<"kakao" | "other" | null>(null);

  const load = () =>
    (loading.current ??= fetch(src)
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.blob();
      })
      .then((b) => {
        const f = new File([b], filename, { type });
        fileRef.current = f;
        setReady(true);
        return f;
      })
      .catch((e) => {
        loading.current = null; // 다음에 다시 시도
        throw e;
      }));

  useEffect(() => {
    load().catch(() => {});
    const ua = navigator.userAgent;
    setInApp(/KAKAOTALK/i.test(ua) ? "kakao" : /NAVER|Instagram|FBAN|FBAV|Line\//i.test(ua) ? "other" : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  const canShareFile = (f: File) => typeof navigator.share === "function" && !!navigator.canShare?.({ files: [f] });

  function download(f: File) {
    const url = URL.createObjectURL(f);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }

  async function save() {
    setMsg("");
    let waited = false;
    try {
      // 미리 받아 둔 파일이 있으면 기다리지 않고 바로 (아이폰 공유 창이 열리려면 꼭 필요)
      waited = !fileRef.current;
      const f = fileRef.current ?? (await load());
      // iPhone 은 공유 창의 ‘이미지/비디오 저장’이 사진 앱으로 바로 저장됩니다.
      if (/iPhone|iPad|Macintosh/.test(navigator.userAgent) && "ontouchend" in document && canShareFile(f)) {
        await navigator.share({ files: [f] });
        return;
      }
      download(f);
      setMsg(isVideo ? "저장했어요! 파일(다운로드) 앱에서 확인하세요." : "저장했어요! 갤러리(다운로드)에서 확인하세요.");
    } catch (e) {
      if ((e as DOMException)?.name === "AbortError") return; // 공유 창을 닫음
      // 누른 뒤에 받느라 '누른 순간'이 지나간 경우 — 이제 준비됐으니 한 번 더 누르면 돼요
      if (waited && fileRef.current && (e as DOMException)?.name === "NotAllowedError") return setMsg(`${isVideo ? "영상" : "사진"} 준비가 끝났어요. 한 번 더 눌러 주세요!`);
      setMsg(isVideo ? "저장하지 못했어요. 다시 한 번 눌러 주세요." : "저장하지 못했어요. 다시 누르거나, 위 사진을 길게 눌러 저장해 주세요.");
    }
  }

  async function share() {
    setMsg("");
    try {
      const f = fileRef.current ?? (await load());
      if (canShareFile(f)) {
        await navigator.share({ files: [f] });
      } else {
        await navigator.clipboard.writeText(location.href);
        setMsg("링크를 복사했어요. 카카오톡 등에 붙여넣어 보내세요.");
      }
    } catch (e) {
      if ((e as DOMException)?.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(location.href);
        setMsg("링크를 복사했어요. 카카오톡 등에 붙여넣어 보내세요.");
      } catch {
        setMsg("보내지 못했어요. 다시 눌러 주세요.");
      }
    }
  }

  return (
    <>
      {inApp && (
        <div className="mt-6 rounded-2xl bg-kdu-yellow/30 p-4 text-center text-sm font-bold text-kdu-navy-deep">
          {inApp === "kakao" ? "카카오톡 안에서는 저장이 안 될 수 있어요." : "앱 안의 브라우저에서는 저장이 안 될 수 있어요."}
          {inApp === "kakao" ? (
            <a href={`kakaotalk://web/openExternal?url=${encodeURIComponent(typeof location === "undefined" ? "" : location.href)}`} className="mt-2 block underline">
              👉 다른 브라우저(크롬 · 사파리)로 열기
            </a>
          ) : (
            <p className="mt-1">오른쪽 위 ⋮ 메뉴에서 ‘다른 브라우저로 열기’를 눌러 주세요.</p>
          )}
        </div>
      )}
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <button type="button" onClick={save} className="btn bg-kdu-navy py-4 font-jua text-xl font-normal text-white">
          ⬇️ {isVideo ? "영상 저장" : "사진으로 저장"}
          {!ready && <span className="ml-1 text-sm opacity-70">(준비 중…)</span>}
        </button>
        <button type="button" onClick={share} className="btn bg-kdu-yellow py-4 font-jua text-xl font-normal text-kdu-navy-deep">
          💬 카톡 · 문자로 보내기
        </button>
      </div>
      {msg && (
        <p role="status" className="mt-3 text-center text-sm font-bold text-kdu-pink">
          {msg}
        </p>
      )}
    </>
  );
}
