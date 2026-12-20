/**
 * School-Connect editorial landing page (v7) interactive layer
 * + 5-stage scroll-reactive archival Canvas backdrop.
 *
 * Externalized from inline scripts to comply with production CSP
 * (script-src 'self'; script-src-attr 'none').
 */
(function () {
  'use strict';

// 1. Theme toggle
    const root = document.documentElement;
    const themeToggle = document.getElementById('theme-toggle');
    const themeIcon = document.getElementById('theme-icon');
    function updateThemeIcon() {
      themeIcon.textContent = root.classList.contains('dark') ? '☀' : '☾';
    }
    themeToggle.addEventListener('click', () => {
      root.classList.toggle('dark');
      updateThemeIcon();
      renderHeatmap();
      renderMistakeQueue();
    });
    updateThemeIcon();

    // 2. Mobile drawer
    const menuToggle = document.getElementById('menu-toggle');
    const mobileDrawer = document.getElementById('mobile-drawer');
    menuToggle.addEventListener('click', () => mobileDrawer.classList.toggle('hidden'));
    document.querySelectorAll('.drawer-link').forEach((a) => a.addEventListener('click', () => mobileDrawer.classList.add('hidden')));

    // 3. Wrap Manifesto text in individual spans for word-by-word scroll illumination
    const manifestoEl = document.getElementById('manifesto-text');
    const rawWords = manifestoEl.textContent.trim().split(/\s+/);
    manifestoEl.innerHTML = rawWords.map((w) => `<span class="lit-word">${w} </span>`).join('');
    const litWords = Array.from(manifestoEl.querySelectorAll('.lit-word'));

    // 4. Scroll-driven motion engine (rAF throttled)
    const scrollBar = document.getElementById('scroll-bar');
    const floatingRail = document.getElementById('floating-rail');
    const railLinks = Array.from(document.querySelectorAll('.rail-link'));
    const railSections = railLinks.map((l) => document.getElementById(l.dataset.sec)).filter(Boolean);
    const heroFrame = document.getElementById('hero-frame');
    const heroPhoto = document.getElementById('hero-photo');
    const floatLeft = document.getElementById('float-left');
    const floatRight = document.getElementById('float-right');
    const ribbonA = document.getElementById('ribbon-a');
    const ribbonB = document.getElementById('ribbon-b');
    const stackCards = Array.from(document.querySelectorAll('.stack-card'));
    const footerWordmark = document.getElementById('footer-wordmark');
    const footerEl = footerWordmark.closest('footer');

    let ticking = false;
    function applyScrollMotion() {
      ticking = false;
      const y = window.scrollY;
      const vh = window.innerHeight;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
      scrollBar.style.transform = `scaleX(${Math.min(1, Math.max(0, y / maxScroll))})`;

      // Show floating quick rail once past hero fold
      if (floatingRail) {
        const showRail = y > 520 && (maxScroll - y) > 120;
        floatingRail.classList.toggle('is-shown', showRail);
        let activeId = railSections[0]?.id || '';
        const anchorY = vh * 0.38;
        railSections.forEach((sec) => {
          if (sec.getBoundingClientRect().top <= anchorY) activeId = sec.id;
        });
        railLinks.forEach((l) => l.classList.toggle('is-active', l.dataset.sec === activeId));
      }

      // Hero frame scroll zoom
      if (heroFrame) {
        const heroProg = Math.min(1, Math.max(0, y / Math.max(300, vh * 0.6)));
        heroFrame.style.transform = `scale(${(0.94 + heroProg * 0.06).toFixed(4)})`;
        heroPhoto.style.transform = `scale(${(1.06 - heroProg * 0.06).toFixed(4)}) translateY(${(heroProg * 14).toFixed(1)}px)`;
        if (window.innerWidth >= 768) {
          floatLeft.style.transform = `translateY(${(-heroProg * 18).toFixed(1)}px)`;
          floatRight.style.transform = `translateY(${(-heroProg * 30).toFixed(1)}px)`;
        } else {
          floatLeft.style.transform = '';
          floatRight.style.transform = '';
        }
      }

      // Counter-scrolling tilted ribbons
      ribbonA.style.transform = `translate3d(${(-((y * 0.22) % 360)).toFixed(1)}px, 0, 0)`;
      ribbonB.style.transform = `translate3d(${(((y * 0.18) % 360) - 360).toFixed(1)}px, 0, 0)`;

      // Manifesto word-by-word illumination
      const mRect = manifestoEl.getBoundingClientRect();
      const mStart = vh * 0.88;
      const mEnd = vh * 0.24;
      const mProg = Math.min(1, Math.max(0, (mStart - mRect.top) / Math.max(1, (mStart - mEnd) + mRect.height * 0.55)));
      const litCount = Math.round(mProg * litWords.length);
      for (let i = 0; i < litWords.length; i++) {
        litWords[i].classList.toggle('is-lit', i < litCount);
      }

      // Stacking sticky folder card squeeze
      for (let i = 0; i < stackCards.length - 1; i++) {
        const current = stackCards[i];
        const next = stackCards[i + 1];
        const dist = next.getBoundingClientRect().top - current.getBoundingClientRect().top;
        const range = Math.max(260, vh * 0.55);
        const squeeze = 1 - Math.min(1, Math.max(0, dist / range));
        current.style.transform = `scale(${(1 - squeeze * 0.055).toFixed(4)})`;
        current.style.filter = squeeze > 0.02 ? `brightness(${(1 - squeeze * 0.14).toFixed(3)})` : '';
      }

      // Giant footer wordmark rise
      const fRect = footerEl.getBoundingClientRect();
      const fProg = Math.min(1, Math.max(0, (vh - fRect.top) / Math.max(220, fRect.height)));
      footerWordmark.style.transform = `translateY(${((1 - fProg) * 42).toFixed(1)}%)`;
    }

    window.addEventListener('scroll', () => {
      if (!ticking) { ticking = true; requestAnimationFrame(applyScrollMotion); }
    }, { passive: true });
    window.addEventListener('resize', applyScrollMotion, { passive: true });
    applyScrollMotion();

    // 5. Reveal + metric roll-up counters
    function animateCount(el) {
      const target = Number(el.dataset.count);
      const pad = Number(el.dataset.pad || 0);
      const start = performance.now();
      function step(now) {
        const t = Math.min(1, (now - start) / 880);
        const val = Math.round((1 - Math.pow(1 - t, 3)) * target);
        el.textContent = pad > 0 ? String(val).padStart(pad, '0') : String(val);
        if (t < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }
    const revealObs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          entry.target.querySelectorAll('[data-count]').forEach((c) => {
            if (!c.dataset.done) { c.dataset.done = '1'; animateCount(c); }
          });
          revealObs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    document.querySelectorAll('.reveal').forEach((el) => revealObs.observe(el));

    // 5B. Reuse hero photo src in student stacking folder card (keeps single embedded asset)
    (function syncSharedPhotos() {
      const heroImg = document.getElementById('hero-photo');
      const stuCopy = document.getElementById('img-student-copy');
      if (heroImg && stuCopy && heroImg.getAttribute('src')) {
        stuCopy.setAttribute('src', heroImg.getAttribute('src'));
      }
    })();

    // 5C. Interactive AI Studio — Connect AI Assistant Simulator (Role-Aware + Real Quick Prompts + Gated Actions)
    const AI_CHAT_DATA = {
      student: {
        badge: 'Student · JEE Main',
        prompts: [
          {
            label: '🗓️ Study plan',
            user: 'Make a focused 7-day study plan for JEE Main prioritising my weak areas.',
            reply: 'Day 1–2: Ray Optics sign convention + 18 PYQs (your accuracy is below 60%). Day 3–4: Chemical Kinetics half-life drills + 15-min Mistake Notebook loop. Day 5: Rotational inertia rapid drill. Day 6: One timed CBT mock (+4/−1). Day 7: Re-attempt only missed items.',
            actions: [
              { code: 'VIEW_REVISION', label: 'Open Revise Hub →', dest: 'Opens Student → Revise Hub (Mistake Notebook & 7-day Weak Topic Pack).' },
              { code: 'OPEN_GOALS', label: 'Save to Daily Goals →', dest: 'Opens Student → Daily Goals & Targets.' },
              { code: 'OPEN_SYLLABUS', label: 'Syllabus Tracker →', dest: 'Opens Student → Syllabus Tracker scoped to JEE Main.' },
            ],
          },
          {
            label: '📝 Quiz me',
            user: 'Give me a 5-question JEE Main practice quiz on a high-weightage topic with answers at the end.',
            reply: 'Topic: Current Electricity (KVL/KCL). Q1: Two cells (2V, 1Ω) and (4V, 2Ω) are joined in parallel — find equivalent EMF. Q2: A copper wire is stretched to 2× length; what happens to resistance? (Sample preview — full 5-question interactive quiz opens with step-by-step explanations.)',
            actions: [
              { code: 'OPEN_PYQS', label: 'Open PYQ Explorer →', dest: 'Opens Student → PYQs & Custom Test Builder (checked via trackViewAllowed).' },
              { code: 'START_AI_DRILL', label: 'Start Timed CBT →', dest: 'Opens Student → Test Series CBT engine.' },
            ],
          },
          {
            label: '⚡ Formula sheet',
            user: 'Give a compact high-yield formula sheet for Ray Optics with the trickiest conditions noted.',
            reply: 'Mirror: 1/f = 1/v + 1/u · Lens maker: 1/f = (μ₂/μ₁ − 1)(1/R₁ − 1/R₂) · Prism min. deviation: μ = sin((A+δₘ)/2) / sin(A/2). Watch out: always apply Cartesian signs to known variables only — never substitute signs for unknowns.',
            actions: [
              { code: 'VIEW_FORMULA_SHEET', label: 'Launch Formula Sheet →', dest: 'Triggers inline AppContext launcher (run: "formula-sheet").' },
              { code: 'OPEN_FLASHCARDS', label: 'Mind Maps & Decks →', dest: 'Opens Student → Mind Map & Flashcards (108 JEE + 167 CBSE 12).' },
            ],
          },
          {
            label: '🔍 Diagnose Mistakes',
            user: 'Diagnose my mistakes from the last mock and show what to fix first.',
            reply: '7 of your 11 incorrect answers came from just two chapters: Ray Optics (4 sign-flip errors) and Chemical Kinetics (3 unit conversions, average pace 98 s/q). Fix those two before taking another full syllabus mock.',
            actions: [
              { code: 'VIEW_REVISION', label: 'Mistake Notebook →', dest: 'Opens Student → Revise Hub filtered to missed attempts.' },
              { code: 'OPEN_TEACHER_CHAT', label: 'Ask Teacher in Chat →', dest: 'Opens Doubt Chat so you can message faculty directly.' },
            ],
          },
        ],
      },
      parent: {
        badge: 'Parent Mirror · Read-Only',
        prompts: [
          {
            label: '📊 Progress overview',
            user: 'Give me a calm overview of my child’s recent test and syllabus progress.',
            reply: 'Two timed mocks submitted this month. Latest accuracy moved from 61% to 68%, and daily study goals were met on 5 of the last 7 days. Two chapters sit below 60% right now (Ray Optics & Kinetics) and are already queued inside your child’s Revise Hub.',
            actions: [
              { code: 'OPEN_PARENT_REPORTS', label: 'AI Progress Guard →', dest: 'Opens Parent → AI Progress Guard Reports (strictly read-only).' },
              { code: 'OPEN_DOUBTS', label: 'Message Teacher →', dest: 'Opens Doubt Chat (OPEN_DOUBTS resolves to doubt-chat for parents, never teacher queue).' },
            ],
            note: 'Guard check: OPEN_PARENT_TIPS is deliberately suppressed in code — no fake tips tab button is ever rendered.',
          },
          {
            label: '💡 How to support',
            user: 'How can I support revision this week without adding exam pressure?',
            reply: 'Ask about one finished chapter goal rather than comparing percentile scores. A predictable 15-minute Mistake Notebook slot right after dinner works far better than extending late-night mock sessions before school.',
            actions: [
              { code: 'OPEN_PARENT_REPORTS', label: 'View Weekly Digest →', dest: 'Opens Parent → AI Progress Guard Reports (cannot modify student attempts).' },
            ],
          },
          {
            label: '🧘 Stress & routine',
            user: 'Suggest a steady sleep and break rhythm during board + entrance prep.',
            reply: 'Keep 7–8 hours of sleep fixed even before Sunday tests, rotate heavy numericals in the morning with light NCERT summary or flashcard review at night, and leave one unstructured hour after every 3-hour CBT mock.',
            actions: [
              { code: 'OPEN_PARENT_REPORTS', label: 'Check Recent Scorecards →', dest: 'Opens Parent → AI Progress Guard & CBT overview.' },
            ],
          },
        ],
      },
      teacher: {
        badge: 'Teacher · Faculty Portal',
        prompts: [
          {
            label: '📝 5-question quiz',
            user: 'Create a 5-question Physics MCQ quiz with answer key for Class 12.',
            reply: 'Generated 5 Electromagnetic Induction MCQs (2 Easy NCERT, 2 Medium JEE Main, 1 Hard Lenz-law graph) formatted with answer keys and marking (+4/−1). Ready to paste into CBT Studio or export alongside your batch assignment.',
            actions: [
              { code: 'OPEN_CREATE_TEST', label: 'Open CBT Studio →', dest: 'Opens Teacher → Create Test (Question Picker & PDF Question Import).' },
              { code: 'GENERATE_TEST', label: 'Open AI Study Tools →', dest: 'Opens Teacher → AI Study Tools with exam-questions mode.' },
            ],
          },
          {
            label: '📋 Remedial DPP',
            user: 'Draft a 20-minute remedial DPP for students scoring below 60% in Kinetics.',
            reply: 'Built a 6-problem ladder: 2 order-vs-molecularity checks, 2 first-order t₁/₂ numericals (with log 2 = 0.3010), 1 Arrhenius slope graph, and 1 common unit-trap warning — targeted straight at your Mastery Matrix gap group.',
            actions: [
              { code: 'OPEN_BATCH_ANALYTICS', label: 'Open Batches →', dest: 'Opens Teacher → Batches & performance overview.' },
              { code: 'OPEN_DOUBTS', label: 'Faculty Doubt Queue →', dest: 'Opens Teacher → Curated Doubt Queue (role-routed exclusively for faculty).' },
            ],
          },
          {
            label: '🎓 Lesson plan',
            user: 'Outline a 45-minute lecture plan for Kirchhoff’s Laws with a live trap check.',
            reply: '0–10 min: Charge & energy conservation intuition. 10–25 min: Two-loop sign-convention walkthrough. 25–35 min: Common battery-polarity trap poll. 35–45 min: 2 solved PYQs + homework bookmark.',
            actions: [
              { code: 'OPEN_BATCH_ANALYTICS', label: 'Batch Syllabus View →', dest: 'Opens Teacher → Batches workspace.' },
            ],
          },
        ],
      },
      institution: {
        badge: 'Institute · 12-Tab ERP',
        prompts: [
          {
            label: '🏫 Campus summary',
            user: 'Summarise active batches, pending join requests, and mock completion checks.',
            reply: 'Checklist ready across your 12-tab console: review pending SC-STU join requests against seat caps, inspect batches missing weekly CBT submissions, and verify fee ledger reminders before month-end export.',
            actions: [
              { code: 'OPEN_ADMIN_STUDENTS', label: 'Student Enrolment →', dest: 'Opens Institute → Students (SC-STU enrolment & roster CSV).' },
              { code: 'OPEN_ADMIN_TESTS', label: 'Campus Tests →', dest: 'Opens Institute → Tests scheduler.' },
            ],
          },
          {
            label: '📅 Schedule mock',
            user: 'Plan a staggered Sunday CBT mock window for Class 11, 12, and Dropper batches.',
            reply: 'Morning slot (09:00–12:00): Dropper & Class 12 JEE/NEET papers. Afternoon slot (14:00–17:00): Class 11 cumulative test. Auto-feeds real submitted scores directly into Teacher Gradebooks (CSV-ready) and Parent Mirrors.',
            actions: [
              { code: 'OPEN_ADMIN_TESTS', label: 'Schedule in Tests →', dest: 'Opens Institute → Tests workspace.' },
            ],
          },
          {
            label: '👩‍🏫 Faculty load',
            user: 'How should we balance weekly doubt-queue & test-creation load across faculty?',
            reply: 'Pair one senior faculty lead for PDF Question Import review with rotating weekday coverage on the Doubt Queue so response latency stays predictable without overlapping live timetable lectures.',
            actions: [
              { code: 'OPEN_ADMIN_FACULTY', label: 'Faculty Directory →', dest: 'Opens Institute → Faculty management tab.' },
            ],
          },
        ],
      },
    };

    let aiRole = 'student';
    let aiPromptIdx = 0;
    let aiKeyMode = 'platform';
    const aiKeyToggle = document.getElementById('ai-key-toggle');
    const aiKeyNote = document.getElementById('ai-key-note');
    const aiPromptRow = document.getElementById('ai-prompt-row');
    const aiChatPane = document.getElementById('ai-chat-pane');
    const aiActionToast = document.getElementById('ai-action-toast');

    function renderAiKeyBadge() {
      const own = aiKeyMode === 'byok';
      aiKeyToggle.textContent = own ? 'Key: Own key (BYOK) ↻' : 'Key: Platform ↻';
      aiKeyToggle.style.borderColor = own ? '#7fa3ff' : 'rgba(244, 239, 228, 0.2)';
      aiKeyToggle.style.color = own ? '#dbe6ff' : '#f2dc9f';
      aiKeyNote.textContent = own
        ? 'Optional personal Gemini API key (up to 200 req/day). Pool sharing stays OFF by default; a dead key auto-refunds back to Platform.'
        : 'Platform server answers by default — low-end phones get the exact same model as laptops.';
    }
    aiKeyToggle.addEventListener('click', () => {
      aiKeyMode = aiKeyMode === 'platform' ? 'byok' : 'platform';
      renderAiKeyBadge();
    });
    renderAiKeyBadge();

    function renderAiChat() {
      const roleData = AI_CHAT_DATA[aiRole];
      if (aiPromptIdx >= roleData.prompts.length) aiPromptIdx = 0;
      const item = roleData.prompts[aiPromptIdx];
      document.querySelectorAll('.ai-role-btn').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.airole === aiRole);
      });
      aiPromptRow.innerHTML = roleData.prompts.map((p, i) => `
        <button type="button" data-pidx="${i}" class="ai-prompt-chip ${i === aiPromptIdx ? 'is-active' : ''} rounded-full px-3 py-1.5 text-[11px] font-semibold">
          ${p.label}
        </button>
      `).join('');
      aiPromptRow.querySelectorAll('.ai-prompt-chip').forEach((b) => {
        b.addEventListener('click', () => {
          aiPromptIdx = Number(b.dataset.pidx);
          aiActionToast.classList.add('hidden');
          renderAiChat();
        });
      });

      aiChatPane.innerHTML = `
        <div class="pop-in space-y-3">
          <div class="flex items-center justify-between font-mono text-[10px] text-[#f4efe4]/50">
            <span>${roleData.badge}</span>
            <span>POST /api/ai/chat</span>
          </div>
          <div class="ml-auto max-w-[88%] rounded-2xl rounded-br-sm px-3.5 py-2.5 text-xs leading-relaxed text-[#16140c] font-medium" style="background-color: #f2dc9f;">
            ${item.user}
          </div>
          <div class="mr-auto max-w-[95%] rounded-2xl rounded-bl-sm border border-[#f4efe4]/12 bg-[#1c1d19] px-3.5 py-3 text-xs leading-relaxed text-[#f4efe4]/88 space-y-2.5">
            <p>${item.reply}</p>
            <div class="pt-2 border-t border-[#f4efe4]/10">
              <div class="font-mono text-[9px] uppercase tracking-wider text-[#f4efe4]/45 mb-1.5">Role-gated suggested actions (tap to inspect route)</div>
              <div class="flex flex-wrap gap-1.5">
                ${item.actions.map((a, idx) => `
                  <button type="button" data-aidx="${idx}" class="ai-action-chip rounded-lg px-2.5 py-1 font-mono text-[10px] font-semibold">
                    ${a.label}
                  </button>
                `).join('')}
              </div>
            </div>
            ${item.note ? `<p class="font-mono text-[10px] text-[#f2dc9f]/80">${item.note}</p>` : ''}
          </div>
        </div>
      `;
      aiChatPane.querySelectorAll('.ai-action-chip').forEach((b) => {
        b.addEventListener('click', () => {
          const act = item.actions[Number(b.dataset.aidx)];
          aiActionToast.textContent = `✓ ${act.code}: ${act.dest}`;
          aiActionToast.classList.remove('hidden');
        });
      });
    }
    document.querySelectorAll('.ai-role-btn').forEach((b) => {
      b.addEventListener('click', () => {
        aiRole = b.dataset.airole;
        aiPromptIdx = 0;
        aiActionToast.classList.add('hidden');
        renderAiChat();
      });
    });
    renderAiChat();

    // 5D. Interactive 10 AI Study Tools (exact STUDY_TOOLS + STUDY_LANGUAGES from src/lib/studyTools.ts)
    const STUDY_TOOLS_PREVIEW = [
      {
        id: 'explain', short: 'Explain', label: 'Explain', kind: 'Rich text',
        hint: 'Concept, examples aur common mistake ke saath',
        topic: 'Kirchhoff’s Voltage Law (KVL)',
        body: {
          hinglish: '<strong>Core idea:</strong> Kisi bhi closed loop me saare potential changes ka sum zero hota hai (∑ΔV = 0) — yeh energy conservation ka sidha rule hai.<br><span class="text-[#ff623d]">Common mistake:</span> Current ki direction me resistor cross karte waqt −IR lena bhool jana.',
          english: '<strong>Core idea:</strong> The algebraic sum of potential differences around any closed loop is zero (∑ΔV = 0), directly reflecting conservation of energy.<br><span class="text-[#ff623d]">Common mistake:</span> Dropping the minus sign (−IR) when tracing across a resistor in the direction of current.',
          hindi: '<strong>मुख्य सिद्धांत:</strong> किसी भी बंद परिपथ (closed loop) में सभी विभवांतरों का बीजगणितीय योग शून्य होता है (∑ΔV = 0) — यह ऊर्जा संरक्षण पर आधारित है।<br><span class="text-[#ff623d]">आम गलती:</span> धारा की दिशा में प्रतिरोध पार करते समय −IR का ऋणात्मक चिह्न भूल जाना।',
        },
      },
      {
        id: 'notes', short: 'Notes', label: 'Note Taker', kind: 'Rich text',
        hint: 'Exam-ready structured notes',
        topic: 'Aldehydes & Ketones — Key Tests',
        body: {
          hinglish: '• <strong>Tollens’ test:</strong> Sirf aldehydes silver mirror dete hain (aromatic + aliphatic dono).<br>• <strong>Fehling’s test:</strong> Aliphatic aldehydes red-brown ppt; benzaldehyde respond nahi karta.<br>• <strong>Iodoform test:</strong> CH₃CO− ya CH₃CH(OH)− group → yellow CHI₃ ppt.',
          english: '• <strong>Tollens’ reagent:</strong> Positive silver mirror for both aliphatic and aromatic aldehydes.<br>• <strong>Fehling’s solution:</strong> Red-brown Cu₂O ppt with aliphatic aldehydes; benzaldehyde gives no reaction.<br>• <strong>Iodoform test:</strong> Yellow CHI₃ ppt confirms a CH₃CO− or CH₃CH(OH)− group.',
          hindi: '• <strong>टोलेन परीक्षण:</strong> एलिफैटिक व एरोमैटिक दोनों एल्डिहाइड रजत दर्पण देते हैं।<br>• <strong>फेलिंग परीक्षण:</strong> केवल एलिफैटिक एल्डिहाइड लाल-भूरा अवक्षेप देते हैं (बेंजाल्डिहाइड नहीं)।<br>• <strong>आयोडोफॉर्म परीक्षण:</strong> CH₃CO− समूह होने पर पीला CHI₃ अवक्षेप बनता है।',
        },
      },
      {
        id: 'summary', short: 'Summary', label: 'Summary', kind: 'Rich text',
        hint: 'Last-minute revision wrap-up',
        topic: 'Photosynthesis — 2-Min Wrap-Up',
        body: {
          hinglish: '<strong>Light reaction (Thylakoid):</strong> Water split hota hai, O₂ nikalti hai, ATP + NADPH bante hain.<br><strong>Calvin cycle (Stroma):</strong> RuBisCO CO₂ fix karta hai aur 1 glucose ke liye 6 turns (18 ATP, 12 NADPH) lagte hain.',
          english: '<strong>Light reactions (Thylakoid):</strong> Photolysis splits water to release O₂ and yields ATP + NADPH.<br><strong>Calvin cycle (Stroma):</strong> RuBisCO fixes CO₂; synthesizing 1 glucose molecule takes 6 turns (18 ATP, 12 NADPH).',
          hindi: '<strong>प्रकाश अभिक्रिया (थायलाकोइड):</strong> जल के विघटन से O₂ मुक्त होती है और ATP + NADPH बनते हैं।<br><strong>कैल्विन चक्र (स्ट्रोमा):</strong> RuBisCO द्वारा CO₂ स्थिरीकरण — 1 ग्लूकोज़ के लिए 6 चक्र (18 ATP, 12 NADPH) लगते हैं।',
        },
      },
      {
        id: 'flashcards', short: 'Flashcards', label: 'Flashcards', kind: 'Flip cards',
        hint: 'Front/back cards — deck me save bhi kar sakte ho',
        topic: 'Periodic Table Trends',
        card: {
          hinglish: { q: 'Electron gain enthalpy: Chlorine (Cl) Fluorine (F) se zyada negative kyun hoti hai?', a: 'F ka 2p orbital bahut chhota aur compact hai, isliye aane wale electron ko strong inter-electronic repulsion milta hai. Cl ke 3p me jagah zyada hai!' },
          english: { q: 'Why is Chlorine’s electron gain enthalpy more negative than Fluorine’s?', a: 'Fluorine’s compact 2p subshell creates strong inter-electronic repulsion for the incoming electron, whereas Chlorine’s larger 3p subshell accommodates it more easily.' },
          hindi: { q: 'क्लोरीन (Cl) की इलेक्ट्रॉन लब्धि एन्थैल्पी फ्लोरीन (F) से अधिक ऋणात्मक क्यों होती है?', a: 'फ्लोरीन का 2p कक्षक अत्यंत छोटा होने से नए इलेक्ट्रॉन को अधिक प्रतिकर्षण झेलना पड़ता है, जबकि Cl के बड़े 3p कक्षक में पर्याप्त स्थान होता है।' },
        },
      },
      {
        id: 'quiz', short: 'Quiz', label: 'Quiz', kind: 'MCQ cards',
        hint: 'MCQs with answers aur explanations',
        topic: 'Rotational Motion — Check',
        quiz: {
          hinglish: { q: 'Solid sphere (mass M, radius R) ka diameter ke about moment of inertia kya hota hai?', opts: ['(1/2)MR²', '(2/5)MR²', '(2/3)MR²'], ans: 1, exp: 'Sahi! Solid sphere = (2/5)MR². Hollow sphere ke saath confuse mat karna — woh (2/3)MR² hota hai.' },
          english: { q: 'What is the moment of inertia of a solid sphere (mass M, radius R) about its diameter?', opts: ['(1/2)MR²', '(2/5)MR²', '(2/3)MR²'], ans: 1, exp: 'Correct! Solid sphere is (2/5)MR². Don’t mix it up with a hollow spherical shell at (2/3)MR².' },
          hindi: { q: 'ठोस गोले (द्रव्यमान M, त्रिज्या R) का व्यास के परितः जड़त्व आघूर्ण क्या होता है?', opts: ['(1/2)MR²', '(2/5)MR²', '(2/3)MR²'], ans: 1, exp: 'सही उत्तर! ठोस गोले के लिए (2/5)MR² होता है, जबकि खोखले गोले के लिए (2/3)MR²।' },
        },
      },
      {
        id: 'solve', short: 'Solve', label: 'Step-by-Step Solve', kind: 'Rich text',
        hint: 'Numerical ya derivation, har step ke saath',
        topic: '2 kg block on 30° incline (μ = 0.2)',
        body: {
          hinglish: '<span class="font-mono text-[#f2dc9f]">Step 1:</span> Along slope = mg sin30° = 2 × 9.8 × 0.5 = 9.8 N.<br><span class="font-mono text-[#f2dc9f]">Step 2:</span> Friction f = μ mg cos30° = 0.2 × 19.6 × 0.866 ≈ 3.39 N.<br><span class="font-mono text-[#f2dc9f]">Step 3:</span> a = (9.8 − 3.39) / 2 ≈ <strong>3.20 m/s²</strong> down the incline.',
          english: '<span class="font-mono text-[#f2dc9f]">Step 1:</span> Downslope component = mg sin30° = 2 × 9.8 × 0.5 = 9.8 N.<br><span class="font-mono text-[#f2dc9f]">Step 2:</span> Kinetic friction f = μ mg cos30° = 0.2 × 19.6 × 0.866 ≈ 3.39 N.<br><span class="font-mono text-[#f2dc9f]">Step 3:</span> a = (9.8 − 3.39) / 2 ≈ <strong>3.20 m/s²</strong> down the plane.',
          hindi: '<span class="font-mono text-[#f2dc9f]">चरण 1:</span> ढलान के अनुदिश बल = mg sin30° = 2 × 9.8 × 0.5 = 9.8 N.<br><span class="font-mono text-[#f2dc9f]">चरण 2:</span> घर्षण बल f = μ mg cos30° = 0.2 × 19.6 × 0.866 ≈ 3.39 N.<br><span class="font-mono text-[#f2dc9f]">चरण 3:</span> त्वरण a = (9.8 − 3.39) / 2 ≈ <strong>3.20 m/s²</strong> नीचे की ओर।',
        },
      },
      {
        id: 'exam-questions', short: 'Exam Qs', label: 'Exam Questions', kind: 'Rich text',
        hint: 'Exam-pattern practice set with answer key',
        topic: 'Thermodynamics — Pattern Set',
        body: {
          hinglish: '<strong>Q1 [Medium]:</strong> Ek ideal monoatomic gas ko adiabatically volume V se V/8 tak compress kiya — T₂/T₁ nikalo.<br><strong>Q2 [Conceptual]:</strong> Isothermal aur adiabatic curves me se kiski slope zyada steep hoti hai?<br><span class="font-mono text-[11px] text-emerald-300">Key: Q1 → 4 (γ = 5/3) · Q2 → Adiabatic (γ times steeper)</span>',
          english: '<strong>Q1 [Medium]:</strong> An ideal monoatomic gas is compressed adiabatically from V to V/8. Find T₂/T₁.<br><strong>Q2 [Conceptual]:</strong> Which P–V curve has the steeper slope at an intersection: isothermal or adiabatic?<br><span class="font-mono text-[11px] text-emerald-300">Key: Q1 → 4 (γ = 5/3) · Q2 → Adiabatic (γ times steeper)</span>',
          hindi: '<strong>प्र.1 [मध्यम]:</strong> एक आदर्श एकपरमाणुक गैस को रुद्धोष्म रूप से V से V/8 तक संपीडित किया गया — T₂/T₁ ज्ञात करें।<br><strong>प्र.2 [वैचारिक]:</strong> समतापीय और रुद्धोष्म वक्र में किसका ढाल अधिक तीव्र होता है?<br><span class="font-mono text-[11px] text-emerald-300">उत्तर: प्र.1 → 4 (γ = 5/3) · प्र.2 → रुद्धोष्म (γ गुना अधिक)</span>',
        },
      },
      {
        id: 'formula-sheet', short: 'Formulas', label: 'Formula Sheet', kind: 'Rich text',
        hint: 'Saare formulae, symbols aur units ek jagah',
        topic: 'Ray Optics — Quick Sheet',
        body: {
          hinglish: '<span class="font-mono">• 1/f = 1/v + 1/u</span> (Mirror · f, u, v in cm/m)<br><span class="font-mono">• P = 100 / f(cm)</span> (Power in Dioptre, D)<br><span class="font-mono">• n₁ sin i = n₂ sin r</span> (Snell’s law · critical angle sin i_c = 1/n)',
          english: '<span class="font-mono">• 1/f = 1/v + 1/u</span> (Mirror equation · f, u, v in m or cm)<br><span class="font-mono">• P = 100 / f(cm)</span> (Optical power in Dioptres, D)<br><span class="font-mono">• n₁ sin i = n₂ sin r</span> (Snell’s law · sin i_c = n₂/n₁ for n₁ &gt; n₂)',
          hindi: '<span class="font-mono">• 1/f = 1/v + 1/u</span> (दर्पण सूत्र · f, u, v मीटर/सेमी में)<br><span class="font-mono">• P = 100 / f(cm)</span> (लेंस की क्षमता, मात्रक: डायोप्टर D)<br><span class="font-mono">• n₁ sin i = n₂ sin r</span> (स्नेल का नियम · क्रांतिक कोण sin i_c = 1/n)',
        },
      },
      {
        id: 'mnemonics', short: 'Mnemonics', label: 'Mnemonics', kind: 'Rich text',
        hint: 'Yaad rakhne ke tricks aur stories',
        topic: 'Reactivity Series of Metals',
        body: {
          hinglish: '<strong>“Kedar Nath Ca Mali Aloo Zara Feeke Pakata Hai”</strong><br>K (Potassium) → Na → Ca → Mg → Al → Zn → Fe → Pb → [H] → Cu → Hg → Ag → Au.',
          english: '<strong>“Please Stop Calling Me A Careless Zebra Instead Try Learning How Copper Saves Gold”</strong><br>K → Na → Ca → Mg → Al → [C] → Zn → Fe → Sn → Pb → [H] → Cu → Ag → Au.',
          hindi: '<strong>“केदार नाथ का माली आलू ज़रा फीके पकाता है”</strong><br>K (पोटैशियम) → Na → Ca → Mg → Al → Zn → Fe → Pb → [H] → Cu → Hg → Ag → Au।',
        },
      },
      {
        id: 'eli5', short: 'ELI5', label: 'Explain Like I’m 5', kind: 'Rich text',
        hint: 'Bilkul simple bhasha mein',
        topic: 'Why does a heavy ship float?',
        body: {
          hinglish: 'Lohe ki keel solid hoti hai, toh woh kam paani hatati hai aur doob jaati hai. Ship andar se khokhla (hawa se bhara) hota hai — woh apne weight jitna paani aasani se side kar deta hai, aur paani usse upar push karke rakhta hai!',
          english: 'A tiny iron nail is packed solid, so it pushes aside very little water and sinks. A huge ship is hollow and filled with air — its wide bowl shape pushes aside enough water to match its weight, so the water pushes right back up.',
          hindi: 'लोहे की कील ठोस होती है, इसलिए वह कम पानी हटाती है और डूब जाती है। लेकिन जहाज अंदर से खोखला और हवा से भरा होता है — वह अपने वजन के बराबर पानी हटा देता है, जिससे पानी उसे ऊपर उठाए रखता है!',
        },
      },
    ];

    let activeToolId = 'explain';
    let activeAiLang = 'hinglish';
    let toolCardFlipped = false;
    let toolCardSaved = false;
    let toolQuizPick = -1;
    let toolTtsMsg = false;
    const aiToolsGrid = document.getElementById('ai-tools-grid');
    const aiToolOutput = document.getElementById('ai-tool-output');

    function renderStudyTools() {
      document.querySelectorAll('.ai-lang-btn').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.ailang === activeAiLang);
      });
      aiToolsGrid.innerHTML = STUDY_TOOLS_PREVIEW.map((t, idx) => `
        <button type="button" data-tid="${t.id}" class="ai-tool-btn ${t.id === activeToolId ? 'is-active' : ''} rounded-xl px-2.5 py-2 text-left">
          <div class="font-mono text-[9px] opacity-60">${String(idx + 1).padStart(2, '0')}</div>
          <div class="text-[11px] font-bold leading-tight truncate">${t.short}</div>
        </button>
      `).join('');
      aiToolsGrid.querySelectorAll('.ai-tool-btn').forEach((b) => {
        b.addEventListener('click', () => {
          activeToolId = b.dataset.tid;
          toolCardFlipped = false;
          toolQuizPick = -1;
          toolTtsMsg = false;
          renderStudyTools();
        });
      });

      const tool = STUDY_TOOLS_PREVIEW.find((t) => t.id === activeToolId) || STUDY_TOOLS_PREVIEW[0];
      const langLabel = activeAiLang === 'hinglish' ? 'Hinglish' : activeAiLang === 'english' ? 'English' : 'हिंदी';
      let bodyHtml = '';

      if (tool.card) {
        const c = tool.card[activeAiLang];
        bodyHtml = `
          <div class="space-y-2.5">
            <button type="button" id="ai-mini-flip" class="w-full text-left rounded-xl border border-[#f2dc9f]/35 bg-[#1b1c18] p-3.5 transition hover:border-[#f2dc9f]">
              <div class="font-mono text-[10px] uppercase tracking-wider text-[#f2dc9f] mb-1">${toolCardFlipped ? 'Back · Answer (tap to flip)' : 'Front · Question (tap to flip)'}</div>
              <div class="text-xs sm:text-[13px] leading-relaxed text-[#f4efe4]">${toolCardFlipped ? c.a : c.q}</div>
            </button>
            <button type="button" id="ai-save-deck" class="rounded-lg border px-2.5 py-1 font-mono text-[10px] font-semibold transition"
                    style="border-color: ${toolCardSaved ? '#34d399' : 'rgba(244,239,228,0.2)'}; color: ${toolCardSaved ? '#6ee7b7' : '#f4efe4'};">
              ${toolCardSaved ? '✓ Saved to Flashcard Deck (demo)' : '+ Save card to deck'}
            </button>
          </div>
        `;
      } else if (tool.quiz) {
        const qz = tool.quiz[activeAiLang];
        bodyHtml = `
          <div class="space-y-2.5">
            <div class="text-xs sm:text-[13px] font-medium leading-relaxed text-[#f4efe4]">${qz.q}</div>
            <div class="grid grid-cols-3 gap-2">
              ${qz.opts.map((opt, idx) => {
                let st = 'border-color: rgba(244,239,228,0.18); background-color: #1b1c18; color: #f4efe4;';
                if (toolQuizPick !== -1) {
                  if (idx === qz.ans) st = 'border-color: #34d399; background-color: rgba(16,185,129,0.2); color: #d1fae5;';
                  else if (idx === toolQuizPick) st = 'border-color: #ff623d; background-color: rgba(255,98,61,0.2); color: #ffe4de;';
                }
                return `<button type="button" data-qopt="${idx}" class="ai-quiz-opt rounded-xl border px-2 py-2 font-mono text-xs font-bold transition" style="${st}">${opt}</button>`;
              }).join('')}
            </div>
            ${toolQuizPick !== -1 ? `<div class="rounded-xl bg-[#1b1c18] border border-[#f4efe4]/12 px-3 py-2 text-[11px] leading-relaxed text-[#f2dc9f]">${qz.exp}</div>` : `<div class="font-mono text-[10px] text-[#f4efe4]/45">Tap an option to check live explanation</div>`}
          </div>
        `;
      } else {
        bodyHtml = `<div class="rounded-xl border border-[#f4efe4]/10 bg-[#1b1c18] p-3.5 text-xs sm:text-[13px] leading-relaxed text-[#f4efe4]/88">${tool.body[activeAiLang]}</div>`;
      }

      aiToolOutput.innerHTML = `
        <div class="pop-in space-y-3">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div class="flex items-center gap-2">
                <span class="font-display text-base font-extrabold text-[#f4efe4]">${tool.label}</span>
                <span class="rounded-full bg-[#f2dc9f]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#f2dc9f]">${tool.kind}</span>
              </div>
              <p class="text-[11px] text-[#f4efe4]/60 mt-0.5">${tool.hint}</p>
            </div>
            <span class="rounded-full border border-[#f4efe4]/15 px-2.5 py-0.5 font-mono text-[10px] text-[#dbe6ff]">${langLabel}</span>
          </div>
          <div class="font-mono text-[10px] text-[#f4efe4]/55">
            Sample prompt: <span class="text-[#f4efe4]/88">${tool.topic}</span>
          </div>
          ${bodyHtml}
        </div>
        <div class="mt-3 pt-2.5 border-t border-[#f4efe4]/10 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#f4efe4]/60">
          <div class="flex items-center gap-2">
            <button type="button" id="ai-res-listen" class="rounded-lg border border-[#f4efe4]/15 px-2 py-1 hover:bg-[#f4efe4]/10 transition">🔊 Listen to result</button>
            <button type="button" id="ai-res-copy" class="rounded-lg border border-[#f4efe4]/15 px-2 py-1 hover:bg-[#f4efe4]/10 transition">Copy</button>
          </div>
          <span>${toolTtsMsg ? 'Read-aloud runs on the generated answer' : 'Auto-saved to study history'}</span>
        </div>
      `;

      const flipBtn = document.getElementById('ai-mini-flip');
      if (flipBtn) flipBtn.addEventListener('click', () => { toolCardFlipped = !toolCardFlipped; renderStudyTools(); });
      const saveBtn = document.getElementById('ai-save-deck');
      if (saveBtn) saveBtn.addEventListener('click', () => { toolCardSaved = !toolCardSaved; renderStudyTools(); });
      aiToolOutput.querySelectorAll('.ai-quiz-opt').forEach((b) => {
        b.addEventListener('click', () => { toolQuizPick = Number(b.dataset.qopt); renderStudyTools(); });
      });
      document.getElementById('ai-res-listen').addEventListener('click', () => {
        toolTtsMsg = !toolTtsMsg;
        renderStudyTools();
      });
      document.getElementById('ai-res-copy').addEventListener('click', (e) => {
        const copyBtn = e.currentTarget;
        copyBtn.textContent = 'Copied ✓';
        setTimeout(() => { if (copyBtn && copyBtn.isConnected) copyBtn.textContent = 'Copy'; }, 1400);
      });
    }

    document.querySelectorAll('.ai-lang-btn').forEach((b) => {
      b.addEventListener('click', () => {
        activeAiLang = b.dataset.ailang;
        renderStudyTools();
      });
    });
    renderStudyTools();

    // 6. "We don't predict your rank." Honesty Proof Board
    let hMode = 'empty';
    const hBtns = document.querySelectorAll('.hmode-btn');
    const hBoard = document.getElementById('honesty-board');
    function renderHonestyBoard() {
      hBtns.forEach((b) => {
        const on = b.dataset.hmode === hMode;
        b.style.backgroundColor = on ? 'var(--ink)' : 'transparent';
        b.style.color = on ? 'var(--paper)' : 'var(--ink-soft)';
      });
      const isEmpty = hMode === 'empty';
      const rows = isEmpty
        ? [
            ['Coverage', '—', 'Share of your exam’s question bank attempted'],
            ['Accuracy (latest)', '—', 'Re-attempting a question updates its verdict'],
            ['Pace / question', '—', 'Rolling 7, 30, and 90-day windows'],
            ['Predicted rank', 'Not shown', 'We refuse to fabricate percentile forecasts'],
          ]
        : [
            ['Coverage', '18%', 'Example after 90 attempted PYQs'],
            ['Accuracy (latest)', '71%', 'Latest answer replaces earlier misses'],
            ['Pace / question', '74 sec', 'Measured on timed CBT submissions'],
            ['Chapters < 60%', '2 flagged', 'Ray optics (44%) · Kinetics (52%)'],
          ];
      hBoard.innerHTML = `
        <div class="pop-in">
          <div class="flex items-center justify-between border-b pb-3.5" style="border-color: var(--rule);">
            <span class="font-mono text-[11px] font-semibold uppercase tracking-wider" style="color: var(--ink-soft);">
              ${isEmpty ? 'Readiness Snapshot · Zero Attempts' : 'Illustrative Preview · Sample Readout'}
            </span>
            <span class="rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold" style="background-color: var(--paper-deep);">
              ${isEmpty ? 'Honest dashes' : '7 / 30 / 90d'}
            </span>
          </div>
          <div class="mt-4 grid grid-cols-2 gap-3">
            ${rows.map(([label, val, note], i) => `
              <div class="rounded-2xl border p-4" style="border-color: var(--rule); background-color: var(--paper);">
                <div class="font-mono text-[10px] font-semibold uppercase tracking-wider" style="color: var(--ink-soft);">${label}</div>
                <div class="font-display mt-1.5 text-2xl sm:text-3xl font-extrabold" style="${i === 3 && !isEmpty ? 'color: var(--vermilion);' : ''}">${val}</div>
                <p class="mt-1 text-[11px] leading-snug" style="color: var(--ink-soft);">${note}</p>
              </div>
            `).join('')}
          </div>
          <div class="mt-4 rounded-xl border px-3.5 py-2.5 text-xs" style="border-color: var(--rule); background-color: var(--paper-deep);">
            <strong>Next action:</strong> ${isEmpty
              ? 'No history yet — start with one short chapter drill so your dashboard reflects real work.'
              : 'Ray optics sits below 60% — open its formula sheet, read short notes, then run a 5-minute drill.'}
          </div>
        </div>
      `;
    }
    hBtns.forEach((b) => b.addEventListener('click', () => { hMode = b.dataset.hmode; renderHonestyBoard(); }));
    renderHonestyBoard();

    // 7. Signature 30-Question Mistake -> Tomorrow's Revision Queue (exact landing.js logic)
    const MQ_START = [2, 4, 7, 13, 18, 19];
    const MQ_CHAPTERS = [
      'Ray optics',
      'Rotational motion',
      'Electric charges and fields',
      'Coordination compounds',
      'Chemical kinetics',
      'Laws of motion',
    ];
    const MQ_MAP = [2,0,5,3,1,4, 0,2,5,1,3,4, 0,5,2,4,1,3, 0,1,5,2,4,3, 2,0,1,5,3,4];
    let mqWrong = new Set(MQ_START);
    const mqGrid = document.getElementById('mq-grid');
    const mqGroups = document.getElementById('mq-groups');
    const mqSummary = document.getElementById('mq-summary');
    const mqNote = document.getElementById('mq-status-note');

    function renderMistakeQueue() {
      mqGrid.innerHTML = MQ_MAP.map((chIdx, i) => {
        const n = i + 1;
        const isWrong = mqWrong.has(n);
        const bg = isWrong ? 'var(--vermilion)' : 'var(--paper)';
        const fg = isWrong ? '#ffffff' : 'var(--ink)';
        const bd = isWrong ? 'var(--vermilion)' : 'var(--rule)';
        return `
          <button type="button" data-qn="${n}" title="Q${n} · ${MQ_CHAPTERS[chIdx]}"
                  aria-pressed="${isWrong}"
                  aria-label="Question ${n}, ${MQ_CHAPTERS[chIdx]}, ${isWrong ? 'marked wrong' : 'correct'}"
                  class="mq-tile aspect-square rounded-xl border font-mono text-xs font-bold flex flex-col items-center justify-center"
                  style="background-color: ${bg}; color: ${fg}; border-color: ${bd};">
            <span>${n}</span>
          </button>
        `;
      }).join('');

      mqGrid.querySelectorAll('.mq-tile').forEach((btn) => {
        btn.addEventListener('click', () => {
          const n = Number(btn.dataset.qn);
          if (mqWrong.has(n)) mqWrong.delete(n); else mqWrong.add(n);
          renderMistakeQueue();
        });
      });

      const counts = {};
      mqWrong.forEach((n) => {
        const c = MQ_MAP[n - 1];
        counts[c] = (counts[c] || 0) + 1;
      });
      const grouped = Object.keys(counts)
        .map((k) => ({ idx: Number(k), name: MQ_CHAPTERS[Number(k)], count: counts[k] }))
        .sort((a, b) => b.count - a.count || a.idx - b.idx);

      const nCh = grouped.length;
      const nW = mqWrong.size;
      mqSummary.textContent = nCh ? `${nCh} ch · ~${nCh * 15} min` : 'Nothing queued';
      mqNote.textContent = nW === 0
        ? 'Not a single mistake marked. Tap any question tile above to watch tomorrow’s revision queue build itself.'
        : `${nW} ${nW === 1 ? 'mistake' : 'mistakes'} flagged — grouped into ${nCh} ${nCh === 1 ? 'chapter' : 'chapters'} (~15 min each) for tomorrow’s revision list.`;

      if (grouped.length === 0) {
        mqGroups.innerHTML = `<div class="rounded-xl border border-dashed p-6 text-center text-xs" style="border-color: var(--rule); color: var(--ink-soft);">All 30 clear — your revision queue is empty.</div>`;
      } else {
        mqGroups.innerHTML = grouped.map((g) => `
          <div class="flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold" style="border-color: var(--rule); background-color: var(--card);">
            <span>${g.name}</span>
            <span class="rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold" style="background-color: rgba(234,67,29,0.12); color: var(--vermilion);">
              ${g.count} missed
            </span>
          </div>
        `).join('');
      }
    }
    document.getElementById('mq-reset').addEventListener('click', () => { mqWrong = new Set(MQ_START); renderMistakeQueue(); });
    document.getElementById('mq-clear').addEventListener('click', () => { mqWrong = new Set(); renderMistakeQueue(); });
    renderMistakeQueue();

    // 8. Live 3-Question CBT Sprint
    const QUESTIONS = [
      {
        subject: 'Physics',
        meta: 'JEE MAIN · KINEMATICS · Q1 OF 3',
        text: 'A stone is thrown vertically upward at 20 m/s (take g = 10 m/s²). What maximum height does it reach?',
        options: ['10 m', '20 m', '40 m', '80 m'],
        answer: 1,
        explain: 'At maximum height v = 0, so H = u² / (2g) = 400 / 20 = 20 m.',
      },
      {
        subject: 'Chemistry',
        meta: 'NEET / JEE · EQUILIBRIUM · Q2 OF 3',
        text: 'What is the pH of a 0.001 M aqueous HCl solution at 298 K (complete dissociation)?',
        options: ['1.0', '2.0', '3.0', '11.0'],
        answer: 2,
        explain: '[H⁺] = 10⁻³ M, therefore pH = −log₁₀(10⁻³) = 3.0.',
      },
      {
        subject: 'Maths',
        meta: 'CBSE / JEE · CALCULUS · Q3 OF 3',
        text: 'What is the value of the definite integral ∫₀² 3x² dx?',
        options: ['4', '6', '8', '12'],
        answer: 2,
        explain: 'Antiderivative of 3x² is x³. Evaluating 2³ − 0³ gives 8.',
      },
    ];
    let activeQ = 0;
    const pickedAnswers = { 0: null, 1: null, 2: null };
    const qTabs = document.querySelectorAll('.q-tab');
    const cbtMeta = document.getElementById('cbt-meta');
    const cbtQuestion = document.getElementById('cbt-question');
    const cbtOptions = document.getElementById('cbt-options');
    const cbtExplain = document.getElementById('cbt-explain');
    const cbtScorePill = document.getElementById('cbt-score-pill');
    const cbtAnsweredCount = document.getElementById('cbt-answered-count');

    function updateScoreSummary() {
      let score = 0, count = 0;
      QUESTIONS.forEach((q, idx) => {
        if (pickedAnswers[idx] !== null) {
          count++;
          score += pickedAnswers[idx] === q.answer ? 4 : -1;
        }
      });
      cbtScorePill.textContent = `Score: ${score > 0 ? '+' + score : score}`;
      cbtAnsweredCount.textContent = `${count} / ${QUESTIONS.length} attempted`;
    }
    function renderQuestion() {
      const q = QUESTIONS[activeQ];
      const chosen = pickedAnswers[activeQ];
      const letters = ['A', 'B', 'C', 'D'];
      qTabs.forEach((btn) => {
        const idx = Number(btn.dataset.q);
        const cur = idx === activeQ;
        const done = pickedAnswers[idx] !== null;
        btn.style.backgroundColor = cur ? 'var(--cobalt)' : 'transparent';
        btn.style.color = cur ? '#ffffff' : 'var(--ink)';
        btn.style.borderColor = cur ? 'var(--cobalt)' : 'var(--rule)';
        btn.textContent = QUESTIONS[idx].subject + (done ? (pickedAnswers[idx] === QUESTIONS[idx].answer ? ' ✓' : ' ✕') : '');
      });
      cbtMeta.textContent = q.meta;
      cbtQuestion.textContent = q.text;
      cbtOptions.innerHTML = q.options.map((opt, idx) => {
        let style = 'border-color: var(--rule); background-color: var(--paper);';
        let badge = '';
        if (chosen !== null) {
          if (idx === q.answer) {
            style = 'border-color: #15803d; background-color: rgba(21,128,61,0.14);';
            badge = '<span class="font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">+4 ✓</span>';
          } else if (idx === chosen) {
            style = 'border-color: #ea431d; background-color: rgba(234,67,29,0.14);';
            badge = '<span class="font-mono text-[11px] font-bold text-[#ea431d]">−1 ✕</span>';
          }
        }
        return `<button type="button" data-idx="${idx}" class="cbt-choice flex items-center justify-between rounded-2xl border px-4 py-3 text-left text-xs sm:text-sm font-medium transition hover:border-[#1b4dff]" style="${style}"><span><strong class="font-mono mr-2 opacity-70">${letters[idx]}.</strong>${opt}</span>${badge}</button>`;
      }).join('');
      cbtOptions.querySelectorAll('.cbt-choice').forEach((btn) => {
        btn.addEventListener('click', () => {
          pickedAnswers[activeQ] = Number(btn.dataset.idx);
          renderQuestion();
          updateScoreSummary();
        });
      });
      if (chosen !== null) {
        const right = chosen === q.answer;
        cbtExplain.classList.remove('hidden');
        cbtExplain.style.borderColor = right ? 'rgba(21,128,61,0.4)' : 'rgba(234,67,29,0.4)';
        cbtExplain.style.backgroundColor = right ? 'rgba(21,128,61,0.09)' : 'rgba(234,67,29,0.09)';
        cbtExplain.innerHTML = `<strong>${right ? 'Correct (+4):' : 'Review (−1):'}</strong> ${q.explain}`;
      } else {
        cbtExplain.classList.add('hidden');
      }
    }
    qTabs.forEach((btn) => btn.addEventListener('click', () => { activeQ = Number(btn.dataset.q); renderQuestion(); }));
    document.getElementById('cbt-reset-btn').addEventListener('click', () => {
      pickedAnswers[0] = pickedAnswers[1] = pickedAnswers[2] = null;
      renderQuestion();
      updateScoreSummary();
    });
    renderQuestion();
    updateScoreSummary();

    // 9. 3D Flip Index Flashcards
    const CARDS = [
      { tag: 'PHYSICS · KINEMATICS', front: 'Velocity–displacement relation for uniform acceleration?', formula: 'v² − u² = 2as', note: 'Time-independent link between initial speed u, final speed v, acceleration a, and displacement s.' },
      { tag: 'PHYSICS · MODERN', front: 'Einstein’s photoelectric kinetic energy equation?', formula: 'Kₘₐₓ = hν − φ₀', note: 'Maximum kinetic energy equals incident photon energy hν minus threshold work function φ₀.' },
      { tag: 'CHEMISTRY · GASES', front: 'Ideal gas equation relating pressure, volume & moles?', formula: 'PV = nRT', note: 'Use R = 8.314 J·mol⁻¹·K⁻¹ in SI units, or 0.0821 L·atm·mol⁻¹·K⁻¹ in litre–atm problems.' },
      { tag: 'MATHS · CALCULUS', front: 'Derivative of a product of two differentiable functions?', formula: '(uv)′ = u′v + uv′', note: 'Differentiate u keeping v fixed, then add u multiplied by the derivative of v.' },
    ];
    let fcIdx = 0;
    const knownSet = new Set();
    const flipCard = document.getElementById('flip-card');
    const fcToggleKnown = document.getElementById('fc-toggle-known');
    function renderFlashcard() {
      const c = CARDS[fcIdx];
      flipCard.classList.remove('is-flipped');
      document.getElementById('fc-tag').textContent = c.tag;
      document.getElementById('fc-index').textContent = `${fcIdx + 1} / ${CARDS.length}`;
      document.getElementById('fc-front').textContent = c.front;
      document.getElementById('fc-formula').textContent = c.formula;
      document.getElementById('fc-note').textContent = c.note;
      document.getElementById('fc-mastered-badge').textContent = `${knownSet.size}/${CARDS.length} known`;
      const known = knownSet.has(fcIdx);
      fcToggleKnown.textContent = known ? 'Known ✓ (undo)' : 'Mark as known ✓';
      fcToggleKnown.style.backgroundColor = known ? '#133c2e' : 'var(--paper)';
      fcToggleKnown.style.color = known ? '#f5efe2' : 'var(--ink)';
    }
    flipCard.addEventListener('click', () => flipCard.classList.toggle('is-flipped'));
    flipCard.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flipCard.classList.toggle('is-flipped'); }
    });
    document.getElementById('fc-prev').addEventListener('click', () => { fcIdx = (fcIdx - 1 + CARDS.length) % CARDS.length; renderFlashcard(); });
    document.getElementById('fc-next').addEventListener('click', () => { fcIdx = (fcIdx + 1) % CARDS.length; renderFlashcard(); });
    fcToggleKnown.addEventListener('click', () => {
      if (knownSet.has(fcIdx)) knownSet.delete(fcIdx); else knownSet.add(fcIdx);
      renderFlashcard();
    });
    renderFlashcard();

    // 10. Interactive 35-Day Heatmap
    const hmLevels = [1,2,0,1,3,2,0, 2,1,2,3,1,0,1, 0,2,3,2,1,2,0, 1,0,1,2,3,2,1, 0,1,2,3,2,2,3];
    const hmGrid = document.getElementById('heatmap-grid');
    function renderHeatmap() {
      const dark = root.classList.contains('dark');
      const colors = dark ? ['#262823', '#1d3a8a', '#2563eb', '#ea431d'] : ['#e7e0d0', '#b7c9ff', '#1b4dff', '#ea431d'];
      hmGrid.innerHTML = hmLevels.map((lvl, i) => `
        <button type="button" data-day="${i}" aria-label="Day ${i + 1}, level ${lvl}"
                class="hm-cell aspect-square w-full rounded-md" style="background-color: ${colors[lvl]};"></button>
      `).join('');
      hmGrid.querySelectorAll('.hm-cell').forEach((btn) => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.day);
          hmLevels[i] = (hmLevels[i] + 1) % 4;
          renderHeatmap();
        });
      });
      document.getElementById('hm-count').textContent = hmLevels.filter((v) => v > 0).length;
      let streak = 0;
      for (let i = hmLevels.length - 1; i >= 0; i--) { if (hmLevels[i] > 0) streak++; else break; }
      document.getElementById('hm-streak').textContent = streak;
    }
    renderHeatmap();

    // 11. Complete Repo Module Matrix (Filterable)
    const MODULES = [
      { cat: 'student', tag: 'Student', name: 'PYQ Explorer', desc: 'Chapter-wise previous year questions filtered by exam & year range.' },
      { cat: 'student', tag: 'Student', name: 'CBT & Custom Tests', desc: 'Timed exam engine with +4/−1 marking and Custom Test Builder.' },
      { cat: 'student', tag: 'Student', name: 'Revise Hub', desc: 'Formula sheets, short notes, Mistake Notebook & 5-min rapid drills.' },
      { cat: 'student', tag: 'Student', name: 'Weak Topic Pack', desc: 'Groups misses into flashcards, notes, 7-day plan & booster test.' },
      { cat: 'student', tag: 'Student', name: 'Mind Map & Flashcards', desc: '108 JEE + 167 CBSE Class 12 mind maps & spaced-repetition decks.' },
      { cat: 'student', tag: 'Student', name: 'Syllabus Tracker', desc: 'Chapter-by-chapter completion scoped to your board or exam.' },
      { cat: 'student', tag: 'Student', name: 'Library & NCERT Hub', desc: '15 cataloged NCERT books, reference shelf & single-page PDF reader.' },
      { cat: 'student', tag: 'Student', name: 'Analytics & Readiness', desc: 'Coverage, latest accuracy, pace & chapters below 60% first.' },
      { cat: 'student', tag: 'Student', name: 'Daily Goals & Timer', desc: 'Goal checklists, built-in Study Timer, bookmarks & test history.' },
      { cat: 'ai', tag: 'AI Chat', name: 'Connect AI Assistant', desc: 'Role-aware chat tutor with photo doubt upload, voice mic, read-aloud & KaTeX math.' },
      { cat: 'ai', tag: 'AI Tools', name: 'Explain, Notes & Summary', desc: 'Concept breakdowns with common mistakes, structured exam notes & rapid wrap-ups.' },
      { cat: 'ai', tag: 'AI Tools', name: 'AI Flashcards & Quiz Gen', desc: 'Generate front/back cards (save straight to deck) and MCQs with explanations.' },
      { cat: 'ai', tag: 'AI Tools', name: 'Step-by-Step & Exam Qs', desc: 'Numerical derivations line by line plus exam-pattern practice sets with keys.' },
      { cat: 'ai', tag: 'AI Tools', name: 'Formula, Mnemonics & ELI5', desc: 'Formula sheets with symbols/units, memory stories & plain-language ELI5 mode.' },
      { cat: 'ai', tag: 'AI Language', name: 'Hinglish · English · हिंदी', desc: 'Native output language toggle across all 10 AI Study Tools with saved history.' },
      { cat: 'ai', tag: 'AI Engine', name: 'AI Syllabus Extractor', desc: 'Extracts chapters tagged with difficulty, weightage %, expected Qs & in/reduced/out status.' },
      { cat: 'ai', tag: 'AI Routing', name: '19 Actions + Opt-In BYOK', desc: 'Role- & track-gated app action chips plus optional personal Gemini API key (up to 200/day).' },
      { cat: 'community', tag: 'Store', name: 'Book Store', desc: 'Browse study books and manage your Purchased Shelf.' },
      { cat: 'community', tag: 'Teacher Store', name: 'Meri Books / Bikri', desc: 'Teacher Seller Panel to publish and manage your own study books.' },
      { cat: 'community', tag: 'Social', name: 'Doubt Chat', desc: 'Direct student–teacher, student–parent & batch messaging.' },
      { cat: 'community', tag: 'Social', name: 'Friends & Study Groups', desc: 'Connect with classmates and revise together in focused groups.' },
      { cat: 'community', tag: 'Social', name: 'Discussion Forum', desc: 'Ask and answer topic questions across the community.' },
      { cat: 'community', tag: 'Discovery', name: 'Explore Institutes', desc: 'Discover listed schools & coaching centres with public profiles.' },
      { cat: 'parent', tag: 'Parent', name: 'Child Live Overview', desc: 'Strictly read-only mirror of progress — never edits attempts.' },
      { cat: 'parent', tag: 'Parent', name: 'AI Progress Guard', desc: 'Digestible reports highlighting weak topics & missed targets.' },
      { cat: 'parent', tag: 'Parent', name: 'CBT Test Scorecards', desc: 'Verified submitted test results & child syllabus progress.' },
      { cat: 'parent', tag: 'Parent', name: 'Link Child Accounts', desc: 'Pair securely using your child’s unique SC-STU ID.' },
      { cat: 'teacher', tag: 'Teacher', name: 'Batches & Attendance', desc: 'Manage batch rosters, daily roll call & lesson plans.' },
      { cat: 'teacher', tag: 'Teacher', name: 'CBT Studio & PDF Import', desc: 'Compose tests with Question Picker or PDF Question Importer.' },
      { cat: 'teacher', tag: 'Teacher', name: 'Gradebook (CSV)', desc: 'Marks grid fed automatically by real submitted attempts.' },
      { cat: 'teacher', tag: 'Teacher', name: 'Mastery Matrix', desc: 'Assignments, Grading Queue & Student Syllabus Mastery Matrix.' },
      { cat: 'institute', tag: 'Institute', name: 'Students & Faculty', desc: 'SC-STU enrolment, join requests, roster CSV & faculty directory.' },
      { cat: 'institute', tag: 'Institute', name: 'Seat Control & Batches', desc: 'Manage batch capacities, schedules & institution affiliations.' },
      { cat: 'institute', tag: 'Institute', name: 'Payments & Fee Ledger', desc: 'Track student fee status, collections & billing records.' },
      { cat: 'institute', tag: 'Institute', name: 'Timetable & Audit Trail', desc: 'Published timetables, campus tests, public profile & audit logs.' },
    ];
    let modCat = 'all';
    const modBtns = document.querySelectorAll('.mod-filter');
    const modGrid = document.getElementById('module-grid');
    function renderModules() {
      modBtns.forEach((b) => {
        const on = b.dataset.fcat === modCat;
        b.style.backgroundColor = on ? 'var(--ink)' : 'var(--card)';
        b.style.color = on ? 'var(--paper)' : 'var(--ink)';
        b.style.border = `1px solid ${on ? 'var(--ink)' : 'var(--rule)'}`;
      });
      const list = modCat === 'all' ? MODULES : MODULES.filter((m) => m.cat === modCat);
      modGrid.innerHTML = list.map((m) => `
        <div class="editorial-card rounded-2xl p-4 flex flex-col justify-between gap-2 transition hover:-translate-y-0.5">
          <div>
            <span class="font-mono text-[10px] font-semibold uppercase tracking-wider" style="color: ${m.cat === 'ai' ? 'var(--vermilion)' : 'var(--cobalt)'};">${m.tag}</span>
            <h3 class="font-display mt-1 text-sm font-bold">${m.name}</h3>
            <p class="mt-1 text-xs leading-relaxed" style="color: var(--ink-soft);">${m.desc}</p>
          </div>
        </div>
      `).join('');
    }
    modBtns.forEach((b) => b.addEventListener('click', () => { modCat = b.dataset.fcat; renderModules(); }));
    renderModules();

    // 12. Exam Scope & Community PYQ Banks Panel
    const EXAM_SCOPES = {
      competitive: {
        title: 'Classes 11–12 & Dropper Core Tracks',
        note: 'Full competitive mode separates Physics, Chemistry, Mathematics, and Biology with timed CBT papers, PYQ Explorer, and formula sheets.',
        items: [
          ['JEE Main', 'PCM · PYQ bank & timed mocks'],
          ['JEE Advanced', 'PCM · 108 JEE mind maps cataloged'],
          ['NEET UG', 'PCB · Biology, Chemistry & Physics'],
          ['CUET UG', 'Domain subjects, English & aptitude'],
          ['WBJEE', 'State engineering prep & PYQs'],
          ['CBSE Class 11–12', 'Boards + 167 Class 12 mind maps'],
          ['NDA / CDS', 'Entrance practice & reasoning'],
          ['Additional Tags', 'SSC CGL & UPSC CSE exam scopes'],
        ],
      },
      school: {
        title: 'Classes 1–10 School-First Mode',
        note: 'Younger students stay free from competitive-exam noise. For Classes 6–10, NCERT Science is grouped cleanly as one combined Science subject instead of forcing separate PCB tracks.',
        items: [
          ['Classes 1–5', 'School foundation, goals & library'],
          ['Classes 6–10 Science', 'Single unified NCERT Science subject'],
          ['Mathematics', 'Chapter progress, notes & worksheets'],
          ['CBSE Class 10 Boards', 'Board-aligned prep & PDF reader'],
          ['English & Reasoning', 'Comprehension & aptitude sections'],
          ['Parent Mirror Ready', 'Link via SC-STU ID for calm tracking'],
        ],
      },
      community: {
        title: 'Repository-Backed Community PYQ Banks',
        note: 'Honesty note: these community-sourced PYQ collections ship with the repository and are activated selectively from the Admin Console. Verify answer keys against official papers before publishing.',
        items: [
          ['JEE Main (ExamGOAL db)', '15,221 converted community Qs'],
          ['NEET UG / AIPMT', '2000–2025 · 35 papers · 6,520 Qs'],
          ['JEE Advanced / IIT-JEE', '1978–2025 · 77 collections · 3,135 Qs'],
          ['MHT CET', '2019–2025 · 64 shifts · 9,800 Qs'],
          ['BITSAT', '2009–2025 · 20 papers · 2,495 Qs'],
          ['KCET', 'PCM + Biology 2015–2026 sets'],
          ['AP & TG EAPCET', '26 AP + 24 TG shift collections'],
          ['COMEDK · VITEEE · GUJCET', 'State/private sets (GUJCET partial)'],
        ],
      },
    };
    let eScope = 'competitive';
    const eBtns = document.querySelectorAll('.escope-btn');
    const ePanel = document.getElementById('exam-panel');
    function renderExamScope() {
      eBtns.forEach((b) => {
        const on = b.dataset.escope === eScope;
        b.style.backgroundColor = on ? 'var(--cobalt)' : 'transparent';
        b.style.color = on ? '#ffffff' : 'var(--ink-soft)';
      });
      const s = EXAM_SCOPES[eScope];
      ePanel.innerHTML = `
        <div class="pop-in space-y-5">
          <div class="max-w-3xl">
            <h3 class="font-display text-xl sm:text-2xl font-extrabold">${s.title}</h3>
            <p class="mt-1.5 text-xs sm:text-sm leading-relaxed" style="color: var(--ink-soft);">${s.note}</p>
          </div>
          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            ${s.items.map(([k, v]) => `
              <div class="rounded-2xl border p-4" style="border-color: var(--rule); background-color: var(--paper);">
                <div class="font-display text-sm font-bold">${k}</div>
                <div class="mt-1 text-[11px]" style="color: var(--ink-soft);">${v}</div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }
    eBtns.forEach((b) => b.addEventListener('click', () => { eScope = b.dataset.escope; renderExamScope(); }));
    renderExamScope();

    // 13. Portal Directory Switcher (exact "sees" / "does" copy + device preview toggle)
    const PORTALS = {
      student: {
        name: 'Student Portal',
        color: '#1b4dff',
        textOnColor: '#ffffff',
        photoId: 'hero-photo',
        photo: '/landing-hero.jpg',
        lead: 'Your own workspace, scoped to your exam: attempts, revision queue, AI tutor and planner.',
        sees: ['Your attempts, mistakes & 15-min revision queue', 'Syllabus progress, chapter by chapter', 'Coverage, latest accuracy, pace & chapters <60%', 'Today’s daily goals, heatmap & test history'],
        does: ['Attempt PYQs, CBT mocks & 5-min rapid drills', 'Revise formula sheets, short notes & flashcards', 'Read NCERT PDFs & shop the Book Store', 'Ask Connect AI, chat, join Study Groups & Forum'],
        tabs: ['Home', 'Study', 'AI', 'Chat', 'Library'],
        previewCards: ['Syllabus Tracker', 'PYQ Explorer', 'Revise Hub', 'Mind Maps'],
      },
      parent: {
        name: 'Parent Mirror (Read-Only)',
        color: '#d99b00',
        textOnColor: '#1d1709',
        photoId: 'img-parent-src',
        photo: '/landing-parent.jpg',
        lead: 'A read-only mirror of your child’s progress. You see progress, not a live feed of every click.',
        sees: ['AI Progress Guard reports & CBT test scorecards', 'Child Syllabus Progress & weak chapters', 'The daily goals your child has set'],
        does: ['Link your account via child’s SC-STU ID', 'Message teachers or explore listed institutes', 'Nothing here can edit attempts or dashboard data'],
        tabs: ['Overview', 'AI reports', 'Scorecards', 'Link child'],
        previewCards: ['Child Live Overview', 'AI Progress Guard', 'CBT Scorecards', 'Link SC-STU ID'],
      },
      teacher: {
        name: 'Teacher Portal',
        color: '#133c2e',
        textOnColor: '#f5efe2',
        photoId: 'img-teacher-src',
        photo: '/landing-teacher.jpg',
        lead: 'Eight focused batch tabs, doubt queue, mastery matrix and your own Book Store seller panel.',
        sees: ['Batch-level performance & Syllabus Mastery Matrix', 'Live Gradebook fed by real submitted attempts', 'Student doubts waiting in Chat & Grading Queue'],
        does: ['Create tests via CBT Studio & PDF Question Import', 'Mark attendance, share plans & export Gradebook CSV', 'Publish & sell your notes in Meri Books / Bikri'],
        tabs: ['Overview', 'Batches', 'Gradebook', 'Create Test'],
        previewCards: ['8 Portal Tabs', 'PDF Import', 'Gradebook CSV', 'Meri Books / Bikri'],
      },
      institution: {
        name: 'Institute Portal',
        color: '#0d4a4f',
        textOnColor: '#f1f6f6',
        photoId: 'img-institute-src',
        photo: '/landing-institute.jpg',
        lead: 'Run your entire school or coaching centre on the same 12-tab engine students already use.',
        sees: ['Student roster, faculty directory & join requests', 'Performance per batch, seat caps & fee ledgers', 'Attendance logs, timetables & full audit trail'],
        does: ['Enrol students via SC-STU ID & manage seat control', 'Schedule timed CBT papers across batches', 'Publish a Public Profile in Explore Institutes'],
        tabs: ['Overview', 'Students', 'Payments', 'Timetable'],
        previewCards: ['12 ERP Tabs', 'Seat Control', 'Fee Ledger', 'Public Profile'],
      },
    };
    let currentPortal = 'student';
    let deviceMode = 'desktop';
    const portalPills = document.querySelectorAll('.portal-pill');
    const portalPanel = document.getElementById('portal-panel');

    function renderPortalPanel() {
      const p = PORTALS[currentPortal];
      portalPills.forEach((btn) => {
        const active = btn.dataset.portal === currentPortal;
        btn.style.backgroundColor = active ? p.color : 'var(--card)';
        btn.style.color = active ? p.textOnColor : 'var(--ink)';
        btn.style.border = `1px solid ${active ? p.color : 'var(--rule)'}`;
      });
      const isPhone = deviceMode === 'phone';
      const resolvedPhoto = (p.photoId && document.getElementById(p.photoId)?.getAttribute('src')) || p.photo;
      portalPanel.innerHTML = `
        <div class="pop-in grid gap-8 lg:grid-cols-12 lg:items-center">
          <div class="lg:col-span-6 space-y-5">
            <div class="inline-flex items-center rounded-full px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider" style="background-color: ${p.color}; color: ${p.textOnColor};">
              ${p.name}
            </div>
            <p class="font-display text-xl sm:text-2xl font-extrabold leading-snug">${p.lead}</p>
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="rounded-2xl border p-4" style="border-color: var(--rule); background-color: var(--paper);">
                <div class="font-mono text-[10px] font-bold uppercase tracking-wider mb-2" style="color: ${p.color};">What they see</div>
                <ul class="space-y-2 text-xs leading-relaxed">
                  ${p.sees.map((s) => `<li class="flex gap-2"><span>•</span><span>${s}</span></li>`).join('')}
                </ul>
              </div>
              <div class="rounded-2xl border p-4" style="border-color: var(--rule); background-color: var(--paper);">
                <div class="font-mono text-[10px] font-bold uppercase tracking-wider mb-2" style="color: ${p.color};">What they do</div>
                <ul class="space-y-2 text-xs leading-relaxed">
                  ${p.does.map((d) => `<li class="flex gap-2"><span>✓</span><span>${d}</span></li>`).join('')}
                </ul>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-3">
              <button type="button" id="panel-open-modal" class="press-btn rounded-xl px-5 py-2.5 text-xs font-bold" style="background-color: ${p.color}; color: ${p.textOnColor};">
                Start as ${p.name.split(' ')[0]} →
              </button>
              <div class="inline-flex rounded-xl border p-1 text-[11px] font-bold" style="border-color: var(--rule); background-color: var(--paper);">
                <button type="button" data-dev="desktop" class="dev-btn rounded-lg px-2.5 py-1 transition" style="${!isPhone ? 'background-color: var(--ink); color: var(--paper);' : ''}">Desktop</button>
                <button type="button" data-dev="phone" class="dev-btn rounded-lg px-2.5 py-1 transition" style="${isPhone ? 'background-color: var(--ink); color: var(--paper);' : ''}">Phone</button>
              </div>
            </div>
          </div>

          <div class="lg:col-span-6 flex justify-center">
            <div class="transition-all duration-300 w-full ${isPhone ? 'max-w-[272px] rounded-[34px] p-3 border-[3px]' : 'rounded-2xl p-3 border'}"
                 style="border-color: var(--ink); background-color: var(--paper);">
              <div class="overflow-hidden ${isPhone ? 'rounded-[22px]' : 'rounded-xl'} border" style="border-color: var(--rule); background-color: var(--card);">
                <div class="flex items-center justify-between px-3.5 py-2 text-[10px] font-mono font-bold" style="background-color: ${p.color}; color: ${p.textOnColor};">
                  <span>${p.name}</span>
                  <span>${isPhone ? '390×844' : 'Desktop'}</span>
                </div>
                <img src="${resolvedPhoto}" alt="${p.name} preview" class="w-full ${isPhone ? 'aspect-[4/3]' : 'aspect-[16/9]'} object-cover">
                <div class="p-3 grid ${isPhone ? 'grid-cols-1 gap-2' : 'grid-cols-2 gap-2.5'}">
                  ${p.previewCards.map((c) => `
                    <div class="rounded-xl border px-3 py-2 text-xs font-semibold flex items-center justify-between" style="border-color: var(--rule); background-color: var(--paper);">
                      <span>${c}</span>
                      <span class="h-2 w-2 rounded-full" style="background-color: ${p.color};"></span>
                    </div>
                  `).join('')}
                </div>
                <div class="flex items-center justify-around border-t px-2 py-2 font-mono text-[10px] font-semibold" style="border-color: var(--rule); color: var(--ink-soft);">
                  ${p.tabs.map((t, i) => `<span style="${i === 0 ? `color: ${p.color}; font-weight: 700;` : ''}">${t}</span>`).join('')}
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
      portalPanel.querySelectorAll('.dev-btn').forEach((b) => b.addEventListener('click', () => { deviceMode = b.dataset.dev; renderPortalPanel(); }));
      document.getElementById('panel-open-modal').addEventListener('click', () => openModal(currentPortal));
    }
    portalPills.forEach((btn) => btn.addEventListener('click', () => { currentPortal = btn.dataset.portal; renderPortalPanel(); }));
    renderPortalPanel();

    // 13B. Compact Public Institute Directory Preview (exact demo entries from src/lib/demoInstitutes.ts)
    const DEMO_INSTITUTES = [
      {
        id: 'demo_ins_bengal_science',
        initials: 'BS',
        accent: '#1b4dff',
        name: 'Bengal Science Academy (Demo)',
        type: 'Coaching',
        code: 'SC-INS-1001',
        city: 'Kolkata',
        district: 'Kolkata',
        state: 'West Bengal',
        address: 'Salt Lake Sector V, Kolkata 700091',
        phoneMask: '+91 33…',
        est: 2009,
        students: 640,
        teachers: 28,
        verified: true,
        about: 'JEE Main + Advanced and WBJEE coaching with 40-student batches, weekly full-length CBTs and a doubt desk open till 8 pm. Demo listing.',
        facilities: ['Smart classrooms', 'CBT lab', 'Doubt desk', 'Library'],
        batches: [
          { name: 'JEE Main 2027 — Two Year', exam: 'JEE Main', schedule: 'Mon–Sat · 4:00–7:30 pm', fees: '₹1,10,000/yr' },
          { name: 'JEE Advanced Crash', exam: 'JEE Advanced', schedule: 'Mon–Sat · 8:00–11:00 am', fees: '₹48,000' },
          { name: 'WBJEE Foundation', exam: 'WBJEE', schedule: 'Mon–Sat · 5:00–8:00 pm', fees: '₹65,000/yr' },
        ],
      },
      {
        id: 'demo_ins_medico',
        initials: 'MN',
        accent: '#133c2e',
        name: 'Medico NEET Gurukul (Demo)',
        type: 'Coaching',
        code: 'SC-INS-1002',
        city: 'Kolkata',
        district: 'Kolkata',
        state: 'West Bengal',
        address: 'Ballygunge Place, Kolkata 700019',
        phoneMask: '+91 33…',
        est: 2013,
        students: 410,
        teachers: 22,
        verified: true,
        about: 'NEET UG-only coaching with Biology-heavy faculty, 120 full-length tests a year and a parent report every fortnight. Demo listing.',
        facilities: ['Biology lab', 'Test lab', 'Hostel tie-up'],
        batches: [
          { name: 'NEET UG 2027 — Two Year', exam: 'NEET UG', schedule: 'Mon–Sat · 3:30–7:00 pm', fees: '₹1,25,000/yr' },
          { name: 'NEET UG Repeater', exam: 'NEET UG', schedule: 'Mon–Sat · 9:00 am–1:00 pm', fees: '₹95,000' },
        ],
      },
      {
        id: 'demo_ins_boards',
        initials: 'SB',
        accent: '#b07c00',
        name: 'Sunrise Boards & Foundation Centre (Demo)',
        type: 'Tuition centre',
        code: 'SC-INS-1003',
        city: 'Kolkata',
        district: 'Howrah',
        state: 'West Bengal',
        address: 'Shivpur, Howrah 711102',
        phoneMask: '+91 33…',
        est: 2018,
        students: 180,
        teachers: 11,
        verified: false,
        about: 'Class 8–12 board tuition with small groups of 15, evening batches for school students and a Saturday doubt clinic. Demo listing, not yet platform-verified.',
        facilities: ['Small batches', 'Saturday doubt clinic'],
        batches: [
          { name: 'Class 10 CBSE Board', exam: 'CBSE Class 10', schedule: 'Mon/Wed/Fri · 5:30–7:30 pm', fees: '₹28,000/yr' },
          { name: 'Class 12 CBSE Board', exam: 'CBSE Class 12', schedule: 'Tue/Thu/Sat · 5:30–8:00 pm', fees: '₹34,000/yr' },
        ],
      },
    ];
    const INS_EXAMS = ['', 'JEE Main', 'WBJEE', 'NEET UG', 'CBSE Class 10', 'CBSE Class 12'];
    let insQuery = '';
    let insExam = '';
    let insOpenId = 'demo_ins_bengal_science';
    let insEmptyPreview = false;
    let insWaNoteId = '';
    const insSearchEl = document.getElementById('ins-search');
    const insPillsEl = document.getElementById('ins-exam-pills');
    const insListEl = document.getElementById('ins-list');
    const insCountEl = document.getElementById('ins-count');
    const insModeBtn = document.getElementById('ins-mode-toggle');

    function renderInstitutes() {
      insModeBtn.textContent = insEmptyPreview ? 'Show 3 demo listings' : 'Preview empty state';
      insPillsEl.innerHTML = INS_EXAMS.map((ex) => `
        <button type="button" data-iexam="${ex}" class="ins-pill ${insExam === ex ? 'is-active' : ''} rounded-full px-2.5 py-1 text-[11px] font-semibold">
          ${ex || 'Sab exams'}
        </button>
      `).join('');
      insPillsEl.querySelectorAll('.ins-pill').forEach((b) => {
        b.addEventListener('click', () => {
          insExam = b.dataset.iexam;
          insEmptyPreview = false;
          renderInstitutes();
        });
      });

      const q = insQuery.trim().toLowerCase();
      const source = insEmptyPreview ? [] : DEMO_INSTITUTES;
      const matches = source
        .filter((l) => {
          if (insExam && !l.batches.some((b) => b.exam === insExam)) return false;
          if (!q) return true;
          const hay = `${l.name} ${l.city} ${l.district} ${l.state} ${l.address} ${l.type} ${l.about} ${l.batches.map((b) => `${b.name} ${b.exam}`).join(' ')}`.toLowerCase();
          return hay.includes(q);
        })
        .sort((a, b) => a.name.localeCompare(b.name));

      insCountEl.textContent = `${matches.length} ${matches.length === 1 ? 'listing' : 'listings'}`;

      if (matches.length === 0) {
        insListEl.innerHTML = `
          <div class="p-7 text-center space-y-1.5">
            <p class="font-display text-sm font-bold">${source.length === 0 ? 'Abhi koi institute listed nahi hai' : 'Is search se koi institute nahi mila'}</p>
            <p class="text-xs" style="color: var(--ink-soft);">
              ${source.length === 0
                ? 'Live directory honest empty state dikhati hai jab tak koi institute platform-admin se Go-Live approval na le — no fake cards.'
                : 'City, area ya exam filter badal kar dekhein.'}
            </p>
          </div>
        `;
        return;
      }

      insListEl.innerHTML = matches.map((l) => {
        const isOpen = l.id === insOpenId;
        const loc = l.district !== l.city ? `${l.city}, ${l.district} · ${l.state}` : `${l.city} · ${l.state}`;
        const badge = l.verified
          ? '<span class="rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider" style="background-color: rgba(26,107,78,0.16); color: var(--ins-green);">✓ Verified</span>'
          : '<span class="rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider" style="border-color: var(--rule); color: var(--ink-soft);">Self-listed</span>';
        return `
          <div class="ins-row ${isOpen ? 'is-open' : ''}" style="border-color: var(--rule);">
            <button type="button" data-insid="${l.id}" aria-expanded="${isOpen}"
                    class="ins-toggle flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left">
              <div class="flex items-center gap-3 min-w-0">
                <span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl font-display text-xs font-extrabold text-white shadow-sm"
                      style="background-color: ${l.accent};">${l.initials}</span>
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="font-display text-sm font-bold truncate">${l.name}</span>
                    ${badge}
                  </div>
                  <div class="mt-0.5 text-[11px] truncate" style="color: var(--ink-soft);">
                    ${l.type} · ${loc} · ${l.batches[0].fees} · ${l.phoneMask}
                  </div>
                </div>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <div class="hidden md:flex items-center gap-1">
                  ${l.batches.slice(0, 2).map((b) => `<span class="rounded-md border px-2 py-0.5 font-mono text-[10px]" style="border-color: var(--rule); background-color: var(--card);">${b.exam}</span>`).join('')}
                  ${l.batches.length > 2 ? `<span class="font-mono text-[10px] opacity-60">+${l.batches.length - 2}</span>` : ''}
                </div>
                <span class="font-mono text-xs opacity-60 transition-transform duration-200" style="${isOpen ? 'transform: rotate(90deg);' : ''}">→</span>
              </div>
            </button>
            <div class="ins-drawer">
              <div class="ins-drawer-inner">
                <div class="px-4 pb-4 pt-1 space-y-3 border-t border-dashed" style="border-color: var(--rule);">
                  <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]" style="color: var(--ink-soft);">
                    <span>${l.address} · Est. ${l.est} · ${l.students} students · ${l.teachers} teachers</span>
                    <span class="font-mono text-[10px]">Profile tabs: About · Faculty · Batches · Reviews</span>
                  </div>
                  <p class="text-xs leading-relaxed" style="color: var(--ink-soft);">${l.about}</p>
                  <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    ${l.batches.map((b) => `
                      <div class="rounded-xl border px-3 py-2 text-[11px]" style="border-color: var(--rule); background-color: var(--card);">
                        <div class="font-bold leading-snug">${b.name}</div>
                        <div class="mt-0.5 opacity-70">${b.schedule}</div>
                        <div class="mt-1 font-mono font-bold" style="color: var(--cobalt);">${b.fees}</div>
                      </div>
                    `).join('')}
                  </div>
                  <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div class="flex flex-wrap gap-1">
                      ${l.facilities.map((f) => `<span class="rounded-full px-2 py-0.5 font-mono text-[9px] font-semibold" style="background-color: var(--card); border: 1px solid var(--rule); color: var(--ink-soft);">${f}</span>`).join('')}
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                      <button type="button" data-wa="${l.id}" class="ins-wa-btn rounded-lg border px-2.5 py-1.5 font-mono text-[10px] font-semibold transition hover:opacity-100 opacity-90"
                              style="border-color: var(--ins-green); color: var(--ins-green); background-color: var(--card);">
                        ${insWaNoteId === l.id ? 'Opens wa.me enquiry (no login)' : 'WhatsApp enquiry'}
                      </button>
                      <button type="button" class="ins-join-btn rounded-lg px-3 py-1.5 text-[11px] font-bold text-white"
                              style="background-color: var(--cobalt);">
                        Request to Join →
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('');

      insListEl.querySelectorAll('.ins-toggle').forEach((b) => {
        b.addEventListener('click', () => {
          insOpenId = insOpenId === b.dataset.insid ? '' : b.dataset.insid;
          insWaNoteId = '';
          renderInstitutes();
        });
      });
      insListEl.querySelectorAll('.ins-wa-btn').forEach((b) => {
        b.addEventListener('click', () => {
          insWaNoteId = insWaNoteId === b.dataset.wa ? '' : b.dataset.wa;
          renderInstitutes();
        });
      });
      insListEl.querySelectorAll('.ins-join-btn').forEach((b) => {
        b.addEventListener('click', () => openModal('student'));
      });
    }

    insSearchEl.addEventListener('input', (e) => {
      insQuery = e.target.value;
      insEmptyPreview = false;
      renderInstitutes();
    });
    insModeBtn.addEventListener('click', () => {
      insEmptyPreview = !insEmptyPreview;
      renderInstitutes();
    });
    renderInstitutes();

    // 14. Exact Repo FAQs Accordion
    const FAQS = [
      { q: 'Is School-Connect only for JEE and NEET?', a: 'No. It covers Class 1 to Class 12 and dropper batches, with Boards, JEE Main, JEE Advanced, NEET UG, CUET UG, WBJEE and NDA/CDS preparation (plus admin-activatable community PYQ banks for exams like BITSAT, MHT CET, KCET, AP/TG EAPCET, COMEDK, GUJCET and VITEEE).' },
      { q: 'Do I need to join a coaching institute?', a: 'No. Independent learners get the full student workspace on their own account: question bank, test series, revision engine, mind maps, NCERT hub and syllabus tracker.' },
      { q: 'Is there an AI tutor?', a: 'Yes — two integrated surfaces. Connect AI is a role-aware chat assistant with photo doubt upload, voice mic input, read-aloud, KaTeX math, and 19 role-gated in-app action chips. Alongside it sit 10 focused AI Study Tools (Explain, Note Taker, Summary, Flashcards, Quiz, Step-by-Step Solve, Exam Questions, Formula Sheet, Mnemonics, and ELI5) in Hinglish, English, and हिंदी. Everything runs server-side by default, with an optional opt-in personal Gemini API key (BYOK, up to 200 requests/day).' },
      { q: 'Can my parents see what I am doing?', a: 'Parents get a read-only Parent Mirror with reports, CBT scorecards, weak topics and goals. It shows progress, not a live feed of every click, and nothing there can edit your attempts.' },
      { q: 'Does it work on a phone?', a: 'Yes. It is a responsive web app that installs directly from the browser (PWA), so it works on a phone without needing an app store.' },
    ];
    let openFaq = 0;
    const faqList = document.getElementById('faq-list');
    function renderFaqs() {
      faqList.innerHTML = FAQS.map((f, i) => `
        <div class="faq-item ${i === openFaq ? 'is-open' : ''}" style="border-color: var(--rule);">
          <button type="button" data-fidx="${i}" aria-expanded="${i === openFaq}"
                  class="faq-trigger flex w-full items-center justify-between gap-4 py-5 text-left">
            <span class="flex items-baseline gap-3.5">
              <span class="font-mono text-xs font-semibold opacity-55">0${i + 1}</span>
              <span class="font-display text-base sm:text-xl font-bold">${f.q}</span>
            </span>
            <span class="faq-plus grid h-8 w-8 shrink-0 place-items-center rounded-full border font-mono text-lg leading-none" style="border-color: var(--rule); background-color: var(--card);">+</span>
          </button>
          <div class="faq-body">
            <div class="faq-inner">
              <p class="pb-5 pl-8 sm:pl-9 pr-4 text-sm leading-relaxed" style="color: var(--ink-soft);">${f.a}</p>
            </div>
          </div>
        </div>
      `).join('');
      faqList.querySelectorAll('.faq-trigger').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.fidx);
          openFaq = openFaq === idx ? -1 : idx;
          renderFaqs();
        });
      });
    }
    renderFaqs();

    // 15. Role Onboarding Modal
    const roleModal = document.getElementById('role-modal');
    const modalResult = document.getElementById('modal-result');
    function openModal(preselect) {
      roleModal.classList.remove('hidden');
      roleModal.classList.add('flex');
      if (preselect && PORTALS[preselect]) showModalPick(preselect);
    }
    function closeModal() {
      roleModal.classList.add('hidden');
      roleModal.classList.remove('flex');
    }
    function showModalPick(key) {
      const p = PORTALS[key];
      currentPortal = key;
      renderPortalPanel();
      modalResult.classList.remove('hidden');
      modalResult.innerHTML = `<strong>${p.name} selected.</strong> ${p.lead}<div class="mt-3 flex flex-wrap items-center gap-2"><a href="/?signup=1" class="press-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white" style="background-color: var(--cobalt);">Create free account →</a><a href="/?view=dashboard&amp;mode=signin" class="press-btn inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold" style="border-color: var(--rule); background-color: var(--card); color: var(--ink);">Sign in</a></div>`;
    }
    ['nav-cta', 'drawer-cta', 'hero-start-btn', 'footer-start-btn'].forEach((id) => {
      document.getElementById(id).addEventListener('click', () => {
        mobileDrawer.classList.add('hidden');
        openModal();
      });
    });
    document.getElementById('close-modal').addEventListener('click', closeModal);
    roleModal.addEventListener('click', (e) => { if (e.target === roleModal) closeModal(); });
    document.querySelectorAll('.modal-pick').forEach((btn) => btn.addEventListener('click', () => showModalPick(btn.dataset.pick)));

    // 16. Legal Route Preview Modal (honest bilingual metadata)
    const LEGAL_DOCS = {
      privacy: { title: 'Privacy Policy', route: '/?view=privacy', desc: 'Published in both English and Hindi inside School-Connect, explaining account data, Parent Mirror read-only boundaries, and exam attempt storage.' },
      tos: { title: 'Terms of Service', route: '/?view=tos', desc: 'Bilingual (English + Hindi) terms covering Student, Parent, Teacher, Institute portals, Book Store listings, and community conduct.' },
      contact: { title: 'Contact & Support', route: '/?view=contact', desc: 'Reach the School-Connect team directly for account help, institute onboarding, or community PYQ key corrections.' },
      refund: { title: 'Refund Policy', route: '/?view=refund', desc: 'Bilingual (English + Hindi) refund and order cancellation policy for Book Store purchases and paid plans.' },
    };
    const legalModal = document.getElementById('legal-modal');
    document.querySelectorAll('.legal-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const doc = LEGAL_DOCS[btn.dataset.legal];
        document.getElementById('legal-title').textContent = doc.title;
        document.getElementById('legal-desc').textContent = doc.desc;
        document.getElementById('legal-route').textContent = doc.route;
        const legalLink = document.getElementById('legal-open-link');
        if (legalLink) legalLink.setAttribute('href', doc.route);
        legalModal.classList.remove('hidden');
        legalModal.classList.add('flex');
      });
    });
    document.getElementById('close-legal').addEventListener('click', () => {
      legalModal.classList.add('hidden');
      legalModal.classList.remove('flex');
    });
    legalModal.addEventListener('click', (e) => {
      if (e.target === legalModal) { legalModal.classList.add('hidden'); legalModal.classList.remove('flex'); }
    });
})();

