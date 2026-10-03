# NEET-UG / AIPMT (2013–2026): admin ke liye paper format

**Files**

- [`data/neet-pyq/paper-catalog-2013-2026.csv`](../data/neet-pyq/paper-catalog-2013-2026.csv): **23 date-wise paper/sitting records** (20 NEET-UG, 3 historically AIPMT). Ye **research/reference catalog** hai, question import file nahi. Question Bank tab mein yahi list dekhi aur CSV download ki ja sakti hai.
- [`data/neet-pyq/question-import-template.csv`](../data/neet-pyq/question-import-template.csv): **sirf header**, bina kisi banaye hue PYQ ke. Verified questions milne par ismein **ek row per actual question + answer + detailed explanation + chapter/topic** bharein.

## Update (Oct 2026): pehla asli NEET-UG paper ab repo ke andar hai

**NEET-UG 2024 (5 May, Main sitting) ka poora paper — 200 questions (Physics 50, Chemistry 50, Biology 100) — ab bundled question bank mein hai**, har question par chapter/topic tag, verified-style answer key aur worked solution ke saath:

- Data: [`data/question-banks/neet-pyq.json`](../data/question-banks/neet-pyq.json), source + provenance [`data/question-banks/sources/neet_pyq_2024_05_05_main.json`](../data/question-banks/sources/neet_pyq_2024_05_05_main.json).
- Install (teen raaste):
  1. **Sirf ye paper (sabse aasaan):** [`data/question-banks/supabase/seed_pyq-neet-ug-2024-05-05-main.sql`](../data/question-banks/supabase/seed_pyq-neet-ug-2024-05-05-main.sql) — 385 KB, Supabase SQL Editor (service role) mein paste karke Run. Code deploy ki zaroorat nahi.
  2. **Poora bank:** `data/question-banks/supabase/seed_question_banks.sql` (1.6 MB — browser SQL editor mein bhaari padta hai, par chalti hai).
  3. **App se:** Faculty Desk → Compose Test → *Question banks* → bank **“NEET UG PYQ”** → Install (iske liye branch ka code deploy hona chahiye + `SUPABASE_SERVICE_ROLE_KEY` set ho).
  Dono SQL files re-run safe hain (duplicate nahi banti).
- Har row ka `shiftOrSet` catalog label `2024-05-05 | NEET-UG | Main` hai, isliye ye wahi strict PYQ contract follow karti hai jo admin upload form lagata hai (`src/lib/neetPyqQuestionFormat.ts`).
- Naya paper add karna ho to: `node scripts/import-neet-pyq-paper.mjs --in <extraction-dir> --paper <catalog paperId>` → `scripts/build-question-banks.mjs` ke `NEET_PYQ_PAPERS` mein register → rebuild → review checklist (`data/question-banks/README.md`).
- **Pehle ek baar `supabase/NEET_PYQ_ONE_SHOT.sql` dobara run karein** (re-run safe hai). Us script ka dated-NEET guard trigger pehle har date-labelled NEET row se *real profile id* maangta tha, isliye bundled bank ki rows (jo `author_id = 'platform'` sentinel se aati hain) reject ho jaati — ab trigger sentinel ko accept karta hai. Guard ke bina bhi install chalega, par agar aapne wo script pehle chalayi hai to ye step zaroori hai.
- Ownership: seed/installer ki saari rows `platform` sentinel ki hoti hain — yani **koi bhi** platform admin inhe edit/withdraw kar sakta hai, aur admin account delete hone par bhi ye nahi khoti. Re-run par kisi ki existing ownership overwrite nahi hoti.
- Licence: questions NTA ke official paper se hain (public exam document, attribution har row ke tags mein); text-extraction + solutions ek community repo se, jiska koi licence publish nahi hai — isliye **non-commercial educational use** ke liye attribution ke saath, aur maangne par hata diya jayega. Paid tier par bhejne se pehle NTA PDF se apna transcription + apne solutions banayein.

Niche ka text catalog-only workflow ke liye hai (baaki 22 sittings ke liye abhi bhi yahi process hai).

**Catalog ke through (yaani manual CSV import se) abhi zero verified PYQ questions upload hue hain.** 23 entries ko `tests` ya `questions` table mein placeholder bank/test ke roop mein insert nahi kiya gaya. Single SQL [`supabase/NEET_PYQ_ONE_SHOT.sql`](../supabase/NEET_PYQ_ONE_SHOT.sql) chalane par ye 23 **metadata-only** entries `neet_pyq_papers` table mein aati hain; ye actual question rows nahin. Existing Question Bank ka CSV/JSON importer sirf *real questions* leta hai; paper-catalog CSV ko wahan paste karne par import nahi hoga. Official Test Composer ko publish karne ke liye kam se kam ek actual question chahiye; **adhure paper ko poore PYQ Paper ke naam se publish na karein**.

