// 앱(index.html)을 jsdom 에서 띄우는 도우미. funnyrak/test/load-app.js 와 같은 방식.
// 글꼴 <link> 는 떼어내고, WebAudio 는 가짜로 바꿔 끼운다.
// 가짜 오디오의 시계(currentTime)는 테스트가 직접 돌린다 — 재생 스케줄러를 정확히 따라가기 위해.
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const APP = path.join(__dirname, '..', '..', 'public', 'keys', 'index.html');

function appHtml() {
  return fs.readFileSync(APP, 'utf8');
}

function appScript() {
  const m = appHtml().match(/<script>([\s\S]*)<\/script>\s*<\/body>/);
  if (!m) throw new Error('index.html 에서 본문 <script> 를 찾지 못했습니다');
  return m[1];
}

/* ── 가짜 WebAudio ─────────────────────────────── */
function installFakeAudio(w) {
  const clock = { t: 0 };
  const stats = { oscStarted: 0 };
  const param = v => ({
    value: v,
    setValueAtTime() {}, linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {}, cancelScheduledValues() {}
  });
  const node = extra => Object.assign({ connect() {}, disconnect() {} }, extra);
  class FakeAudioContext {
    constructor() { this.sampleRate = 8000; this.state = 'running'; this.destination = node(); }
    get currentTime() { return clock.t; }
    resume() { this.state = 'running'; return Promise.resolve(); }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
    createGain() { return node({ gain: param(1) }); }
    createBiquadFilter() { return node({ type: 'lowpass', frequency: param(350), Q: param(1) }); }
    createConvolver() { return node({ buffer: null }); }
    createOscillator() {
      return node({ type: 'sine', frequency: param(440), start() { stats.oscStarted++; }, stop() {} });
    }
    createBufferSource() {
      return node({ buffer: null, start() { stats.oscStarted++; }, stop() {} });
    }
    createBuffer(ch, len) {
      const data = Array.from({ length: ch }, () => new Float32Array(len));
      return { getChannelData: i => data[i] };
    }
  }
  w.AudioContext = FakeAudioContext;
  w.webkitAudioContext = FakeAudioContext;
  w.URL.createObjectURL = () => 'blob:silent';
  w.HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
  w.HTMLMediaElement.prototype.pause = function () {};
  return { clock, stats };
}

function loadApp({ seed, extra, wait = 50 } = {}) {
  const html = appHtml().replace(/<link[^>]*fonts\.(googleapis|gstatic)[^>]*>/g, '');
  let audio;
  const dom = new JSDOM(html, {
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    url: 'https://x/keys/',
    beforeParse(w) {
      if (seed) w.localStorage.setItem('keyboard-helper.songs.v1', JSON.stringify(seed));
      if (extra) for (const [k, v] of Object.entries(extra)) if (v != null) w.localStorage.setItem(k, v);
      w.alert = () => {};
      w.confirm = () => true;
      w.prompt = () => null;
      w.scrollTo = () => {};
      w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {} }));
      audio = installFakeAudio(w);
    }
  });
  const w = dom.window;
  w.__audio = audio;
  return new Promise(res => setTimeout(() => res(w), wait));
}

module.exports = { APP, appHtml, appScript, loadApp };
