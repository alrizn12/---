(function () {
  "use strict";

  const M = window.MATERI;
  const root = document.getElementById("app");
  if (!M) {
    root.innerHTML = '<main class="world-main"><div class="empty">تعذر تحميل ملف المادة. تأكد من وجود ملف <code>materi.js</code> بجانب <code>index.html</code>.</div></main>';
    return;
  }

  const STORAGE_KEY = "medad_al_hamzah_save_v2";
  const COLOR_SWATCHES = [
    { id: "burgundy", label: "العنابي", hex: "#792E3B", dark: "#54202A" },
    { id: "rose", label: "الوردي العتيق", hex: "#B67C7E", dark: "#8B5759" },
    { id: "gold", label: "الذهبي الدافئ", hex: "#B88D44", dark: "#8A672C" },
    { id: "emerald", label: "الأخضر الزمردي", hex: "#3B6B5B", dark: "#264B3F" },
    { id: "navy", label: "الكحلي الوقور", hex: "#334666", dark: "#212E45" }
  ];

  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function defaultSave() {
    return {
      profile: {
        name: "طالبة مجتهدة",
        gender: "female",
        color: "#792E3B"
      },
      xp: 0,
      completedUnits: [],
      completedExercises: [],
      quizBest: { all: 0, eval: 0 },
      gameBest: { sortBasket: 0, matchProperties: 0, spotError: 0 },
      soundOn: true,
      showArti: false,
      dailyDate: todayKey(),
      dailyActions: { lesson: false, quiz: false, game: false }
    };
  }

  function loadSave() {
    const base = defaultSave();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      const merged = {
        ...base,
        ...parsed,
        profile: { ...base.profile, ...(parsed.profile || {}) },
        quizBest: { ...base.quizBest, ...(parsed.quizBest || {}) },
        gameBest: { ...base.gameBest, ...(parsed.gameBest || {}) },
        dailyActions: parsed.dailyDate === todayKey() ? { ...base.dailyActions, ...(parsed.dailyActions || {}) } : base.dailyActions
      };
      merged.dailyDate = todayKey();
      return merged;
    } catch (_) {
      return base;
    }
  }

  let save = loadSave();

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch (_) {}
  }

  function getLevelInfo(xp) {
    const level = Math.floor(xp / 60) + 1;
    const inLevel = xp % 60;
    return { level, inLevel, next: 60, pct: Math.min(100, Math.round((inLevel / 60) * 100)) };
  }

  function addXP(amount, missionType) {
    if (amount > 0) save.xp += amount;
    if (missionType && save.dailyActions && !save.dailyActions[missionType]) {
      save.dailyActions[missionType] = true;
    }
    persist();
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  /* ====== الصوت والنطق العربي ====== */
  let audioCtx = null;
  function playSfx(kind) {
    if (!save.soundOn) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      if (kind === "good") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.14);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.23);
      } else if (kind === "bad") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(210, now + 0.16);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.21);
      } else if (kind === "win") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.1);
        osc.frequency.setValueAtTime(783.99, now + 0.2);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        osc.start(now);
        osc.stop(now + 0.44);
      }
    } catch (_) {}
  }

  let toastTimer = null;
  function showToast(msg) {
    let el = document.getElementById("world-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "world-toast";
      el.style.cssText =
        "position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:90;background:#792E3B;color:#fff;padding:10px 18px;border-radius:999px;font-weight:700;box-shadow:0 10px 26px rgba(54,37,40,.28);border:1.5px solid #C6A15B;font-size:.92rem;max-width:92vw;text-align:center;";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (el) el.hidden = true;
    }, 2600);
  }

  function speakArabic(text) {
    if (!save.soundOn) {
      showToast("الصوت مكتوم حالياً. يمكنك تفعيله من الإعدادات.");
      return;
    }
    if (!("speechSynthesis" in window)) {
      showToast("النطق الصوتي غير مدعوم في هذا المتصفح.");
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(String(text));
      const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      const arVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("ar"));
      if (arVoice) utter.voice = arVoice;
      utter.lang = (arVoice && arVoice.lang) || "ar-SA";
      utter.rate = 0.85;
      window.speechSynthesis.speak(utter);
    } catch (_) {
      showToast("تعذر تشغيل النطق الصوتي.");
    }
  }

  /* ====== حالة التطبيق ====== */
  const state = {
    route: "welcome",
    materialsTab: "units", // units | vocab | book
    bookTab: "ex1",
    vocabGroup: "verbs",
    vocabHamzahFilter: "all",
    vocabQuery: "",
    unitId: M.units?.[0]?.id || "u1",
    arenaTab: "sortBasket", // sortBasket | matchProperties | spotError | quiz
    quizUnitFilter: "all",
    quiz: null,
    game: null,
    bookState: {
      ex1Revealed: false,
      ex1Draft: "",
      ex2Answers: {},
      ex3Answers: {},
      ex4Answers: {},
      ex5Answers: {}
    },
    modal: null // null | "settings" | "missions"
  };

  let activeTimer = null;
  function clearActiveTimer() {
    if (activeTimer) {
      clearInterval(activeTimer);
      activeTimer = null;
    }
  }

  /* ====== شخصية الأفاتار (بدون ملامح وجه، مع فصل طبيعي للرأس والرقبة والجسم، وزِيّ شرعي محتشم) ====== */
  function darkenHex(hex) {
    const found = COLOR_SWATCHES.find((s) => s.hex.toLowerCase() === String(hex || "").toLowerCase());
    return found ? found.dark : "#54202A";
  }

  function renderAvatarSVG(profile, size = 64) {
    const p = profile || save.profile;
    const outfit = p.color || "#792E3B";
    const outfitDark = darkenHex(outfit);
    const isMale = p.gender === "male";
    const skin = "#F6DFD2";
    const skinShadow = "#E2BFB0";

    if (isMale) {
      return `<svg viewBox="0 0 120 132" width="${size}" height="${Math.round(size * 1.1)}" aria-label="صورة الطالب الرمزية" role="img">
        <!-- حقيبة ظهر خفيفة -->
        <rect x="26" y="70" width="68" height="44" rx="18" fill="${outfitDark}"/>
        <!-- الجسم (ثوب وقور طويل الأكمام) -->
        <path d="M28 124 C28 92 40 76 60 76 C80 76 92 92 92 124 Z" fill="#FBF7F0" stroke="#DFCDBE" stroke-width="2"/>
        <!-- ياقة الثوب ووشاح خفيف -->
        <path d="M46 76 L60 92 L74 76" fill="none" stroke="${outfit}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M57 88 L57 118" stroke="${outfit}" stroke-width="3" stroke-linecap="round"/>
        <!-- كتاب في اليد -->
        <rect x="33" y="96" width="26" height="22" rx="4" fill="${outfit}" stroke="#C6A15B" stroke-width="2"/>
        <line x1="38" y1="102" x2="53" y2="102" stroke="#FBF7F0" stroke-width="2" stroke-linecap="round"/>
        <!-- يد ملوّحة ويد حاملة للكتاب -->
        <circle cx="94" cy="96" r="8" fill="${skin}"/>
        <circle cx="34" cy="107" r="7" fill="${skin}"/>
        <!-- الرقبة (تفصل الرأس عن الجسم بشكل طبيعي) -->
        <rect x="52" y="64" width="16" height="16" rx="7" fill="${skinShadow}"/>
        <!-- الرأس (بلا ملامح وجه) -->
        <ellipse cx="60" cy="46" rx="22" ry="24" fill="${skin}"/>
        <path d="M42 56 Q60 68 78 56 Q72 68 60 69 Q48 68 42 56 Z" fill="${skinShadow}" opacity="0.55"/>
        <!-- قلنسوة / كوفية محتشمة -->
        <path d="M38 38 C38 18 82 18 82 38 Z" fill="${outfit}"/>
        <rect x="37" y="34" width="46" height="7" rx="3.5" fill="${outfitDark}"/>
        <path d="M42 34 L78 34" stroke="#C6A15B" stroke-width="2" stroke-dasharray="4 3"/>
      </svg>`;
    }

    // طالبة مسلمة بحجاب ساتر للشعر والرقبة بالكامل وبلا ملامح وجه
    return `<svg viewBox="0 0 120 132" width="${size}" height="${Math.round(size * 1.1)}" aria-label="صورة الطالبة الرمزية" role="img">
      <!-- حقيبة مدرسية -->
      <rect x="25" y="72" width="70" height="42" rx="18" fill="${outfitDark}"/>
      <!-- العباءة / الفستان المحتشم ذو الأكمام الطويلة -->
      <path d="M27 124 C28 90 40 75 60 75 C80 75 92 90 93 124 Z" fill="#FBF7F0" stroke="#DFCDBE" stroke-width="2"/>
      <path d="M35 86 C26 96 27 110 34 116" fill="none" stroke="#DFCDBE" stroke-width="2"/>
      <!-- خمار / حجاب منسدل يغطي الشعر والرقبة والصدر باحتشام -->
      <path d="M31 44 C31 16 89 16 89 44 C91 66 86 84 60 88 C34 84 29 66 31 44 Z" fill="${outfit}"/>
      <!-- ثنية الحجاب الطبيعية لتمييز الرأس عن الكتفين -->
      <path d="M35 66 Q60 79 85 66" fill="none" stroke="${outfitDark}" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M38 74 Q60 86 82 74" fill="none" stroke="#C6A15B" stroke-width="1.8" opacity="0.85"/>
      <!-- إطار الوجه (مغلق من الأسفل لتغطية الرقبة تماماً مع ظل طبيعي أسفل الذقن) -->
      <ellipse cx="60" cy="47" rx="18.5" ry="20.5" fill="${skin}"/>
      <path d="M44 55 Q60 66 76 55 Q70 67 60 67 Q50 67 44 55 Z" fill="${skinShadow}" opacity="0.5"/>
      <!-- كتاب في اليد -->
      <rect x="36" y="96" width="25" height="22" rx="4" fill="${outfit}" stroke="#C6A15B" stroke-width="2"/>
      <line x1="41" y1="102" x2="55" y2="102" stroke="#FBF7F0" stroke-width="2" stroke-linecap="round"/>
      <!-- يد ملوّحة -->
      <circle cx="94" cy="94" r="7.5" fill="${skin}"/>
      <circle cx="36" cy="107" r="6.5" fill="${skin}"/>
    </svg>`;
  }

  /* ====== مشهد الجزيرة ثلاثية الأبعاد المندمج مع البيئة ====== */
  function islandSceneSVG() {
    return `<svg class="island-svg-canvas" viewBox="0 0 1200 580" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#F6E5E6"/>
          <stop offset="55%" stop-color="#FBF2EE"/>
          <stop offset="100%" stop-color="#EAD2D5"/>
        </linearGradient>
        <radialGradient id="sunGlow" cx="50%" cy="32%" r="42%">
          <stop offset="0%" stop-color="#FFFDF5" stop-opacity="0.98"/>
          <stop offset="55%" stop-color="#FBE9DA" stop-opacity="0.55"/>
          <stop offset="100%" stop-color="#F6E5E6" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="cliffG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#C9A28C"/>
          <stop offset="55%" stop-color="#A87F6E"/>
          <stop offset="100%" stop-color="#7D5A52"/>
        </linearGradient>
        <linearGradient id="grassG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#DCE4B8"/>
          <stop offset="50%" stop-color="#B9CE96"/>
          <stop offset="100%" stop-color="#96B47B"/>
        </linearGradient>
        <linearGradient id="waterG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#BCE3EC"/>
          <stop offset="100%" stop-color="#87C3D6"/>
        </linearGradient>
        <linearGradient id="domeG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#9B4151"/>
          <stop offset="100%" stop-color="#692330"/>
        </linearGradient>
      </defs>

      <!-- السماء والهالة الذهبية -->
      <rect width="1200" height="580" fill="url(#skyG)"/>
      <circle cx="600" cy="180" r="320" fill="url(#sunGlow)"/>

      <!-- غيوم الخلفية البعيدة -->
      <g fill="#FFF9F5" opacity="0.82">
        <ellipse cx="160" cy="150" rx="120" ry="38"/>
        <ellipse cx="220" cy="135" rx="70" ry="34"/>
        <ellipse cx="1010" cy="145" rx="135" ry="42"/>
        <ellipse cx="940" cy="128" rx="78" ry="32"/>
        <ellipse cx="430" cy="105" rx="95" ry="28"/>
        <ellipse cx="770" cy="100" rx="100" ry="30"/>
      </g>

      <!-- منطاد هوائي في الأفق -->
      <g transform="translate(175, 130)">
        <line x1="16" y1="38" x2="22" y2="54" stroke="#9B7558" stroke-width="1.5"/>
        <line x1="34" y1="38" x2="28" y2="54" stroke="#9B7558" stroke-width="1.5"/>
        <rect x="19" y="54" width="12" height="9" rx="2" fill="#B68356"/>
        <ellipse cx="25" cy="20" rx="21" ry="24" fill="#D9B7B5" stroke="#C6A15B" stroke-width="1.8"/>
        <path d="M25 -4 C16 6 16 32 25 44 C34 32 34 6 25 -4 Z" fill="#792E3B" opacity="0.88"/>
      </g>

      <!-- جزر جانبية صغيرة بعيدة -->
      <g opacity="0.72">
        <path d="M62 290 L132 290 L114 342 L78 338 Z" fill="url(#cliffG)"/>
        <ellipse cx="97" cy="288" rx="44" ry="13" fill="#BDD09B"/>
        <rect x="86" y="250" width="22" height="36" rx="4" fill="#FBF7F0"/>
        <path d="M84 252 Q97 230 110 252 Z" fill="url(#domeG)"/>

        <path d="M1045 275 L1132 275 L1106 334 L1068 328 Z" fill="url(#cliffG)"/>
        <ellipse cx="1088" cy="274" rx="52" ry="14" fill="#BDD09B"/>
        <rect x="1076" y="238" width="24" height="34" rx="4" fill="#FBF7F0"/>
        <path d="M1073 240 Q1088 218 1103 240 Z" fill="url(#domeG)"/>
      </g>

      <!-- الجزيرة الرئيسية الطافية (طبقات الصخور والمنحدرات) -->
      <path d="M150 325 C220 355 340 375 600 375 C860 375 980 355 1050 325 L1005 425 C930 462 840 480 760 475 L720 510 C645 530 555 530 480 510 L440 475 C355 482 260 460 195 422 Z" fill="url(#cliffG)"/>
      <path d="M220 365 L270 438 L315 385 Z" fill="#8C6559" opacity="0.45"/>
      <path d="M970 360 L925 438 L880 385 Z" fill="#8C6559" opacity="0.45"/>

      <!-- الشلالات المنسدلة من الجزيرة -->
      <path d="M385 375 C392 425 388 475 376 520 L416 520 C412 470 416 420 422 375 Z" fill="url(#waterG)" opacity="0.88"/>
      <path d="M775 375 C782 425 786 470 794 520 L832 520 C820 472 818 424 812 375 Z" fill="url(#waterG)" opacity="0.88"/>

      <!-- السطح الأخضر المتدرج للجزيرة -->
      <ellipse cx="600" cy="316" rx="468" ry="118" fill="url(#grassG)" stroke="#88A56C" stroke-width="3"/>
      <ellipse cx="600" cy="270" rx="340" ry="74" fill="#CBDCA7"/>

      <!-- الممرات الحجرية الملتفة وجسر التعلم -->
      <path d="M250 340 C360 355 460 385 600 385 C740 385 840 355 950 340" fill="none" stroke="#F8EFE4" stroke-width="34" stroke-linecap="round"/>
      <path d="M250 340 C360 355 460 385 600 385 C740 385 840 355 950 340" fill="none" stroke="#DEC7B3" stroke-width="34" stroke-dasharray="2 16" stroke-linecap="round"/>
      <path d="M600 225 C565 270 635 310 600 385" fill="none" stroke="#F8EFE4" stroke-width="32" stroke-linecap="round"/>

      <!-- جسر التعلم المقوس في المقدمة -->
      <g transform="translate(530, 396)">
        <path d="M0 32 Q70 -8 140 32 L140 52 Q70 14 0 52 Z" fill="#F2E2D2" stroke="#C6A15B" stroke-width="2.5"/>
        <path d="M12 24 Q70 -10 128 24" fill="none" stroke="#792E3B" stroke-width="3.5"/>
      </g>

      <!-- قصر المعرفة الكبير في القمة -->
      <g transform="translate(465, 62)">
        <rect x="26" y="88" width="218" height="84" rx="10" fill="#FBF7F0" stroke="#DFC8B4" stroke-width="2.5"/>
        <!-- أبراج القصر -->
        <rect x="8" y="64" width="38" height="108" rx="6" fill="#F5E9DC" stroke="#DFC8B4" stroke-width="2"/>
        <path d="M6 66 Q27 32 48 66 Z" fill="url(#domeG)"/>
        <rect x="224" y="64" width="38" height="108" rx="6" fill="#F5E9DC" stroke="#DFC8B4" stroke-width="2"/>
        <path d="M222 66 Q243 32 264 66 Z" fill="url(#domeG)"/>
        <!-- القبة المركزية الكبرى -->
        <rect x="92" y="54" width="86" height="118" rx="8" fill="#FFFDF8" stroke="#DFC8B4" stroke-width="2"/>
        <path d="M88 56 Q135 2 182 56 Z" fill="url(#domeG)"/>
        <line x1="135" y1="2" x2="135" y2="20" stroke="#C6A15B" stroke-width="3"/>
        <circle cx="135" cy="2" r="4.5" fill="#F3C463"/>
        <!-- البوابة المضيئة -->
        <path d="M117 172 L117 132 Q135 112 153 132 L153 172 Z" fill="#F5BA5D" stroke="#C6A15B" stroke-width="3"/>
        <path d="M122 172 L122 135 Q135 120 148 135 L148 172 Z" fill="#FFE7A8"/>
        <!-- نوافذ مقوسة -->
        <path d="M52 126 L52 108 Q62 98 72 108 L72 126 Z" fill="#792E3B" opacity="0.75"/>
        <path d="M198 126 L198 108 Q208 98 218 108 L218 126 Z" fill="#792E3B" opacity="0.75"/>
      </g>

      <!-- معلم 1 (يمين): مكتبة الهمزة -->
      <g transform="translate(882, 208)">
        <rect x="10" y="34" width="96" height="58" rx="8" fill="#FBF7F0" stroke="#C6A15B" stroke-width="2"/>
        <path d="M4 36 L58 10 L112 36 Z" fill="url(#domeG)"/>
        <!-- كتاب مفتوح مضيء فوق السقف -->
        <path d="M26 22 Q42 12 58 22 Q74 12 90 22 L86 38 Q70 30 58 38 Q46 30 30 38 Z" fill="#FFFDF5" stroke="#C6A15B" stroke-width="2"/>
        <path d="M48 84 L48 56 Q58 46 68 56 L68 84 Z" fill="#F7C76A"/>
      </g>

      <!-- معلم 2 (وسط يمين): حديقة الكلمات -->
      <g transform="translate(650, 212)">
        <rect x="18" y="38" width="66" height="44" rx="8" fill="#FBF7F0" stroke="#DFC8B4" stroke-width="2"/>
        <path d="M12 40 Q51 8 90 40 Z" fill="url(#domeG)"/>
        <path d="M39 82 L39 54 Q51 44 63 54 L63 82 Z" fill="#A6D4E0"/>
      </g>

      <!-- معلم 3 (وسط يسار): ساحة التحدي -->
      <g transform="translate(390, 224)">
        <ellipse cx="52" cy="58" rx="52" ry="18" fill="#E8D1BD" stroke="#C6A15B" stroke-width="2"/>
        <path d="M4 36 L4 58 C4 70 100 70 100 58 L100 36 Z" fill="#FBF7F0" stroke="#DFC8B4" stroke-width="2"/>
        <ellipse cx="52" cy="36" rx="48" ry="15" fill="#F3D9C4" stroke="#C6A15B" stroke-width="2"/>
        <rect x="20" y="42" width="10" height="16" rx="4" fill="#792E3B" opacity="0.65"/>
        <rect x="47" y="44" width="10" height="16" rx="4" fill="#792E3B" opacity="0.65"/>
        <rect x="74" y="42" width="10" height="16" rx="4" fill="#792E3B" opacity="0.65"/>
      </g>

      <!-- معلم 4 (يسار): كنز المعرفة -->
      <g transform="translate(175, 252)">
        <rect x="12" y="24" width="76" height="42" rx="8" fill="#8C493A" stroke="#C6A15B" stroke-width="3"/>
        <path d="M10 26 Q50 4 90 26 Z" fill="#A85C47" stroke="#C6A15B" stroke-width="2.5"/>
        <rect x="44" y="22" width="12" height="16" rx="3" fill="#F5C95F"/>
      </g>

      <!-- أشجار وزهور وردية وسرو على الجزيرة -->
      <g>
        <circle cx="322" cy="242" r="24" fill="#E7AEB8"/>
        <circle cx="305" cy="252" r="16" fill="#F2C8CE"/>
        <rect x="318" y="264" width="8" height="22" fill="#8C6559"/>

        <circle cx="852" cy="236" r="26" fill="#E7AEB8"/>
        <circle cx="870" cy="248" r="16" fill="#F2C8CE"/>
        <rect x="849" y="260" width="8" height="22" fill="#8C6559"/>

        <polygon points="785,200 767,252 803,252" fill="#638C5C"/>
        <polygon points="815,212 800,256 830,256" fill="#7AA36E"/>
        <polygon points="355,196 338,248 372,248" fill="#638C5C"/>
        <polygon points="1010,275 994,322 1026,322" fill="#638C5C"/>
        <circle cx="148" cy="316" r="20" fill="#E7AEB8"/>
      </g>

      <!-- سحاب ناعم أمام حافة الجزيرة السفلية -->
      <g fill="#FFFDF9" opacity="0.9">
        <ellipse cx="260" cy="520" rx="145" ry="44"/>
        <ellipse cx="470" cy="542" rx="135" ry="38"/>
        <ellipse cx="755" cy="540" rx="145" ry="40"/>
        <ellipse cx="965" cy="516" rx="140" ry="44"/>
      </g>
    </svg>`;
  }

  /* ====== التنقل والإطار العام ====== */
  function go(route, extra) {
    clearActiveTimer();
    state.route = route;
    if (extra) Object.assign(state, extra);
    render();
    try {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (_) {
      window.scrollTo(0, 0);
    }
  }

  function activeDockKey() {
    if (state.route === "dashboard") return "dashboard";
    if (["materials", "unit", "vocab", "book"].includes(state.route)) return "materials";
    if (["arena", "game", "quiz"].includes(state.route)) return "arena";
    if (["treasures", "eval"].includes(state.route)) return "treasures";
    if (state.route === "profile") return "profile";
    return "dashboard";
  }

  function dailySummary() {
    const d = save.dailyActions || {};
    const doneCount = [d.lesson, d.quiz, d.game].filter(Boolean).length;
    let label = "أكمل درساً واحداً في مكتبة الهمزة";
    let targetRoute = "materials";
    let stepDone = d.lesson ? 1 : 0;
    if (d.lesson && !d.quiz) {
      label = "أجب عن تدريب في ساحة التحدي";
      targetRoute = "arena";
      stepDone = 0;
    } else if (d.lesson && d.quiz && !d.game) {
      label = "العب جولة في سلة الهمزة";
      targetRoute = "arena";
      stepDone = 0;
    } else if (doneCount === 3) {
      label = "أحسنت! أنجزت جميع مهام اليوم";
      targetRoute = "treasures";
      stepDone = 1;
    }
    return { doneCount, total: 3, label, targetRoute, stepDone };
  }

  function worldShell(content) {
    const lvl = getLevelInfo(save.xp);
    const daily = dailySummary();
    const dockActive = activeDockKey();
    const dockItems = [
      { id: "dashboard", label: "الرئيسية", icon: "⌂" },
      { id: "materials", label: "المواد", icon: "📖" },
      { id: "arena", label: "الألعاب", icon: "🎮" },
      { id: "treasures", label: "الإنجازات", icon: "🏆" },
      { id: "profile", label: "ملفي", icon: "👤" }
    ];

    return `
      <div class="sky-backdrop" aria-hidden="true">
        <div class="sky-cloud c1"></div>
        <div class="sky-cloud c2"></div>
        <div class="sky-cloud c3"></div>
        <div class="sky-cloud c4"></div>
      </div>
      <div class="app-shell">
        <header class="world-topbar">
          <button type="button" class="hud-profile-banner" data-route="profile" aria-label="الملف الشخصي وتخصيص الشخصية">
            <div class="hud-avatar-frame">${renderAvatarSVG(save.profile, 52)}</div>
            <div class="hud-profile-info">
              <div class="hud-greeting">أهلاً بك يا ${esc(save.profile.name)} <span aria-hidden="true">✒️</span></div>
              <div class="hud-stats-row">
                <span class="hud-level-pill">المستوى ${lvl.level}</span>
                <span class="hud-xp-pill">⭐ ${save.xp} XP</span>
              </div>
            </div>
          </button>
          <div class="hud-actions">
            <button type="button" class="hud-icon-btn" data-toggle-sound aria-label="${save.soundOn ? "كتم الصوت" : "تشغيل الصوت"}" title="${save.soundOn ? "الصوت مفعل" : "الصوت مكتوم"}">
              ${save.soundOn ? "🔊" : "🔇"}
            </button>
            <button type="button" class="hud-icon-btn" data-open-modal="missions" aria-label="المهام والإشعارات" title="مهام اليوم">
              🔔${daily.doneCount < 3 ? '<span class="hud-badge-dot"></span>' : ""}
            </button>
            <button type="button" class="hud-icon-btn" data-open-modal="settings" aria-label="الإعدادات" title="الإعدادات">
              ⚙️
            </button>
          </div>
        </header>

        <main class="world-main">${content}</main>

        <div class="world-dock-wrap">
          <nav class="world-dock" aria-label="التنقل الرئيسي">
            ${dockItems
              .map(
                (item) => `
              <button type="button" class="dock-btn ${dockActive === item.id ? "active" : ""}" data-route="${item.id}">
                <span class="dock-ico" aria-hidden="true">${item.icon}</span>
                <span>${item.label}</span>
              </button>`
              )
              .join("")}
          </nav>
        </div>
        ${renderModal()}
      </div>
    `;
  }

  /* ====== صفحة الترحيب ====== */
  function welcomeView() {
    return `
      <div class="sky-backdrop" aria-hidden="true">
        <div class="sky-cloud c1"></div>
        <div class="sky-cloud c2"></div>
        <div class="sky-cloud c3"></div>
      </div>
      <div class="app-shell">
        <main class="welcome-stage">
          <section class="welcome-world-card">
            <div class="welcome-visual">
              
              <img class="welcome-logo" src="https://alrizn12.github.io/---/logo_transparan.png?v=2" alt="شعار مداد الهمزة" style="display:block;width:275px;height:auto;object-fit:contain;background:transparent;">
              <div class="welcome-avatar-preview">
                ${renderAvatarSVG(save.profile, 40)}
                <span>مرحباً يا ${esc(save.profile.name)}</span>
              </div>
            </div>
            <div class="welcome-copy">
              <div class="eyebrow">${esc(M.meta?.course || "مهارات الكتابة")} · ${esc(M.meta?.lecture || "المحاضرة الأولى")}</div>
              <h1>${esc(M.meta?.appName || "مداد الهمزة")}</h1>
              <p class="tagline">رحلتك نحو الكتابة العربية الصحيحة</p>
              <p class="welcome-desc">
                ادخل إلى جزيرة المعرفة لتتعلّم الفرق بين الهمزة والألف، وتتقن همزتي الوصل والقطع عبر الدروس المصوّرة، وحديقة المفردات، وتطبيقات الكتاب، والألعاب التفاعلية.
              </p>
              <div class="welcome-actions">
                <button type="button" class="btn btn-primary" data-route="dashboard">
                  ادخل إلى عالم التعلّم <span aria-hidden="true">←</span>
                </button>
                <button type="button" class="btn btn-soft" data-route="profile">
                  تخصيص الشخصية
                </button>
              </div>
            </div>
          </section>
        </main>
      </div>
    `;
  }

  /* ====== اللوحة الرئيسية: عالم الجزيرة ثلاثي الأبعاد ====== */
  function dashboardView() {
    const units = M.units || [];
    const daily = dailySummary();
    const totalProgress = Math.round(
      ((save.completedUnits.length + save.completedExercises.length) / (units.length + 5)) * 100
    );

    const avatarPositions = [
  { top: "53%", left: "79%" },
  { top: "56%", left: "57%" },
  { top: "54%", left: "36%" },
  { top: "61%", left: "16%" }
];

const avatarPosition =
  avatarPositions[Math.min(save.completedUnits.length, 3)];

    const missionCardHTML = `
      <div class="mission-floating-card">
        <div class="mission-floating-head">
          <span>🎯 مهمتك اليوم</span>
          <span>🎁</span>
        </div>
        <p>${esc(daily.label)}</p>
        <div class="mission-progress-row">
          <span class="mission-count">${daily.doneCount} / ${daily.total}</span>
          <button type="button" class="btn btn-primary btn-sm" data-route="${daily.targetRoute}">انطلق</button>
        </div>
      </div>
    `;

    const journeySignHTML = `
      <div class="journey-floating-sign">
        <strong>رحلتك في عالم الكلمات</strong>
        <small>مليئة بالمعرفة والإنجازات · أتممت ${save.completedUnits.length} من ${units.length} وحدات</small>
        <div class="mini-bar"><span style="width:${Math.max(8, totalProgress)}%"></span></div>
      </div>
    `;

    return `
      <section class="island-world-stage" aria-label="جزيرة مداد الهمزة التعليمية">
        <div class="island-scene-layer">
          ${islandSceneSVG()}
          <div class="island-avatar-walker"
     style="top:${avatarPosition.top}; left:${avatarPosition.left};"
     aria-hidden="true">
  ${renderAvatarSVG(save.profile, 72)}
</div>
        </div>

        <div class="island-landmarks">
          <button type="button" class="landmark-pin pin-library" data-route="materials" data-mat-tab="units">
            <span class="landmark-star" aria-hidden="true">⭐</span>
            <span class="landmark-icon" aria-hidden="true">📚</span>
            <span><strong>مكتبة الهمزة</strong><small>تعلّم وادرس (${units.length} وحدات)</small></span>
          </button>

          <button type="button" class="landmark-pin pin-garden" data-route="materials" data-mat-tab="vocab">
            <span class="landmark-icon" aria-hidden="true">🎧</span>
            <span><strong>حديقة الكلمات</strong><small>تدرّب واستمع</small></span>
          </button>

          <button type="button" class="landmark-pin pin-arena" data-route="arena" data-arena-tab="sortBasket">
            <span class="landmark-star" aria-hidden="true">⭐</span>
            <span class="landmark-icon" aria-hidden="true">🎮</span>
            <span><strong>ساحة التحدي</strong><small>العب وتحدّ</small></span>
          </button>

          <button type="button" class="landmark-pin pin-treasure" data-route="treasures">
            <span class="landmark-star" aria-hidden="true">⭐</span>
            <span class="landmark-icon" aria-hidden="true">🏆</span>
            <span><strong>كنز المعرفة</strong><small>اجمع واحصل</small></span>
          </button>
        </div>

        <div class="island-mobile-panels">
          ${missionCardHTML}
          ${journeySignHTML}
        </div>
      </section>

      <section class="world-quick-strip" aria-label="وصول سريع للأنشطة">
        <button type="button" class="quick-tile" data-route="materials" data-mat-tab="units">
          <span class="quick-tile-badge" aria-hidden="true">١</span>
          <span><strong>الوحدات وحصيلة التعلم</strong><small>شرح القواعد والأمثلة والجداول</small></span>
        </button>
        <button type="button" class="quick-tile" data-route="materials" data-mat-tab="book">
          <span class="quick-tile-badge" aria-hidden="true">✍️</span>
          <span><strong>تطبيقات الكتاب</strong><small>٥ تطبيقات تفاعلية من المقرر</small></span>
        </button>
        <button type="button" class="quick-tile" data-route="arena" data-arena-tab="quiz">
          <span class="quick-tile-badge" aria-hidden="true">❓</span>
          <span><strong>بنك التدريبات</strong><small>${(M.questions || []).length} سؤالاً مع التعليل</small></span>
        </button>
        <button type="button" class="quick-tile" data-route="eval">
          <span class="quick-tile-badge" aria-hidden="true">📜</span>
          <span><strong>التقويم النهائي</strong><small>اختبار شامل من ١٥ سؤالاً</small></span>
        </button>
      </section>
    `;
  }

  /* ====== المواد (الوحدات + حصيلة التعلم + حديقة الكلمات + تطبيقات الكتاب) ====== */
  function materialsView() {
    const tabs = [
      { id: "units", label: "📚 الوحدات والأهداف" },
      { id: "vocab", label: "🎧 حديقة الكلمات" },
      { id: "book", label: "✍️ تطبيقات الكتاب" }
    ];

    let body = "";
    if (state.materialsTab === "vocab") body = vocabSectionHTML();
    else if (state.materialsTab === "book") body = bookExercisesHTML();
    else body = unitsAndOutcomesHTML();

    return `
      <section class="world-panel">
        <div class="page-head">
          <div>
            <h1>مكتبة الهمزة والمواد</h1>
            <p>${esc(M.meta?.course || "مهارات الكتابة")} · ${esc(M.meta?.topic || "")}</p>
          </div>
          <button type="button" class="btn btn-soft" data-route="dashboard">العودة للجزيرة</button>
        </div>
        <div class="sub-tabs" role="tablist">
          ${tabs
            .map(
              (t) => `<button type="button" role="tab" class="sub-tab ${state.materialsTab === t.id ? "active" : ""}" data-mat-tab="${t.id}">${t.label}</button>`
            )
            .join("")}
        </div>
        ${body}
      </section>
    `;
  }

  function unitsAndOutcomesHTML() {
    const units = M.units || [];
    const outcome = M.learningOutcomes || {};
    const wordsCount =
      (M.vocabulary?.verbs?.length || 0) +
      (M.vocabulary?.nouns?.length || 0) +
      (M.vocabulary?.particles?.length || 0);

    return `
      <div class="stats-row">
        <div class="stat-box"><strong>${units.length}</strong><span>وحدات دراسية</span></div>
        <div class="stat-box"><strong>${wordsCount}</strong><span>مفردة مصنّفة</span></div>
        <div class="stat-box"><strong>${(M.questions || []).length}</strong><span>سؤال تدريبي</span></div>
        <div class="stat-box"><strong>5</strong><span>تطبيقات كتاب</span></div>
      </div>

      ${
        outcome.generalGoal
          ? `<article class="parchment-card" style="margin-bottom:18px">
              <h2>${esc(outcome.title || "حصيلة التعلم")} — ${esc(outcome.generalGoalTitle || "الأهداف العامة")}</h2>
              <p style="color:var(--ink);font-weight:700">${esc(outcome.generalGoal)}</p>
              ${
                (outcome.specificGoals || []).length
                  ? `<h3 style="margin-top:12px">${esc(outcome.specificGoalsTitle || "الأهداف التفصيلية")}</h3>
                     <ul style="margin:6px 0 0;padding-right:20px;color:var(--muted)">
                       ${outcome.specificGoals.map((g) => `<li>${esc(g)}</li>`).join("")}
                     </ul>`
                  : ""
              }
            </article>`
          : ""
      }

      <div class="card-grid">
        ${units
          .map((u, idx) => {
            const done = save.completedUnits.includes(u.id);
            return `
            <button type="button" class="unit-card" data-open-unit="${esc(u.id)}">
              <span class="unit-card-main">
                <span class="unit-num">${idx + 1}</span>
                <span>
                  <strong>${esc(u.title)}</strong>
                  <small>${esc(u.subtitle || "")}</small>
                </span>
              </span>
              <span class="pill-status ${done ? "done" : "todo"}">${done ? "✓ مكتملة" : "ابدأ"}</span>
            </button>`;
          })
          .join("")}
      </div>
    `;
  }

  function unitReaderView() {
    const units = M.units || [];
    const idx = Math.max(0, units.findIndex((u) => u.id === state.unitId));
    const u = units[idx];
    if (!u) return `<section class="world-panel"><div class="empty">لا توجد وحدات متاحة.</div></section>`;
    const isDone = save.completedUnits.includes(u.id);

    const sectionsHTML = (u.sections || [])
      .map(
        (sec) => `
      <section class="lesson-section">
        <h2>${esc(sec.title)}</h2>
        ${(sec.paragraphs || []).map((p) => `<p>${esc(p)}</p>`).join("")}
        ${(sec.rules || [])
          .map(
            (r) => `
          <div class="rule-box">
            <p style="margin:0;font-weight:600">${esc(r.text)}</p>
            ${
              (r.examples || []).length
                ? `<div class="examples">
                    ${r.examples
                      .map((ex) => {
                        const display = ex.harakat || ex.word;
                        return `<div class="example-chip">
                          <b>${esc(display)}</b>
                          ${ex.note ? `<small>${esc(ex.note)}</small>` : ""}
                          <button type="button" class="speak-mini" data-speak="${esc(display)}" aria-label="استمع إلى ${esc(display)}">🔊 استمع</button>
                        </div>`;
                      })
                      .join("")}
                  </div>`
                : ""
            }
          </div>`
          )
          .join("")}
        ${
          sec.table
            ? `<div class="table-wrap">
                <table>
                  <thead><tr>${(sec.table.columns || []).map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead>
                  <tbody>${(sec.table.rows || []).map((row) => `<tr>${row.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody>
                </table>
              </div>`
            : ""
        }
      </section>`
      )
      .join("");

    return `
      <section class="world-panel">
        <div class="page-head">
          <div>
            <h1>${esc(u.title)}</h1>
            <p>${esc(u.subtitle || "")}</p>
          </div>
          <div class="actions" style="margin-top:0">
            <button type="button" class="btn btn-gold btn-sm" data-complete-unit="${esc(u.id)}">
              ${isDone ? "✓ وحدة مكتملة" : "إتمام الوحدة (+25 XP)"}
            </button>
            <button type="button" class="btn btn-soft btn-sm" data-route="materials" data-mat-tab="units">كل الوحدات</button>
          </div>
        </div>
        ${sectionsHTML}
        <div class="actions">
          <button type="button" class="btn btn-soft" data-open-unit="${esc(units[Math.max(0, idx - 1)].id)}" ${idx === 0 ? "disabled" : ""}>الوحدة السابقة</button>
          <button type="button" class="btn btn-primary" data-practice-unit="${esc(u.id)}">تدرّب على هذه الوحدة</button>
          <button type="button" class="btn btn-soft" data-open-unit="${esc(units[Math.min(units.length - 1, idx + 1)].id)}" ${idx === units.length - 1 ? "disabled" : ""}>الوحدة التالية</button>
        </div>
      </section>
    `;
  }

  /* ====== حديقة الكلمات (المفردات + الصوت) ====== */
  function vocabSectionHTML() {
    const vocab = M.vocabulary || {};
    const names = { verbs: "الأفعال", nouns: "الأسماء", particles: "الحروف" };
    const rawList = vocab[state.vocabGroup] || [];
    const q = state.vocabQuery.trim();
    const filtered = rawList.filter((w) => {
      if (state.vocabHamzahFilter === "wasl" && w.hamzah !== "وصل") return false;
      if (state.vocabHamzahFilter === "qat" && w.hamzah !== "قطع") return false;
      if (q && !String(w.word).includes(q) && !String(w.harakat || "").includes(q)) return false;
      return true;
    });

    return `
      <div class="filter-bar">
        <div class="sub-tabs" style="margin-bottom:0">
          ${Object.keys(names)
            .map(
              (k) => `<button type="button" class="sub-tab ${state.vocabGroup === k ? "active" : ""}" data-vocab-group="${k}">${names[k]} (${(vocab[k] || []).length})</button>`
            )
            .join("")}
        </div>
        <div class="actions" style="margin-top:0">
          <select class="search-input" style="min-width:150px" data-vocab-filter aria-label="تصفية حسب نوع الهمزة">
            <option value="all" ${state.vocabHamzahFilter === "all" ? "selected" : ""}>كل الأنواع</option>
            <option value="wasl" ${state.vocabHamzahFilter === "wasl" ? "selected" : ""}>همزة الوصل</option>
            <option value="qat" ${state.vocabHamzahFilter === "qat" ? "selected" : ""}>همزة القطع</option>
          </select>
          <input type="search" class="search-input" placeholder="ابحث عن كلمة..." value="${esc(state.vocabQuery)}" data-vocab-search aria-label="بحث في المفردات">
        </div>
      </div>

      <div class="word-grid">
        ${
          filtered
            .map((w) => {
              const spoken = w.harakat || w.word;
              const hamzahClass = w.hamzah === "وصل" ? "wasl" : w.hamzah === "قطع" ? "qat" : "";
              const hamzahLabel = w.hamzah === "وصل" ? "همزة الوصل" : w.hamzah === "قطع" ? "همزة القطع" : "ألف / دون همزة";
              return `
              <article class="word-card">
                <strong>${esc(w.word)}</strong>
                ${w.harakat && w.harakat !== w.word ? `<div class="harakat">${esc(w.harakat)}</div>` : ""}
                <div class="word-meta">
                  ${w.form ? `<span class="tag-pill">${esc(w.form)}</span>` : ""}
                  <span class="tag-pill ${hamzahClass}">${hamzahLabel}</span>
                </div>
                ${w.reason ? `<p style="margin:4px 0 0;font-size:.88rem;color:var(--muted)">${esc(w.reason)}</p>` : ""}
                ${save.showArti && w.arti ? `<small style="color:var(--burgundy-soft)">(${esc(w.arti)})</small>` : ""}
                <button type="button" class="speak-mini" data-speak="${esc(spoken)}">🔊 استمع للنطق</button>
              </article>`;
            })
            .join("") || '<div class="empty" style="grid-column:1/-1">لا توجد كلمات مطابقة للبحث.</div>'
        }
      </div>
    `;
  }

  /* ====== تطبيقات الكتاب الخمسة ====== */
  function markBookExerciseDone(exId) {
    if (!save.completedExercises.includes(exId)) {
      save.completedExercises.push(exId);
      addXP(20, "quiz");
    }
  }

  function bookExercisesHTML() {
    const be = M.bookExercises || {};
    const tabs = [
      { id: "ex1", label: "التطبيق ١" },
      { id: "ex2", label: "التطبيق ٢ (الآيات)" },
      { id: "ex3", label: "التطبيق ٣ (رسم الهمزة)" },
      { id: "ex4", label: "التطبيق ٤ (الأمر)" },
      { id: "ex5", label: "التطبيق ٥ (تصحيح النص)" }
    ];

    let inner = "";
    if (state.bookTab === "ex1" && be.ex1) {
      const ex = be.ex1;
      inner = `
        <article class="parchment-card">
          <h2>${esc(ex.title)}</h2>
          <p style="color:var(--ink);font-weight:700">${esc(ex.prompt)}</p>
          <div class="form-field">
            <label for="ex1-notes">اكتب ملخصك للمقارنة بين الهمزة والألف:</label>
            <textarea id="ex1-notes" class="text-input" rows="3" placeholder="اكتب إجابتك هنا للمراجعة الذاتية..." data-ex1-input>${esc(state.bookState.ex1Draft)}</textarea>
          </div>
          <button type="button" class="btn btn-primary" data-ex1-reveal>${state.bookState.ex1Revealed ? "إخفاء الإجابة النموذجية" : "عرض الإجابة النموذجية"}</button>
          ${
            state.bookState.ex1Revealed
              ? `<div class="card-grid" style="margin-top:16px">
                  <div class="rule-box"><h3>الهمزة</h3><ul>${ex.modelAnswer.hamza.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
                  <div class="rule-box"><h3>الألف</h3><ul>${ex.modelAnswer.alif.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
                </div>`
              : ""
          }
        </article>
      `;
    } else if (state.bookTab === "ex2" && be.ex2) {
      const ex = be.ex2;
      inner = `
        <div class="parchment-card" style="margin-bottom:14px">
         <h2>${esc(ex.title)}</h2>
          <p style="color:var(--ink);font-weight:700">${esc(ex.prompt)}</p>
        </div>
        ${ex.items
          .map(
            (item) => `
          <article class="verse-card">
            <div class="verse-text">﴿${esc(item.verse)}﴾ <small style="font-size:.9rem;color:var(--muted)">(${esc(item.ref)})</small></div>
            <div class="target-chip-row">
              ${item.targets
                .map((tg, idx) => {
                  const key = `${item.id}_${idx}`;
                  const chosen = state.bookState.ex2Answers[key];
                  const isOk = chosen === tg.type;
                  return `<div class="target-exercise-box">
                    <div style="font:700 1.25rem var(--display);color:var(--burgundy);margin-bottom:6px">${esc(tg.word)}</div>
                    <div class="actions" style="margin-top:4px">
                      <button type="button" class="btn btn-sm ${chosen === "وصل" ? "btn-primary" : "btn-soft"}" data-ex2-pick="${key}" data-val="وصل">همزة الوصل</button>
                      <button type="button" class="btn btn-sm ${chosen === "قطع" ? "btn-primary" : "btn-soft"}" data-ex2-pick="${key}" data-val="قطع">همزة القطع</button>
                    </div>
                    ${
                      chosen
                        ? `<div class="feedback ${isOk ? "good" : "bad"}" style="margin-top:8px;padding:8px 10px;font-size:.86rem">
                            ${isOk ? "صحيح!" : `الصواب: همزة ${tg.type === "وصل" ? "الوصل" : "القطع"}.`} ${esc(tg.reason)}
                          </div>`
                        : ""
                    }
                  </div>`;
                })
                .join("")}
            </div>
          </article>`
          )
          .join("")}
      `;
    } else if (state.bookTab === "ex3" && be.ex3) {
      const ex = be.ex3;
      inner = `
        <article class="parchment-card">
          <h2>${esc(ex.title)}</h2>
          <p style="color:var(--ink);font-weight:700">${esc(ex.prompt)}</p>
          ${ex.items
            .map((it) => {
              const chosen = state.bookState.ex3Answers[it.id];
              const isOk = chosen === it.answer;
              return `<div class="rule-box">
                <p style="font-weight:700;margin:0 0 10px">${esc(it.before)} ( ....... ) ${esc(it.after)}</p>
                <div class="actions" style="margin-top:0">
                  ${it.choices
                    .map(
                      (c, idx) => `<button type="button" class="btn btn-sm ${chosen === idx ? "btn-primary" : "btn-soft"}" data-ex3-pick="${it.id}" data-idx="${idx}">${esc(c)}</button>`
                    )
                    .join("")}
                </div>
                ${
                  chosen !== undefined
                    ? `<div class="feedback ${isOk ? "good" : "bad"}">${isOk ? "أحسنت!" : "حاول مجدداً."} ${esc(it.explanation)}</div>`
                    : ""
                }
              </div>`;
            })
            .join("")}
        </article>
      `;
    } else if (state.bookTab === "ex4" && be.ex4) {
      const ex = be.ex4;
      inner = `
        <article class="parchment-card">
          <h2>${esc(ex.title)}</h2>
          <p style="color:var(--ink);font-weight:700">${esc(ex.prompt)}</p>
          <div class="table-wrap">
            <table>
              <thead><tr><th>المصدر</th><th>فعل الأمر</th><th>نوع الهمزة والتعليل</th></tr></thead>
              <tbody>
                ${ex.rows
                  .map((r) => {
                    const chosen = state.bookState.ex4Answers[r.id];
                    const ok = chosen === r.type;
                    return `<tr>
                      <td><strong>${esc(r.masdarHarakat || r.masdar)}</strong></td>
                      <td>${chosen ? `<strong style="color:var(--burgundy)">${esc(r.amrHarakat || r.amr)}</strong>` : "— اختر نوع الهمزة لكشف الإجابة —"}</td>
                      <td>
                        <div class="actions" style="margin-top:0">
                          <button type="button" class="btn btn-sm ${chosen === "وصل" ? "btn-primary" : "btn-soft"}" data-ex4-pick="${r.id}" data-val="وصل">وصل</button>
                          <button type="button" class="btn btn-sm ${chosen === "قطع" ? "btn-primary" : "btn-soft"}" data-ex4-pick="${r.id}" data-val="قطع">قطع</button>
                        </div>
                        ${
                          chosen
                            ? `<div class="feedback ${ok ? "good" : "bad"}" style="margin-top:8px;padding:8px 10px;font-size:.86rem">
                                ${ok ? "صحيح!" : `الصواب: همزة ${r.type}.`} ${esc(r.reason)}
                              </div>`
                            : ""
                        }
                      </td>
                    </tr>`;
                  })
                  .join("")}
              </tbody>
            </table>
          </div>
        </article>
      `;
    } else if (state.bookTab === "ex5" && be.ex5) {
      const ex = be.ex5;
      let annotated = esc(ex.text);
      ex.errors.forEach((er) => {
        const picked = state.bookState.ex5Answers[er.id];
        const safeWrong = esc(er.wrong);
        const replacement =
          picked === true
            ? `<span class="err-fixed">${esc(er.right)}</span>`
            : `<span class="err-highlight">${safeWrong}</span>`;
        annotated = annotated.replace(safeWrong, replacement);
      });

      inner = `
        <article class="parchment-card">
          <h2>${esc(ex.title)}</h2>
          <p style="color:var(--ink);font-weight:700">${esc(ex.prompt)}</p>
          <div class="essay-box">${annotated}</div>
          <div class="card-grid">
            ${ex.errors
              .map((er) => {
                const status = state.bookState.ex5Answers[er.id];
                const swap = Number(er.id.slice(-1)) % 2 === 0;
                const opts = swap ? [er.wrong, er.right] : [er.right, er.wrong];
                return `<div class="rule-box">
                  <div style="font-size:.88rem;color:var(--muted)">في عبارة: «${esc(er.context)}»</div>
                  <div style="margin:6px 0;font-weight:700">الخطأ: <span style="color:var(--bad)">${esc(er.wrong)}</span> — اختر الصواب:</div>
                  <div class="actions" style="margin-top:6px">
                    ${opts
                      .map(
                        (opt) => `<button type="button" class="btn btn-sm ${status === true && opt === er.right ? "btn-primary" : "btn-soft"}" data-ex5-pick="${er.id}" data-right="${opt === er.right ? "1" : "0"}">${esc(opt)}</button>`
                      )
                      .join("")}
                  </div>
                  ${
                    status !== undefined
                      ? `<div class="feedback ${status ? "good" : "bad"}" style="margin-top:8px;padding:8px 10px;font-size:.86rem">
                          ${status ? `أحسنت! الصواب: ${esc(er.right)}.` : `ليست هذه؛ الصواب: ${esc(er.right)}.`} ${esc(er.reason)}
                        </div>`
                      : ""
                  }
                </div>`;
              })
              .join("")}
          </div>
        </article>
      `;
    }

    return `
      <div class="sub-tabs">
        ${tabs
          .map(
            (t) => `<button type="button" class="sub-tab ${state.bookTab === t.id ? "active" : ""}" data-book-tab="${t.id}">${t.label}</button>`
          )
          .join("")}
      </div>
      ${inner}
    `;
  }

  /* ====== ساحة التحدي (الألعاب الثلاث + بنك التدريبات) ====== */
  function startGame(key) {
    clearActiveTimer();
    const games = M.games || {};
    if (key === "sortBasket" && games.sortBasket) {
      const g = games.sortBasket;
      const items = shuffle(g.items).slice(0, 15);
      state.game = {
        key: "sortBasket",
        title: g.title,
        instructions: g.instructions,
        items,
        index: 0,
        score: 0,
        correct: 0,
        feedback: null,
        done: false,
        secondsLeft: g.timeLimitSeconds || 90
      };
      activeTimer = setInterval(() => {
        if (!state.game || state.game.key !== "sortBasket" || state.game.done) {
          clearActiveTimer();
          return;
        }
        state.game.secondsLeft--;
        if (state.game.secondsLeft <= 0) {
          state.game.secondsLeft = 0;
          finishGame();
        } else {
          const timerEl = document.getElementById("game-timer-val");
          if (timerEl) timerEl.textContent = `${state.game.secondsLeft} ث`;
        }
      }, 1000);
    } else if (key === "matchProperties" && games.matchProperties) {
      const g = games.matchProperties;
      state.game = {
        key: "matchProperties",
        title: g.title,
        instructions: g.instructions,
        items: shuffle(g.items),
        index: 0,
        score: 0,
        correct: 0,
        feedback: null,
        done: false
      };
    } else if (key === "spotError" && games.spotError) {
      const g = games.spotError;
      state.game = {
        key: "spotError",
        title: g.title,
        instructions: g.instructions,
        items: shuffle(g.items),
        index: 0,
        score: 0,
        correct: 0,
        feedback: null,
        done: false
      };
    }
  }

  function finishGame() {
    clearActiveTimer();
    if (!state.game) return;
    state.game.done = true;
    const k = state.game.key;
    if (state.game.score > (save.gameBest[k] || 0)) {
      save.gameBest[k] = state.game.score;
    }
    addXP(Math.max(10, Math.round(state.game.score / 5)), "game");
    playSfx("win");
    render();
  }

  function makeQuiz(route, unitFilter = "all") {
    clearActiveTimer();
    let qs = (M.questions || []).filter((q) => q && Array.isArray(q.choices) && Number.isInteger(q.answer));
    let secondsLeft = null;
    if (route === "eval" && M.evaluation) {
      const ids = M.evaluation.questionIds || [];
      qs = ids.map((id) => qs.find((q) => q.id === id)).filter(Boolean);
      if (M.evaluation.shuffleQuestions) qs = shuffle(qs);
      secondsLeft = (M.evaluation.timeLimitMinutes || 15) * 60;
      activeTimer = setInterval(() => {
        if (!state.quiz || state.quiz.route !== "eval" || state.quiz.done) {
          clearActiveTimer();
          return;
        }
        state.quiz.secondsLeft--;
        if (state.quiz.secondsLeft <= 0) {
          state.quiz.secondsLeft = 0;
          finishQuiz();
        } else {
          const el = document.getElementById("eval-timer-val");
          if (el) {
            const m = Math.floor(state.quiz.secondsLeft / 60);
            const s = state.quiz.secondsLeft % 60;
            el.textContent = `${m}:${String(s).padStart(2, "0")}`;
          }
        }
      }, 1000);
    } else if (unitFilter && unitFilter !== "all") {
      qs = qs.filter((q) => q.unit === unitFilter);
    }
    state.quiz = { route, unitFilter, qs, index: 0, score: 0, selected: null, done: false, secondsLeft };
  }

  function finishQuiz() {
    clearActiveTimer();
    if (!state.quiz) return;
    state.quiz.done = true;
    const pct = state.quiz.qs.length ? Math.round((state.quiz.score / state.quiz.qs.length) * 100) : 0;
    if (state.quiz.route === "eval") {
      if (pct > (save.quizBest.eval || 0)) save.quizBest.eval = pct;
      addXP(Math.max(15, state.quiz.score * 4), "quiz");
    } else {
      if (pct > (save.quizBest.all || 0)) save.quizBest.all = pct;
      addXP(Math.max(10, state.quiz.score * 2), "quiz");
    }
    playSfx("win");
    render();
  }

  function arenaView() {
    const tabs = [
      { id: "sortBasket", label: "🧺 سلة الهمزة" },
      { id: "matchProperties", label: "⚖️ الهمزة أم الألف؟" },
      { id: "spotError", label: "🔍 اكتشف الخطأ" },
      { id: "quiz", label: "❓ بنك التدريبات" }
    ];

    let body = "";
    if (state.arenaTab === "quiz") {
      body = quizInnerHTML("quiz");
    } else {
      if (!state.game || state.game.key !== state.arenaTab) {
        startGame(state.arenaTab);
      }
      body = gameInnerHTML();
    }

    return `
      <section class="world-panel">
        <div class="page-head">
          <div>
            <h1>ساحة التحدي والتدريبات</h1>
            <p>اختبر مهارتك في التمييز بين الهمزات واكسب نقاط الخبرة ⭐</p>
          </div>
          <button type="button" class="btn btn-soft" data-route="dashboard">العودة للجزيرة</button>
        </div>
        <div class="sub-tabs">
          ${tabs
            .map(
              (t) => `<button type="button" class="sub-tab ${state.arenaTab === t.id ? "active" : ""}" data-arena-tab="${t.id}">${t.label}</button>`
            )
            .join("")}
        </div>
        ${body}
      </section>
    `;
  }

  function gameInnerHTML() {
    const g = state.game;
    if (!g || !g.items.length) return '<div class="empty">لا توجد بيانات لهذه اللعبة.</div>';

    if (g.done) {
      return `
        <div class="parchment-card quiz-box" style="text-align:center">
          <h2>انتهت الجولة — ${esc(g.title)}</h2>
          <div class="stats-row" style="grid-template-columns:repeat(3,1fr)">
            <div class="stat-box"><strong>${g.score}</strong><span>النقاط</span></div>
            <div class="stat-box"><strong>${g.correct} / ${g.items.length}</strong><span>إجابات صحيحة</span></div>
            <div class="stat-box"><strong>${save.gameBest[g.key] || g.score}</strong><span>أفضل نتيجة</span></div>
          </div>
          <div class="actions" style="justify-content:center">
            <button type="button" class="btn btn-primary" data-restart-game="${g.key}">العب مرة أخرى</button>
            <button type="button" class="btn btn-soft" data-route="treasures">عرض الإنجازات</button>
          </div>
        </div>
      `;
    }

    const item = g.items[g.index];
    const progress = Math.round((g.index / g.items.length) * 100);
    let promptHTML = "";
    let controlsHTML = "";

    if (g.key === "sortBasket") {
      promptHTML = `<div class="game-arena-word">${esc(item.word)}</div>`;
      controlsHTML = `
        <div class="basket-grid">
          <button type="button" class="basket-btn" data-game-pick="wasl" ${g.feedback ? "disabled" : ""}>🧺 همزة الوصل</button>
          <button type="button" class="basket-btn" data-game-pick="qat" ${g.feedback ? "disabled" : ""}>🧺 همزة القطع</button>
        </div>
      `;
    } else if (g.key === "matchProperties") {
      promptHTML = `<div class="game-arena-word" style="font-size:1.45rem">${esc(item.text)}</div>`;
      controlsHTML = `
        <div class="basket-grid">
          <button type="button" class="basket-btn" data-game-pick="hamza" ${g.feedback ? "disabled" : ""}>الهمزة (ء)</button>
          <button type="button" class="basket-btn" data-game-pick="alif" ${g.feedback ? "disabled" : ""}>الألف (ا / ى)</button>
        </div>
      `;
    } else if (g.key === "spotError") {
      promptHTML = `<div class="game-arena-word" style="font-size:1.55rem">«${esc(item.phrase)}»<div style="font-size:.95rem;color:var(--muted);margin-top:6px">اختر الصواب للكلمة (${esc(item.wrong)})</div></div>`;
      controlsHTML = `
        <div class="choice-list">
          ${item.choices
            .map(
              (c, idx) => `<button type="button" class="choice ${g.feedback && idx === item.answer ? "correct" : ""} ${g.feedback && g.picked === idx && idx !== item.answer ? "wrong" : ""}" data-game-pick="${idx}" ${g.feedback ? "disabled" : ""}>${esc(c)}</button>`
            )
            .join("")}
        </div>
      `;
    }

    return `
      <div class="parchment-card quiz-box">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
          <span class="tag-pill">السؤال ${g.index + 1} من ${g.items.length}</span>
          <div style="display:flex;gap:8px;align-items:center">
            <span class="tag-pill">النقاط: ${g.score}</span>
            ${g.secondsLeft !== undefined ? `<span class="tag-pill" id="game-timer-val">${g.secondsLeft} ث</span>` : ""}
          </div>
        </div>
        <p style="margin:10px 0 4px;font-weight:700">${esc(g.instructions)}</p>
        <div class="quiz-progress"><span style="width:${progress}%"></span></div>
        ${promptHTML}
        ${controlsHTML}
        ${
          g.feedback
            ? `<div class="feedback ${g.feedback.ok ? "good" : "bad"}">${esc(g.feedback.msg)}</div>
               <div class="actions"><button type="button" class="btn btn-primary" data-game-next>${g.index === g.items.length - 1 ? "عرض النتيجة" : "التالي"}</button></div>`
            : ""
        }
      </div>
    `;
  }

  function quizInnerHTML(route) {
    if (!state.quiz || state.quiz.route !== route || (route === "quiz" && state.quiz.unitFilter !== state.quizUnitFilter)) {
      makeQuiz(route, route === "quiz" ? state.quizUnitFilter : "all");
    }
    const qstate = state.quiz;
    const isEval = route === "eval";

    const filterBar = !isEval
      ? `<div class="sub-tabs">
          <button type="button" class="sub-tab ${state.quizUnitFilter === "all" ? "active" : ""}" data-quiz-unit="all">جميع الوحدات (${(M.questions || []).length})</button>
          ${(M.units || [])
            .map(
              (u, i) => `<button type="button" class="sub-tab ${state.quizUnitFilter === u.id ? "active" : ""}" data-quiz-unit="${esc(u.id)}">الوحدة ${i + 1}</button>`
            )
            .join("")}
        </div>`
      : "";

    if (!qstate || !qstate.qs.length) {
      return `${filterBar}<div class="empty">لا توجد أسئلة متاحة في هذا القسم.</div>`;
    }

    if (qstate.done) {
      const percent = Math.round((qstate.score / qstate.qs.length) * 100);
      const pass = percent >= (M.evaluation?.passingScore || 70);
      let gradeMsg = pass ? "أحسنت! أتممت التدريب بنجاح." : "راجع الوحدات ثم حاول مرة أخرى.";
      let gradeLabel = pass ? "ناجح" : "حاول مجدداً";
      if (isEval && M.evaluation?.grades) {
        const g = M.evaluation.grades.find((x) => percent >= x.min);
        if (g) {
          gradeLabel = g.label;
          gradeMsg = g.message;
        }
      }

      return `
        ${filterBar}
        <div class="parchment-card quiz-box" style="text-align:center">
          <h2>${isEval ? esc(M.evaluation?.title || "التقويم النهائي") : "نتيجة التدريب"}</h2>
          <div class="stats-row" style="grid-template-columns:repeat(3,1fr)">
            <div class="stat-box"><strong>${percent}٪</strong><span>النسبة المئوية</span></div>
            <div class="stat-box"><strong>${qstate.score} / ${qstate.qs.length}</strong><span>الإجابات الصحيحة</span></div>
            <div class="stat-box"><strong>${esc(gradeLabel)}</strong><span>التقدير</span></div>
          </div>
          <p class="quiz-question" style="font-size:1.3rem">${esc(gradeMsg)}</p>
          <div class="actions" style="justify-content:center">
            <button type="button" class="btn btn-primary" data-restart-quiz="${route}">أعد المحاولة</button>
            <button type="button" class="btn btn-soft" data-route="${isEval ? "treasures" : "dashboard"}">رجوع</button>
          </div>
        </div>
      `;
    }

    const q = qstate.qs[qstate.index];
    const progress = Math.round((qstate.index / qstate.qs.length) * 100);
    const timerBadge =
      isEval && qstate.secondsLeft !== null
        ? `<span class="tag-pill" id="eval-timer-val">⏱️ ${Math.floor(qstate.secondsLeft / 60)}:${String(qstate.secondsLeft % 60).padStart(2, "0")}</span>`
        : "";

    return `
      ${filterBar}
      <div class="parchment-card quiz-box">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
          <span class="tag-pill">السؤال ${qstate.index + 1} من ${qstate.qs.length}</span>
          ${timerBadge}
        </div>
        <div class="quiz-progress"><span style="width:${progress}%"></span></div>
        <div class="quiz-question">${esc(q.question)}</div>
        <div class="choice-list">
          ${q.choices
            .map(
              (c, i) => `<button type="button" class="choice ${qstate.selected !== null && i === q.answer ? "correct" : ""} ${qstate.selected === i && i !== q.answer ? "wrong" : ""}" data-choice="${i}" ${qstate.selected !== null ? "disabled" : ""}>${esc(c)}</button>`
            )
            .join("")}
        </div>
        ${
          qstate.selected !== null
            ? `<div class="feedback ${qstate.selected === q.answer ? "good" : "bad"}">
                ${qstate.selected === q.answer ? "إجابة صحيحة، أحسنت!" : "ليست الإجابة الصحيحة."} ${esc(q.explanation || "")}
              </div>
              <div class="actions">
                <button type="button" class="btn btn-primary" data-next-question>${qstate.index === qstate.qs.length - 1 ? "عرض النتيجة" : "السؤال التالي"}</button>
              </div>`
            : ""
        }
      </div>
    `;
  }

  /* ====== كنز المعرفة (الإنجازات + التقويم النهائي) ====== */
  function treasuresView() {
    const badges = [
      { id: "b1", icon: "🌱", title: "بداية الرحلة", desc: "دخول عالم مداد الهمزة", unlocked: true },
      { id: "b2", icon: "📚", title: "قارئ المكتبة", desc: "إتمام وحدة دراسية واحدة", unlocked: save.completedUnits.length >= 1 },
      { id: "b3", icon: "✍️", title: "متقن التطبيقات", desc: "إنجاز تطبيق من تطبيقات الكتاب", unlocked: save.completedExercises.length >= 1 },
      { id: "b4", icon: "🧺", title: "صائد الهمزات", desc: "تحقيق 50 نقطة في الألعاب", unlocked: Math.max(save.gameBest.sortBasket, save.gameBest.matchProperties, save.gameBest.spotError) >= 50 },
      { id: "b5", icon: "⭐", title: "نجم التدريبات", desc: "بلوغ 100 نقطة خبرة (XP)", unlocked: save.xp >= 100 },
      { id: "b6", icon: "👑", title: "خاتم المقرر", desc: "اجتياز التقويم النهائي بنسبة 70٪+", unlocked: save.quizBest.eval >= (M.evaluation?.passingScore || 70) }
    ];

    return `
      <section class="world-panel">
        <div class="page-head">
          <div>
            <h1>كنز المعرفة والإنجازات</h1>
            <p>اجمع الأوسمة وتقدّم نحو التقويم النهائي لمهارات الكتابة.</p>
          </div>
          <button type="button" class="btn btn-soft" data-route="dashboard">العودة للجزيرة</button>
        </div>

        <article class="parchment-card" style="margin-bottom:20px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px">
          <div>
            <h2>📜 ${esc(M.evaluation?.title || "التقويم النهائي")}</h2>
            <p style="margin:0">${esc(M.evaluation?.description || "اختبار شامل في الفرق بين الهمزة والألف وفي همزتي الوصل والقطع.")}</p>
            <small style="color:var(--burgundy);font-weight:700">أعلى درجة مسجلة: ${save.quizBest.eval || 0}٪ · درجة النجاح: ${M.evaluation?.passingScore || 70}٪</small>
          </div>
          <button type="button" class="btn btn-primary" data-route="eval">ابدأ التقويم النهائي</button>
        </article>

        <div class="badge-grid">
          ${badges
            .map(
              (b) => `
            <article class="ach-card ${b.unlocked ? "" : "locked"}">
              <div class="ach-icon" aria-hidden="true">${b.icon}</div>
              <h3 style="margin:0 0 4px;font:700 1.2rem var(--display);color:var(--burgundy)">${esc(b.title)}</h3>
              <p style="margin:0;font-size:.88rem;color:var(--muted)">${esc(b.desc)}</p>
              <span class="tag-pill" style="margin-top:8px;display:inline-block">${b.unlocked ? "✓ مفتوح" : "مغلق"}</span>
            </article>`
            )
            .join("")}
        </div>
      </section>
    `;
  }

  function evalView() {
    return `
      <section class="world-panel">
        <div class="page-head">
          <div>
            <h1>${esc(M.evaluation?.title || "التقويم النهائي")}</h1>
            <p>${esc(M.evaluation?.instructions || "اقرأ كل سؤال جيداً، ثم اختر الإجابة الصحيحة.")}</p>
          </div>
          <button type="button" class="btn btn-soft" data-route="treasures">العودة للإنجازات</button>
        </div>
        ${quizInnerHTML("eval")}
      </section>
    `;
  }

  /* ====== ملفي (الملف الشخصي وتخصيص الأفاتار) ====== */
  function profileView() {
    const lvl = getLevelInfo(save.xp);
    return `
      <section class="world-panel">
        <div class="page-head">
          <div>
            <h1>ملفي الشخصي</h1>
            <p>خصّص اسمك وشخصيتك ولون ردائك لتظهر معك في أرجاء الجزيرة.</p>
          </div>
          <button type="button" class="btn btn-soft" data-route="dashboard">العودة للجزيرة</button>
        </div>

        <div class="profile-grid">
          <div class="avatar-stage-card">
            ${renderAvatarSVG(save.profile, 150)}
            <strong style="font:700 1.4rem var(--display);color:var(--burgundy)">${esc(save.profile.name)}</strong>
            <div class="hud-stats-row">
              <span class="hud-level-pill">المستوى ${lvl.level}</span>
              <span class="hud-xp-pill">⭐ ${save.xp} XP</span>
            </div>
            <div style="width:100%">
              <div class="mini-bar"><span style="width:${lvl.pct}%"></span></div>
              <small style="display:block;text-align:center;color:var(--muted);margin-top:4px">${lvl.inLevel} / ${lvl.next} نحو المستوى التالي</small>
            </div>
          </div>

          <div class="parchment-card">
            <div class="form-field">
              <label for="profile-name-input">الاسم المستعار:</label>
              <input id="profile-name-input" type="text" maxlength="28" class="text-input" value="${esc(save.profile.name)}" data-profile-name>
            </div>

            <div class="form-field">
              <label>اختر الشخصية:</label>
              <div class="actions" style="margin-top:6px">
                <button type="button" class="btn ${save.profile.gender === "female" ? "btn-primary" : "btn-soft"}" data-profile-gender="female">طالبة (مسلمة بحجاب)</button>
                <button type="button" class="btn ${save.profile.gender === "male" ? "btn-primary" : "btn-soft"}" data-profile-gender="male">طالب (مسلم بكوفية)</button>
              </div>
            </div>

            <div class="form-field">
              <label>لون الرداء والحجاب / الكوفية:</label>
              <div class="swatch-row">
                ${COLOR_SWATCHES.map(
                  (sw) => `<button type="button" class="swatch-btn ${save.profile.color === sw.hex ? "active" : ""}" style="background:${sw.hex}" data-profile-color="${sw.hex}" aria-label="${sw.label}" title="${sw.label}"></button>`
                ).join("")}
              </div>
            </div>

            <div class="actions">
              <button type="button" class="btn btn-primary" data-profile-save>حفظ التخصيص</button>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  /* ====== النوافذ المنبثقة (الإعدادات / المهام) ====== */
  function renderModal() {
    if (!state.modal) return "";
    if (state.modal === "settings") {
      return `
        <div class="modal-overlay" data-close-modal>
          <div class="modal-card" role="dialog" aria-modal="true" aria-label="الإعدادات">
            <div class="modal-head">
              <h2>⚙️ الإعدادات</h2>
              <button type="button" class="btn btn-soft btn-sm" data-close-modal-btn>إغلاق</button>
            </div>
            <div class="rule-box" style="display:flex;justify-content:space-between;align-items:center;gap:12px">
              <div><strong>المؤثرات الصوتية والنطق</strong><small style="display:block;color:var(--muted)">تشغيل النطق العربي وأصوات الإجابات</small></div>
              <button type="button" class="btn btn-sm ${save.soundOn ? "btn-primary" : "btn-soft"}" data-toggle-sound>${save.soundOn ? "مفعل" : "مكتوم"}</button>
            </div>
            <div class="rule-box" style="display:flex;justify-content:space-between;align-items:center;gap:12px">
              <div><strong>إظهار معاني المفردات المساعِدة</strong><small style="display:block;color:var(--muted)">عرض المعنى الإضافي في بطاقات حديقة الكلمات</small></div>
              <button type="button" class="btn btn-sm ${save.showArti ? "btn-primary" : "btn-soft"}" data-toggle-arti>${save.showArti ? "ظاهر" : "مخفي"}</button>
            </div>
            <div class="actions">
              <button type="button" class="btn btn-soft" data-route="profile">تعديل الملف والشخصية</button>
              <button type="button" class="btn btn-soft" style="color:var(--bad)" data-reset-progress>إعادة ضبط التقدم</button>
            </div>
          </div>
        </div>
      `;
    }
    if (state.modal === "missions") {
      const d = save.dailyActions || {};
      const list = [
        { label: "أكمل درساً في مكتبة الهمزة", done: !!d.lesson, route: "materials" },
        { label: "أجب عن تدريب أو تطبيق من الكتاب", done: !!d.quiz, route: "arena" },
        { label: "العب جولة في ساحة التحدي", done: !!d.game, route: "arena" }
      ];
      return `
        <div class="modal-overlay" data-close-modal>
          <div class="modal-card" role="dialog" aria-modal="true" aria-label="المهام اليومية">
            <div class="modal-head">
              <h2>🔔 مهامك اليومية</h2>
              <button type="button" class="btn btn-soft btn-sm" data-close-modal-btn>إغلاق</button>
            </div>
            ${list
              .map(
                (m) => `<div class="rule-box" style="display:flex;justify-content:space-between;align-items:center;gap:10px">
                  <span>${m.done ? "✅" : "⭕"} ${esc(m.label)}</span>
                  <button type="button" class="btn btn-sm ${m.done ? "btn-soft" : "btn-primary"}" data-route="${m.route}">${m.done ? "تم" : "ابدأ"}</button>
                </div>`
              )
              .join("")}
          </div>
        </div>
      `;
    }
    return "";
  }

  /* ====== التصيير الرئيسي ====== */
  function render() {
    if (state.route === "welcome") {
      root.innerHTML = welcomeView();
      return;
    }
    let content = "";
    if (state.route === "dashboard") content = dashboardView();
    else if (state.route === "materials" || state.route === "vocab" || state.route === "book") {
      if (state.route === "vocab") state.materialsTab = "vocab";
      if (state.route === "book") state.materialsTab = "book";
      content = materialsView();
    } else if (state.route === "unit") content = unitReaderView();
    else if (state.route === "arena" || state.route === "game" || state.route === "quiz") {
      if (state.route === "quiz") state.arenaTab = "quiz";
      content = arenaView();
    } else if (state.route === "treasures") content = treasuresView();
    else if (state.route === "eval") content = evalView();
    else if (state.route === "profile") content = profileView();
    else content = dashboardView();

    root.innerHTML = worldShell(content);
  }

  /* ====== مستمعو الأحداث ====== */
  root.addEventListener("click", (e) => {
    if (e.target.hasAttribute("data-close-modal") || e.target.closest("[data-close-modal-btn]")) {
      state.modal = null;
      render();
      return;
    }

    const modalBtn = e.target.closest("[data-open-modal]");
    if (modalBtn) {
      state.modal = modalBtn.dataset.openModal;
      render();
      return;
    }

    const speakBtn = e.target.closest("[data-speak]");
    if (speakBtn) {
      speakArabic(speakBtn.dataset.speak);
      return;
    }

    if (e.target.closest("[data-toggle-sound]")) {
      save.soundOn = !save.soundOn;
      persist();
      render();
      return;
    }

    if (e.target.closest("[data-toggle-arti]")) {
      save.showArti = !save.showArti;
      persist();
      render();
      return;
    }

    if (e.target.closest("[data-reset-progress]")) {
      if (confirm("هل تريد حقاً إعادة ضبط النقاط والتقدم؟")) {
        save = defaultSave();
        persist();
        state.modal = null;
        showToast("تمت إعادة ضبط التقدم بنجاح.");
        render();
      }
      return;
    }

    const routeBtn = e.target.closest("[data-route]");
    if (routeBtn) {
      state.modal = null;
      const extra = {};
      if (routeBtn.dataset.matTab) extra.materialsTab = routeBtn.dataset.matTab;
      if (routeBtn.dataset.arenaTab) extra.arenaTab = routeBtn.dataset.arenaTab;
      go(routeBtn.dataset.route, extra);
      return;
    }

    const matTab = e.target.closest("[data-mat-tab]");
    if (matTab) {
      state.materialsTab = matTab.dataset.matTab;
      render();
      return;
    }

    const bookTab = e.target.closest("[data-book-tab]");
    if (bookTab) {
      state.bookTab = bookTab.dataset.bookTab;
      render();
      return;
    }

    const unitBtn = e.target.closest("[data-open-unit]");
    if (unitBtn) {
      go("unit", { unitId: unitBtn.dataset.openUnit });
      return;
    }

    const compUnit = e.target.closest("[data-complete-unit]");
    if (compUnit) {
      const uid = compUnit.dataset.completeUnit;
      if (!save.completedUnits.includes(uid)) {
        save.completedUnits.push(uid);
        addXP(25, "lesson");
        playSfx("win");
        showToast("أحسنت! أتممت الوحدة وحصلت على +25 XP");
      } else {
        showToast("هذه الوحدة مكتملة بالفعل ✓");
      }
      render();
      return;
    }

    const pracUnit = e.target.closest("[data-practice-unit]");
    if (pracUnit) {
      state.quizUnitFilter = pracUnit.dataset.practiceUnit;
      state.arenaTab = "quiz";
      makeQuiz("quiz", state.quizUnitFilter);
      go("arena");
      return;
    }

    const vocabGroup = e.target.closest("[data-vocab-group]");
    if (vocabGroup) {
      state.vocabGroup = vocabGroup.dataset.vocabGroup;
      render();
      return;
    }

    const arenaTab = e.target.closest("[data-arena-tab]");
    if (arenaTab) {
      clearActiveTimer();
      state.arenaTab = arenaTab.dataset.arenaTab;
      render();
      return;
    }

    const quizUnitBtn = e.target.closest("[data-quiz-unit]");
    if (quizUnitBtn) {
      state.quizUnitFilter = quizUnitBtn.dataset.quizUnit;
      makeQuiz("quiz", state.quizUnitFilter);
      render();
      return;
    }

    const choiceBtn = e.target.closest("[data-choice]");
    if (choiceBtn && state.quiz && !state.quiz.done && state.quiz.selected === null) {
      const i = Number(choiceBtn.dataset.choice);
      const q = state.quiz.qs[state.quiz.index];
      state.quiz.selected = i;
      if (i === q.answer) {
        state.quiz.score++;
        playSfx("good");
      } else {
        playSfx("bad");
      }
      render();
      return;
    }

    if (e.target.closest("[data-next-question]") && state.quiz) {
      if (state.quiz.index < state.quiz.qs.length - 1) {
        state.quiz.index++;
        state.quiz.selected = null;
        render();
      } else {
        finishQuiz();
      }
      return;
    }

    const restartQuizBtn = e.target.closest("[data-restart-quiz]");
    if (restartQuizBtn) {
      const rt = restartQuizBtn.dataset.restartQuiz;
      makeQuiz(rt, rt === "quiz" ? state.quizUnitFilter : "all");
      render();
      return;
    }

    /* ألعاب */
    const gamePick = e.target.closest("[data-game-pick]");
    if (gamePick && state.game && !state.game.done && !state.game.feedback) {
      const g = state.game;
      const item = g.items[g.index];
      const val = gamePick.dataset.gamePick;
      let ok = false;
      let msg = "";
      if (g.key === "sortBasket") {
        ok = val === item.basket;
        msg = (ok ? "صحيح، أحسنت! " : `الصواب: همزة ${item.basket === "wasl" ? "الوصل" : "القطع"}. `) + (item.reason || "");
      } else if (g.key === "matchProperties") {
        ok = val === item.belongsTo;
        msg = ok ? "إجابة صحيحة!" : `الصواب: هذه الخاصية لـ ${item.belongsTo === "hamza" ? "الهمزة" : "الألف"}.`;
      } else if (g.key === "spotError") {
        const idx = Number(val);
        g.picked = idx;
        ok = idx === item.answer;
        msg = (ok ? "أحسنت! " : `الصواب: ${item.choices[item.answer]}. `) + (item.reason || "");
      }
      if (ok) {
        g.score += 10;
        g.correct++;
        playSfx("good");
      } else {
        playSfx("bad");
      }
      g.feedback = { ok, msg };
      render();
      return;
    }

    if (e.target.closest("[data-game-next]") && state.game) {
      if (state.game.index < state.game.items.length - 1) {
        state.game.index++;
        state.game.feedback = null;
        state.game.picked = null;
        render();
      } else {
        finishGame();
      }
      return;
    }

    const restartGameBtn = e.target.closest("[data-restart-game]");
    if (restartGameBtn) {
      startGame(restartGameBtn.dataset.restartGame);
      render();
      return;
    }

    /* تطبيقات الكتاب */
    if (e.target.closest("[data-ex1-reveal]")) {
      state.bookState.ex1Revealed = !state.bookState.ex1Revealed;
      if (state.bookState.ex1Revealed) markBookExerciseDone("ex1");
      render();
      return;
    }

    const ex2Pick = e.target.closest("[data-ex2-pick]");
    if (ex2Pick) {
      state.bookState.ex2Answers[ex2Pick.dataset.ex2Pick] = ex2Pick.dataset.val;
      markBookExerciseDone("ex2");
      render();
      return;
    }

    const ex3Pick = e.target.closest("[data-ex3-pick]");
    if (ex3Pick) {
      state.bookState.ex3Answers[ex3Pick.dataset.ex3Pick] = Number(ex3Pick.dataset.idx);
      markBookExerciseDone("ex3");
      render();
      return;
    }

    const ex4Pick = e.target.closest("[data-ex4-pick]");
    if (ex4Pick) {
      state.bookState.ex4Answers[ex4Pick.dataset.ex4Pick] = ex4Pick.dataset.val;
      markBookExerciseDone("ex4");
      render();
      return;
    }

    const ex5Pick = e.target.closest("[data-ex5-pick]");
    if (ex5Pick) {
      const ok = ex5Pick.dataset.right === "1";
      state.bookState.ex5Answers[ex5Pick.dataset.ex5Pick] = ok;
      playSfx(ok ? "good" : "bad");
      markBookExerciseDone("ex5");
      render();
      return;
    }

    /* تخصيص الملف والشخصية */
    const genderBtn = e.target.closest("[data-profile-gender]");
    if (genderBtn) {
      const g = genderBtn.dataset.profileGender;
      save.profile.gender = g;
      if (save.profile.name === "طالبة مجتهدة" && g === "male") save.profile.name = "طالب مجتهد";
      if (save.profile.name === "طالب مجتهد" && g === "female") save.profile.name = "طالبة مجتهدة";
      persist();
      render();
      return;
    }

    const colorBtn = e.target.closest("[data-profile-color]");
    if (colorBtn) {
      save.profile.color = colorBtn.dataset.profileColor;
      persist();
      render();
      return;
    }

    if (e.target.closest("[data-profile-save]")) {
      const inp = document.querySelector("[data-profile-name]");
      if (inp && inp.value.trim()) save.profile.name = inp.value.trim();
      persist();
      playSfx("good");
      showToast("تم حفظ بياناتك وتخصيص الشخصية بنجاح ✓");
      render();
    }
  });

  root.addEventListener("input", (e) => {
    if (e.target.matches("[data-vocab-search]")) {
      const pos = e.target.selectionStart;
      state.vocabQuery = e.target.value;
      render();
      const el = document.querySelector("[data-vocab-search]");
      if (el) {
        el.focus();
        try {
          el.setSelectionRange(pos, pos);
        } catch (_) {}
      }
    } else if (e.target.matches("[data-ex1-input]")) {
      state.bookState.ex1Draft = e.target.value;
    } else if (e.target.matches("[data-profile-name]")) {
      const v = e.target.value.trim();
      if (v) {
        save.profile.name = v;
        persist();
      }
    }
  });

  root.addEventListener("change", (e) => {
    if (e.target.matches("[data-vocab-filter]")) {
      state.vocabHamzahFilter = e.target.value;
      render();
    }
  });

  /* تسجيل Service Worker عند التشغيل عبر HTTP/HTTPS فقط */
  if ("serviceWorker" in navigator && window.location.protocol.startsWith("http")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  render();
})();