(function initScrollBackdrop() {
      const canvas = document.getElementById('sc-bg-stage');
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: true });
      if (!ctx) return;

      const toggleBtn = document.getElementById('bg-motion-toggle');
      const dotEl = document.getElementById('sc-bg-dot');
      const labelEl = document.getElementById('sc-bg-label');
      const pauseIcon = document.getElementById('sc-bg-icon-pause');
      const playIcon = document.getElementById('sc-bg-icon-play');

      const STORAGE_KEY = 'sc_bg_motion_paused_v1';
      const CHAPTERS = [
        {
          id: 'top',
          label: '01 · Ink Grid',
          light: { a: [234, 67, 29], b: [27, 77, 255], c: [214, 158, 46] },
          dark:  { a: [255, 98, 61], b: [75, 115, 255], c: [232, 204, 130] }
        },
        {
          id: 'ai-studio',
          label: '02 · AI Mesh',
          light: { a: [56, 108, 255], b: [42, 184, 194], c: [255, 106, 70] },
          dark:  { a: [75, 125, 255], b: [56, 198, 208], c: [255, 106, 70] }
        },
        {
          id: 'honesty',
          label: '03 · Notebook',
          light: { a: [19, 86, 62], b: [204, 148, 38], c: [234, 67, 29] },
          dark:  { a: [54, 178, 132], b: [232, 204, 130], c: [255, 110, 74] }
        },
        {
          id: 'unique',
          label: '04 · Blueprint',
          light: { a: [234, 67, 29], b: [13, 98, 106], c: [27, 77, 255] },
          dark:  { a: [255, 104, 68], b: [48, 168, 176], c: [86, 128, 255] }
        },
        {
          id: 'institutes',
          label: '05 · Contours',
          light: { a: [13, 98, 106], b: [204, 148, 38], c: [19, 86, 62] },
          dark:  { a: [52, 182, 190], b: [232, 204, 130], c: [58, 178, 134] }
        }
      ];

      // Deterministic PRNG for stable node constellations across reloads & resizes
      function mulberry32(seed) {
        let t = seed >>> 0;
        return function() {
          t += 0x6D2B79F5;
          let r = Math.imul(t ^ (t >>> 15), 1 | t);
          r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
          return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
        };
      }

      const rand = mulberry32(20261214);
      const NODE_COUNT = 42;
      const nodes = [];
      for (let i = 0; i < NODE_COUNT; i++) {
        // Favor visual periphery while letting a gentle diagonal bridge cross behind content
        const sideBand = i % 5;
        let nx;
        if (sideBand === 0 || sideBand === 1) nx = 0.03 + rand() * 0.27;
        else if (sideBand === 2 || sideBand === 3) nx = 0.70 + rand() * 0.27;
        else nx = 0.28 + rand() * 0.44;
        const ny = 0.05 + rand() * 0.90;
        nodes.push({
          bx: nx,
          by: ny,
          ampX: 0.014 + rand() * 0.024,
          ampY: 0.016 + rand() * 0.028,
          freqX: 0.24 + rand() * 0.34,
          freqY: 0.20 + rand() * 0.32,
          phase: rand() * Math.PI * 2,
          radius: 1.8 + rand() * 2.4,
          tint: i % 3,
          depth: 0.4 + rand() * 0.9
        });
      }

      const facets = [
        { x: 0.09, y: 0.24, r: 64, sides: 6, speed: 0.14, phase: 0.2, tint: 0 },
        { x: 0.91, y: 0.30, r: 78, sides: 4, speed: -0.11, phase: 1.1, tint: 1 },
        { x: 0.12, y: 0.76, r: 84, sides: 4, speed: -0.09, phase: 2.0, tint: 2 },
        { x: 0.88, y: 0.74, r: 60, sides: 6, speed: 0.15, phase: 0.7, tint: 0 },
        { x: 0.50, y: 0.14, r: 42, sides: 3, speed: 0.12, phase: 1.6, tint: 1 }
      ];

      const pins = [
        { x: 0.13, y: 0.32, maxR: 290, rings: 6, wobble: 0.065, seed: 0.4, tint: 0 },
        { x: 0.87, y: 0.28, maxR: 260, rings: 5, wobble: 0.055, seed: 2.1, tint: 1 },
        { x: 0.82, y: 0.78, maxR: 320, rings: 6, wobble: 0.072, seed: 4.0, tint: 2 },
        { x: 0.18, y: 0.82, maxR: 220, rings: 4, wobble: 0.050, seed: 5.3, tint: 1 }
      ];

      const reducedQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
      let savedPause = null;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw === '1') savedPause = true;
        else if (raw === '0') savedPause = false;
      } catch (_) {}

      let isPaused = savedPause !== null ? savedPause : Boolean(reducedQuery && reducedQuery.matches);
      let isDark = document.documentElement.classList.contains('dark');
      let vw = window.innerWidth || 1280;
      let vh = window.innerHeight || 800;
      let dpr = Math.min(window.devicePixelRatio || 1, 2);

      let anchors = [];
      let lastDocHeight = 0;
      let rawScrollY = window.scrollY || window.pageYOffset || 0;
      let smoothScrollY = rawScrollY;
      let lastScrollSample = rawScrollY;
      let scrollVel = 0;

      let targetAct = 0;
      let currentAct = 0;
      let darkBandWeight = 0;
      let targetDarkBand = 0;

      let ptrTargetX = 0;
      let ptrTargetY = 0;
      let ptrX = 0;
      let ptrY = 0;

      let phaseTime = 1.6;
      let lastFrameMs = 0;
      let rafId = null;
      let lastShownActIdx = -1;
      let lastShownPaused = null;

      function clamp(v, lo, hi) {
        return v < lo ? lo : (v > hi ? hi : v);
      }
      function lerp(a, b, t) {
        return a + (b - a) * t;
      }
      function smoothstep(t) {
        const c = clamp(t, 0, 1);
        return c * c * (3 - 2 * c);
      }
      function rgba(rgb, alpha) {
        if (alpha <= 0.001) return 'rgba(0,0,0,0)';
        return 'rgba(' + Math.round(rgb[0]) + ',' + Math.round(rgb[1]) + ',' + Math.round(rgb[2]) + ',' + clamp(alpha, 0, 1).toFixed(4) + ')';
      }

      function computeAnchors() {
        const scrollTop = window.scrollY || window.pageYOffset || 0;
        const docH = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight, vh * 2);
        lastDocHeight = docH;
        const list = CHAPTERS.map((ch, idx) => {
          if (idx === 0) return 0;
          const el = document.getElementById(ch.id);
          if (!el) return (docH - vh) * (idx / (CHAPTERS.length - 1));
          const rect = el.getBoundingClientRect();
          return Math.max(0, rect.top + scrollTop + Math.min(rect.height * 0.24, vh * 0.35));
        });
        for (let i = 1; i < list.length; i++) {
          if (list[i] <= list[i - 1] + 80) list[i] = list[i - 1] + 80;
        }
        anchors = list;
      }

      function measureScrollTargets() {
        const docH = document.documentElement.scrollHeight || 0;
        if (Math.abs(docH - lastDocHeight) > 48 || anchors.length !== CHAPTERS.length) {
          computeAnchors();
        }
        const sy = window.scrollY || window.pageYOffset || 0;
        rawScrollY = sy;
        const focusY = sy + vh * 0.42;

        if (focusY <= anchors[0]) {
          targetAct = 0;
        } else if (focusY >= anchors[anchors.length - 1]) {
          targetAct = CHAPTERS.length - 1;
        } else {
          for (let i = 0; i < anchors.length - 1; i++) {
            if (focusY >= anchors[i] && focusY <= anchors[i + 1]) {
              const span = Math.max(1, anchors[i + 1] - anchors[i]);
              const frac = (focusY - anchors[i]) / span;
              targetAct = i + smoothstep(frac);
              break;
            }
          }
        }

        // Measure overlap of dark surface bands (#ai-studio and footer) so Light mode stays luminous inside them
        let darkOverlap = 0;
        const aiEl = document.getElementById('ai-studio');
        const footEl = document.querySelector('footer');
        const checkEl = function(el) {
          if (!el) return 0;
          const r = el.getBoundingClientRect();
          const vis = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
          return clamp(vis / Math.max(1, vh * 0.55), 0, 1);
        };
        darkOverlap = Math.max(checkEl(aiEl), checkEl(footEl) * 0.9);
        targetDarkBand = darkOverlap;
      }

      function getChapterWeights(act) {
        const w = [0, 0, 0, 0, 0];
        for (let i = 0; i < 5; i++) {
          const d = Math.abs(act - i);
          w[i] = d >= 1.15 ? 0 : smoothstep(1 - d / 1.15);
        }
        return w;
      }

      function blendPalette(act, darkMix) {
        const i0 = clamp(Math.floor(act), 0, 4);
        const i1 = clamp(i0 + 1, 0, 4);
        const f = smoothstep(act - i0);
        const p0L = CHAPTERS[i0].light;
        const p1L = CHAPTERS[i1].light;
        const p0D = CHAPTERS[i0].dark;
        const p1D = CHAPTERS[i1].dark;

        function mixKey(k) {
          const lx = [
            lerp(p0L[k][0], p1L[k][0], f),
            lerp(p0L[k][1], p1L[k][1], f),
            lerp(p0L[k][2], p1L[k][2], f)
          ];
          const dx = [
            lerp(p0D[k][0], p1D[k][0], f),
            lerp(p0D[k][1], p1D[k][1], f),
            lerp(p0D[k][2], p1D[k][2], f)
          ];
          return [
            lerp(lx[0], dx[0], darkMix),
            lerp(lx[1], dx[1], darkMix),
            lerp(lx[2], dx[2], darkMix)
          ];
        }
        return { a: mixKey('a'), b: mixKey('b'), c: mixKey('c') };
      }

      function updatePill(act, pal) {
        if (!toggleBtn) return;
        const idx = clamp(Math.round(act), 0, CHAPTERS.length - 1);
        if (dotEl) {
          const c = pal.a;
          dotEl.style.backgroundColor = 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')';
          dotEl.style.boxShadow = isPaused ? 'none' : '0 0 0 3px ' + rgba(c, isDark ? 0.28 : 0.20);
        }
        if (idx !== lastShownActIdx || isPaused !== lastShownPaused) {
          lastShownActIdx = idx;
          lastShownPaused = isPaused;
          if (labelEl) {
            labelEl.textContent = isPaused ? 'Paused · 0' + (idx + 1) : CHAPTERS[idx].label;
          }
          toggleBtn.setAttribute('aria-pressed', isPaused ? 'true' : 'false');
          toggleBtn.setAttribute(
            'aria-label',
            isPaused ? 'Resume background scroll animation' : 'Pause background scroll animation'
          );
          if (pauseIcon) pauseIcon.classList.toggle('hidden', isPaused);
          if (playIcon) playIcon.classList.toggle('hidden', !isPaused);
        }
      }

      function drawPolygon(cx, cy, radius, sides, angle) {
        ctx.beginPath();
        for (let i = 0; i < sides; i++) {
          const a = angle + (i * Math.PI * 2) / sides;
          const x = cx + Math.cos(a) * radius;
          const y = cy + Math.sin(a) * radius;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
      }

      function drawRadialWash(cx, cy, radius, rgb, alpha) {
        if (alpha <= 0.002 || radius <= 1) return;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        g.addColorStop(0, rgba(rgb, alpha));
        g.addColorStop(0.52, rgba(rgb, alpha * 0.36));
        g.addColorStop(1, rgba(rgb, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      function render() {
        ctx.clearRect(0, 0, vw, vh);
        const darkMix = isDark ? 1 : darkBandWeight;
        const w = getChapterWeights(currentAct);
        const pal = blendPalette(currentAct, darkMix);
        const palArr = [pal.a, pal.b, pal.c];
        const t = phaseTime;
        const velBoost = clamp(scrollVel / 1400, -1.6, 1.6);
        const velMag = Math.abs(velBoost);
        const px = ptrX * 26;
        const py = ptrY * 18;
        const minDim = Math.min(vw, vh);
        const maxDim = Math.max(vw, vh);

        // 0. Base atmospheric radial ink-wash glows (present & morphing across all 5 chapters)
        const washStrength = lerp(0.18, 0.25, darkMix) + velMag * 0.03;
        const orbit = currentAct * 1.18 + t * 0.16;
        drawRadialWash(
          vw * (0.16 + Math.sin(orbit) * 0.11) + px * 1.1,
          vh * (0.20 + Math.cos(orbit * 0.85) * 0.10) + py * 0.9,
          maxDim * 0.44,
          pal.a,
          washStrength
        );
        drawRadialWash(
          vw * (0.84 + Math.cos(orbit * 0.9) * 0.10) - px * 0.9,
          vh * (0.34 + Math.sin(orbit * 1.1) * 0.14) + py * 0.7,
          maxDim * 0.42,
          pal.b,
          washStrength * 0.92
        );
        drawRadialWash(
          vw * (0.48 + Math.sin(orbit * 0.6 + 2.1) * 0.24) + px * 0.5,
          vh * (0.84 + Math.cos(orbit * 0.7 + 1.4) * 0.10) - py * 0.8,
          maxDim * 0.46,
          pal.c,
          washStrength * 0.82
        );

        // 1. Continuous architectural dot notebook matrix (stronger in Ink Grid, Notebook, Blueprint)
        const gridWeight = clamp(w[0] * 1.0 + w[1] * 0.22 + w[2] * 0.62 + w[3] * 0.92 + w[4] * 0.34, 0.18, 1);
        const cell = vw < 640 ? 44 : 54;
        const ox = ((-px * 0.45 + Math.sin(currentAct * 0.8) * 14) % cell + cell) % cell;
        const oy = ((-smoothScrollY * 0.16 - py * 0.35) % cell + cell) % cell;
        const inkRgb = darkMix > 0.5 ? [244, 239, 228] : [19, 20, 17];

        if (w[0] > 0.03 || w[2] > 0.03) {
          const lineA = (w[0] * 0.055 + w[2] * 0.048) * lerp(1, 1.35, darkMix);
          ctx.strokeStyle = rgba(inkRgb, lineA);
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let y = oy; y < vh; y += cell) {
            ctx.moveTo(0, y + 0.5);
            ctx.lineTo(vw, y + 0.5);
          }
          if (w[0] > 0.05) {
            const marginX = Math.max(24, vw * 0.065) + px * 0.2;
            ctx.moveTo(marginX, 0);
            ctx.lineTo(marginX, vh);
            ctx.moveTo(vw - marginX, 0);
            ctx.lineTo(vw - marginX, vh);
          }
          ctx.stroke();
        }

        const dotAlpha = gridWeight * lerp(0.18, 0.24, darkMix);
        ctx.fillStyle = rgba(inkRgb, dotAlpha);
        for (let x = ox; x < vw; x += cell) {
          for (let y = oy; y < vh; y += cell) {
            ctx.fillRect(x - 1, y - 1, 2, 2);
          }
        }

        // 2. CHAPTER 0 — Ink Grid: Calligraphic flowing ribbons & edge compass drafting arcs
        if (w[0] > 0.01) {
          const alphaScale = w[0] * lerp(1, 1.28, darkMix);
          for (let r = 0; r < 4; r++) {
            const baseY = vh * (0.18 + r * 0.22);
            const amp = (24 + r * 11) * (1 + velMag * 0.55);
            const freq = 0.0024 + r * 0.00065;
            const speed = (r % 2 === 0 ? 1 : -0.82) * (0.48 + r * 0.12);
            const drift = t * speed + smoothScrollY * (0.0022 + r * 0.0005);
            ctx.beginPath();
            for (let x = -20; x <= vw + 20; x += 28) {
              const y = baseY
                + Math.sin(x * freq + drift) * amp
                + Math.cos(x * freq * 1.9 - drift * 0.7) * (amp * 0.34)
                + (x / vw - 0.5) * (r % 2 === 0 ? -72 : 58)
                + py * (0.3 + r * 0.12);
              if (x === -20) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.strokeStyle = rgba(palArr[r % 3], (r === 0 ? 0.30 : 0.22) * alphaScale);
            ctx.lineWidth = r === 0 ? 1.8 : 1.2;
            ctx.stroke();
          }

          // Edge drafting compass rings
          const drawEdgeCompass = function(cx, cy, rad, rot, col) {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(rot);
            ctx.strokeStyle = rgba(col, 0.26 * alphaScale);
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.arc(0, 0, rad, 0, Math.PI * 2);
            ctx.stroke();

            ctx.setLineDash([5, 9]);
            ctx.strokeStyle = rgba(pal.b, 0.22 * alphaScale);
            ctx.beginPath();
            ctx.arc(0, 0, rad * 0.76, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.strokeStyle = rgba(inkRgb, 0.22 * alphaScale);
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let k = 0; k < 24; k++) {
              const a = (k / 24) * Math.PI * 2;
              const inner = k % 6 === 0 ? rad - 13 : rad - 6;
              ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
              ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
            }
            ctx.stroke();
            ctx.restore();
          };
          const compassR = clamp(minDim * 0.27, 130, 250);
          drawEdgeCompass(vw * 0.02 + px * 0.6, vh * 0.28 + py * 0.5, compassR, t * 0.08 + smoothScrollY * 0.0009, pal.a);
          drawEdgeCompass(vw * 0.98 - px * 0.6, vh * 0.74 - py * 0.5, compassR * 0.88, -t * 0.07 - smoothScrollY * 0.0008, pal.c);
        }

        // 3. CHAPTER 1 — Connect AI Studio: Neural constellation mesh with traveling signal pulses
        if (w[1] > 0.01) {
          const mAlpha = w[1] * lerp(1.0, 1.24, darkMix);
          const linkDist = clamp(minDim * 0.27, 145, 255);
          const linkDistSq = linkDist * linkDist;
          const pts = new Array(NODE_COUNT);

          for (let i = 0; i < NODE_COUNT; i++) {
            const n = nodes[i];
            const driftX = Math.sin(t * n.freqX + n.phase + smoothScrollY * 0.0007 * n.depth) * n.ampX * vw;
            const driftY = Math.cos(t * n.freqY + n.phase * 1.3 - smoothScrollY * 0.0008 * n.depth) * n.ampY * vh;
            pts[i] = {
              x: n.bx * vw + driftX + px * n.depth * 0.9,
              y: n.by * vh + driftY + py * n.depth * 0.9,
              r: n.radius,
              tint: n.tint
            };
          }

          let edgeIdx = 0;
          ctx.lineWidth = 1.05;
          for (let i = 0; i < NODE_COUNT; i++) {
            const p1 = pts[i];
            for (let j = i + 1; j < NODE_COUNT; j++) {
              const p2 = pts[j];
              const dx = p2.x - p1.x;
              const dy = p2.y - p1.y;
              const d2 = dx * dx + dy * dy;
              if (d2 < linkDistSq) {
                const dist = Math.sqrt(d2);
                const strength = 1 - dist / linkDist;
                ctx.strokeStyle = rgba(palArr[(i + j) % 2], strength * 0.42 * mAlpha);
                ctx.beginPath();
                ctx.moveTo(p1.x, p1.y);
                ctx.lineTo(p2.x, p2.y);
                ctx.stroke();

                // Traveling signal pulse on select neural edges
                if (edgeIdx % 3 === 0 && strength > 0.26) {
                  const prog = ((t * (0.42 + (edgeIdx % 4) * 0.11) + velMag * 0.35 + edgeIdx * 0.29) % 1 + 1) % 1;
                  const sx = p1.x + dx * prog;
                  const sy = p1.y + dy * prog;
                  const pulseCol = edgeIdx % 6 === 0 ? pal.c : pal.b;
                  ctx.fillStyle = rgba(pulseCol, strength * 0.92 * mAlpha);
                  ctx.beginPath();
                  ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
                  ctx.fill();

                  ctx.fillStyle = rgba(pulseCol, strength * 0.28 * mAlpha);
                  ctx.beginPath();
                  ctx.arc(sx, sy, 6.2, 0, Math.PI * 2);
                  ctx.fill();
                }
                edgeIdx++;
              }
            }
          }

          for (let i = 0; i < NODE_COUNT; i++) {
            const p = pts[i];
            const col = palArr[p.tint];
            ctx.fillStyle = rgba(col, 0.22 * mAlpha);
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r * 3.1, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = rgba(col, 0.88 * mAlpha);
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 4. CHAPTER 2 — Notebook & 4 Role Chapters: Counter-rotating protractor dials & harmonic traces
        if (w[2] > 0.01) {
          const nAlpha = w[2] * lerp(1, 1.32, darkMix);

          // Four layered fountain-pen harmonic traces echoing the 4 role notebooks
          for (let line = 0; line < 4; line++) {
            const cy = vh * (0.24 + line * 0.175);
            const amp = (16 + line * 6) * (1 + velMag * 0.45);
            ctx.beginPath();
            for (let x = 0; x <= vw; x += 24) {
              const norm = x / vw;
              const env = 0.45 + 0.55 * Math.sin(norm * Math.PI);
              const y = cy
                + Math.sin(norm * Math.PI * (3.2 + line * 0.7) + t * 0.44 + line * 1.15 + smoothScrollY * 0.0018) * amp * env
                + py * (0.25 + line * 0.1);
              if (x === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.strokeStyle = rgba(palArr[line % 3], 0.25 * nAlpha);
            ctx.lineWidth = line % 2 === 0 ? 1.5 : 1.05;
            ctx.stroke();
          }

          // Counter-rotating notched drafting rings on margins with 4 role index nodes
          const drawProtractor = function(cx, cy, baseR, dir) {
            ctx.save();
            ctx.translate(cx, cy);
            const rot = dir * (t * 0.11 + smoothScrollY * 0.0011);

            ctx.save();
            ctx.rotate(rot);
            ctx.strokeStyle = rgba(pal.a, 0.30 * nAlpha);
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(0, 0, baseR, 0, Math.PI * 2);
            ctx.stroke();

            for (let k = 0; k < 36; k++) {
              const a = (k / 36) * Math.PI * 2;
              const len = k % 9 === 0 ? 16 : (k % 3 === 0 ? 9 : 4.5);
              ctx.strokeStyle = rgba(k % 9 === 0 ? pal.c : pal.a, (k % 9 === 0 ? 0.48 : 0.24) * nAlpha);
              ctx.lineWidth = k % 9 === 0 ? 1.6 : 1;
              ctx.beginPath();
              ctx.moveTo(Math.cos(a) * (baseR - len), Math.sin(a) * (baseR - len));
              ctx.lineTo(Math.cos(a) * baseR, Math.sin(a) * baseR);
              ctx.stroke();
            }

            // 4 cardinal role markers
            for (let q = 0; q < 4; q++) {
              const a = (q * Math.PI) / 2;
              const mx = Math.cos(a) * (baseR + 10);
              const my = Math.sin(a) * (baseR + 10);
              ctx.fillStyle = rgba(palArr[q % 3], 0.68 * nAlpha);
              ctx.beginPath();
              ctx.arc(mx, my, 3.6, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();

            ctx.save();
            ctx.rotate(-rot * 1.45);
            ctx.strokeStyle = rgba(pal.b, 0.30 * nAlpha);
            ctx.lineWidth = 1.25;
            ctx.setLineDash([12, 10]);
            ctx.beginPath();
            ctx.arc(0, 0, baseR * 0.68, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();

            ctx.restore();
          };

          const dialR = clamp(minDim * 0.25, 118, 225);
          drawProtractor(vw * 0.08 + px * 0.7, vh * 0.56 + py * 0.5, dialR, 1);
          drawProtractor(vw * 0.92 - px * 0.7, vh * 0.36 - py * 0.5, dialR * 0.84, -1);
        }

        // 5. CHAPTER 3 — Unique Features, Modules & Exams: Dual-axis blueprint lattice & orbital facets
        if (w[3] > 0.01) {
          const bAlpha = w[3] * lerp(1, 1.32, darkMix);

          // Crisp architectural diagonal drafting lines
          const diagStep = vw < 640 ? 96 : 124;
          const diagShift = ((smoothScrollY * 0.14 + px * 0.5) % diagStep + diagStep) % diagStep;
          ctx.strokeStyle = rgba(pal.b, 0.11 * bAlpha);
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let x = -vh - diagStep; x < vw + vh + diagStep; x += diagStep) {
            ctx.moveTo(x + diagShift, 0);
            ctx.lineTo(x + diagShift + vh * 0.58, vh);
            ctx.moveTo(x - diagShift, 0);
            ctx.lineTo(x - diagShift - vh * 0.58, vh);
          }
          ctx.stroke();

          // Registration '+' crosshair ticks at wider intervals
          const tickStep = cell * 3;
          const tx0 = ((-px * 0.45) % tickStep + tickStep) % tickStep;
          const ty0 = ((-smoothScrollY * 0.16 - py * 0.35) % tickStep + tickStep) % tickStep;
          ctx.strokeStyle = rgba(pal.a, 0.34 * bAlpha);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          for (let x = tx0; x < vw; x += tickStep) {
            for (let y = ty0; y < vh; y += tickStep) {
              ctx.moveTo(x - 5, y);
              ctx.lineTo(x + 5, y);
              ctx.moveTo(x, y - 5);
              ctx.lineTo(x, y + 5);
            }
          }
          ctx.stroke();

          // Orbiting wireframe geometric facets on outer framing zone
          const facetCenters = [];
          for (let i = 0; i < facets.length; i++) {
            const f = facets[i];
            const fx = f.x * vw + Math.sin(t * 0.3 + f.phase) * 18 + px * (i % 2 === 0 ? 0.8 : -0.8);
            const fy = f.y * vh + Math.cos(t * 0.26 + f.phase) * 16 + py * 0.6;
            const rot = t * f.speed + smoothScrollY * 0.0012 * (f.speed > 0 ? 1 : -1) + f.phase;
            const scale = vw < 640 ? 0.66 : 1;
            const col = palArr[f.tint];
            facetCenters.push({ x: fx, y: fy });

            drawPolygon(fx, fy, f.r * scale, f.sides, rot);
            ctx.strokeStyle = rgba(col, 0.34 * bAlpha);
            ctx.lineWidth = 1.4;
            ctx.stroke();

            drawPolygon(fx, fy, f.r * scale * 0.58, f.sides, -rot * 1.35);
            ctx.strokeStyle = rgba(palArr[(f.tint + 1) % 3], 0.24 * bAlpha);
            ctx.lineWidth = 1;
            ctx.stroke();

            // Corner orbital dot
            const oxDot = fx + Math.cos(rot) * f.r * scale;
            const oyDot = fy + Math.sin(rot) * f.r * scale;
            ctx.fillStyle = rgba(col, 0.72 * bAlpha);
            ctx.beginPath();
            ctx.arc(oxDot, oyDot, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }

          // Delicate dashed drafting chords joining edge facets
          ctx.save();
          ctx.setLineDash([4, 8]);
          ctx.strokeStyle = rgba(inkRgb, 0.14 * bAlpha);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(facetCenters[0].x, facetCenters[0].y);
          ctx.lineTo(facetCenters[2].x, facetCenters[2].y);
          ctx.moveTo(facetCenters[1].x, facetCenters[1].y);
          ctx.lineTo(facetCenters[3].x, facetCenters[3].y);
          ctx.stroke();
          ctx.restore();
        }

        // 6. CHAPTER 4 — Find Institutes, FAQ & Footer: Organic topographic / campus-radius contours
        if (w[4] > 0.01) {
          const cAlpha = w[4] * lerp(1, 1.32, darkMix);
          const scale = vw < 640 ? 0.68 : 1;
          const pinCoords = [];

          for (let p = 0; p < pins.length; p++) {
            const pin = pins[p];
            const cx = pin.x * vw + Math.sin(t * 0.22 + pin.seed) * 14 + px * (p % 2 === 0 ? 0.7 : -0.7);
            const cy = pin.y * vh + Math.cos(t * 0.19 + pin.seed) * 14 + py * 0.55;
            const col = palArr[pin.tint];
            pinCoords.push({ x: cx, y: cy, col: col });

            for (let ring = 0; ring < pin.rings; ring++) {
              const cycle = ((ring / pin.rings) + t * 0.055 + smoothScrollY * 0.00018 + velMag * 0.04) % 1;
              const baseR = (26 + cycle * pin.maxR) * scale;
              const fade = Math.sin(cycle * Math.PI);
              ctx.beginPath();
              const steps = 48;
              for (let s = 0; s <= steps; s++) {
                const a = (s / steps) * Math.PI * 2;
                const morph = 1
                  + Math.sin(a * 3 + pin.seed + t * 0.35 + ring * 0.5) * pin.wobble
                  + Math.cos(a * 5 - pin.seed - t * 0.25) * (pin.wobble * 0.45);
                const rx = cx + Math.cos(a) * baseR * morph;
                const ry = cy + Math.sin(a) * baseR * morph;
                if (s === 0) ctx.moveTo(rx, ry);
                else ctx.lineTo(rx, ry);
              }
              ctx.closePath();
              ctx.strokeStyle = rgba(col, fade * 0.34 * cAlpha);
              ctx.lineWidth = ring === 0 ? 1.5 : 1.15;
              ctx.stroke();
            }

            // Campus pin reticle
            ctx.strokeStyle = rgba(col, 0.58 * cAlpha);
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.arc(cx, cy, 8, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = rgba(col, 0.85 * cAlpha);
            ctx.beginPath();
            ctx.arc(cx, cy, 3.1, 0, Math.PI * 2);
            ctx.fill();
          }

          // Faint curved bearing arc connecting campus pins
          ctx.save();
          ctx.setLineDash([5, 9]);
          ctx.strokeStyle = rgba(pal.a, 0.22 * cAlpha);
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(pinCoords[0].x, pinCoords[0].y);
          ctx.quadraticCurveTo(vw * 0.5, vh * 0.14, pinCoords[1].x, pinCoords[1].y);
          ctx.moveTo(pinCoords[3].x, pinCoords[3].y);
          ctx.quadraticCurveTo(vw * 0.5, vh * 0.90, pinCoords[2].x, pinCoords[2].y);
          ctx.stroke();
          ctx.restore();
        }

        updatePill(currentAct, pal);
      }

      function tick(nowMs) {
        rafId = null;
        if (isPaused || document.hidden) return;
        const dt = lastFrameMs ? Math.min((nowMs - lastFrameMs) / 1000, 0.05) : 0.016;
        lastFrameMs = nowMs;

        measureScrollTargets();
        const instantVel = (rawScrollY - lastScrollSample) / Math.max(dt, 0.008);
        lastScrollSample = rawScrollY;
        scrollVel = lerp(scrollVel, clamp(instantVel, -3200, 3200), 1 - Math.exp(-dt * 8));

        const follow = 1 - Math.exp(-dt * 6.5);
        smoothScrollY = lerp(smoothScrollY, rawScrollY, follow);
        currentAct = lerp(currentAct, targetAct, follow);
        darkBandWeight = lerp(darkBandWeight, targetDarkBand, 1 - Math.exp(-dt * 7.5));

        const ptrFollow = 1 - Math.exp(-dt * 5.2);
        ptrX = lerp(ptrX, ptrTargetX, ptrFollow);
        ptrY = lerp(ptrY, ptrTargetY, ptrFollow);

        phaseTime += dt * (1 + Math.min(Math.abs(scrollVel) / 720, 2.6));
        render();
        rafId = window.requestAnimationFrame(tick);
      }

      function startLoop() {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        if (isPaused || document.hidden) return;
        lastFrameMs = 0;
        lastScrollSample = window.scrollY || window.pageYOffset || 0;
        rafId = window.requestAnimationFrame(tick);
      }

      function stopLoop() {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      }

      function resize() {
        vw = window.innerWidth || 1280;
        vh = window.innerHeight || 800;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.floor(vw * dpr));
        canvas.height = Math.max(1, Math.floor(vh * dpr));
        canvas.style.width = vw + 'px';
        canvas.style.height = vh + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        computeAnchors();
        measureScrollTargets();
        if (isPaused) {
          currentAct = targetAct;
          smoothScrollY = rawScrollY;
          darkBandWeight = targetDarkBand;
          render();
        }
      }

      window.addEventListener('resize', resize, { passive: true });
      window.addEventListener('load', function() {
        computeAnchors();
        measureScrollTargets();
        if (isPaused) render();
      }, { passive: true });

      window.addEventListener('scroll', function() {
        measureScrollTargets();
        if (isPaused) {
          // Keep label synced calmly when scrolling in paused mode without animation loop
          currentAct = targetAct;
          darkBandWeight = targetDarkBand;
          updatePill(currentAct, blendPalette(currentAct, isDark ? 1 : darkBandWeight));
        }
      }, { passive: true });

      window.addEventListener('pointermove', function(e) {
        if (e.pointerType === 'touch') return;
        ptrTargetX = (e.clientX / Math.max(1, vw) - 0.5) * 2;
        ptrTargetY = (e.clientY / Math.max(1, vh) - 0.5) * 2;
      }, { passive: true });

      window.addEventListener('pointerleave', function() {
        ptrTargetX = 0;
        ptrTargetY = 0;
      }, { passive: true });

      document.addEventListener('visibilitychange', function() {
        if (document.hidden) stopLoop();
        else if (!isPaused) startLoop();
      });

      // Instant Dark / Light mode sync
      const themeObserver = new MutationObserver(function() {
        const nextDark = document.documentElement.classList.contains('dark');
        if (nextDark !== isDark) {
          isDark = nextDark;
          lastShownActIdx = -1;
          render();
        }
      });
      themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

      if (reducedQuery && typeof reducedQuery.addEventListener === 'function') {
        reducedQuery.addEventListener('change', function(e) {
          if (savedPause !== null) return;
          isPaused = Boolean(e.matches);
          if (isPaused) {
            stopLoop();
            render();
          } else {
            startLoop();
          }
        });
      }

      if (toggleBtn) {
        toggleBtn.addEventListener('click', function() {
          isPaused = !isPaused;
          savedPause = isPaused;
          try {
            window.localStorage.setItem(STORAGE_KEY, isPaused ? '1' : '0');
          } catch (_) {}
          if (isPaused) {
            stopLoop();
            scrollVel = 0;
            render();
          } else {
            startLoop();
          }
        });
      }

      // Initial layout measurement and immediate first frame
      resize();
      currentAct = targetAct;
      smoothScrollY = rawScrollY;
      darkBandWeight = targetDarkBand;
      render();
      if (!isPaused) startLoop();
    })();