## Ek SQL se Supabase setup (phir code merge/deploy)

1. Pehle admin account se app par sign in karein, taaki `profiles` mein **usi email ka real profile** maujood ho. SQL file mein `v_admin_email := 'YOUR_PLATFORM_ADMIN_EMAIL@example.com'` ki jagah apna **`PLATFORM_ADMIN_EMAIL(S)` wala email** likhein (password/API key nahin). Sirf wahi ek value badlein.
2. Puri [`supabase/NEET_PYQ_ONE_SHOT.sql`](../supabase/NEET_PYQ_ONE_SHOT.sql) Supabase **SQL Editor** mein run karein. Existing base migrations (`profiles`, `questions`, `questions_safe` with `security_invoker=true` and without answer columns) pehle se applied hone chahiye; agar nahi, script jaan-boojhkar error dega. Script repeat karna safe hai; 23 date-wise references admin ke **asli profile ID (`created_by`)** se link honge. Cancelled original ki status `cancelled` rahegi. Ek DB guard date-labelled NEET questions mein options, out-of-range/null correct index, year, chapter, topic, detailed solution **aur maujood real author profile ID** ke bina direct SQL INSERT/UPDATE reject karega. **Raw SQL import mein `correct_option_index` HAMESHA explicit likhein:** purani `questions` table ka default `0` (A) hai; trigger omitted value ko explicit A se alag nahi kar sakta. Admin UI/server missing key ko reject karte hain. Ye SQL existing question answers ko badalta nahin.
3. Verification result `catalog_reference_papers = 23` hona chahiye. `date_labelled_bank_rows_not_a_verified_count = 0` **normal** hai: metadata question bank nahin hota. SQL ke baad **code merge aur website deploy** bhi karna hoga—SQL se React/Express UI ya custom-test builder deploy nahin hota. Repo mein fresh-project/automated deployment ke liye same catalog table ki idempotent schema migration bhi hai; isko aapko alag se SQL Editor mein run nahi karna (one-shot table bana deti hai; migration dono orders mein safe hai).
4. Paper PDFs + official answer keys se question, options, answer aur explanation verify karne ke baad hi Question Bank ke Single Add/Bulk Import se asli rows bharna. Backend `questions.author_id` ko signed-in platform-admin ID se khud set karta hai; SQL editor ki metadata attribution uska replacement nahin hai. Kisi bhi raw SQL import mein bhi `author_id` real profile ID hona chahiye; aise rows bina verified content ke create **na** karein.

### “Catalog 23, Question Bank 0, student ko 2024 mein 1 Q” kaise check karein

SQL Editor mein ye **read-only diagnostic** run karein (koi row add/delete nahin hoti):

```sql
SELECT
  (SELECT count(*) FROM public.neet_pyq_papers WHERE exam_type = 'NEET UG') AS catalog_reference_papers,
  (SELECT count(*) FROM public.questions WHERE deleted_at IS NULL) AS all_active_bank_questions,
  (SELECT count(*) FROM public.questions WHERE deleted_at IS NULL AND exam_type = 'NEET UG') AS active_neet_questions,
  (SELECT count(*) FROM public.questions WHERE deleted_at IS NULL AND exam_type = 'NEET UG' AND shift_or_set IS NOT NULL) AS neet_paper_tagged_questions,
  (SELECT count(*) FROM public.questions WHERE deleted_at IS NULL AND id = 'q_bio_1') AS legacy_demo_id_present;
```

`catalog_reference_papers = 23` se sirf dated references confirm hote hain. `active_neet_questions = 0` par verified NEET question, answer aur custom practice **nahin** aayegi. Purane student screenshot ka “NEET 2024 Main Paper · 1 Q” sample ID `q_bio_1` (`src/data/mockData.ts`) se match karta hai; ye authentic NEET PYQ ka pramaan nahin. Real accounts mein demo-ID aur stale cache ki filtering hone ke baad aise samples practice mein nahi dikhne chahiye. Agar `legacy_demo_id_present > 0` ho to record ko admin se audit karein; bina check kiye real questions delete na karein. Agar SQL count > 0 par admin panel 0 kahe, app ka Supabase project, admin session, filters aur `/api/platform-content/questions` response jachein. App ab read fail hone par 0 ki jagah **count unknown + error** dikhati hai. `questions_safe` par student RLS aur sync errors bhi jachein. PR ko merge **aur deploy** karein: SQL Editor code deploy nahin karta.

