/* ==========================================================================
   Civil Services 60-Day Mission — Core Engine (app.js)
   Modular architecture: Naye features/themes/scripts add karne ke liye is
   file ko edit karne ki zaroorat nahi — addons.js (ya new .js file) mein
   window.MissionAPI use karein.
   ========================================================================== */

(function () {
  'use strict';

  const CFG = window.MISSION_CONFIG || {};
  const STORAGE_KEY = CFG.storageKey || 'cs60_mission_studio_v3';
  const PLUGIN_STORE_KEY = STORAGE_KEY + '_plugins';

  const BASE_DEFAULTS = {
    isDemo: false,
    title: 'CIVIL SERVICES MISSION',
    shortChip: 'MISSION 60',
    handle: '@mission_civil_60',
    upiId: 'yourname@upi',
    day: 1,
    totalDays: 60,
    target: 50000,
    extraSmall: 0,
    prevTop1: '',
    newTop1Alert: false,
    qrDataUrl: '',
    avatarDataUrl: '',
    goals: [
      { name: '📱 Study Phone', amount: 18000 },
      { name: '🎓 Online Course', amount: 17000 },
      { name: '📖 Library & Books', amount: 15000 }
    ],
    todayList: [],
    supporters: [],
    storyLines: [
      'घर के हालात इतने अच्छे नहीं कि बड़े शहर जाकर कोचिंग कर सकूँ…',
      'इसलिए 60 दिन का ₹50,000 सिविल सर्विस मिशन शुरू किया है।',
      'टारगेट: स्टडी फ़ोन, ऑनलाइन कोर्स और लाइब्रेरी।',
      'आपका सिर्फ़ ₹10 भी मेरी पढ़ाई में एक बड़ा कदम है ❤️'
    ],
    scriptLang: 'devanagari',
    scriptText: 'डे वन! दोस्तों मैं एक मिडिल क्लास स्टूडेंट हूँ और सिविल सर्विस की तैयारी कर रहा हूँ।',
    useScriptCaptions: true,
    enabledScenes: [true, true, true, true, true, true],
    voMode: 'tts',
    ttsVoiceName: '',
    ttsRate: 0.94,
    ttsPitch: 0.92,
    bgmMode: 'pad',
    bgmVol: 15,
    sfxMode: 'subtle',
    autoFullscreen: false,
    sceneSecs: 6,
    historyStack: [],
    thumb: {
      theme: 'royal',
      crown: '👑',
      dayOverride: '',
      subTag: 'CIVIL SERVICES • 60 DAYS',
      mileLabel: 'MILE',
      mileOverride: '',
      bakiLabel: 'BAKI',
      bakiOverride: '',
      bottomIcon: '🏆',
      badgeOverride: '',
      mascotMood: 'cheer',
      mascotScale: 100
    }
  };

  function deepMergeDefaults(saved) {
    const cfgDef = CFG.defaults || {};
    const merged = {
      ...structuredClone(BASE_DEFAULTS),
      ...structuredClone(cfgDef),
      ...(saved || {})
    };
    merged.thumb = {
      ...structuredClone(BASE_DEFAULTS.thumb),
      ...(cfgDef.thumb || {}),
      ...((saved && saved.thumb) || {})
    };
    merged.goals = Array.isArray(merged.goals) && merged.goals.length === 3
      ? merged.goals
      : structuredClone(cfgDef.goals || BASE_DEFAULTS.goals);
    merged.storyLines = Array.isArray(merged.storyLines) && merged.storyLines.length
      ? merged.storyLines
      : structuredClone(cfgDef.storyLines || BASE_DEFAULTS.storyLines);
    merged.supporters = Array.isArray(merged.supporters) ? merged.supporters : [];
    merged.todayList = Array.isArray(merged.todayList) ? merged.todayList : [];
    merged.historyStack = Array.isArray(merged.historyStack) ? merged.historyStack : [];
    if (!Array.isArray(merged.enabledScenes) || merged.enabledScenes.length < 6) {
      merged.enabledScenes = [true, true, true, true, true, true];
    }
    return merged;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return deepMergeDefaults(null);
      return deepMergeDefaults(JSON.parse(raw));
    } catch (e) {
      return deepMergeDefaults(null);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      toast('Storage full! Chhoti image upload karein ya JSON backup lein.', 'err');
    }
  }

  let state = loadState();
  let audioCtx = null;
  let padTimer = null;
  let padGainNode = null;
  let voAudio = null;
  let bgmAudio = null;
  let voDuration = 0;
  let timers = [];
  let captionTimers = [];
  let captionChunks = [];
  let mp3SyncRaf = null;
  let activeSceneIdx = 0; // index into getActiveScenes()
  let isPlaying = false;
  let isThumbMode = false;
  let isStoryMode = false;
  let storyCardKind = 'update';
  let isVoiceSpeaking = false;
  let exitFadeTimer = null;
  let confirmResolver = null;
  let loadedExternalFiles = new Set();

  /* ------------------ REGISTRIES (Plugin-Friendly) ------------------ */
  const BUILTIN_SCENES = [
    { id: 'hook', label: '1. Hook / Total' },
    { id: 'today', label: '2. Aaj Ki List' },
    { id: 'leaderboard', label: '3. Top Leaderboard' },
    { id: 'story', label: '4. Dil Ki Baat' },
    { id: 'goals', label: '5. Expense Goals' },
    { id: 'qr', label: '6. QR Code CTA' }
  ];
  const customScenes = [];
  const listeners = {};

  const thumbThemes = [
    {
      id: 'royal', label: 'Royal Blue', preview: '#1d5cff',
      vars: {
        '--th-bg-1': '#1d5cff', '--th-bg-2': '#0a246d', '--th-bg-3': '#02081f',
        '--th-ray': 'rgba(255,220,90,0.16)', '--th-border': '#ffd447',
        '--th-left-lbl': '#ff2e55', '--th-right-lbl': '#1e40af',
        '--th-num': '#ffe047', '--th-g1': '#fff8c2', '--th-g2': '#ffc93c', '--th-g3': '#d97706'
      }
    },
    {
      id: 'fire', label: 'Crimson Fire', preview: '#e11d48',
      vars: {
        '--th-bg-1': '#e11d48', '--th-bg-2': '#6b0f26', '--th-bg-3': '#1c040b',
        '--th-ray': 'rgba(255,210,120,0.16)', '--th-border': '#fde047',
        '--th-left-lbl': '#16a34a', '--th-right-lbl': '#0f172a',
        '--th-num': '#fef08a', '--th-g1': '#fffbeb', '--th-g2': '#fbbf24', '--th-g3': '#ea580c'
      }
    },
    {
      id: 'emerald', label: 'Emerald Study', preview: '#059669',
      vars: {
        '--th-bg-1': '#059669', '--th-bg-2': '#064e3b', '--th-bg-3': '#021a14',
        '--th-ray': 'rgba(254,240,138,0.14)', '--th-border': '#fde047',
        '--th-left-lbl': '#e11d48', '--th-right-lbl': '#0369a1',
        '--th-num': '#fde047', '--th-g1': '#fef9c3', '--th-g2': '#facc15', '--th-g3': '#ca8a04'
      }
    },
    {
      id: 'luxury', label: 'Dark Gold', preview: '#b45309',
      vars: {
        '--th-bg-1': '#451a03', '--th-bg-2': '#18181b', '--th-bg-3': '#050507',
        '--th-ray': 'rgba(250,204,21,0.15)', '--th-border': '#facc15',
        '--th-left-lbl': '#15803d', '--th-right-lbl': '#b91c1c',
        '--th-num': '#fde047', '--th-g1': '#fefce8', '--th-g2': '#f59e0b', '--th-g3': '#b45309'
      }
    },
    {
      id: 'violet', label: 'Violet Glow', preview: '#7c3aed',
      vars: {
        '--th-bg-1': '#7c3aed', '--th-bg-2': '#3b0764', '--th-bg-3': '#0f031c',
        '--th-ray': 'rgba(0,229,255,0.14)', '--th-border': '#00e5ff',
        '--th-left-lbl': '#ec4899', '--th-right-lbl': '#2563eb',
        '--th-num': '#fde047', '--th-g1': '#ffffff', '--th-g2': '#67e8f9', '--th-g3': '#eab308'
      }
    }
  ];

  const scriptTemplates = [];
  const storyCards = [];

  /* ------------------ UTILITIES ------------------ */
  function esc(str) {
    return String(str ?? '').replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[m]);
  }

  function fmtINR(n) {
    return Math.max(0, Math.round(Number(n) || 0)).toLocaleString('en-IN');
  }

  function calcTotals() {
    const supSum = state.supporters.reduce((s, x) => s + (Number(x.amount) || 0), 0);
    const total = supSum + (Number(state.extraSmall) || 0);
    const todayTotal = state.todayList.reduce((s, x) => s + (Number(x.amount) || 0), 0);
    const baki = Math.max(0, (Number(state.target) || 50000) - total);
    const pct = Math.min(100, (total / Math.max(1, state.target)) * 100);
    return { total, todayTotal, baki, pct };
  }

  function emit(evt, payload) {
    (listeners[evt] || []).forEach(fn => {
      try { fn(payload); } catch (e) { console.error('Plugin listener error:', evt, e); }
    });
  }

  function toast(msg, kind = 'info') {
    const wrap = document.getElementById('toast-wrap');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (kind === 'ok' ? 'ok' : kind === 'err' ? 'err' : '');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity 0.25s ease';
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 260);
    }, 2800);
  }

  function askConfirm(msg, okLabel = 'Confirm') {
    return new Promise(resolve => {
      confirmResolver = resolve;
      document.getElementById('confirm-msg').textContent = msg;
      document.getElementById('confirm-ok-btn').textContent = okLabel;
      document.getElementById('confirm-modal').classList.add('open');
    });
  }
  window.resolveConfirm = function (ans) {
    document.getElementById('confirm-modal').classList.remove('open');
    if (confirmResolver) {
      const fn = confirmResolver;
      confirmResolver = null;
      fn(!!ans);
    }
  };

  function resizeStage() {
    const stage = document.getElementById('stage');
    if (!stage) return;
    const scale = Math.min(window.innerWidth / 450, window.innerHeight / 800);
    stage.style.transform = `scale(${scale})`;
  }
  window.addEventListener('resize', resizeStage);
  resizeStage();

  /* ------------------ FULLSCREEN ------------------ */
  window.toggleFullscreen = function () {
    const doc = document;
    const el = doc.documentElement;
    if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) {
        Promise.resolve(req.call(el)).catch(() => {
          toast('Is browser mein Fullscreen block hai — video ko crop karke URL bar hata dein.', 'info');
        });
      } else {
        toast('Is browser mein Fullscreen support nahi hai.', 'info');
      }
    } else {
      const exit = doc.exitFullscreen || doc.webkitExitFullscreen;
      if (exit) Promise.resolve(exit.call(doc)).catch(() => {});
    }
  };

  function tryAutoFullscreen() {
    if (!state.autoFullscreen) return;
    const el = document.documentElement;
    if (!document.fullscreenElement && (el.requestFullscreen || el.webkitRequestFullscreen)) {
      Promise.resolve((el.requestFullscreen || el.webkitRequestFullscreen).call(el)).catch(() => {});
    }
  }

  /* ------------------ MASCOT SVG ------------------ */
  function mascotSvg(mood = 'happy') {
    const eyes = mood === 'shocked'
      ? `<circle cx="76" cy="96" r="10" fill="#fff" stroke="#0f172a" stroke-width="3"/><circle cx="76" cy="96" r="4" fill="#0f172a"/>
         <circle cx="124" cy="96" r="10" fill="#fff" stroke="#0f172a" stroke-width="3"/><circle cx="124" cy="96" r="4" fill="#0f172a"/>`
      : mood === 'cheer'
      ? `<path d="M66 96 Q76 82 86 96" fill="none" stroke="#0f172a" stroke-width="5" stroke-linecap="round"/>
         <path d="M114 96 Q124 82 134 96" fill="none" stroke="#0f172a" stroke-width="5" stroke-linecap="round"/>`
      : `<g class="m-eye"><ellipse cx="76" cy="96" rx="5.5" ry="7" fill="#0f172a"/><circle cx="78" cy="93" r="2" fill="#fff"/></g>
         <g class="m-eye"><ellipse cx="124" cy="96" rx="5.5" ry="7" fill="#0f172a"/><circle cx="126" cy="93" r="2" fill="#fff"/></g>`;

    const mouth = mood === 'shocked'
      ? `<ellipse cx="100" cy="126" rx="10" ry="13" fill="#7f1d1d" stroke="#0f172a" stroke-width="3.5"/>`
      : mood === 'cheer'
      ? `<path class="m-mouth-talk" d="M80 118 Q100 144 120 118 Z" fill="#dc2626" stroke="#0f172a" stroke-width="3.5"/>
         <path d="M86 120 H114" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`
      : `<path class="m-mouth-talk" d="M84 120 Q100 135 116 120" fill="none" stroke="#0f172a" stroke-width="4.5" stroke-linecap="round"/>`;

    return `
    <svg viewBox="0 0 200 220" width="200" height="220" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="hdGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2563eb"/><stop offset="100%" stop-color="#1e3a8a"/></linearGradient></defs>
      <g class="m-arm-wave">
        <path d="M44 166 Q18 140 24 106" fill="none" stroke="#2563eb" stroke-width="20" stroke-linecap="round"/>
        <circle cx="25" cy="100" r="12" fill="#ffd0a8" stroke="#0f172a" stroke-width="3.5"/>
      </g>
      <path d="M156 166 Q182 146 178 120" fill="none" stroke="#1d4ed8" stroke-width="20" stroke-linecap="round"/>
      <circle cx="177" cy="115" r="12" fill="#ffd0a8" stroke="#0f172a" stroke-width="3.5"/>
      <path d="M46 218 Q44 152 100 148 Q156 152 154 218 Z" fill="url(#hdGrad)" stroke="#0f172a" stroke-width="4"/>
      <path d="M84 154 V188 M116 154 V188" stroke="#ffc93c" stroke-width="4" stroke-linecap="round"/>
      <circle cx="100" cy="196" r="11" fill="#ffc93c" stroke="#0f172a" stroke-width="2.5"/>
      <text x="100" y="200" text-anchor="middle" font-size="11" font-weight="900" fill="#0f172a">₹</text>
      <circle cx="48" cy="98" r="11" fill="#f7c094" stroke="#0f172a" stroke-width="3.5"/>
      <circle cx="152" cy="98" r="11" fill="#f7c094" stroke="#0f172a" stroke-width="3.5"/>
      <ellipse cx="100" cy="96" rx="52" ry="50" fill="#ffd0a8" stroke="#0f172a" stroke-width="4"/>
      <path d="M46 88 Q42 36 100 34 Q158 36 154 88 Q144 62 128 60 Q116 44 100 58 Q82 42 70 62 Q54 64 46 88 Z" fill="#181826" stroke="#0f172a" stroke-width="3.5"/>
      <ellipse cx="64" cy="112" rx="8" ry="4.5" fill="#fb7185" opacity="0.5"/>
      <ellipse cx="136" cy="112" rx="8" ry="4.5" fill="#fb7185" opacity="0.5"/>
      <rect x="57" y="81" width="36" height="27" rx="8" fill="rgba(0,229,255,0.12)" stroke="#0f172a" stroke-width="3.5"/>
      <rect x="107" y="81" width="36" height="27" rx="8" fill="rgba(0,229,255,0.12)" stroke="#0f172a" stroke-width="3.5"/>
      <line x1="93" y1="94" x2="107" y2="94" stroke="#0f172a" stroke-width="3.5"/>
      ${eyes}
      <path d="M62 75 Q76 69 88 75" fill="none" stroke="#181826" stroke-width="4" stroke-linecap="round"/>
      <path d="M112 75 Q124 69 138 75" fill="none" stroke="#181826" stroke-width="4" stroke-linecap="round"/>
      ${mouth}
    </svg>`;
  }

  function renderMascot(mood = 'happy') {
    const dock = document.getElementById('mascot-dock');
    dock.classList.remove('mood-happy', 'mood-shocked', 'mood-cheer');
    dock.classList.add('mood-' + mood);
    dock.classList.toggle('talking', isVoiceSpeaking);
    document.getElementById('mascot-inner').innerHTML = state.avatarDataUrl
      ? `<img src="${state.avatarDataUrl}" alt="avatar"/>`
      : mascotSvg(mood);
  }

  function animateNumber(el, targetVal, prefix = '₹', duration = 850) {
    if (!el) return;
    const start = performance.now();
    function frame(now) {
      const t = Math.min(1, (now - start) / duration);
      el.textContent = prefix + fmtINR(targetVal * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /* ------------------ SCENE MANAGEMENT ------------------ */
  function getAllScenesMeta() {
    return [
      ...BUILTIN_SCENES.map((s, i) => ({ ...s, enabled: state.enabledScenes[i] !== false, builtin: true })),
      ...customScenes.map(s => ({ id: s.id, label: s.label, enabled: s.enabled !== false, builtin: false, def: s }))
    ];
  }
  function getActiveScenes() {
    const list = getAllScenesMeta().filter(s => s.enabled);
    return list.length ? list : [getAllScenesMeta()[0]];
  }

  function renderSceneToggles() {
    const box = document.getElementById('scene-toggles-box');
    if (!box) return;
    box.innerHTML = BUILTIN_SCENES.map((s, i) => `
      <label class="check-chip">
        <input type="checkbox" data-scene-idx="${i}" ${state.enabledScenes[i] !== false ? 'checked' : ''} />
        <span>${esc(s.label)}</span>
      </label>
    `).join('');
  }

  function renderSceneDots() {
    const active = getActiveScenes();
    document.getElementById('scene-dots').innerHTML = active.map((_, i) =>
      `<div class="s-dot ${i === activeSceneIdx ? 'active' : i < activeSceneIdx ? 'done' : ''}"></div>`
    ).join('');
  }

  /* ------------------ BUILT-IN SCRIPT TEMPLATES ------------------ */
  function registerDefaultScriptTemplates() {
    scriptTemplates.push(
      {
        id: 'daily',
        label: '🔥 Daily Update + Ulat-Pher',
        generate(lang, ctx) {
          const { total, todayTotal, baki, top1, top2 } = ctx;
          if (lang === 'hinglish') {
            const ulat = state.newTop1Alert && top1 && state.prevTop1
              ? `Aur aaj leaderboard mein bada ulat-pher ho gaya hai! ${top1.name} ji ne ₹${fmtINR(top1.amount)} ke saath ${state.prevTop1} ji ko peeche chhod kar No. 1 ka taaj jeet liya hai!`
              : (top1 ? `Abhi No. 1 ka taaj ${top1.name} ji ke paas hai, ₹${fmtINR(top1.amount)} ke saath.` : '');
            const names = state.todayList.slice(0, 5).map(x => `${x.name} bhai ₹${fmtINR(x.amount)}`).join(', ');
            return {
              script: `Day ${state.day}! Aaj mujhe ${state.todayList.length} supporters ne total ₹${fmtINR(todayTotal)} bhejkar sach mein dil khush kar diya! ${ulat} ${top2 ? `Doosre number par hain ${top2.name} ji ₹${fmtINR(top2.amount)} ke saath.` : ''} ${names ? `Aaj ki list: ${names}.` : ''} Ab tak total ₹${fmtINR(total)} mile hain aur baki ₹${fmtINR(baki)} hain. ₹10 se neeche walon ka naam kal aayega, dil se sorry! Scanner Highlight mein hai.`,
              story: [
                `Day ${state.day}: Aaj ₹${fmtINR(todayTotal)} ka support mila!`,
                top1 ? `No. 1: ${top1.name} (₹${fmtINR(top1.amount)}) 👑` : 'Pehla No. 1 ka taaj abhi khaali hai!',
                `Total ₹${fmtINR(total)} mile • Baki ₹${fmtINR(baki)}`,
                'Aap sabka pyaar meri sabse badi himmat hai ❤️'
              ]
            };
          }
          const ulatHi = state.newTop1Alert && top1 && state.prevTop1
            ? `और आज लीडरबोर्ड में बड़ा उलट-फेर हो गया है! ${top1.name} जी ने ${fmtINR(top1.amount)} रुपये के साथ नंबर एक का ताज जीत लिया है।`
            : (top1 ? `अभी नंबर एक का ताज ${top1.name} जी के पास है, ${fmtINR(top1.amount)} रुपये के साथ।` : '');
          return {
            script: `डे ${state.day}! आज मुझे ${state.todayList.length} साथियों ने कुल ${fmtINR(todayTotal)} रुपये भेजकर सच में हैरान कर दिया! ${ulatHi} अब तक कुल ${fmtINR(total)} रुपये मिले हैं और ${fmtINR(baki)} रुपये बाकी हैं। दस रुपये से कम वालों का नाम कल की वीडियो में आएगा, दिल से सॉरी! स्कैनर मेरी हाइलाइट्स में है।`,
            story: [
              `डे ${state.day}: आज ₹${fmtINR(todayTotal)} का सपोर्ट मिला!`,
              top1 ? `नंबर 1: ${top1.name} (₹${fmtINR(top1.amount)}) 👑` : 'पहला नंबर 1 का ताज अभी खाली है!',
              `कुल ₹${fmtINR(total)} मिले • बाकी ₹${fmtINR(baki)}`,
              'आप सबका प्यार मेरी सबसे बड़ी हिम्मत है ❤️'
            ]
          };
        }
      },
      {
        id: 'day1',
        label: '💔 Day 1 Emotional Intro',
        generate(lang, ctx) {
          if (lang === 'hinglish') {
            return {
              script: `Day ${state.day}! Doston main ek middle-class student hoon aur Civil Services ki taiyari kar raha hoon. Ghar ke haalaat itne achhe nahi ki bade shehar jaakar offline coaching kar saku, isliye online padhna chahta hoon. Par ek achhe phone, online course aur library ke liye ₹${fmtINR(state.target)} chahiye. Ek din mein nahi hoga, par 60 din mein aap sabke saath se zaroor ho sakta hai. Scanner Highlight mein hai. Dil se shukriya!`,
              story: [
                'Ghar ke haalaat itne achhe nahi ki bade shehar jaakar coaching kar saku…',
                `Isliye 60 din ka ₹${fmtINR(state.target)} Civil Services Mission shuru kiya hai.`,
                'Target: Study Phone, Online Course aur Library.',
                'Aapka sirf ₹10 bhi meri padhai mein ek kadam hai ❤️'
              ]
            };
          }
          return {
            script: `डे ${state.day}! दोस्तों मैं एक मिडिल क्लास स्टूडेंट हूँ और सिविल सर्विस की तैयारी कर रहा हूँ। घर के हालात इतने अच्छे नहीं कि बड़े शहर जाकर ऑफ़लाइन कोचिंग कर सकूँ, इसलिए ऑनलाइन पढ़ना चाहता हूँ। पर एक अच्छे फ़ोन, ऑनलाइन कोर्स और लाइब्रेरी के लिए मुझे ${fmtINR(state.target)} रुपये चाहिए। मुझे पता है एक दिन में नहीं होगा, पर साठ दिन में आप सबके साथ से ज़रूर हो सकता है। स्कैनर मेरे इंस्टाग्राम हाइलाइट्स में है। दिल से शुक्रिया!`,
            story: [
              'घर के हालात इतने अच्छे नहीं कि बड़े शहर जाकर कोचिंग कर सकूँ…',
              `इसलिए 60 दिन का ₹${fmtINR(state.target)} सिविल सर्विस मिशन शुरू किया है।`,
              'टारगेट: स्टडी फ़ोन, ऑनलाइन कोर्स और लाइब्रेरी।',
              'आपका सिर्फ़ ₹10 भी मेरी पढ़ाई में एक बड़ा कदम है ❤️'
            ]
          };
        }
      },
      {
        id: 'slow',
        label: '🙏 Slow / ₹0 Day Appeal',
        generate(lang, ctx) {
          const { total, todayTotal, baki } = ctx;
          if (lang === 'hinglish') {
            return {
              script: `Day ${state.day}. Sach bataun doston, aaj zyada support nahi aaya — sirf ₹${fmtINR(todayTotal)}. Par main haar nahi maanunga. Ab tak ₹${fmtINR(total)} hue hain aur ₹${fmtINR(baki)} baki hain. Ek share ya ₹10 ka support bhi meri bahut badi help karega. Scanner Highlights mein hai!`,
              story: [
                `Day ${state.day} — Aaj sirf ₹${fmtINR(todayTotal)} mile, par umeed zinda hai.`,
                `Ab tak ₹${fmtINR(total)} ikattha • Baki ₹${fmtINR(baki)}.`,
                'Kabhi din dheema hota hai, par sapna bada hai.',
                'Bas ek share ya ₹10 ka saath bahut mayne rakhta hai 🙏'
              ]
            };
          }
          return {
            script: `डे ${state.day}। सच बताऊँ दोस्तों, आज ज़्यादा सपोर्ट नहीं आया, सिर्फ़ ${fmtINR(todayTotal)} रुपये। पर मैं हार नहीं मानूँगा। अब तक कुल ${fmtINR(total)} रुपये हुए हैं और ${fmtINR(baki)} रुपये बाकी हैं। आपका एक शेयर या दस रुपये का साथ भी मेरे लिए बहुत बड़ा है। स्कैनर हाइलाइट्स में है!`,
            story: [
              `डे ${state.day} — आज ₹${fmtINR(todayTotal)} मिले, पर उम्मीद ज़िंदा है।`,
              `अब तक ₹${fmtINR(total)} • बाकी ₹${fmtINR(baki)}.`,
              'कभी दिन धीमा होता है, पर सपना बड़ा है।',
              'बस एक शेयर या ₹10 का साथ बहुत मायने रखता है 🙏'
            ]
          };
        }
      },
      {
        id: 'study',
        label: '📚 Study Progress Update',
        generate(lang, ctx) {
          const { total, baki, top1 } = ctx;
          if (lang === 'hinglish') {
            return {
              script: `Day ${state.day}! Aaj maine apni padhai ka daily target poora kiya. Ab tak mission mein ₹${fmtINR(total)} jud chuke hain aur ₹${fmtINR(baki)} baki hain. Har ek rupaya seedha Phone, Online Course aur Library mein lag raha hai. ${top1 ? `Abhi No. 1 par hain ${top1.name} ji ₹${fmtINR(top1.amount)} ke saath!` : ''} Milte hain kal!`,
              story: [
                'Har ₹10 ka poora hisaab — bilkul transparent.',
                `Ab tak ₹${fmtINR(total)} / ₹${fmtINR(state.target)} poora hua.`,
                'Paisa seedha Phone, Course aur Library mein lagega.',
                'Padhai jari hai — aapka saath sabse badi taaqat hai 📚'
              ]
            };
          }
          return {
            script: `डे ${state.day}! आज मैंने अपनी पढ़ाई का टारगेट पूरा किया। अब तक मिशन में ${fmtINR(total)} रुपये जुड़ चुके हैं और ${fmtINR(baki)} रुपये बाकी हैं। हर एक रुपया सीधा फ़ोन, ऑनलाइन कोर्स और लाइब्रेरी में लग रहा है। ${top1 ? `अभी नंबर एक पर ${top1.name} जी हैं, दिल से शुक्रिया!` : ''} मिलते हैं कल!`,
            story: [
              'हर ₹10 का पूरा हिसाब — बिल्कुल पारदर्शी।',
              `अब तक ₹${fmtINR(total)} / ₹${fmtINR(state.target)} पूरा हुआ।`,
              'पैसा सीधा फ़ोन, कोर्स और लाइब्रेरी में लगेगा।',
              'पढ़ाई जारी है — आपका साथ सबसे बड़ी ताकत है 📚'
            ]
          };
        }
      }
    );
  }

  /* ------------------ BUILT-IN STORY CARDS ------------------ */
  function registerDefaultStoryCards() {
    storyCards.push(
      {
        id: 'update',
        label: '📊 Update',
        render(ctx) {
          const { total, todayTotal, baki, pct } = ctx;
          return `
            <div style="font-size:12px; font-weight:800; color:#93c5fd; letter-spacing:1px;">AAJ KA MISSION SCOREBOARD</div>
            <div class="gold-text" style="font-family:'Teko',sans-serif; font-size:74px; line-height:0.86;">₹${fmtINR(total)}</div>
            <div style="width:100%; height:14px; border-radius:99px; background:rgba(255,255,255,0.12); overflow:hidden;">
              <div style="height:100%; width:${Math.max(pct, total > 0 ? 3 : 0)}%; background:linear-gradient(90deg,#00e5ff,#10b981,#ffc93c);"></div>
            </div>
            <div style="font-size:12px; font-weight:700; color:#ffe07d;">${pct.toFixed(1)}% poora • Target ₹${fmtINR(state.target)}</div>
            <div class="stat-grid" style="width:100%; margin-top:4px;">
              <div class="stat-box mile"><div class="stat-label">Aaj Mile</div><div class="stat-val">₹${fmtINR(todayTotal)}</div></div>
              <div class="stat-box baki"><div class="stat-label">Baki</div><div class="stat-val">₹${fmtINR(baki)}</div></div>
            </div>
            <div style="font-size:12.5px; color:#e2e8f0; font-weight:600; margin-top:4px; line-height:1.4;">${esc((state.storyLines && state.storyLines[0]) || '')}</div>
          `;
        }
      },
      {
        id: 'top1',
        label: '🏆 Top #1',
        render(ctx) {
          const top1 = ctx.top1;
          return `
            <div style="font-size:52px;">🏆</div>
            <div class="gold-text" style="font-family:'Teko',sans-serif; font-size:48px; line-height:0.9;">DIL JEET LIYA YAAR!</div>
            <div style="font-size:24px; font-weight:900; color:#fff;">${top1 ? esc(top1.name) : 'Pehla #1 Aap Ban Sakte Ho!'}</div>
            <div style="font-family:'Teko',sans-serif; font-size:64px; line-height:0.9; color:#34d399;">₹${top1 ? fmtINR(top1.amount) : '0'}</div>
            <div style="font-size:13px; color:#cbd5e1; font-weight:600;">${top1 ? 'No. 1 Supporter ka taaj ab inke naam hai 👑' : 'Scan QR aur Mission ke pehle Champion banein!'}</div>
          `;
        }
      },
      {
        id: 'qr',
        label: '📲 QR Card',
        render(ctx) {
          const qrHtml = state.qrDataUrl
            ? `<img src="${state.qrDataUrl}" alt="QR" style="width:100%;height:100%;object-fit:contain;image-rendering:pixelated;border-radius:8px;"/>`
            : `<div class="qr-placeholder"><span style="font-size:28px;">📲</span><span>UPLOAD QR</span></div>`;
          return `
            <div class="gold-text" style="font-family:'Teko',sans-serif; font-size:44px; line-height:0.92;">₹10 YA ZYADA SUPPORT</div>
            <div style="width:210px; height:210px; background:#fff; padding:10px; border-radius:18px; box-shadow:0 0 0 4px #ffc93c;">${qrHtml}</div>
            <div class="upi-pill">UPI: ${esc(state.upiId)}</div>
            <div style="font-size:12px; color:#e2e8f0; font-weight:600;">${esc(state.title)}<br/>Target: ₹${fmtINR(state.target)} (Baki ₹${fmtINR(ctx.baki)})</div>
          `;
        }
      }
    );
  }

  /* ------------------ THUMBNAIL THEME + RENDER + EDITOR ------------------ */
  function getThemeObj(id) {
    return thumbThemes.find(t => t.id === id) || thumbThemes[0];
  }

  function applyThumbTheme(themeId) {
    const theme = getThemeObj(themeId);
    const root = document.documentElement;
    Object.entries(theme.vars).forEach(([k, v]) => root.style.setProperty(k, v));
    renderThumbSwatches();
  }

  function renderThumbSwatches() {
    const wrap = document.getElementById('th-swatches');
    if (!wrap) return;
    wrap.innerHTML = thumbThemes.map(t => `
      <button class="swatch-btn ${state.thumb.theme === t.id ? 'active' : ''}"
        style="background:${t.preview};" onclick="selectThumbTheme('${t.id}')">${esc(t.label)}</button>
    `).join('');
  }

  function renderThumbLayer() {
    const { todayTotal, baki } = calcTotals();
    const th = state.thumb;
    applyThumbTheme(th.theme);

    const crownEl = document.getElementById('th-crown');
    crownEl.textContent = th.crown || '';
    crownEl.style.display = th.crown ? 'block' : 'none';

    const dayText = (th.dayOverride || '').trim() || `DAY ${state.day}`;
    const dayEl = document.getElementById('th-day');
    dayEl.textContent = dayText;
    dayEl.classList.toggle('compact', dayText.length > 7);

    const subEl = document.getElementById('th-subtag');
    subEl.textContent = (th.subTag || '').trim();
    subEl.style.display = (th.subTag || '').trim() ? 'inline-block' : 'none';

    document.getElementById('th-mile-lbl').textContent = (th.mileLabel || 'MILE').toUpperCase();
    document.getElementById('th-mile').textContent = (th.mileOverride || '').trim() || fmtINR(todayTotal);

    document.getElementById('th-baki-lbl').textContent = (th.bakiLabel || 'BAKI').toUpperCase();
    document.getElementById('th-baki').textContent = (th.bakiOverride || '').trim() || fmtINR(baki);

    const bIcon = document.getElementById('th-bottom-icon');
    bIcon.textContent = th.bottomIcon || '';
    bIcon.style.display = th.bottomIcon ? 'block' : 'none';

    const autoBadge = state.supporters.length ? `TOP ${state.supporters.length}` : `DAY ${state.day}`;
    const badgeTxt = ((th.badgeOverride || '').trim() || autoBadge).toUpperCase();
    const badgeEl = document.getElementById('th-badge');
    badgeEl.textContent = badgeTxt;
    badgeEl.classList.toggle('compact', badgeTxt.length > 7);

    const mascotWrap = document.getElementById('th-mascot');
    mascotWrap.style.transform = `scale(${(Number(th.mascotScale) || 100) / 100})`;
    mascotWrap.innerHTML = state.avatarDataUrl
      ? `<img src="${state.avatarDataUrl}" alt="mascot"/>`
      : mascotSvg(th.mascotMood || 'cheer');
  }

  window.selectThumbTheme = function (id) {
    state.thumb.theme = id;
    saveState();
    renderThumbLayer();
  };
  window.cycleThumbTheme = function () {
    const idx = thumbThemes.findIndex(t => t.id === state.thumb.theme);
    const next = thumbThemes[(idx + 1) % thumbThemes.length];
    state.thumb.theme = next.id;
    saveState();
    renderThumbLayer();
    toast(`Theme: ${next.label}`, 'ok');
  };

  window.openThumbEditor = function () {
    const th = state.thumb;
    renderThumbSwatches();
    document.getElementById('te-crown').value = th.crown ?? '👑';
    document.getElementById('te-day-override').value = th.dayOverride || '';
    document.getElementById('te-subtag').value = th.subTag || '';
    document.getElementById('te-mile-lbl').value = th.mileLabel || 'MILE';
    document.getElementById('te-mile-val').value = th.mileOverride || '';
    document.getElementById('te-baki-lbl').value = th.bakiLabel || 'BAKI';
    document.getElementById('te-baki-val').value = th.bakiOverride || '';
    document.getElementById('te-bottom-icon').value = th.bottomIcon ?? '🏆';
    document.getElementById('te-badge-val').value = th.badgeOverride || '';
    document.getElementById('te-mood').value = th.mascotMood || 'cheer';
    document.getElementById('te-scale').value = th.mascotScale || 100;
    document.getElementById('lbl-te-scale').textContent = th.mascotScale || 100;
    document.getElementById('thumb-editor-modal').classList.add('open');
  };
  window.closeThumbEditor = function () {
    document.getElementById('thumb-editor-modal').classList.remove('open');
  };
  window.liveThumbEdit = function () {
    state.thumb.crown = document.getElementById('te-crown').value;
    state.thumb.dayOverride = document.getElementById('te-day-override').value;
    state.thumb.subTag = document.getElementById('te-subtag').value;
    state.thumb.mileLabel = document.getElementById('te-mile-lbl').value || 'MILE';
    state.thumb.mileOverride = document.getElementById('te-mile-val').value;
    state.thumb.bakiLabel = document.getElementById('te-baki-lbl').value || 'BAKI';
    state.thumb.bakiOverride = document.getElementById('te-baki-val').value;
    state.thumb.bottomIcon = document.getElementById('te-bottom-icon').value;
    state.thumb.badgeOverride = document.getElementById('te-badge-val').value;
    state.thumb.mascotMood = document.getElementById('te-mood').value;
    state.thumb.mascotScale = parseInt(document.getElementById('te-scale').value) || 100;
    renderThumbLayer();
  };
  window.saveAndCloseThumbEditor = function () {
    liveThumbEdit();
    saveState();
    closeThumbEditor();
    toast('Thumbnail saved!', 'ok');
  };
  window.resetThumbOverrides = function () {
    state.thumb.dayOverride = '';
    state.thumb.mileOverride = '';
    state.thumb.bakiOverride = '';
    state.thumb.badgeOverride = '';
    saveState();
    openThumbEditor();
    renderThumbLayer();
    toast('Auto ₹ numbers wapas lag gaye!', 'ok');
  };

  /* Clean Screenshot Mode */
  window.enterCleanThumb = function () {
    document.getElementById('thumb-toolbar').classList.remove('show');
    document.getElementById('exit-overlay-btn').classList.add('hidden-clean');
    const el = document.documentElement;
    if (!document.fullscreenElement && (el.requestFullscreen || el.webkitRequestFullscreen)) {
      Promise.resolve((el.requestFullscreen || el.webkitRequestFullscreen).call(el)).catch(() => {});
    }
    toast('Clean mode ON — Screenshot lein (wapas laane ke liye tap karein)', 'info');
  };
  window.toggleThumbCleanFromBg = function () {
    if (!isThumbMode) return;
    const bar = document.getElementById('thumb-toolbar');
    const showing = bar.classList.toggle('show');
    document.getElementById('exit-overlay-btn').classList.toggle('hidden-clean', !showing);
  };
  window.toggleStoryCleanFromBg = function (ev) {
    if (ev && ev.target && ev.target.closest && ev.target.closest('.sw-btn')) ev.stopPropagation();
    if (!isStoryMode) return;
    const sw = document.getElementById('story-switch');
    const showing = sw.classList.toggle('show');
    document.getElementById('exit-overlay-btn').classList.toggle('hidden-clean', !showing);
  };

  /* High-Res 1080×1920 PNG Thumbnail Exporter (Pure Canvas, Zero External Deps!) */
  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function loadImg(src) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = src;
    });
  }

  window.downloadThumbPNG = async function () {
    try {
      toast('1080×1920 PNG ban raha hai…', 'info');
      if (document.fonts && document.fonts.ready) { await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 800))]); }
      const W = 1080, H = 1920;
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      const theme = getThemeObj(state.thumb.theme);
      const v = theme.vars;
      const { todayTotal, baki } = calcTotals();
      const th = state.thumb;

      // Radial Background
      const bg = ctx.createRadialGradient(W / 2, H * 0.45, 60, W / 2, H * 0.45, H * 0.72);
      bg.addColorStop(0, v['--th-bg-1']);
      bg.addColorStop(0.55, v['--th-bg-2']);
      bg.addColorStop(1, v['--th-bg-3']);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Sunburst Rays
      ctx.save();
      ctx.translate(W / 2, H * 0.45);
      ctx.fillStyle = v['--th-ray'];
      for (let i = 0; i < 18; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        const a0 = (i * 20) * Math.PI / 180;
        const a1 = (i * 20 + 10) * Math.PI / 180;
        ctx.arc(0, 0, 1450, a0, a1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      const goldGrad = (y0, y1) => {
        const g = ctx.createLinearGradient(0, y0, 0, y1);
        g.addColorStop(0, v['--th-g1']);
        g.addColorStop(0.5, v['--th-g2']);
        g.addColorStop(1, v['--th-g3']);
        return g;
      };

      // Crown / Top Icon
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (th.crown) {
        ctx.font = '135px sans-serif';
        ctx.fillText(th.crown, W / 2, 165);
      }

      // Main Heading (DAY X)
      const dayText = (th.dayOverride || '').trim() || `DAY ${state.day}`;
      const daySize = dayText.length > 7 ? 170 : 255;
      ctx.font = `700 ${daySize}px Teko, Poppins, sans-serif`;
      ctx.lineWidth = 22;
      ctx.strokeStyle = '#0b1024';
      ctx.lineJoin = 'round';
      ctx.strokeText(dayText, W / 2, 360);
      ctx.fillStyle = goldGrad(240, 460);
      ctx.fillText(dayText, W / 2, 360);

      // Subtitle ribbon
      const sub = (th.subTag || '').trim();
      if (sub) {
        ctx.font = '800 30px Poppins, sans-serif';
        const tw = Math.min(920, ctx.measureText(sub.toUpperCase()).width + 80);
        roundRectPath(ctx, (W - tw) / 2, 476, tw, 64, 32);
        ctx.fillStyle = 'rgba(2,6,23,0.78)';
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = v['--th-border'];
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillText(sub.toUpperCase(), W / 2, 509);
      }

      // Two Stat Boxes
      const mileLbl = (th.mileLabel || 'MILE').toUpperCase();
      const mileVal = (th.mileOverride || '').trim() || fmtINR(todayTotal);
      const bakiLbl = (th.bakiLabel || 'BAKI').toUpperCase();
      const bakiVal = (th.bakiOverride || '').trim() || fmtINR(baki);

      const drawStatBox = (x, w, lbl, lblCol, val) => {
        const y = 590, h = 230;
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.65)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 14;
        roundRectPath(ctx, x, y, w, h, 34);
        ctx.fillStyle = '#060e26';
        ctx.fill();
        ctx.restore();

        roundRectPath(ctx, x, y, w, h, 34);
        ctx.lineWidth = 10;
        ctx.strokeStyle = v['--th-border'];
        ctx.stroke();

        const lw = Math.min(w - 50, Math.max(150, lbl.length * 30 + 60));
        roundRectPath(ctx, x + (w - lw) / 2, y + 22, lw, 56, 16);
        ctx.fillStyle = lblCol;
        ctx.fill();
        ctx.font = '900 34px Poppins, sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(lbl, x + w / 2, y + 51);

        ctx.font = `700 ${val.length > 6 ? 105 : 132}px Teko, Poppins, sans-serif`;
        ctx.fillStyle = v['--th-num'];
        ctx.fillText(val, x + w / 2, y + 158);
      };

      drawStatBox(60, 445, mileLbl, v['--th-left-lbl'], mileVal);
      drawStatBox(535, 485, bakiLbl, v['--th-right-lbl'], bakiVal);

      // Mascot center
      const mSize = 590 * ((Number(th.mascotScale) || 100) / 100);
      try {
        let imgSrc = state.avatarDataUrl;
        if (!imgSrc) {
          const svgRaw = mascotSvg(th.mascotMood || 'cheer');
          imgSrc = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgRaw);
        }
        const img = await loadImg(imgSrc);
        const ratio = Math.min(mSize / img.width, mSize / img.height);
        const dw = img.width * ratio, dh = img.height * ratio;
        ctx.drawImage(img, (W - dw) / 2, 1210 - dh / 2, dw, dh);
      } catch (e) {
        console.warn('Mascot draw skipped:', e);
      }

      // Bottom trophy + badge
      const autoBadge = state.supporters.length ? `TOP ${state.supporters.length}` : `DAY ${state.day}`;
      const badgeTxt = ((th.badgeOverride || '').trim() || autoBadge).toUpperCase();
      const bSize = badgeTxt.length > 7 ? 132 : 196;
      ctx.font = '145px sans-serif';
      const iconW = th.bottomIcon ? 165 : 0;
      ctx.font = `700 ${bSize}px Teko, Poppins, sans-serif`;
      const badgeW = ctx.measureText(badgeTxt).width;
      const totalW = iconW + badgeW + (th.bottomIcon ? 26 : 0);
      let startX = (W - totalW) / 2;
      if (th.bottomIcon) {
        ctx.font = '145px sans-serif';
        ctx.fillText(th.bottomIcon, startX + 75, 1685);
        startX += iconW + 26;
      }
      ctx.textAlign = 'left';
      ctx.font = `700 ${bSize}px Teko, Poppins, sans-serif`;
      ctx.lineWidth = 18;
      ctx.strokeStyle = '#0b1024';
      ctx.strokeText(badgeTxt, startX, 1690);
      ctx.fillStyle = goldGrad(1590, 1790);
      ctx.fillText(badgeTxt, startX, 1690);

      const a = document.createElement('a');
      a.download = `mission-day${state.day}-thumbnail.png`;
      a.href = c.toDataURL('image/png');
      a.click();
      toast('Thumbnail PNG download ho gaya!', 'ok');
    } catch (err) {
      console.error(err);
      toast('PNG export fail hua — CLEAN mode mein screenshot le lein.', 'err');
    }
  };

  /* ------------------ MAIN RENDER ------------------ */
  function renderAll() {
    const { total, todayTotal, baki, pct } = calcTotals();
    const sortedAll = [...state.supporters].sort((a, b) => b.amount - a.amount);
    const top1 = sortedAll[0] || null;

    document.getElementById('demo-status-txt').innerHTML = state.isDemo
      ? '<b>Demo data active hai.</b> Live start ke liye Reset ₹0 dabayein.'
      : (total === 0 ? '<b>Fresh Day 1 (₹0) ready hai!</b> Test ke liye Demo daba sakte hain.' : `<b>Live data:</b> Day ${state.day} • ₹${fmtINR(total)} raised`);

    // Top HUD (fixed chip truncation!)
    document.getElementById('hud-day-badge').textContent = `👑 DAY ${state.day} / ${state.totalDays}`;
    document.getElementById('hud-title-chip').textContent = (state.shortChip || state.title || 'MISSION 60').toUpperCase();
    document.getElementById('hud-raised-lbl').textContent = `₹${fmtINR(total)} / ₹${fmtINR(state.target)}`;
    document.getElementById('hud-pct-lbl').textContent = `${pct.toFixed(1)}%`;
    document.getElementById('hud-prog-fill').style.width = `${Math.max(pct, total > 0 ? 2 : 0)}%`;
    document.getElementById('hud-handle').textContent = state.handle || '@mission_civil_60';
    renderSceneDots();

    // Scene 0: Hook
    document.getElementById('s1-mission-name').textContent = state.title;
    document.getElementById('s1-day-hero').textContent = `DAY ${state.day}`;
    document.getElementById('s1-total-count').textContent = `₹${fmtINR(total)}`;
    document.getElementById('s1-target-note').textContent = `Target: ₹${fmtINR(state.target)} • Har ₹10 = ek kadam`;
    document.getElementById('s1-today-val').textContent = `₹${fmtINR(todayTotal)}`;
    document.getElementById('s1-baki-val').textContent = `₹${fmtINR(baki)}`;
    document.getElementById('s1-pills').innerHTML = state.goals.map(g => `<span class="mini-pill">${esc(g.name)}</span>`).join('');

    // Scene 1: Today's list
    document.getElementById('s2-today-total').textContent = `₹${fmtINR(todayTotal)}`;
    document.getElementById('s2-today-count').textContent = state.todayList.length;
    const sortedToday = [...state.todayList].sort((a, b) => b.amount - a.amount).slice(0, 5);
    document.getElementById('s2-list').innerHTML = sortedToday.length
      ? sortedToday.map((item, i) => `
        <div class="sup-row anim-item d${Math.min(i + 2, 6)}">
          <div class="sup-left"><div class="sup-icon">₹</div><div class="sup-name">${esc(item.name)}</div></div>
          <div class="sup-amt">+₹${fmtINR(item.amount)}</div>
        </div>`).join('') + (state.todayList.length > 5 ? `<div class="anim-item d6" style="text-align:center; font-size:11.5px; font-weight:700; color:#ffe07d;">+${state.todayList.length - 5} aur supporters ka shukriya! ❤️</div>` : '')
      : `<div class="glass-card anim-item d3" style="text-align:center; padding:24px;"><div style="font-size:30px;">🚀</div><div style="font-size:13.5px; font-weight:700; margin-top:6px;">Mission Day ${state.day} shuru hai!</div><div style="font-size:11.5px; color:#94a3b8; margin-top:4px;">Pehle supporter banne ka mauka aapka hai ❤️</div></div>`;

    // Scene 2: Leaderboard
    const todayNamesSet = new Set(state.todayList.map(x => x.name.toLowerCase().trim()));
    const top5 = sortedAll.slice(0, 5);
    document.getElementById('s3-ulat-banner').classList.toggle('show', !!state.newTop1Alert && top5.length > 0);
    const board = document.getElementById('s3-board');
    if (!top5.length) {
      board.innerHTML = `<div class="glass-card anim-item d2" style="text-align:center; padding:26px;"><div style="font-size:34px;">👑</div><div style="font-size:14px; font-weight:800; margin-top:6px;">Rank #1 ka taaj abhi khaali hai!</div><div style="font-size:11.5px; color:#94a3b8; margin-top:4px;">Kaun banega pehla Mission King?</div></div>`;
    } else {
      const r1 = top5[0];
      let html = `<div class="rank1-hero anim-item d2">
        <div class="crown-box"><span class="big">👑</span><span>#1</span></div>
        <div style="flex:1; min-width:0;">
          <div style="font-size:10px; font-weight:800; color:#ffe885;">MISSION KING ${todayNamesSet.has(r1.name.toLowerCase().trim()) ? '<span class="today-badge">TODAY</span>' : ''}</div>
          <div style="font-size:17px; font-weight:800; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(r1.name)}</div>
        </div>
        <div style="font-family:'Teko',sans-serif; font-size:38px; line-height:1; color:#fff5a8;">₹${fmtINR(r1.amount)}</div>
      </div>`;
      top5.slice(1).forEach((p, idx) => {
        const rank = idx + 2;
        const isT = todayNamesSet.has(p.name.toLowerCase().trim());
        html += `<div class="lb-row ${rank === 2 ? 'r2' : rank === 3 ? 'r3' : ''} anim-item d${Math.min(idx + 3, 6)}">
          <div style="display:flex; align-items:center; gap:9px; min-width:0;">
            <div class="lb-num">#${rank}</div>
            <div class="sup-name" style="max-width:170px;">${esc(p.name)}${isT ? '<span class="today-badge">NEW</span>' : ''}</div>
          </div>
          <div class="sup-amt" style="font-size:26px;">₹${fmtINR(p.amount)}</div>
        </div>`;
      });
      board.innerHTML = html;
    }

    // Scene 3: Story
    const lines = (state.storyLines || []).filter(Boolean).slice(0, 4);
    document.getElementById('s4-story-lines').innerHTML = lines.map((ln, i) =>
      `<div class="story-line ${i === lines.length - 1 ? 'em' : ''} anim-item d${Math.min(i + 2, 6)}">${esc(ln)}</div>`
    ).join('');
    document.getElementById('s4-story-sign').textContent = `— ${state.handle} • Day ${state.day}/${state.totalDays}`;

    // Scene 4: Goals
    let pool = total;
    let nextGoalName = 'Mission Complete! 🎉';
    let nextGoalLeft = `Aap sabke support se ₹${fmtINR(state.target)} poora!`;
    let foundNext = false;
    document.getElementById('s5-goals').innerHTML = state.goals.map((g, i) => {
      const req = Math.max(1, Number(g.amount) || 1);
      const filled = Math.min(req, Math.max(0, pool));
      pool -= filled;
      const gPct = (filled / req) * 100;
      const done = filled >= req;
      if (!done && !foundNext) {
        foundNext = true;
        nextGoalName = `Next Unlock: ${g.name}`;
        nextGoalLeft = `Sirf ₹${fmtINR(req - filled)} aur chahiye!`;
      }
      return `<div class="goal-item ${done ? 'done' : ''} anim-item d${i + 2}">
        <div class="goal-head"><span>${esc(g.name)} ${done ? '✅' : ''}</span><span style="color:${done ? '#34d399' : '#ffd447'};">₹${fmtINR(filled)} / ₹${fmtINR(req)}</span></div>
        <div class="goal-bar"><div class="goal-bar-fill" style="width:${gPct}%"></div></div>
      </div>`;
    }).join('');
    document.getElementById('s5-next-milestone').textContent = nextGoalName;
    document.getElementById('s5-next-left').textContent = nextGoalLeft;

    // Scene 5: QR
    document.getElementById('s6-upi-pill').textContent = `UPI: ${state.upiId || 'yourname@upi'}`;
    document.getElementById('s6-qr-frame').innerHTML = state.qrDataUrl
      ? `<img src="${state.qrDataUrl}" alt="UPI QR"/>`
      : `<div class="qr-placeholder"><span style="font-size:32px;">📲</span><span>YOUR UPI QR</span><span style="font-size:10px; color:#475569;">Edit → Setup</span></div>`;

    // Custom scenes from plugins
    customScenes.forEach(cs => {
      if (typeof cs.render === 'function') {
        const host = document.getElementById('custom-scene-' + cs.id);
        if (host) {
          try { host.innerHTML = cs.render({ state, total, todayTotal, baki, pct, top1, fmtINR, esc }); }
          catch (e) { console.error('Custom scene render error:', cs.id, e); }
        }
      }
    });

    // Status pills
    document.getElementById('lbl-qr-status').textContent = state.qrDataUrl ? '✅ QR Loaded & Saved' : 'Abhi upload nahi hua';
    document.getElementById('lbl-av-status').textContent = state.avatarDataUrl ? '✅ Custom PNG Active' : 'Built-in SVG active';

    renderThumbLayer();
    renderStorySwitcher();
    renderStoryCard();
    renderAddonsSummary();
    emit('render', { state, total, todayTotal, baki, pct });
  }

  /* ------------------ STORY CARDS ------------------ */
  function renderStorySwitcher() {
    const sw = document.getElementById('story-switch');
    if (!sw) return;
    sw.innerHTML = storyCards.map(c =>
      `<button class="sw-btn ${storyCardKind === c.id ? 'active' : ''}" onclick="setStoryCard('${esc(c.id)}', event)">${esc(c.label)}</button>`
    ).join('') + `<button class="sw-btn" onclick="toggleStoryCleanFromBg(event)">📸 Clean</button>`;
  }

  function renderStoryCard() {
    const { total, todayTotal, baki, pct } = calcTotals();
    const sortedAll = [...state.supporters].sort((a, b) => b.amount - a.amount);
    const top1 = sortedAll[0] || null;
    document.getElementById('st-day-pill').textContent = `👑 DAY ${state.day} / ${state.totalDays} • ${state.shortChip || state.title}`;
    document.getElementById('st-handle').textContent = state.handle;
    const card = storyCards.find(c => c.id === storyCardKind) || storyCards[0];
    if (card) {
      document.getElementById('story-card-content').innerHTML = card.render({ total, todayTotal, baki, pct, top1, state, fmtINR, esc });
    }
  }
  window.setStoryCard = function (id, ev) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    storyCardKind = id;
    renderStorySwitcher();
    renderStoryCard();
  };

  /* ------------------ CAPTIONS & SCENE NAVIGATION ------------------ */
  function captionForSceneId(sceneId) {
    const { total, todayTotal, baki } = calcTotals();
    const top1 = [...state.supporters].sort((a, b) => b.amount - a.amount)[0];
    if (sceneId === 'hook') return `<mark>DAY ${state.day}/${state.totalDays}</mark> — Ab tak <mark>₹${fmtINR(total)}</mark>, baki <mark>₹${fmtINR(baki)}</mark>!`;
    if (sceneId === 'today') return todayTotal > 0 ? `Aaj <mark>${state.todayList.length} logon</mark> ne <mark>₹${fmtINR(todayTotal)}</mark> bheje — shukriya!` : `Aaj ke pehle supporter ka naam <mark>kal headline</mark> mein!`;
    if (sceneId === 'leaderboard') return top1 ? (state.newTop1Alert ? `<mark>ULAT-PHER!</mark> Naya #1: <mark>${esc(top1.name)}</mark> 👑` : `<mark>${esc(top1.name)}</mark> ke paas hai No. 1 ka taaj!`) : `Kaun banega Mission ka <mark>pehla No. 1?</mark>`;
    if (sceneId === 'story') return esc((state.storyLines && state.storyLines[0]) || 'Ek middle-class student ka Civil Services sapna ❤️');
    if (sceneId === 'goals') return `Paisa bilkul transparent — <mark>Phone, Course &amp; Library</mark>!`;
    if (sceneId === 'qr') return `Har <mark>₹10 = ek kadam</mark> • ₹10 se neeche naam kal aayega!`;
    const cs = customScenes.find(x => x.id === sceneId);
    return cs && typeof cs.caption === 'function' ? cs.caption({ state, total, todayTotal, baki, esc, fmtINR }) : '';
  }

  function buildCaptionChunks() {
    const txt = (state.scriptText || '').trim();
    if (!txt) return [];
    return txt.replace(/\n+/g, ' ').split(/(?<=[।.!?])\s+|\s*\|\s*/).map(s => s.trim()).filter(Boolean);
  }

  function highlightCaption(chunk) {
    return esc(chunk).replace(/(₹[\d,]+|Day\s+\d+|डे\s+\d+|No\.\s*1|नंबर\s+एक|ulat-pher|उलट-फेर|shukriya|शुक्रिया)/gi, '<mark>$1</mark>');
  }

  function startCaptionStream(totalMs) {
    captionTimers.forEach(t => clearTimeout(t));
    captionTimers = [];
    if (mp3SyncRaf) { cancelAnimationFrame(mp3SyncRaf); mp3SyncRaf = null; }
    if (!state.useScriptCaptions) return;
    captionChunks = buildCaptionChunks();
    if (!captionChunks.length) return;

    const weights = captionChunks.map(c => Math.max(1, c.split(/\s+/).length));
    const totalW = weights.reduce((a, b) => a + b, 0);

    // Real audio-time sync when MP3 voiceover is active!
    if (state.voMode === 'mp3' && voAudio && voDuration > 0) {
      let lastShown = -1;
      const syncTick = () => {
        if (!isPlaying || !voAudio) return;
        const frac = Math.min(0.999, Math.max(0, voAudio.currentTime / Math.max(0.1, voDuration)));
        let acc = 0, pick = 0;
        for (let i = 0; i < weights.length; i++) {
          acc += weights[i] / totalW;
          if (frac <= acc) { pick = i; break; }
        }
        if (pick !== lastShown) {
          lastShown = pick;
          document.getElementById('hud-caption').innerHTML = highlightCaption(captionChunks[pick]);
        }
        mp3SyncRaf = requestAnimationFrame(syncTick);
      };
      syncTick();
      return;
    }

    let elapsed = 0;
    captionChunks.forEach((chunk, i) => {
      const dur = Math.max(1200, (weights[i] / totalW) * totalMs);
      captionTimers.push(setTimeout(() => {
        document.getElementById('hud-caption').innerHTML = highlightCaption(chunk);
      }, elapsed));
      elapsed += dur;
    });
  }

  function goActiveScene(idx) {
    const active = getActiveScenes();
    activeSceneIdx = ((idx % active.length) + active.length) % active.length;
    const targetMeta = active[activeSceneIdx];

    document.querySelectorAll('.scene').forEach(el => {
      el.classList.toggle('active', el.dataset.sceneId === targetMeta.id);
    });
    renderSceneDots();

    const dock = document.getElementById('mascot-dock');
    const posIdx = BUILTIN_SCENES.findIndex(s => s.id === targetMeta.id);
    dock.className = posIdx >= 0 ? `pos-s${posIdx}` : 'pos-custom';

    if (targetMeta.id === 'leaderboard' && state.newTop1Alert) {
      renderMascot('shocked'); spawnConfetti(68); sfxFanfare();
    } else if (targetMeta.id === 'hook') {
      renderMascot('cheer'); animateNumber(document.getElementById('s1-total-count'), calcTotals().total, '₹', 900); spawnConfetti(36); sfxWhoosh();
    } else if (targetMeta.id === 'story') {
      renderMascot('happy');
    } else if (targetMeta.id === 'today' || targetMeta.id === 'qr') {
      renderMascot(targetMeta.id === 'qr' ? 'cheer' : 'happy'); sfxCoin();
    } else {
      const custom = customScenes.find(c => c.id === targetMeta.id);
      renderMascot(custom?.mascotMood || 'happy');
      sfxWhoosh();
    }

    if (!state.useScriptCaptions) {
      document.getElementById('hud-caption').innerHTML = captionForSceneId(targetMeta.id);
    }
    emit('sceneChange', { id: targetMeta.id, index: activeSceneIdx });
  }

  /* ------------------ PLAYBACK ------------------ */
  function clearTimers() {
    timers.forEach(t => clearTimeout(t)); timers = [];
    captionTimers.forEach(t => clearTimeout(t)); captionTimers = [];
    if (mp3SyncRaf) { cancelAnimationFrame(mp3SyncRaf); mp3SyncRaf = null; }
  }

  window.startShow = function () {
    closeAdmin(); closeThumbEditor();
    stopAmbientPad(); stopSpeech();
    isThumbMode = false; isStoryMode = false;
    document.getElementById('thumb-layer').classList.remove('show');
    document.getElementById('thumb-toolbar').classList.remove('show');
    document.getElementById('story-layer').classList.remove('show');
    document.getElementById('story-switch').classList.remove('show');
    document.getElementById('dock-controls').classList.add('hidden');
    document.getElementById('exit-overlay-btn').classList.remove('hidden-clean');
    document.getElementById('exit-overlay-btn').classList.add('show');
    initAudio();
    tryAutoFullscreen();

    // Unlock audio/speech on direct user tap
    if (state.voMode === 'tts' && 'speechSynthesis' in window) {
      try { const w = new SpeechSynthesisUtterance(''); w.volume = 0; speechSynthesis.speak(w); } catch (e) {}
    }
    if (state.voMode === 'mp3' && voAudio) {
      try { voAudio.load(); } catch (e) {}
    }

    const cd = document.getElementById('countdown');
    cd.classList.add('show');
    let n = 3;
    cd.textContent = n;
    clearTimers();
    const tick = () => {
      n--;
      if (n > 0) { cd.textContent = n; timers.push(setTimeout(tick, 650)); }
      else { cd.classList.remove('show'); beginTimeline(); }
    };
    timers.push(setTimeout(tick, 650));
  };

  function beginTimeline() {
    isPlaying = true;
    document.getElementById('tap-nav').classList.add('show');
    renderAll();

    const active = getActiveScenes();
    const secMs = Math.max(2, Number(state.sceneSecs) || 6) * 1000;
    const totalMs = (state.voMode === 'mp3' && voDuration > 0) ? voDuration * 1000 : secMs * active.length;
    const perSceneMs = (state.voMode === 'mp3' && voDuration > 0) ? (voDuration * 1000) / active.length : secMs;

    if (state.bgmMode === 'pad') startAmbientPad();
    else if (state.bgmMode === 'mp3' && bgmAudio) {
      bgmAudio.currentTime = 0;
      bgmAudio.volume = Math.max(0, Math.min(1, (Number(state.bgmVol) || 15) / 100));
      bgmAudio.play().catch(() => {});
    }

    if (state.voMode === 'mp3' && voAudio) {
      voAudio.currentTime = 0; voAudio.volume = 1;
      isVoiceSpeaking = true;
      voAudio.onended = () => { isVoiceSpeaking = false; document.getElementById('mascot-dock').classList.remove('talking'); };
      voAudio.play().catch(() => { isVoiceSpeaking = false; });
    } else if (state.voMode === 'tts') {
      speakScriptNow();
    } else {
      isVoiceSpeaking = false;
    }

    goActiveScene(0);
    startCaptionStream(totalMs);
    for (let s = 1; s < active.length; s++) {
      timers.push(setTimeout(() => goActiveScene(s), s * perSceneMs));
    }
    emit('playStart', { active, totalMs });
  }

  window.manualSkip = function (delta) {
    if (!isPlaying) return;
    clearTimers(); revealExitBtn(); goActiveScene(activeSceneIdx + delta);
  };
  window.revealExitBtn = function () {
    const b = document.getElementById('exit-overlay-btn');
    b.classList.add('bright');
    clearTimeout(exitFadeTimer);
    exitFadeTimer = setTimeout(() => b.classList.remove('bright'), 2400);
  };

  window.openThumb = function () {
    closeAdmin(); clearTimers(); stopSpeech(); stopAmbientPad();
    isPlaying = false; isStoryMode = false; isThumbMode = true; isVoiceSpeaking = false;
    renderAll();
    document.getElementById('dock-controls').classList.add('hidden');
    document.getElementById('story-layer').classList.remove('show');
    document.getElementById('story-switch').classList.remove('show');
    document.getElementById('thumb-layer').classList.add('show');
    document.getElementById('thumb-toolbar').classList.add('show');
    document.getElementById('exit-overlay-btn').classList.remove('hidden-clean');
    document.getElementById('exit-overlay-btn').classList.add('show');
  };

  window.openStoryMode = function () {
    closeAdmin(); closeThumbEditor(); clearTimers(); stopSpeech(); stopAmbientPad();
    isPlaying = false; isThumbMode = false; isStoryMode = true; isVoiceSpeaking = false;
    if (!storyCards.some(c => c.id === storyCardKind) && storyCards.length) storyCardKind = storyCards[0].id;
    renderAll();
    document.getElementById('dock-controls').classList.add('hidden');
    document.getElementById('thumb-layer').classList.remove('show');
    document.getElementById('thumb-toolbar').classList.remove('show');
    document.getElementById('story-layer').classList.add('show');
    document.getElementById('story-switch').classList.add('show');
    document.getElementById('exit-overlay-btn').classList.remove('hidden-clean');
    document.getElementById('exit-overlay-btn').classList.add('show');
  };

  window.stopShow = function () {
    clearTimers(); stopSpeech(); stopAmbientPad();
    isPlaying = false; isThumbMode = false; isStoryMode = false; isVoiceSpeaking = false;
    if (voAudio) voAudio.pause();
    if (bgmAudio) bgmAudio.pause();
    document.getElementById('countdown').classList.remove('show');
    document.getElementById('thumb-layer').classList.remove('show');
    document.getElementById('thumb-toolbar').classList.remove('show');
    document.getElementById('story-layer').classList.remove('show');
    document.getElementById('story-switch').classList.remove('show');
    document.getElementById('tap-nav').classList.remove('show');
    document.getElementById('exit-overlay-btn').classList.remove('show', 'bright', 'hidden-clean');
    document.getElementById('dock-controls').classList.remove('hidden');
    goActiveScene(0);
    const firstActive = getActiveScenes()[0];
    document.getElementById('hud-caption').innerHTML = captionForSceneId(firstActive ? firstActive.id : 'hook');
  };

  /* ------------------ AUDIO & SFX (WITH DUCKING!) ------------------ */
  function initAudio() {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
    } catch (e) {}
  }

  function sfxScale() {
    if (state.sfxMode === 'off') return 0;
    if (state.sfxMode === 'subtle') return isVoiceSpeaking ? 0.16 : 0.48;
    return isVoiceSpeaking ? 0.45 : 1;
  }

  function sfxTone(freq, dur, type = 'sine', vol = 0.08, delay = 0) {
    const mult = sfxScale();
    if (mult <= 0 || !audioCtx) return;
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    const t = audioCtx.currentTime + delay;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol * mult, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(t); o.stop(t + dur + 0.03);
  }
  function sfxCoin() { sfxTone(880, 0.14, 'triangle', 0.06, 0); sfxTone(1320, 0.22, 'sine', 0.05, 0.08); }
  function sfxWhoosh() { sfxTone(220, 0.18, 'sine', 0.04, 0); sfxTone(380, 0.18, 'triangle', 0.035, 0.05); }
  function sfxFanfare() { sfxTone(523.25, 0.16, 'triangle', 0.07, 0); sfxTone(659.25, 0.16, 'triangle', 0.07, 0.1); sfxTone(783.99, 0.34, 'triangle', 0.08, 0.2); }

  function startAmbientPad() {
    stopAmbientPad(); initAudio();
    if (!audioCtx) return;
    const vol = Math.max(0.01, Math.min(0.45, (Number(state.bgmVol) || 15) / 100)) * 0.28;
    padGainNode = audioCtx.createGain();
    padGainNode.gain.value = vol;
    const lp = audioCtx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 680;
    padGainNode.connect(lp); lp.connect(audioCtx.destination);

    const chords = [[220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66], [164.81, 196, 246.94]];
    let idx = 0;
    const playChord = () => {
      if (!audioCtx || !padGainNode) return;
      const notes = chords[idx++ % chords.length];
      const now = audioCtx.currentTime;
      notes.forEach(freq => {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = 'triangle'; o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.28, now + 0.9);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 4.1);
        o.connect(g); g.connect(padGainNode);
        o.start(now); o.stop(now + 4.2);
      });
    };
    playChord();
    padTimer = setInterval(playChord, 3800);
  }
  function stopAmbientPad() {
    if (padTimer) { clearInterval(padTimer); padTimer = null; }
    if (padGainNode) { try { padGainNode.disconnect(); } catch (e) {} padGainNode = null; }
  }
  window.applyBgmVol = function () {
    const v = Math.max(0, Math.min(45, Number(document.getElementById('in-bgm-vol').value) || 15)) / 100;
    if (bgmAudio) bgmAudio.volume = v;
    if (padGainNode) padGainNode.gain.value = v * 0.28;
  };

  /* ------------------ TTS VOICE ------------------ */
  function populateVoices() {
    const sel = document.getElementById('in-tts-voice');
    if (!sel) return;
    if (!('speechSynthesis' in window)) {
      sel.innerHTML = `<option value="">Browser speech available nahi hai</option>`;
      return;
    }
    const voices = speechSynthesis.getVoices();
    const sorted = [...voices].sort((a, b) => (/hi|in/i.test(a.lang) ? 0 : 1) - (/hi|in/i.test(b.lang) ? 0 : 1));
    sel.innerHTML = `<option value="">Auto Best Hindi / Indian Voice</option>` + sorted.map(v =>
      `<option value="${esc(v.name)}">${esc(v.name)} (${esc(v.lang)})</option>`
    ).join('');
    if (state.ttsVoiceName) sel.value = state.ttsVoiceName;
  }
  if ('speechSynthesis' in window) {
    speechSynthesis.onvoiceschanged = populateVoices;
    setTimeout(populateVoices, 400);
  }

  window.speakScriptNow = function () {
    if (!('speechSynthesis' in window)) {
      toast('Browser TTS available nahi hai — MP3 upload karein.', 'err'); return;
    }
    stopSpeech();
    const text = (document.getElementById('in-script-text')?.value || state.scriptText || '').trim();
    if (!text) { toast('Pehle Script likhein ya Auto-Generate dabayein.', 'err'); return; }
    const u = new SpeechSynthesisUtterance(text);
    const voices = speechSynthesis.getVoices();
    const wanted = document.getElementById('in-tts-voice')?.value || state.ttsVoiceName;
    const pick = voices.find(v => v.name === wanted) || voices.find(v => /hi-IN/i.test(v.lang)) || voices.find(v => /en-IN/i.test(v.lang));
    if (pick) u.voice = pick;
    u.lang = pick ? pick.lang : 'hi-IN';
    u.rate = parseFloat(document.getElementById('in-tts-rate')?.value || state.ttsRate || 0.94);
    u.pitch = parseFloat(document.getElementById('in-tts-pitch')?.value || state.ttsPitch || 0.92);
    u.onstart = () => { isVoiceSpeaking = true; document.getElementById('mascot-dock').classList.add('talking'); };
    u.onend = u.onerror = () => { isVoiceSpeaking = false; document.getElementById('mascot-dock').classList.remove('talking'); };
    speechSynthesis.speak(u);
  };
  window.stopSpeech = function () {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    isVoiceSpeaking = false;
    document.getElementById('mascot-dock')?.classList.remove('talking');
  };
  window.previewAudioTest = function () {
    readAdminInputs();
    if (state.bgmMode === 'pad') startAmbientPad();
    speakScriptNow();
    setTimeout(stopAmbientPad, 12000);
  };

  /* ------------------ SCRIPT TEMPLATES ------------------ */
  function renderScriptTemplateSelect() {
    const sel = document.getElementById('sel-script-tpl');
    if (!sel) return;
    const cur = sel.value;
    sel.innerHTML = scriptTemplates.map(t => `<option value="${esc(t.id)}">${esc(t.label)}</option>`).join('');
    if (cur && scriptTemplates.some(t => t.id === cur)) sel.value = cur;
  }

  window.generateEmotionalScript = function () {
    const lang = document.getElementById('sel-script-lang').value || 'devanagari';
    const tplId = document.getElementById('sel-script-tpl').value;
    const tpl = scriptTemplates.find(t => t.id === tplId) || scriptTemplates[0];
    if (!tpl) return;
    const { total, todayTotal, baki } = calcTotals();
    const sorted = [...state.supporters].sort((a, b) => b.amount - a.amount);
    const out = tpl.generate(lang, { total, todayTotal, baki, top1: sorted[0], top2: sorted[1], state, fmtINR });
    document.getElementById('in-script-text').value = out.script;
    document.getElementById('in-story-lines').value = (out.story || []).join('\n');
    state.scriptLang = lang;
    state.scriptText = out.script;
    state.storyLines = out.story || state.storyLines;
    saveState();
    renderAll();
    toast('Script & Story ready!', 'ok');
  };

  window.copyScriptForAI = function () {
    const txt = document.getElementById('in-script-text').value.trim();
    if (!txt) { toast('Pehle script likhein.', 'err'); return; }
    navigator.clipboard?.writeText(txt).then(
      () => toast('Script copy ho gayi! ElevenLabs mein paste karein.', 'ok'),
      () => { document.getElementById('in-script-text').select(); document.execCommand('copy'); toast('Script copy ho gayi!', 'ok'); }
    );
  };

  /* ------------------ PARTICLES ------------------ */
  const fxCanvas = document.getElementById('fx-canvas');
  const fctx = fxCanvas.getContext('2d');
  let particles = [];
  const ambient = Array.from({ length: 22 }, () => ({
    x: Math.random() * 450, y: Math.random() * 800,
    r: 1 + Math.random() * 2.2, v: 0.25 + Math.random() * 0.55, a: 0.2 + Math.random() * 0.45
  }));
  function spawnConfetti(count = 45) {
    const cols = ['#ffd447', '#00e5ff', '#ff3b6b', '#10b981', '#ffffff'];
    for (let i = 0; i < count; i++) {
      particles.push({
        x: 225 + (Math.random() - 0.5) * 160, y: 190 + (Math.random() - 0.5) * 80,
        vx: (Math.random() - 0.5) * 9, vy: -3 - Math.random() * 6,
        s: 5 + Math.random() * 5, rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
        col: cols[i % cols.length], life: 1
      });
    }
  }
  function fxLoop() {
    fctx.clearRect(0, 0, 450, 800);
    ambient.forEach(p => {
      p.y -= p.v; if (p.y < -10) { p.y = 810; p.x = Math.random() * 450; }
      fctx.fillStyle = `rgba(255, 224, 125, ${p.a})`;
      fctx.beginPath(); fctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); fctx.fill();
    });
    particles = particles.filter(p => p.life > 0.02);
    particles.forEach(p => {
      p.x += p.vx; p.y += p.vy; p.vy += 0.22; p.rot += p.vr; p.life -= 0.015;
      fctx.save(); fctx.globalAlpha = Math.max(0, p.life);
      fctx.translate(p.x, p.y); fctx.rotate(p.rot); fctx.fillStyle = p.col;
      fctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.65); fctx.restore();
    });
    requestAnimationFrame(fxLoop);
  }
  fxLoop();

  /* ------------------ ADMIN PANEL ------------------ */
  window.switchTab = function (id, btn) {
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById(id)?.classList.add('active');
    if (btn) btn.classList.add('active');
    else document.querySelector(`.tab-btn[data-tab="${id}"]`)?.classList.add('active');
  };
  window.openAdmin = function (tabId) {
    fillAdminInputs();
    renderScriptTemplateSelect();
    renderSceneToggles();
    populateVoices();
    renderRuntimePluginList();
    renderAddonsSummary();
    if (tabId) switchTab(tabId);
    document.getElementById('admin-panel').classList.add('open');
  };
  window.closeAdmin = function () {
    document.getElementById('admin-panel').classList.remove('open');
  };

  function fillAdminInputs() {
    document.getElementById('in-day').value = state.day;
    document.getElementById('in-extra-small').value = state.extraSmall || 0;
    document.getElementById('in-all-raw').value = [...state.supporters].sort((a, b) => b.amount - a.amount).map(x => `${x.name}, ${x.amount}`).join('\n');
    document.getElementById('sel-script-lang').value = state.scriptLang || 'devanagari';
    document.getElementById('in-story-lines').value = (state.storyLines || []).join('\n');
    document.getElementById('in-script-text').value = state.scriptText || '';
    document.getElementById('in-use-script-captions').checked = !!state.useScriptCaptions;
    document.getElementById('in-vo-mode').value = state.voMode || 'tts';
    document.getElementById('in-tts-rate').value = state.ttsRate || 0.94;
    document.getElementById('lbl-rate').textContent = state.ttsRate || 0.94;
    document.getElementById('in-tts-pitch').value = state.ttsPitch || 0.92;
    document.getElementById('lbl-pitch').textContent = state.ttsPitch || 0.92;
    document.getElementById('in-bgm-mode').value = state.bgmMode || 'pad';
    document.getElementById('in-bgm-vol').value = state.bgmVol ?? 15;
    document.getElementById('lbl-bgm-vol').textContent = state.bgmVol ?? 15;
    document.getElementById('in-sfx-mode').value = state.sfxMode || 'subtle';
    document.getElementById('in-title').value = state.title;
    document.getElementById('in-short-chip').value = state.shortChip || '';
    document.getElementById('in-handle').value = state.handle;
    document.getElementById('in-target').value = state.target;
    document.getElementById('in-upi').value = state.upiId;
    document.getElementById('in-g1n').value = state.goals[0].name;
    document.getElementById('in-g1').value = state.goals[0].amount;
    document.getElementById('in-g2n').value = state.goals[1].name;
    document.getElementById('in-g2').value = state.goals[1].amount;
    document.getElementById('in-g3n').value = state.goals[2].name;
    document.getElementById('in-g3').value = state.goals[2].amount;
    document.getElementById('in-sec').value = state.sceneSecs || 6;
    document.getElementById('in-auto-fs').checked = !!state.autoFullscreen;
  }

  function readAdminInputs() {
    state.day = Math.max(1, parseInt(document.getElementById('in-day').value) || state.day);
    state.extraSmall = Math.max(0, parseInt(document.getElementById('in-extra-small').value) || 0);
    state.scriptLang = document.getElementById('sel-script-lang').value || 'devanagari';
    state.storyLines = document.getElementById('in-story-lines').value.split('\n').map(s => s.trim()).filter(Boolean);
    state.scriptText = document.getElementById('in-script-text').value.trim();
    state.useScriptCaptions = document.getElementById('in-use-script-captions').checked;
    const toggles = document.querySelectorAll('#scene-toggles-box input[data-scene-idx]');
    if (toggles.length) {
      toggles.forEach(cb => { state.enabledScenes[parseInt(cb.dataset.sceneIdx)] = cb.checked; });
    }
    state.voMode = document.getElementById('in-vo-mode').value;
    state.ttsVoiceName = document.getElementById('in-tts-voice').value;
    state.ttsRate = parseFloat(document.getElementById('in-tts-rate').value) || 0.94;
    state.ttsPitch = parseFloat(document.getElementById('in-tts-pitch').value) || 0.92;
    state.bgmMode = document.getElementById('in-bgm-mode').value;
    state.bgmVol = parseInt(document.getElementById('in-bgm-vol').value);
    if (isNaN(state.bgmVol)) state.bgmVol = 15;
    state.sfxMode = document.getElementById('in-sfx-mode').value || 'subtle';
    state.title = document.getElementById('in-title').value.trim() || state.title;
    state.shortChip = document.getElementById('in-short-chip').value.trim() || state.shortChip;
    state.handle = document.getElementById('in-handle').value.trim() || state.handle;
    state.target = Math.max(100, parseInt(document.getElementById('in-target').value) || 50000);
    state.upiId = document.getElementById('in-upi').value.trim() || state.upiId;
    state.goals = [
      { name: document.getElementById('in-g1n').value.trim() || '📱 Study Phone', amount: Math.max(100, parseInt(document.getElementById('in-g1').value) || 18000) },
      { name: document.getElementById('in-g2n').value.trim() || '🎓 Online Course', amount: Math.max(100, parseInt(document.getElementById('in-g2').value) || 17000) },
      { name: document.getElementById('in-g3n').value.trim() || '📖 Library & Books', amount: Math.max(100, parseInt(document.getElementById('in-g3').value) || 15000) }
    ];
    state.sceneSecs = Math.max(2, parseFloat(document.getElementById('in-sec').value) || 6);
    state.autoFullscreen = document.getElementById('in-auto-fs').checked;
  }

  function parseDonationLines(raw) {
    const out = [];
    raw.split(/\n+/).forEach(line => {
      const clean = line.trim(); if (!clean) return;
      const m = clean.match(/^(.*?)[\s,:\-\|₹]*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)\s*$/i);
      if (!m) return;
      let name = m[1].replace(/[-:,|₹]+$/g, '').replace(/^(?:\d+[\.\)]\s*|[\-\*\•]\s*)/, '').trim();
      const amount = parseFloat(m[2].replace(/,/g, ''));
      if (name && !isNaN(amount) && amount > 0) out.push({ name, amount: Math.round(amount) });
    });
    return out;
  }

  window.mergeTodayList = function () {
    const entries = parseDonationLines(document.getElementById('in-today-raw').value);
    if (!entries.length) { toast('Format: Naam, Amount (e.g. Rahul, 100)', 'err'); return; }
    state.historyStack.push(JSON.stringify({
      day: state.day, extraSmall: state.extraSmall, prevTop1: state.prevTop1,
      newTop1Alert: state.newTop1Alert, todayList: state.todayList, supporters: state.supporters
    }));
    if (state.historyStack.length > 12) state.historyStack.shift();
    const oldTop = [...state.supporters].sort((a, b) => b.amount - a.amount)[0]?.name || '';
    readAdminInputs();
    state.isDemo = false;
    const map = new Map();
    state.supporters.forEach(s => map.set(s.name.toLowerCase().trim(), { ...s }));
    entries.forEach(e => {
      const k = e.name.toLowerCase().trim();
      if (map.has(k)) map.get(k).amount += e.amount;
      else map.set(k, { name: e.name, amount: e.amount });
    });
    state.supporters = Array.from(map.values()).sort((a, b) => b.amount - a.amount);
    state.todayList = entries;
    const newTop = state.supporters[0]?.name || '';
    state.prevTop1 = oldTop;
    state.newTop1Alert = !!(oldTop && newTop && oldTop.toLowerCase() !== newTop.toLowerCase());
    document.getElementById('in-today-raw').value = '';
    saveState(); fillAdminInputs(); renderAll();
    emit('mergeToday', { entries, state });
    toast(`${entries.length} supporters add ho gaye!${state.newTop1Alert ? ' 🔥 New #1!' : ''}`, 'ok');
  };

  window.undoLastMerge = function () {
    if (!state.historyStack.length) { toast('Undo ke liye koi previous update nahi hai.', 'info'); return; }
    Object.assign(state, JSON.parse(state.historyStack.pop()));
    saveState(); fillAdminInputs(); renderAll();
    toast('Pichhla data wapas aa gaya.', 'ok');
  };

  window.loadSampleDemo = function () {
    const demo = CFG.sampleDemoData;
    if (!demo) return;
    state.isDemo = true;
    state.day = demo.day || 13;
    state.extraSmall = demo.extraSmall || 125;
    state.prevTop1 = demo.prevTop1 || '';
    state.newTop1Alert = !!demo.newTop1Alert;
    state.todayList = structuredClone(demo.todayList || []);
    state.supporters = structuredClone(demo.supporters || []);
    saveState(); fillAdminInputs(); renderAll();
    toast('Demo Day 13 preview load ho gaya!', 'ok');
  };

  window.resetRealDay1 = async function () {
    const ok = await askConfirm('Sab donations hatakar fresh Day 1 (₹0) start karein?', 'Reset ₹0');
    if (!ok) return;
    state.isDemo = false; state.day = 1; state.extraSmall = 0; state.prevTop1 = ''; state.newTop1Alert = false;
    state.todayList = []; state.supporters = []; state.historyStack = [];
    saveState(); fillAdminInputs(); renderAll();
    toast('Fresh Day 1 (₹0) ready!', 'ok');
  };

  window.saveAllFromAdmin = function () {
    readAdminInputs();
    const edited = parseDonationLines(document.getElementById('in-all-raw').value);
    if (edited.length || document.getElementById('in-all-raw').value.trim() === '') {
      state.supporters = edited.sort((a, b) => b.amount - a.amount);
      if (edited.length) state.isDemo = false;
    }
    saveState(); renderAll(); closeAdmin();
    toast('Settings saved!', 'ok');
  };

  window.uploadImageFile = function (event, kind) {
    const file = event.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        const maxDim = kind === 'qr' ? 520 : 420;
        let w = img.width, h = img.height;
        if (w > maxDim || h > maxDim) {
          const r = Math.min(maxDim / w, maxDim / h); w = Math.round(w * r); h = Math.round(h * r);
        }
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        const dataUrl = c.toDataURL('image/png', 0.92);
        if (kind === 'qr') state.qrDataUrl = dataUrl; else state.avatarDataUrl = dataUrl;
        saveState(); renderAll();
        toast(kind === 'qr' ? 'UPI QR saved!' : 'Custom Avatar saved!', 'ok');
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };
  window.clearCustomImage = function (kind) {
    if (kind === 'qr') state.qrDataUrl = ''; else state.avatarDataUrl = '';
    saveState(); renderAll();
    toast(kind === 'qr' ? 'QR removed.' : 'Default mascot active.', 'info');
  };

  window.uploadAudioFile = function (event, kind) {
    const file = event.target.files?.[0]; if (!file) return;
    const url = URL.createObjectURL(file);
    if (kind === 'vo') {
      voAudio = new Audio(url);
      voAudio.addEventListener('loadedmetadata', () => {
        voDuration = voAudio.duration || 0;
        document.getElementById('lbl-vo-status').textContent = `✅ ${file.name.slice(0, 18)} (${Math.round(voDuration)}s)`;
        toast(`Voiceover loaded (${Math.round(voDuration)}s)`, 'ok');
      });
      document.getElementById('in-vo-mode').value = 'mp3';
      state.voMode = 'mp3';
    } else {
      bgmAudio = new Audio(url); bgmAudio.loop = true;
      document.getElementById('lbl-bgm-status').textContent = `✅ ${file.name.slice(0, 20)}`;
      document.getElementById('in-bgm-mode').value = 'mp3';
      state.bgmMode = 'mp3';
      toast('BGM MP3 loaded!', 'ok');
    }
  };

  window.fitDurationToVO = function () {
    if (!voDuration) { toast('Pehle Voiceover MP3 upload karein.', 'err'); return; }
    const count = getActiveScenes().length;
    const per = Math.max(2, Math.round((voDuration / count) * 10) / 10);
    state.sceneSecs = per;
    document.getElementById('in-sec').value = per;
    document.getElementById('lbl-fit-status').textContent = `✅ ${count} scenes × ${per}s`;
    saveState();
    toast(`${count} active scenes auto-fit: ${per}s each!`, 'ok');
  };

  window.exportBackup = function () {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `civil-mission-day${state.day}-backup.json`;
    a.click();
    toast('Backup JSON downloaded!', 'ok');
  };
  window.importBackup = function (event) {
    const file = event.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        state = deepMergeDefaults(JSON.parse(ev.target.result));
        saveState(); fillAdminInputs(); renderAll();
        toast('Backup restore ho gaya!', 'ok');
      } catch (e) { toast('Invalid JSON backup file.', 'err'); }
    };
    reader.readAsText(file);
  };

  /* ------------------ MODULAR PLUGIN LOADER ------------------ */
  function getRuntimePlugins() {
    try { return JSON.parse(localStorage.getItem(PLUGIN_STORE_KEY) || '[]'); }
    catch (e) { return []; }
  }
  function saveRuntimePlugins(list) {
    localStorage.setItem(PLUGIN_STORE_KEY, JSON.stringify(list));
  }
  function loadExternalFile(filename) {
    const clean = String(filename || '').trim();
    if (!clean || loadedExternalFiles.has(clean)) return;
    loadedExternalFiles.add(clean);
    if (/\.css(\?|$)/i.test(clean)) {
      const l = document.createElement('link');
      l.rel = 'stylesheet'; l.href = clean;
      l.onerror = () => toast(`CSS load fail: ${clean}`, 'err');
      document.head.appendChild(l);
    } else {
      const s = document.createElement('script');
      s.src = clean;
      s.onload = () => { renderScriptTemplateSelect(); renderAll(); toast(`Plugin loaded: ${clean}`, 'ok'); };
      s.onerror = () => toast(`JS load fail: ${clean}`, 'err');
      document.body.appendChild(s);
    }
  }

  window.addRuntimePlugin = function () {
    const inp = document.getElementById('in-extra-plugin');
    const name = inp.value.trim();
    if (!name) { toast('File name likhein (e.g. my-theme.js)', 'err'); return; }
    const list = getRuntimePlugins();
    if (!list.includes(name)) { list.push(name); saveRuntimePlugins(list); }
    inp.value = '';
    loadExternalFile(name);
    renderRuntimePluginList();
  };
  window.removeRuntimePlugin = function (name) {
    saveRuntimePlugins(getRuntimePlugins().filter(x => x !== name));
    renderRuntimePluginList();
    toast('Plugin list se hata diya (page reload karein).', 'info');
  };

  function renderRuntimePluginList() {
    const wrap = document.getElementById('runtime-plugin-list');
    if (!wrap) return;
    const list = [...new Set([...(CFG.extraScripts || []), ...(CFG.extraStyles || []), ...getRuntimePlugins()])];
    if (!list.length) {
      wrap.innerHTML = `<div style="font-size:11px; color:#94a3b8;">Abhi koi extra file list mein nahi hai (addons.js automatic loaded hai).</div>`;
      return;
    }
    wrap.innerHTML = list.map(f => {
      const fromRuntime = getRuntimePlugins().includes(f);
      return `<div style="display:flex; justify-content:space-between; align-items:center; background:#081533; padding:7px 10px; border-radius:9px; font-size:11.5px;">
        <span>📄 ${esc(f)}</span>
        ${fromRuntime ? `<button class="a-btn a-btn-red" style="padding:3px 8px; font-size:10px;" onclick="removeRuntimePlugin('${esc(f)}')">Remove</button>` : `<span style="color:#93c5fd; font-size:10px;">config.js</span>`}
      </div>`;
    }).join('');
  }

  function renderAddonsSummary() {
    const el = document.getElementById('loaded-addons-summary');
    if (!el) return;
    el.innerHTML =
      `• Script Templates: <b>${scriptTemplates.length}</b><br/>` +
      `• Thumbnail Themes: <b>${thumbThemes.length}</b><br/>` +
      `• Story Card Layouts: <b>${storyCards.length}</b><br/>` +
      `• Extra Custom Scenes: <b>${customScenes.length}</b>`;
  }

  /* ------------------ PUBLIC PLUGIN API (addons.js & new files!) ------------------ */
  window.MissionAPI = {
    getState: () => state,
    updateState(patch) { Object.assign(state, patch || {}); saveState(); renderAll(); },
    calcTotals, fmtINR, esc, toast,
    render: () => renderAll(),
    openAdmin: (tabId) => window.openAdmin(tabId),
    openThumbEditor: () => { window.openThumb(); window.openThumbEditor(); },
    on(eventName, fn) {
      if (!listeners[eventName]) listeners[eventName] = [];
      listeners[eventName].push(fn);
    },
    addCSS(cssText, id) {
      const st = document.createElement('style');
      if (id) st.id = id;
      st.textContent = cssText;
      document.head.appendChild(st);
    },
    addScriptTemplate(id, label, generatorFn) {
      if (!scriptTemplates.some(t => t.id === id)) {
        scriptTemplates.push({ id, label, generate: generatorFn });
        renderScriptTemplateSelect();
        renderAddonsSummary();
      }
    },
    addThumbTheme(id, label, preview, vars) {
      if (!thumbThemes.some(t => t.id === id)) {
        thumbThemes.push({ id, label, preview, vars });
        renderThumbSwatches();
        renderAddonsSummary();
      }
    },
    addStoryCard(id, label, renderFn) {
      if (!storyCards.some(c => c.id === id)) {
        storyCards.push({ id, label, render: renderFn });
        renderStorySwitcher();
        renderAddonsSummary();
      }
    },
    addScene(id, opts) {
      if (customScenes.some(s => s.id === id)) return;
      customScenes.push({ id, enabled: true, ...opts });
      const sec = document.createElement('section');
      sec.className = 'scene';
      sec.dataset.sceneId = id;
      sec.innerHTML = `<div id="custom-scene-${esc(id)}" style="display:flex; flex-direction:column; gap:10px;"></div>`;
      document.getElementById('scenes').appendChild(sec);
      renderAll();
    },
    addDockButton(id, label, className, onClick) {
      const slot = document.getElementById('plugin-dock-slot');
      if (!slot || document.getElementById('pbtn-' + id)) return;
      const b = document.createElement('button');
      b.id = 'pbtn-' + id;
      b.className = 'ctl-btn ' + (className || 'btn-admin');
      b.textContent = label;
      b.onclick = onClick;
      slot.appendChild(b);
    },
    loadExtraFile: loadExternalFile
  };

  /* ------------------ BOOT ------------------ */
  registerDefaultScriptTemplates();
  registerDefaultStoryCards();
  renderScriptTemplateSelect();
  renderSceneToggles();
  renderAll();
  renderMascot('cheer');
  document.getElementById('hud-caption').innerHTML = captionForSceneId('hook');

  // Auto-load extra files from config.js and runtime list
  [...(CFG.extraStyles || []), ...(CFG.extraScripts || []), ...getRuntimePlugins()].forEach(loadExternalFile);
})();
