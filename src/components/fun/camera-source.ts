"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// 어떤 카메라를 쓸지 고르기 — 전면 · 후면에 더해 USB 웹캠 같은 바깥 카메라까지.
//
//  · 카메라가 2대 이상 보이면 '전환' 버튼이 실제 카메라를 차례로 돌아가며 고릅니다.
//    (휴대폰 후면의 광각 · 망원 같은 여러 렌즈는 하나로 묶어 앞 · 뒤 하나씩만)
//  · 쓰는 중에 새 카메라(웹캠)를 꽂으면 바로 그 카메라로 바뀝니다.
//  · 고른 카메라는 이 기기에 기억해 두고, 다음에 켤 때도 그 카메라로 시작합니다.

export type Facing = "user" | "environment";

type Source = { kind: "facing"; facing: Facing } | { kind: "device"; id: string; label: string };

const BACK = /back|rear|environment|후면|후방|world/i;
const FRONT = /front|user|전면|facetime|selfie/i;

/** 고를 수 있는 카메라 — 앞 하나, 뒤 하나, 나머지(웹캠 등) 전부 */
function choices(devs: MediaDeviceInfo[]): MediaDeviceInfo[] {
  const fronts = devs.filter((d) => FRONT.test(d.label) && !BACK.test(d.label));
  const backs = devs.filter((d) => BACK.test(d.label));
  const others = devs.filter((d) => !fronts.includes(d) && !backs.includes(d));
  return [...fronts.slice(0, 1), ...backs.slice(0, 1), ...others];
}

const shortLabel = (label: string) => label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, "").trim() || "카메라";

/** store: 고른 카메라를 기억할 이름 (QR 스캐너처럼 쓰임새가 다르면 따로) */
export function useCameraSource(defaultFacing: Facing = "user", store = "jf-camera") {
  const KEY = store;
  const [source, setSource] = useState<Source>({ kind: "facing", facing: defaultFacing });
  // 기억해 둔 카메라를 읽은 뒤에 카메라를 켜요 (기본 카메라를 켰다가 곧바로 바꾸지 않게)
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as { id?: string; label?: string } | null;
        if (saved?.id) {
          // 카메라 id 는 브라우저가 바꿀 때가 있어서, 없으면 같은 이름의 카메라를 찾아요
          const devs = (await navigator.mediaDevices?.enumerateDevices?.())?.filter((d) => d.kind === "videoinput") ?? [];
          const hit = devs.find((d) => d.deviceId === saved.id) ?? (saved.label ? devs.find((d) => d.label === saved.label) : undefined);
          if (alive && hit) setSource({ kind: "device", id: hit.deviceId, label: hit.label || saved.label || "" });
        }
      } catch {}
      if (alive) setLoaded(true);
    })();
    return () => {
      alive = false;
    };
  }, [KEY]);
  const [list, setList] = useState<MediaDeviceInfo[]>([]);
  const [notice, setNotice] = useState("");
  const known = useRef<Set<string> | null>(null);
  const active = useRef<string>("");

  const choose = useCallback(
    (s: Source) => {
      setSource(s);
      try {
        if (s.kind === "device") localStorage.setItem(KEY, JSON.stringify({ id: s.id, label: s.label }));
        else localStorage.removeItem(KEY);
      } catch {}
    },
    [KEY],
  );

  /** 카메라 목록 다시 읽기 — 권한을 받은 뒤라야 이름이 보여요 */
  const refresh = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    const devs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput" && d.deviceId);
    const ids = new Set(devs.map((d) => d.deviceId));
    // 이름까지 보이는 목록끼리 비교해 새로 꽂힌 카메라가 있으면 그걸로
    // (권한 받기 전 · 받는 중의 불완전한 목록은 비교하지 않아요)
    const full = devs.length > 0 && devs.every((d) => d.label);
    if (full && known.current && devs.length > known.current.size) {
      const added = devs.find((d) => !known.current!.has(d.deviceId));
      if (added) {
        choose({ kind: "device", id: added.deviceId, label: added.label });
        setNotice(`📷 ${shortLabel(added.label)} 연결됨`);
      }
    }
    if (full) known.current = ids;
    setList(devs);
    // 쓰던 카메라가 빠졌으면 기본 카메라로
    setSource((s) => {
      if (s.kind === "device" && devs.length && !ids.has(s.id)) {
        try {
          localStorage.removeItem(KEY);
        } catch {}
        return { kind: "facing", facing: defaultFacing };
      }
      return s;
    });
  }, [choose, defaultFacing, KEY]);

  useEffect(() => {
    const md = navigator.mediaDevices;
    if (!md?.addEventListener) return;
    md.addEventListener("devicechange", refresh);
    return () => md.removeEventListener("devicechange", refresh);
  }, [refresh]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(t);
  }, [notice]);

  const options = choices(list);

  /** 스트림이 켜진 뒤 불러 주세요 — 지금 쓰는 카메라를 알아 두고 목록을 새로 읽어요 */
  const onStream = useCallback(
    (stream: MediaStream) => {
      active.current = stream.getVideoTracks()[0]?.getSettings().deviceId ?? "";
      refresh();
    },
    [refresh],
  );

  /** 다음 카메라로 — 고를 카메라가 2대 이상이면 차례로, 아니면 전면 ↔ 후면 */
  const next = useCallback(() => {
    if (options.length >= 2) {
      const cur = source.kind === "device" ? source.id : active.current;
      const i = options.findIndex((d) => d.deviceId === cur);
      const d = options[(i + 1) % options.length];
      choose({ kind: "device", id: d.deviceId, label: d.label });
      setNotice(`📷 ${shortLabel(d.label)}`);
    } else {
      const facing: Facing = source.kind === "facing" && source.facing === "user" ? "environment" : "user";
      choose({ kind: "facing", facing });
    }
  }, [options, source, choose]);

  /** 기억해 둔 카메라를 열 수 없을 때 */
  const reset = useCallback(() => choose({ kind: "facing", facing: defaultFacing }), [choose, defaultFacing]);

  const video: MediaTrackConstraints = source.kind === "device" ? { deviceId: { exact: source.id } } : { facingMode: source.facing };
  // 후면 카메라만 거울로 뒤집지 않아요 (웹캠 · 전면은 거울처럼)
  const mirrored = source.kind === "facing" ? source.facing === "user" : !BACK.test(source.label);
  const current = source.kind === "device" ? options.findIndex((d) => d.deviceId === source.id) : options.findIndex((d) => d.deviceId === active.current);

  return {
    /** false 인 동안은 카메라를 켜지 마세요 */
    loaded,
    /** getUserMedia 의 video 에 섞어 쓸 조건 */
    video,
    /** 조건이 바뀌면 바뀌는 값 — 스트림을 다시 열 때 의존성으로 */
    key: source.kind === "device" ? `d:${source.id}` : `f:${source.facing}`,
    mirrored,
    next,
    reset,
    onStream,
    /** 고를 수 있는 카메라 수 (2 이상이면 실제 카메라를 돌아가며 고름) */
    count: options.length,
    /** 지금 카메라 이름 · 순번 */
    label: current >= 0 ? `${shortLabel(options[current].label)} (${current + 1}/${options.length})` : "",
    /** 잠깐 보여 줄 알림 (새 카메라 연결 등) */
    notice,
  };
}