## Catalog ka contract

| Column | Matlab |
| --- | --- |
| `paperId` | Is date/sitting ki stable, unique ID; booklet code alag sitting nahi hai. |
| `examType` | App mein filter ke liye hamesha `NEET UG` (AIPMT ko bhi isi family mein dikhane ke liye). |
| `historicalExam` | Us saal ka asli exam naam: `AIPMT` ya `NEET-UG`. |
| `year`, `examDate` | Exam year aur actual sitting date (`YYYY-MM-DD`, India). |
| `sitting`, `candidateScope` | Main, phase, re-test, affected state/candidates etc.; ek hi saal ke alag papers ek doosre mein nahi milte. |
| `status` | `conducted` ya `cancelled`. **2015-05-03 aur 2026-05-03 cancelled hain**; respective re-test/re-exam alag records hain. |
| `printedQuestionSlots` | Exam-pattern par aadharit *printed* slots: 180 ya 200 (2021–24 mein optional questions shamil). Ye scraped/verified questions ka count **nahi** hai. Sabhi rows ka pattern total 4,280; 4,280 question texts is file mein nahi hain. |
| `shiftOrSet` | **Exact** paper label jo Question Bank mein har asli question par lagana hai. Isi label se PYQ Explorer same sitting ke questions group karega. Booklet code badle to bhi label same rakhein; alag sitting ho to alag label. |
| `testTitle` | *Baad mein* verified full paper ke liye suggested title; cancelled entries ko valid mock test ke roop mein publish na karein. |
| `paperSourceUrl`, `sourceKind` | Source tak jaane ka lead. `year-index` / `year-page` specific PDF **nahi** hai; `paper-page` / `paper-preview` bhi independently verified question text + official answer key **nahi** hain. Link se sahi sitting ka PDF nikaal kar milaan karein. |
| `officialNoticeUrl` | Jahaan available hai: official schedule/cancellation/re-test notice. Notice **question paper** nahi hai. |

## Question Bank mein actual questions kaise jodein

1. Platform Admin Console → **Question Bank** → **NEET-UG / AIPMT paper list** mein correct date/sitting dekhein. `Q form mein chunein` se exam/year/`shiftOrSet` single-question form mein aata hai; ya blank **question CSV header** download karein aur Excel mein rows bharein.
2. Har verified question ki *apni* CSV row: `questionText,optionA,optionB,optionC,optionD,correctOption,examType,subject,chapter,topic,year,shiftOrSet,difficulty,explanation`. Header spelling bilkul isi tarah rakhein. Quoted commas, double quotes aur multiline text allowed hain. **Koi blank placeholder row paste na karein.**
3. `examType=NEET UG`; `subject` exactly `Physics`, `Chemistry` ya `Biology`; `year` wahi exam year; `shiftOrSet` catalog ke corresponding record se exact copy. Har date-wise NEET PYQ ke liye `chapter`, `topic`, **chaaron options**, `correctOption` aur **detailed `explanation`** zaroori hain (yeh format client **aur** server dono check karte hain). `correctOption` A/B/C/D (ya 1/2/3/4); answer official key se match karein. Sahi answer ka poora text selected option A/B/C/D se nikalta hai, isliye alag `answerText` column rakhkar conflicting key banane ki zarurat nahi. Missing/invalid answer **A assume nahi hota**; row reject hoti hai.
4. Source paper ke question text, option order, answer key aur explanation independently verify karein. **`explanation` ek multi-line Markdown field hai:** concept/NCERT idea, step-by-step reasoning/calculation, sahi option kyun, aur zarurat ho to baaki options kyun nahi — jo applicable ho wahi likhein; koi fabricated solution nahi. CSV mein commas/newlines wale explanation ko double quotes ke andar rakhein; Excel ka CSV export ye khud karta hai. Server solution ko 10,000 characters tak bina cut kiye rakhta hai; question text 10,000 aur har option 2,000 characters se bada ho to woh silently truncate karne ke bajay reject karega. 2015/2026 cancelled originals ko alag archival identity dein; valid re-test answers unse copy na karein. 2021–24 ke 200 printed slots mein optional-section rules ke kaaran test scoring/attempt policy alag se dekhna hoga.
5. **Bulk Import** mein question rows paste karke **Parse** karein; errors theek karke hi import karein. Import ke baad bank mein **NEET UG → paper/sitting filter** se exact paper kholein; 100-row pages se uske saare questions dhoondein. **Edit** se question/option order, correct-answer letter, subject/chapter/topic/year/sitting aur detailed explanation sudhaarein. Date-wise NEET paper ko edit karte waqt server **poori updated question row** fir validate karta hai: answer, topic ya solution hataane se save reject hoga. Bank mein actual questions upload hone ke baad hi Test Composer se poora, sahi paper publish karein (title/date/status clearly show karein). Metadata catalog ko upload karne se tests automatically publish nahi hote. **Current Test Composer picker newest 200 bank questions tak hi load karta hai**; hazaaron PYQs upload karne par purane papers select karne ke liye usmein paper-wise server filter/pagination bhi chahiye hoga.

