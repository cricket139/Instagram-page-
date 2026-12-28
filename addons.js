/* ==========================================================================
   Civil Services 60-Day Mission — Append-Only Add-ons File (addons.js)
   --------------------------------------------------------------------------
   Jab bhi aapko kuch NAYA add karna ho (naya Thumbnail Theme, nayi Script,
   naya Story Card, custom CSS, ya naya Scene), to index.html ya app.js ko
   bilkul mat chhediye — bas is file ke NEECHE paste (append) kar dijiye!
   ========================================================================== */

if (window.MissionAPI) {
  // 1) Bonus Thumbnail Theme: Kesariya Josh (THUMB → THEME mein automatic aayega!)
  MissionAPI.addThumbTheme('saffron', 'Kesariya Josh', '#ea580c', {
    '--th-bg-1': '#ea580c',
    '--th-bg-2': '#7c2d12',
    '--th-bg-3': '#1c0a04',
    '--th-ray': 'rgba(254, 240, 138, 0.16)',
    '--th-border': '#fde047',
    '--th-left-lbl': '#15803d',
    '--th-right-lbl': '#1e3a8a',
    '--th-num': '#fef08a',
    '--th-g1': '#fffbeb',
    '--th-g2': '#facc15',
    '--th-g3': '#f97316'
  });

  // 2) Bonus Script Template: Exam Josh + Honest Appeal
  MissionAPI.addScriptTemplate('exam-josh', '⚡ Exam Josh + Sapna', function (lang, ctx) {
    const { total, baki, state, fmtINR } = ctx;
    if (lang === 'hinglish') {
      return {
        script: `Day ${state.day}! Log kehte hain bade shehar jaaye bina Civil Services nikalna mushkil hai. Main sabit karna chahta hoon ki mehnat aur sahi online resources se sab possible hai! Ab tak ₹${fmtINR(total)} ka saath mil chuka hai, target ₹${fmtINR(state.target)} mein ₹${fmtINR(baki)} baki hain. Har ₹10 mujhe meri manzil ke kareeb le jata hai. Scanner Highlights mein hai — jai hind!`,
        story: [
          'Bade shehar jaaye bina bhi sapna poora ho sakta hai…',
          'Bas sahi guidance, kitabein aur aap sabka saath chahiye.',
          `Target ₹${fmtINR(state.target)} • Ab tak ₹${fmtINR(total)} mile.`,
          'Mehnat meri hogi, dua aur saath aapka ❤️'
        ]
      };
    }
    return {
      script: `डे ${state.day}! लोग कहते हैं बड़े शहर जाए बिना सिविल सर्विस निकालना मुश्किल है। पर मैं साबित करना चाहता हूँ कि मेहनत और सही ऑनलाइन तैयारी से सब मुमकिन है। अब तक ${fmtINR(total)} रुपये का साथ मिल चुका है और ${fmtINR(baki)} रुपये बाकी हैं। आपका दस रुपये का साथ भी मुझे मंज़िल के करीब ले जाता है। स्कैनर हाइलाइट्स में है। दिल से शुक्रिया!`,
      story: [
        'बड़े शहर जाए बिना भी सपना पूरा हो सकता है…',
        'बस सही गाइडेंस, किताबें और आप सबका साथ चाहिए।',
        `टारगेट ₹${fmtINR(state.target)} • अब तक ₹${fmtINR(total)} मिले।`,
        'मेहनत मेरी होगी, दुआ और साथ आपका ❤️'
      ]
    };
  });

  // 3) Bonus Instagram Story Card: Daily Study Promise
  MissionAPI.addStoryCard('promise', '📚 Promise', function (ctx) {
    const { state, total, baki, fmtINR, esc } = ctx;
    return `
      <div style="font-size:48px;">📚</div>
      <div class="gold-text" style="font-family:'Teko',sans-serif; font-size:46px; line-height:0.92;">AAJ KA VAADA — DAY ${state.day}</div>
      <div style="font-size:15px; line-height:1.5; font-weight:700; color:#f8fafc;">
        "${esc((state.storyLines && state.storyLines[0]) || 'Roz imandari se padhai aur har ₹10 ka poora hisaab!')}"
      </div>
      <div style="width:100%; height:1px; background:rgba(255,209,82,0.35);"></div>
      <div style="font-size:12.5px; color:#a7f3d0; font-weight:700;">
        Raised: ₹${fmtINR(total)} • Baki: ₹${fmtINR(baki)}
      </div>
      <div style="font-size:11.5px; color:#cbd5e1;">Har support ka screenshot Highlights mein saved hai ✅</div>
    `;
  });
}

/* --------------------------------------------------------------------------
   NECHE APNE NAYE ADD-ONS PASTE KAREIN (APPEND ONLY)
   Examples:
   1) Custom CSS:
      MissionAPI.addCSS('#stage { border: 2px solid gold; }');

   2) Extra Button on Home Dock:
      MissionAPI.addDockButton('mybtn', '⭐ TIP', 'btn-admin', () => {
        MissionAPI.toast('Mera naya feature chal gaya!', 'ok');
      });

   3) Extra Scene in Reel:
      MissionAPI.addScene('thanks', {
        label: 'Thank You',
        mascotMood: 'cheer',
        caption: ({ state }) => `Dil se shukriya — Day ${state.day}!`,
        render: ({ total, fmtINR }) =>
          `<div class="glass-card anim-item d1" style="text-align:center; padding:30px;">
             <div style="font-size:48px;">🙏</div>
             <div class="gold-text" style="font-family:'Teko',sans-serif; font-size:52px;">DIL SE SHUKRIYA</div>
             <div>Ab tak ₹${fmtINR(total)} ikattha hue!</div>
           </div>`
      });
   -------------------------------------------------------------------------- */
