"use client";

import { useEffect, useState } from "react";
import { CamLabel, CamNotice } from "@/components/fun/camera-badge";
import { useCamera } from "@/components/fun/use-camera";
import { FACE_GUIDE, PHOTO_SIZE } from "@/lib/future-card/faces";
import { preloadVision } from "@/lib/future-card/vision";

/** 1단계 — 카메라 촬영 (카메라가 없으면 사진 파일 선택) */
export function CameraCapture({ onCapture }: { onCapture: (photo: HTMLCanvasElement) => void }) {
  // 전환 버튼은 전면 ↔ 후면, 웹캠을 꽂으면 그 카메라까지 차례로
  const { videoRef, ready, error, cam } = useCamera({ facing: "user" });
  const [count, setCount] = useState(0);
  const [flash, setFlash] = useState(false);

  // 배경 제거 모델을 미리 받아 두면 찍은 직후 바로 처리됩니다.
  useEffect(() => {
    preloadVision().catch(() => {});
  }, []);

  const mirrored = cam.mirrored;

  function snap() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const m = Math.min(video.videoWidth, video.videoHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = PHOTO_SIZE;
    const ctx = canvas.getContext("2d")!;
    if (mirrored) {
      ctx.translate(PHOTO_SIZE, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, (video.videoWidth - m) / 2, (video.videoHeight - m) / 2, m, m, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
    setFlash(true);
    setTimeout(() => onCapture(canvas), 250);
  }

  function startCountdown() {
    if (count) return;
    let n = 3;
    setCount(n);
    const timer = setInterval(() => {
      n -= 1;
      if (n > 0) return setCount(n);
      clearInterval(timer);
      setCount(0);
      snap();
    }, 1000);
  }

  function onFile(file: File | undefined) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const m = Math.min(img.naturalWidth, img.naturalHeight);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = PHOTO_SIZE;
      canvas
        .getContext("2d")!
        .drawImage(img, (img.naturalWidth - m) / 2, (img.naturalHeight - m) / 2, m, m, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
      URL.revokeObjectURL(url);
      onCapture(canvas);
    };
    img.src = url;
  }

  return (
    <div className="mx-auto max-w-xl">
      <div className="relative aspect-square overflow-hidden rounded-3xl bg-navy-deep">
        <video
          ref={videoRef}
          playsInline
          muted
          className={`h-full w-full object-cover ${mirrored ? "-scale-x-100" : ""}`}
        />

        {/* 얼굴 가이드 원 */}
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full">
          <defs>
            <mask id="face-hole">
              <rect width="100" height="100" fill="white" />
              <ellipse cx={FACE_GUIDE.cx * 100} cy={FACE_GUIDE.cy * 100} rx={FACE_GUIDE.rx * 100} ry={FACE_GUIDE.ry * 100} fill="black" />
            </mask>
          </defs>
          <rect width="100" height="100" fill="rgba(6,42,92,0.45)" mask="url(#face-hole)" />
          <ellipse
            cx={FACE_GUIDE.cx * 100}
            cy={FACE_GUIDE.cy * 100}
            rx={FACE_GUIDE.rx * 100}
            ry={FACE_GUIDE.ry * 100}
            fill="none"
            stroke="#FFD200"
            strokeWidth="0.8"
            strokeDasharray="2.5 1.5"
          />
        </svg>
        <p className="absolute inset-x-0 top-4 text-center text-sm font-bold text-white drop-shadow">
          얼굴을 노란 원 안에 맞춰 주세요
        </p>

        {count > 0 && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span key={count} className="text-[9rem] font-black text-white drop-shadow-lg">
              {count}
            </span>
          </div>
        )}
        <CamNotice cam={cam} />
        {flash && <div className="absolute inset-0 bg-white" />}

        {!ready && !error && (
          <p className="absolute inset-0 flex items-center justify-center text-sm font-bold text-white/80">
            카메라를 켜는 중…
          </p>
        )}
        {error && (
          <p className="absolute inset-0 flex items-center justify-center px-8 text-center text-sm font-bold text-white">
            {error}
          </p>
        )}
      </div>

      <div className="mt-5 grid grid-cols-[1fr_auto] gap-3">
        <button type="button" onClick={startCountdown} disabled={!ready || count > 0} className="btn-sun py-4 text-lg disabled:opacity-50">
          📸 촬영하기 (3초 후)
        </button>
        <button
          type="button"
          onClick={cam.next}
          className="btn-outline py-4"
          aria-label="카메라 전환"
        >
          🔄 카메라 전환
        </button>
      </div>
      <CamLabel cam={cam} />

      <label className="btn-outline mt-3 w-full cursor-pointer">
        🖼️ 사진 파일 선택
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
      </label>

      <p className="mt-4 text-center text-xs text-ink-muted">
        사진은 이 기기 안에서 처리됩니다. ‘휴대폰으로 받기’를 누를 때만 완성 명함이 서버에 3일간 보관됩니다.
      </p>
    </div>
  );
}
