/* ==========================================================================
   Civil Services 60-Day Mission — Editable Settings (config.js)
   Bas is file ko edit karke apna default Title, Handle, UPI, Goals aur
   Extra Plugin files set karein — index.html ko chhoone ki zaroorat nahi!
   ========================================================================== */

window.MISSION_CONFIG = {
  // Naya version save karne par key change kar sakte hain
  storageKey: 'cs60_mission_studio_v3',

  // Alag se banayi hui nayi .js ya .css files yahan likhein (auto-load hongi!)
  // Example: extraScripts: ['my-diwali-theme.js', 'study-counter.js'],
  extraScripts: [],
  extraStyles: [],

  // Fresh Day 1 Defaults (consistent Day 1 = ₹0, koi fake data mixed nahi)
  defaults: {
    title: 'CIVIL SERVICES MISSION',
    shortChip: 'MISSION 60',      // Top-right badge mein poora fit aayega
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
    scriptLang: 'devanagari',     // 'devanagari' (best for TTS) | 'hinglish' (best for ElevenLabs)
    scriptText: 'डे वन! दोस्तों मैं एक मिडिल क्लास स्टूडेंट हूँ और सिविल सर्विस की तैयारी कर रहा हूँ। घर के हालात इतने अच्छे नहीं कि बड़े शहर जाकर ऑफ़लाइन कोचिंग कर सकूँ, इसलिए ऑनलाइन पढ़ना चाहता हूँ। पर एक अच्छे फ़ोन, ऑनलाइन कोर्स और लाइब्रेरी के लिए मुझे पचास हज़ार रुपये चाहिए। मुझे पता है एक दिन में नहीं होगा, पर साठ दिन में आप सबके साथ से ज़रूर हो सकता है। अगर आप मेरा साथ देना चाहते हैं तो दस या बीस रुपये भेजकर मदद कर सकते हैं। स्कैनर मेरे इंस्टाग्राम हाइलाइट्स में है। दिल से शुक्रिया!',
    useScriptCaptions: true,
    enabledScenes: [true, true, true, true, true, true],
    voMode: 'tts',                // 'tts' | 'mp3' | 'off'
    ttsVoiceName: '',
    ttsRate: 0.94,
    ttsPitch: 0.92,
    bgmMode: 'pad',               // 'pad' | 'mp3' | 'off'
    bgmVol: 15,
    sfxMode: 'subtle',            // 'off' | 'subtle' (voice ke waqt ducking!) | 'full'
    autoFullscreen: false,
    sceneSecs: 6,
    historyStack: [],

    // Thumbnail Editor defaults (THUMB → EDIT se live badal sakte hain)
    thumb: {
      theme: 'royal',
      crown: '👑',
      dayOverride: '',            // Khaali = auto "DAY X"
      subTag: 'CIVIL SERVICES • 60 DAYS',
      mileLabel: 'MILE',
      mileOverride: '',           // Khaali = auto aaj ke ₹
      bakiLabel: 'BAKI',
      bakiOverride: '',           // Khaali = auto baki ₹
      bottomIcon: '🏆',
      badgeOverride: '',          // Khaali = auto "DAY 1" / "TOP X"
      mascotMood: 'cheer',        // 'cheer' | 'shocked' | 'happy'
      mascotScale: 100
    }
  },

  // Preview ke liye ek-tap sample data (Admin → Daily Data → Load Demo)
  sampleDemoData: {
    day: 13,
    extraSmall: 125,
    prevTop1: 'Rohan Singh',
    newTop1Alert: true,
    todayList: [
      { name: 'Aman Verma', amount: 500 },
      { name: 'Priya Sharma', amount: 200 },
      { name: 'Deepak Yadav', amount: 100 },
      { name: 'Anjali Tiwari', amount: 50 }
    ],
    supporters: [
      { name: 'Aman Verma', amount: 1200 },
      { name: 'Rohan Singh', amount: 1000 },
      { name: 'Priya Sharma', amount: 750 },
      { name: 'Vikash Kumar', amount: 500 },
      { name: 'Deepak Yadav', amount: 300 },
      { name: 'Anjali Tiwari', amount: 200 }
    ]
  }
};