## Student ko filter aur detailed answer kaise dikhega

**PYQ Practice Bank → NEET UG → “Question & solution filters”** mein year, specific paper/sitting, subject, chapter, topic, difficulty aur question-text search ek saath chal sakte hain. Ye dropdowns sirf *bank mein maujood questions* ke tags se bante hain; bina uploaded PYQ ke 23 fake question filters ya fake solutions nahi dikhte. Purane practice rows bhi same bank mein ho sakte hain: **unhein verified PYQ na samjhein**; official paper + key se milaan aur proper date-wise sitting label admin ki zimmedari hai. Kisi question ka **View Solution** kholne par exact correct option **letter aur option text** ke saath wahi `explanation` dikhaya jata hai jo admin ne verify karke import kiya tha. Date-labelled NEET papers par AI-generated guess ka button nahi dikhate; sirf uploaded/on-demand solution dikhate hain. Supabase mode mein answer key/solution question-list API mein nahi jate; on-demand check se milte hain. **Correct answer ya solution text par pre-answer filter jaan-boojh kar nahi hai**, kyunki isse key leak ho sakti hai. Agar global bank 5,000-row cap tak pahunchta hai, NEET view alag se safe NEET rows load karta hai; 5,000 se **zyada NEET-only rows** hon to aage server-side pagination/indexed filters zaroori honge.

**Apna custom test:** In filters se questions milne par **“Build custom test from these filters”** dabayein. Builder mein year, paper/sitting, subject, chapter, topic, question-text search aur difficulty prefill hote hain; question type, question count aur duration user khud chun sakta hai, aur saved setup reuse kar sakta hai. Sawaal **sirf live Question Bank** se chun kar personal unranked practice test banta hai; exam ka 180/200-question official test apne-aap publish nahin hota. Supabase mode mein custom-test answer keys list mein nahi aate: scoring `/api/tests/:id/submit` se hoti hai aur detailed answer review mein submit ke baad dikhta hai. **Correct-answer text ya solution pe pre-test filter nahin hai**, warna answer key leak hogi.

Ek CSV row ka format (sirf columns ka matlab; ismein koi nakli PYQ nahi):

| Column(s) | Admin ko kya bharna hai | Student ko kahan kaam aata hai |
| --- | --- | --- |
| `questionText`, `optionA`…`optionD` | Asli paper se exact statement aur A–D options; order same rakhein | Question card |
| `correctOption` | Official key se verified A/B/C/D (ya 1/2/3/4) | Answer check ke baad option letter **aur text** |
| `explanation` | Verified, detailed multi-step solution (Markdown/newlines allowed) | View Solution ke andar |
| `examType`, `year`, `shiftOrSet` | `NEET UG`, exam year, catalog se exact date-wise label | Exam, year aur paper/sitting filters |
| `subject`, `chapter`, `topic` | Physics/Chemistry/Biology aur sahi syllabus chapter/topic | Subject → chapter → topic filters |
| `difficulty` | Easy/Medium/Hard, agar paper analysis mein relevant ho | Difficulty filter |

Example of metadata copied from a real catalog row (ye *question* nahi hai):

```text
paperId: neet-ug-2022-09-04-re-test
examType: NEET UG
historicalExam: NEET-UG
year: 2022
examDate: 2022-09-04
sitting: Re-test
shiftOrSet: 2022-09-04 | NEET-UG | Re-test
testTitle: NEET-UG 2022 | 2022-09-04 | Re-test
```

**Important:** Bina verified question text, options aur correct key ke 23 paper records ko Question Bank/Test Composer mein live test ki tarah import karna possible nahi hai. Ye catalog/reference admin UI aur repo mein hai; single SQL chalne ke baad Supabase mein **sirf `neet_pyq_papers` metadata** milega, `questions`/`tests` mein koi nakli PYQ nahin.
