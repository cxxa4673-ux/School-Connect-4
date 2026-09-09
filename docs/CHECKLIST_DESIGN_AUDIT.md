# School-Connect — Checklist Design audit

> **Historical audit snapshot:** Selected findings have since received targeted fixes. See [Checklist fixes and validation](CHECKLIST_FIXES.md). The tables below preserve the original findings, not the post-fix status.

**Date:** 9 September 2026  
**Mode:** Audit • repository/source review • read-only application assessment  
**Target:** Current checkout of School-Connect-4, branch `arena/01a0865c-school-connect-4`.

⚠️ **Yeh source-based audit hai, complete live-site sign-off nahi.** Source se screens, controls, state branches aur action wiring check kiye. Rendered desktop/mobile screenshots, browser interaction sessions, real accounts, OTP delivery, payments, cloud-save success aur screen-reader runs available/tested nahi hain. Colour contrast, visual hierarchy, clipping, touch usability aur animation quality ko pass nahi maana gaya. “Present” ka matlab inspected source mein implementation present hai—not proven end-to-end operation.

Applicable checklists bundled Checklist Design v3.2.4 se read ki gayi hain. Har section mein original item order/name/description retain kiya hai, aur apna evidence/assessment separately diya hai. Tips ko mandatory requirements nahi banaya. Saare catalogue entries har product ke liye applicable nahi: blog/careers/shipping/subscription/native-mobile checklists ko artificial failures nahi banaya.

## Sabse pehle kya theek karna chahiye

| Priority | Finding | User impact / acceptance criterion |
|---|---|---|
| P1 | Modal + form accessibility incomplete | Profile/auth/test dialogs ko named dialog, initial focus, focus containment/return aur Escape do; field labels associate karo. Keyboard-only user complete/exit kar sake. See Modal, Input Field, Accessibility. |
| P1 | Legal pages signup se pehle reachable nahi; date misleading | Logged-out privacy/terms links work karein; fixed revision date, retention details aur real privacy contact ho. See Privacy. |
| P1 | Dashboard shows static personalised-looking due tasks | Smart Spaced Repetition ke Due Today/In 2 Days learner data se derive hon, fixed sample topics ko real schedule ki tarah na dikhayein. See Dashboard. |
| P1 | Chat reading position + “Seen” semantics | New incoming message history ko jump na kare; Seen sirf actual read acknowledgement se show ho, warna honest delivery label. See Chat. |
| P1 | Mobile AI action has no mounted assistant in chat | App intentionally chat views mein assistant hide karta hai, but mobile AI button still opens its state. Button/route and mounting policy align karo. Own observation below. |
| P2 | Profile Saved is not a cloud acknowledgement | Unchanged draft par save disabled; actual changed data ke liye saved-on-device/syncing/synced/failure state clearly separate ho. See Saving changes. |
| P2 | PYQ no-results dead end | Zero results par helpful message + Clear all filters, query preserved until reset. See Search/Filtering. |
| P2 | Default sign-in lacks shared-device persistence choice | Remember me checkbox with explicit session behavior, consistent across default and alternative forms. See Login. |
| P2 | Institution member management incomplete | Search, account/enrollment state and access-revoke controls; View Progress should lead to an allowed, clearly named destination. See User Management / own observation. |
| P2 | Account deletion lacks completed state | Successful deletion par explicit confirmation visible ho, not just anonymous login screen. See Deleting account. |
| P3 | Analytics range/labels, onboarding review, notification save feedback | Matching checklist sections ke partial items complete karo after core recovery/accessibility flows. |

Priorities UX impact based hain; security exploit findings ya legal-compliance certification nahi. **App code modify nahi kiya.**

## Scope / coverage map

| Area | Inspected source / coverage |
|---|---|
| Entry & recovery | LoginPage, default AuthCard; alternate AuthForm identified; email verification/reset branches; PhoneOtpForm structure; auth persistence helper. |
| Setup & account | OnboardingPage, ProfileModal, preferences/notification settings, save/deletion context paths. |
| Shell & navigation | App view switch, Navbar, Sidebar structure, MobileBottomNavigation, AuthModal, not-found/error/empty/offline/sync components; history synchronization. |
| Study | StudentDashboard, StudyHub, RevisionHub, NCERTHub, PYQExplorer, flashcards, syllabus, goals, bookmarks and test history. Shared patterns sampled, not every possible dataset/state rendered. |
| Tests & reports | TestSeries route inventory, CBT engine empty/error/submit states, TestResultView, StudyAnalyticsView and PerformanceTrendsAnalytics. No live test submitted. |
| Community & AI | DoubtChatSystem detailed source review; FriendsView, StudyGroupsView, ForumView, MindMapView and AITools structure/actions/empty states sampled. Actual multi-user sync and AI output not exercised. |
| Role portals | Teacher/Parent dashboard structures and empty states sampled; InstitutionDashboard roster/actions inspected. Per-role rendered layouts remain pending. |
| Marketplace & legal | Browse/library/filter/demo-confirmation branches, LegalPages and logged-out routing gate. No purchase, upload, deletion or external navigation performed. |

This is a broad checklist pass across current product surfaces, **not a claim that every line, nested state or all catalogue checklists have been exhaustively verified**. Role screens and shared components are sampled as noted. Separate mobile-app checklists do not apply to this responsive web app.

## Reading the tables

🟢 Source implementation present · 🟡 Incomplete/inconsistent · 🔴 Needed but absent · ⚪ Deliberately not required · ❔ Evidence unavailable. No aggregate score: optional features and untested visual behavior are not failures.

Evidence labels (e.g. [A1]) resolve to file/line references at the end. Checklist names link to the original published checklists; their content was read locally, not fetched from the website.

## Checklist audits

### 1. [Login — Web app](https://www.checklist.design/web-app/login)

**Scope:** Default LoginPage → AuthCard; legacy AuthForm ko default login ka evidence nahi maana.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟢 Present | **Email and password fields** — The two standard authentication inputs: an email address field and a password field. | Email/mobile identifier aur password inputs, autocomplete aur controlled values present hain. Failed sign-in par identifier retained rehta hai. [A1] |
| 🟢 Present | **Show/hide password toggle** — A button alongside the password field that reveals or conceals what the user has typed | Password reveal/conceal button ka changing accessible label bhi hai. [A1] |
| 🟢 Present | **Forgot password** — A link that begins the password reset flow for users who cannot remember their credentials | Password ke baad Forgot password action reset screen kholta hai. [A1] |
| 🔴 Missing | **Remember me** — A checkbox that persists the user's session across browser closures | Default AuthCard mein checkbox nahi; service ka rememberMe default true hai. Shared school/lab device par persistence choose karne ka control do; legacy form ka checkbox yahan available nahi. [A1, A2] |
| 🟢 Present | **SSO or social login** — Alternative authentication via a third-party identity provider (Google, Microsoft, GitHub) that bypasses the email/password form. | Continue with Google action wired hai; OAuth failure par alternative sign-in/retry UI hai. Provider success runtime mein verify nahi hua. [A1, A3] |
| 🟢 Present | **Sign up link** — A link to the account creation screen for users who do not yet have an account | Create Account / Sign In switch same card par available hai. [A1] |
| 🟢 Present | **Error messages** — Feedback shown when authentication fails, indicating what the user should try next | Authentication error alert aur success live region implemented hain; provider errors ke liye recovery options hain. [A1, A3] |

### 2. [Sign up — Website](https://www.checklist.design/website/sign-up)

**Scope:** Default AuthCard signup inside LoginPage; marketing landing page nahi.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟢 Present | **Logo** — Either your complete logo or a symbol mark | LoginPage mein GraduationCap brand mark aur School-Connect identity hai. [A3] |
| 🟢 Present | **Title** — Tell the user this is where they create an account | Create Account tab aur same-named submit button account creation identify karte hain. [A1] |
| 🟡 Partially present | **Description** — Describe the basic features of creating an account and set their expectations as to what they can achieve | Role choices aur identifier guidance hain, lekin signup ke paas short benefit/next-step summary aur verification expectation pehle se clear nahi. [A1] |
| 🟢 Present | **Account identification** — A unique identifier for the user to log in with | Email/mobile identifier accepts credentials; phone entry OTP form par switch hoti hai. [A1] |
| 🟢 Present | **Setting a password** — A secure, private code that allows them to access their account in the future | Password, confirmation, reveal toggle aur minimum-length guidance implemented hain. [A1] |
| 🟢 Present | **Link to login** — A user may already have an account and landed on this page anyway | Sign In switch existing account walon ko route deta hai. [A1] |
| 🟢 Present | **Sign up via third party** — Reduce a few clicks to one, by allowing users to sign up via Facebook or Google | Google signup/sign-in route present; actual provider delivery is audit mein untested hai. [A1, A3] |
| ⚪ Not needed here | **Current active customer count** — Showcasing how many people are using and enjoying your product can evoke a fear of missing out for potential users | Verified active-customer count available nahi; account utility screen par number invent karna zaroori nahi. |
| ⚪ Not needed here | **Testimonial or social proof** — Reinforcing the brand and product never goes out of style | Focused registration flow ko testimonials ki requirement nahi; real testimonials milne par optional marketing addition hai. |
| ⚪ Not needed here | **Blog post** — An opportunity to show off some amazing content to convert an unsure lead | Blog promotion registration complete karne ke liye needed nahi. |
| ⚪ Not needed here | **Billing plans and trial period (if payment is involved)** — Clearly define the length of the trial period and when they will be charged | Signup par payment/trial purchase nahi; marketplace ka demo checkout separately audited hai. [A1, M1] |

### 3. [Resetting password — Flows](https://www.checklist.design/flows/resetting-password)

**Scope:** AuthCard forgot/reset branch; email/SMS deliveries submit nahi ki gayi.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟢 Present | **Place reset link close to password field** — Style it as a link to show it is clickable | Forgot password link password ke baad placed hai. [A1] |
| 🟢 Present | **Ask for account details to verify** — In this case it's usually the email address that's requested, because it can recognise your account and be the channel the link is securely sent to. Note: If the user already entered their email address on the previous login page, that can be prefill this field and speed up the flow! | Existing identifier reset email field mein reused hota hai. [A1] |
| 🟢 Present | **Show information has been sent** — Based on the account information provided in Step 2, explain how they can continue. If an email was provided, send an email for the next step. If a mobile number was provided, send a code or link to open. | Successful request par notice aur reset-code form render hote hain. [A1] |
| ❔ Can’t tell | **The message sent explains next steps** — This could be a link to a page that allows the user to reset their password. It could also be a code for the user to provide on a page to verify their account, to then reset their password. | Actual received email/SMS copy inspect nahi hui; delivered reset message ka redacted sample next-step wording verify karega. |
| 🟡 Partially present | **Reset the password!** — Whether it's a verification code or a link to click behind an email address, the next page should be a clear text field to enter a new password. You can provide guidelines if you have requirements for the password to pass a threshold of strength to be accepted. | Code aur new-password fields hain; new password mein reveal toggle aur visible requirements add karo, sirf validation failure par message aata hai. [A1] |
| 🟢 Present | **Password successfully reset** — After the password has been reset, indicate the successful and push their momentum to their initial intent: logging in. | Successful reset ka message Sign In par lautata hai: “Password updated. Sign in with your new password.” [A1] |

### 4. [Verifying account — Flows](https://www.checklist.design/flows/verifying-account)

**Scope:** Default email confirmation branch plus PhoneOtpForm structure; live delivery not tested.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟢 Present | **Establish a trigger point** — Clearly indicate when verification is required, giving context as to why verification is necessary. It is common to verify the email or phone number used for account creation, because this is ensuring the person with access to those details is the same person creating the account. | Account creation ke baad email confirmation required hone ka notice/code step hai. [A1] |
| 🟢 Present | **Method selection (optional)** — Depending on the level of sophistication you want to offer, you can make multiple verification methods available (email, SMS, authenticator). The common default is what the user is using to sign up with e.g. if signing up with email address, send code to email. | Email ya mobile identifier ke basis par method choose hota hai; dedicated authenticator is signup verification ke liye required nahi. [A1] |
| 🟢 Present | **Confirm delivery and contact information used** — Display the email address or phone number where the verification will be sent so the user can see it is the correct destination. That way if they have not received a code and the contact information provided was incorrect, they can see this, go back, and enter the correct value. | Confirmation label destination email dikhata hai; form par wapas jaakar identifier correct kiya ja sakta hai. [A1] |
| 🟢 Present | **Ability to input verification code** — The input field can be intuitive to show a field per digit, but the default input field is perfectly accessible. | Six-digit numeric input, length restriction aur one-time-code autocomplete email confirmation mein hain. [A1] |
| 🟡 Partially present | **Incorrect value (and resend option)** — Provide specific error messages for different failure scenarios and clear next steps: Expired code: offer link to send a new code Incorrect code: ask to check email/SMS again or offer link to send new code Too many incorrect attempts: contact support team or wait for defined time period before trying again | Error feedback aur resend action hain; default email resend mein cooldown/wait-time UI nahi. Expired/attempt-limit scenarios ke messages real error fixtures se verify karo. [A1] |
| 🟢 Present | **Verification success state** — Display clear confirmation when verification succeeds and continue to next step of interface. | Verified result apply hota hai aur “Email confirmed! Opening your dashboard…” feedback defined hai; visibility duration runtime mein check karni hai. [A1] |

### 5. [Onboarding — Web app](https://www.checklist.design/web-app/onboarding)

**Scope:** OnboardingPage: role-specific three-step setup.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟢 Present | **Progress indicator** — An indication of how many steps are involved and where the user currently is in the sequence | Step n of 3 text aur progress dots implemented hain. [O1] |
| 🟢 Present | **Welcome message** — A brief message acknowledging this is a new experience and orienting the user toward what the product does. | Welcome message product aur profile setup ka reason batata hai. [O1] |
| 🟡 Partially present | **Account setup** — The minimum information needed to personalise the experience, gathered at the start | Role-based fields hain; teacher qualification/experience compulsory hain, par first use ke liye optional/deferred karne ka option nahi. [O1] |
| 🟡 Partially present | **Product highlights** — Key features introduced through short contextual tips or a visual walkthrough | Role cards short feature descriptions dete hain, lekin contextual walkthrough/first-use tips nahi. [O1] |
| 🟡 Partially present | **First action prompt** — A clear prompt directing the user to an action or feature | Continue to role dashboard clear hai; first useful task, jaise first test/start study/link child, finish step se directly prompted nahi. [O1] |
| 🟡 Partially present | **Completion confirmation** — A clear acknowledgement that setup is complete, transitioning the user into the main product | Review aur “Setting up…” state hain; completed acknowledgement ke bina main portal transition hota hai. [O1] |

### 6. [Multi-step form — Web app](https://www.checklist.design/web-app/multi-step-form)

**Scope:** OnboardingPage, same flow ko form-completeness lens se separately check kiya.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟢 Present | **Progress indicator** — A clear visual showing how many steps exist and which one the user is currently on | Three-step progress text present hai; step names add karna useful hoga. [O1] |
| 🟡 Partially present | **Step heading and context** — A clear title and brief context for each step, so users know what they are being asked to provide. | Global setup heading aur field labels hain, lekin har step ka named heading/context nahi. [O1] |
| 🟢 Present | **Field grouping** — Each step containing only fields that belong together logically e.g. phone and email for contact details | Name/role, role-specific details, then review logically separated hain. [O1] |
| 🟡 Partially present | **Step-level validation** — Validation happening at each step before the user proceeds, not surfaced all at once at the end | next() name/teacher/institution required fields check karta hai; parent ID format final submit tak deferred hai. [O1] |
| 🟢 Present | **Back navigation** — The ability to return to a previous step to review or change answers without losing subsequent progress | Back buttons component state retain karte hain; previous answers erase nahi hote. [O1] |
| ⚪ Not needed here | **Save and resume** — The ability to save progress and return to the form later | Short three-step setup mein save/resume mandatory nahi; future longer institution setup ke liye revisit karo. Current draft reload par persist nahi hota. [O1] |
| 🟡 Partially present | **Final review step** — A summary of all entered information before final submission, giving the user a chance to review and edit | Final review name/role aur kuch details dikhata hai; teacher qualifications/experience aur institution contacts jaise entered fields omit hote hain. [O1] |

### 7. [Dashboard — Web app](https://www.checklist.design/web-app/dashboard)

**Scope:** StudentDashboard primary; role dashboards aur history/goal links source-sampled.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟡 Partially present | **Welcome state** — A brief summary of what's happened since the last visit immediately re-orients returning users | Personal greeting aur goal/study snapshot hain, lekin last visit ke baad kya change hua explicit recap nahi. [D1] |
| 🟢 Present | **Key metrics** — The numbers most relevant to the user's goals, readable without leaving the home screen | Syllabus, recent CBT accuracy, daily goals aur PYQ counts state se derive hote hain; daily/recent context labels present hain. [D1] |
| 🟡 Partially present | **Recent activity** — The most recently created or updated items, enabling users to resume work without hunting | Dashboard recent CBT accuracy summarize karta hai, lekin resumable recent-attempt/activity list nahi. Detailed history separate screen mein hai; homepage par direct recent-item links add karo. [D1, R2] |
| 🟡 Partially present | **Needs attention** — Time-sensitive items requiring a decision, surfaced here instead of buried in another view | Live daily goals hain, lekin Smart Spaced Repetition card ka “Due Today: Ray Optics” aur “In 2 Days: Aldol…” hardcoded hai, learner schedule se derived nahi. Real due tasks show karo, otherwise honest empty state. [D1] |
| 🟢 Present | **Quick actions** — Shortcuts to the most common tasks, accessible without navigating away. | PYQ, revision, test series, syllabus aur goals ke shortcuts hain. [D1] |
| 🟢 Present | **Empty state** — The state shown when there is nothing to show yet, with a clear first action | No-attempt/no-goal text aur study/test launch actions hain; realistic-looking fake results ko source-level pass nahi maana gaya. [D1] |
| ⚪ Not needed here | **Layout control (if applicable)** — Controls to show, hide, or reorder widgets so the home screen matches how the user works | Fixed role-based dashboard ko widget rearrangement ki current requirement nahi; customization absence failure nahi. |

### 8. [Account — Web app](https://www.checklist.design/web-app/account)

**Scope:** ProfileModal, visible profile editor/contact/security controls.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟡 Partially present | **Profile photo** — A way for users to upload or change their profile image | Avatar display/fallback hai, lekin ProfileModal mein photo upload/change action nahi. User apni image update nahi kar sakta. [P1] |
| 🟢 Present | **Display name** — The name shown to other users or across the product interface e.g. username, email address, first and last name | Name display aur editable profile draft available hain. [P1] |
| 🟢 Present | **Account details** — Fields for email address, phone number, job title, or other relevant identifying information based on the product and information collected | Contact details, missing email/mobile verification aur role-specific details available hain. [P1] |
| 🔴 Missing | **Linked accounts (if applicable)** — A view of which third-party accounts are connected for sign-in or data access, with ability to disconnect | Google sign-in supported hai lekin connected sign-in providers ki list/disconnect controls profile mein nahi. Recovery method samajhna mushkil hota hai. [P1, A1] |
| 🟡 Partially present | **Save confirmation** — Clear feedback that changes have been saved, either inline or as a toast | Saved flash present hai, par handleSave immediate state update ke baad show karta hai; device-save aur cloud-sync acknowledgement separate nahi. [P1, P2] |
| 🟢 Present | **Delete or deactivate account** — Options to deactivate or permanently delete the account, clearly separated from other settings | Separated danger area mein Delete My Account, consequences aur password/OTP confirmation implemented hain. [P1] |

### 9. [Deleting account — Flows](https://www.checklist.design/flows/deleting-account)

**Scope:** ProfileModal → deleteCurrentUserData, inspected only; koi deletion nahi ki.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟢 Present | **Show a link to delete account** — Don't make this difficult. This link should be visible in the profile or settings of a product. It should also be available in the support area. | Profile ke danger section mein clear Delete My Account action hai. [P1] |
| ⚪ Not needed here | **Politely ask for feedback** — It helps to know why somebody is choosing to leave. But, it should not be pressured or forcefully asked. Convey the request feedback to improve other people's experience and to also consider their personal reasons. | Exit feedback optional hai; bina survey ke direct deletion user ke liye less friction hai. |
| 🟢 Present | **Explain what it means to delete the account before confirming** — Be clear with what happens to the account and the information in it should a user close. Is all the data permanently deleted? Can they come back and restore their account? Is the deletion immediate, or can they use their account until a certain date? | Permanent deletion aur affected test/bookmark/progress data ka warning, cancel aur identity confirmation available hain. [P1] |
| 🔴 Missing | **Confirm account has been deleted** — Now that their account is deleted and it's finally complete, embrace that! Be comfortable acknowledging they have left. Do not show any passive aggressiveness. | Success ke baad session clear karke login dikhaya jata hai, lekin account-deleted confirmation nahi. User ko deletion aur accidental logout ka farq nahi dikhta. [P1, P3] |

### 10. [Saving changes — Flows](https://www.checklist.design/flows/saving-changes)

**Scope:** ProfileModal profile edits; password-change form separate flow hai.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟢 Present | **Show action that enables change** — There should be an action to enable information to be updated. It may be automatically editable, but that can be riskier for some software. If it is read-only by default, then a button can trigger the editable version to then update and save. | Profile read-only by default hai; Edit action draft editor kholta hai. [P1] |
| 🔴 Missing | **Disable save action until changes are made** — An action should be visible as a source of confirming changes to be saved - this is usually a button. Initially, the action can be disabled. It indicates no changes have been made, and there is nothing to save. A common location for this action is in the navigation above the fold, so it's always visible over the content. Another option is after all the content that's editable. | Save Changes button unchanged draft par bhi enabled hai; dirty-state guard nahi. User ko pending edits ka clear signal nahi. [P1] |
| 🔴 Missing | **State changes to active once a change is made** — In the example, we've changed the email address, which means a change is waiting to be saved. Changing the button state to active brings the user's attention to the action. | Draft change hone par dedicated inactive→active save transition nahi; button pehle se active hai. [P1] |
| 🟡 Partially present | **Action changes to loading state when pressed** — Now that the changes are being saved, you want to show that action is in progress. You can do so with a loading spinner in the action, as the user's view will be on that element. | Local state update instant ho sakta hai, lekin cloud save pending state/acknowledgement isi action par exposed nahi. Cloud mode mein Saving/Syncing state do. [P1, P2] |
| 🟡 Partially present | **Notify changes have been saved** — The page will reload or update, and this is the critical part. The user should now be informed that their changes have been saved. They can now safely leave the page, knowing the details are locked in until they choose to change them again. | Saved message hai, lekin cloud-confirmed save ka proof nahi; “Saved on this device / Syncing / Synced / Retry” distinction needed hai. [P1, P2] |

### 11. [Showing input error — Flows](https://www.checklist.design/flows/showing-input-error)

**Scope:** AuthCard + OnboardingPage; checklist blur convention ko universal requirement nahi maana.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟢 Present | **Keep the input in default state** — The text field should be checked for errors only after the information has been entered. | Blank inputs initial state mein error alert show nahi karte; required checks submission/next par aate hain. [A1, O1] |
| 🟡 Partially present | **Allow user to enter information** — Let the user type without interruptions and submit the information aka don't assess as changes are made. | Typing generally uninterrupted hai, lekin signup password validity text each keystroke par amber feedback deta hai; requirements ko neutral help rakhna better hai. [A1] |
| 🟡 Partially present | **Signal error after loss of focus** — After the input has lost focus (user has clicked another element), the field should be assessed. Looks like we have an error here! In this case, explain why the error happened, and what is required to resolve it. For accessibility, combine the text with a visual icon that indicates an error was found. | Submit/Next validation supported alternative hai, lekin field-specific association, aria-invalid aur error-summary focus missing hain; blur validate karna compulsory nahi. [A1, O1] |
| 🟡 Partially present | **Return to default state upon reattempt** — Once the user focuses on the field again, the error message should disappear. If there is an error again, the process will simply repeat until they are able to continue. | Identifier edit/mode change messages clear karte hain; password/name correction par errors consistently clear/revalidate nahi hote. [A1, O1] |

### 12. [Input Field — Design system](https://www.checklist.design/design-system/input-field)

**Scope:** AuthCard, onboarding, PYQ filters aur profile editor sampled; visual readability pending.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟢 Present | **Input field** — Interactive text field for user to enter their data into | Native editable inputs aur controlled values present hain; device text readability source se certified nahi. [A1, O1, F1, P1] |
| 🟡 Partially present | **Label** — Stating what information the user is meant to provide | Default auth ke several inputs aria-label use karte hain; onboarding/profile labels often htmlFor/id se linked nahi, aur PYQ search/selects placeholder/options par depend hain. Persistent associated labels do. [A1, O1, F1, P1] |
| 🟢 Present | **Placeholder text** — Text inside the input field acting as an example of what you want the user to enter | Email, name, question, topic aur code examples implemented hain; placeholder visual contrast pending hai. [A1, F1] |
| 🟡 Partially present | **Data format** — Set text fields to allow the relevant text values e.g. numeric only for phone number | OTP numeric input aur password autocomplete good hain; combined identifier inputMode=email phone typing mein bhi email keyboard request karta hai. [A1] |
| 🟢 Present | **Illustration or icon** — A visual cue can help break up a long list of text fields | Auth mein email/lock/name icons fields distinguish karte hain; icon text label ka substitute nahi. [A1] |
| 🟡 Partially present | **Hint** — Elaborate on the title of the text field incase a user struggles to know what to enter | Identifier/password guidance hain, par several institution/contact/academic fields mein optional/required aur format help consistent nahi. [A1, O1, P1] |

### 13. [Chat — Web app](https://www.checklist.design/web-app/chat)

**Scope:** DoubtChatSystem; no messages sent or accounts opened.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟡 Partially present | **Message thread** — A chronological display of messages in the conversation, with the most recent at the bottom | Chronological feed aur bottom scroll hai, lekin every message-count change par unconditional scrollTo bottom hota hai; history padhte user ko interrupt karega. Near-bottom guard + new-message affordance do. [C1] |
| 🟡 Partially present | **Message input** — A text field for composing and sending messages, with support for multi-line input | Main composer input type=text hai, textarea nahi; multi-line doubts/Shift+Enter compose supported nahi. Formula-attachment textarea main message composer ka replacement nahi. [C2] |
| 🟢 Present | **Sender identification** — The sender's name and avatar displayed alongside each message, making the conversation easy to follow | Sender name/avatar, ownership styling aur grouped message presentation implemented hain. [C3] |
| 🟡 Partially present | **Timestamps** — When each message was sent, using relative time for recent messages and a full timestamp for older ones | msg.timestamp render hota hai, par this UI mein old messages ke liye explicit full-date treatment nahi; representative multi-day thread screenshot/data check karo. [C3] |
| 🟡 Partially present | **Read receipts** — An indicator showing whether the other participant has seen a message. | “Seen by the other side” later incoming message se infer hota hai, actual read acknowledgement se nahi. Reply activity ko Seen label mat do. [C3] |
| 🟢 Present | **File and media sharing** — The ability to attach images, files, or links within the conversation, and show those attachments within the conversation | Images/files/audio/formula/question attachments aur previews implemented hain; actual upload/delivery untested hai. [C3] |
| 🟢 Present | **Reactions** — Emoji reactions on individual messages as a lightweight way to respond without sending a full reply | Individual message emoji reactions aur counts implemented hain. [C3] |

### 14. [Analytics — Web app](https://www.checklist.design/web-app/analytics)

**Scope:** StudyAnalyticsView + nested PerformanceTrendsAnalytics.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟡 Partially present | **Date range selector** — A date picker with shortcuts for today, last 7 days, last 30 days, this month, and custom range | Day heatmap aur recent 5/10/all attempts available hain; consistent today/7/30/custom date range nahi. [AN1, AN2] |
| 🟢 Present | **Headline metrics** — The most important numbers displayed as prominent headline figures | Study time, streak, consistency aur test metrics source-derived headline tiles mein available hain. [AN1, AN2] |
| 🟡 Partially present | **Charts with labels and axes** — Visualisations with clearly labelled axes, a legend where needed, and readable tick marks | Performance charts mein X/Y axes/legend hain; study mini-bars mostly hover values par depend hain. Labels exist, readability/touch/keyboard access still needs rendered checks. [AN1, AN2] |
| 🟡 Partially present | **Period comparison** — A percentage or absolute change indicator showing how each metric has moved relative to the prior period | Growth first vs last attempt in selected window compare karta hai, prior equal-length period nahi; label comparison basis explicitly explain kare. [AN2] |
| 🟡 Partially present | **Segment breakdown** — The ability to slice a metric by properties e.g. channel, device, geography, or another attribute | Subject/source breakdown charts hain, par ek shared interactive segment filter all metrics par nahi. [AN1, AN2] |
| 🟡 Partially present | **Last updated indicator** — A visible timestamp or refresh button showing when the data was last updated (if it is not automatically refreshing) | Study stats context changes ke saath update hote hain; backend performance fetch ki freshness visibly indicated nahi. “As of”/refresh affordance do. [AN1, AN2] |
| 🟡 Partially present | **Loading and empty states** — Skeleton loaders while data is fetching, and a contextual message when no data exists for the selected range | No-tests/no-session states present hain; fetching/loaded-empty distinction consistent skeleton/status treatment ke saath nahi. [AN1, AN2] |

### 15. [Report View — Web app](https://www.checklist.design/web-app/report-view)

**Scope:** TestResultView plus test history; single-attempt educational report, business date-range report nahi.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟢 Present | **Report metadata** — The title, author, date range, and when it was generated, providing enough context to make sense of the data outside the platform | Test title, candidate, exam aur completion timestamp report context dete hain; one attempt ke liye broad date range needed nahi. [R1] |
| 🟢 Present | **Summary or key findings section** — A brief narrative or set of highlights at the top, before the detailed data | Score/accuracy/correctness summary detailed solutions se pehle hai. [R1] |
| 🟢 Present | **Data visualisations** — Charts, tables, and graphs that make the data easier to interpret | Subject breakdown, result figures aur review content implemented hain; graph readability not visually verified. [R1] |
| 🟢 Present | **Filter capabilities** — The ability to click into a chart or row to explore the underlying data in more detail | Subject aur correct/incorrect/unattempted filters detailed question review narrow karte hain. [R1] |
| 🟢 Present | **Export to PDF, CSV, or spreadsheet** — Download options for sharing or further analysis outside the platform | PDF scorecard export action wired hai; actual exported PDF inspect nahi kiya. [R1] |
| 🟡 Partially present | **Table of contents** — Sections and headings laid out for readers to navigate to specific areas of the report if needed | Named sections hain, lekin long question-by-question report ke liye jump links/contents nahi. Exam-length reports mein section navigation useful hai. [R1] |

### 16. [Search Results — Web app](https://www.checklist.design/web-app/search-results)

**Scope:** PYQExplorer primary; marketplace comparison explicitly noted.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟢 Present | **Search input** — A search field at the top of the results, pre-filled with the current query so it can be refined without starting over | Search field current query retain karta hai aur results ke above hai. [F1] |
| 🟢 Present | **Result count** — How many results were found for the query | PYQ heading filteredQuestions.length incl. zero dikhata hai. Marketplace header total inventory dikhata hai, filtered count nahi. [F1, M1] |
| 🟢 Present | **Result items** — Each result shown with enough to identify it — title, type, image, and a snippet of the matching content | Question text, chapter/exam metadata aur answer actions identify result; marketplace title/type/author cards hain. [F1, M1] |
| 🟢 Present | **Result type indicators** — A label or icon marking what kind of item each result is (document, person, project, message) | PYQ ek question-only collection hai; subject/exam metadata relevant distinctions dete hain. [F1] |
| 🟢 Present | **Filters** — The ability to narrow results by category, date, status, or other relevant values | Subject, exam, year aur difficulty filters implemented hain. [F1] |
| 🔴 Missing | **No results state** — The state shown when a query returns no matches, ideally with suggestions for what to try instead | PYQ filtered list empty hone par dedicated no-results message/reset CTA nahi; zero count alone user ko next step nahi batata. [F1] |
| ⚪ Not needed here | **Recent searches** — A list of the user's previous queries, shown when the search field is focused but empty | Focused PYQ search mein stored search history must-have nahi; query editable hai, so this is optional enhancement. |

### 17. [Filtering items — Flows](https://www.checklist.design/flows/filtering-items)

**Scope:** PYQExplorer primary; Bookmarks/Marketplace ke good patterns compare kiye.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟢 Present | **Show action near item collection** — Place above or beside the collection it affects, using a recognizable icons and/or label. | PYQ filter bar affected question list ke above hai. [F1] |
| 🟢 Present | **Show available filter options** — When the action is triggered, filter options can either be shown on the same page for immediate feedback, or on another page. This should be dependent on the amount of filtering that is possible, and whether you think the user is likelier to tweak filters ongoing, or apply several and then view results. It's also worthwhile considering a filtering priority order, with the most common options filtered sitting at the front. | Subject pills aur exam/year/difficulty selects directly available hain. [F1] |
| 🟢 Present | **Consider different filter types** — The standard filter is a multi-select option picker. But certain properties can benefit from a different way of managing the filtering. There's sliders, checkboxes, dropdowns and others to consider. Each property should be considered, asking yourself what feels like the easiest way to change this value. | Categorical fields ke liye native selects aur subject pills appropriate hain; numeric slider ki need nahi. [F1] |
| 🟡 Partially present | **Show active filters clearly when applied** — On the item collection page, display which filters are currently applied. You can also choose to have a high level active state applied to the filter action to imply it is in use, if you find showing all applied filters is too cluttered. | Selected dropdown values aur pill styles active filters expose karte hain; subject button state assistive tech ko aria-pressed/selection semantics se nahi milti. [F1] |
| 🟡 Partially present | **Provide easy filter removal** — Let users clear individual filters or all filters at once to allow easier refining of their results. | Individual selects All par reset ho sakte hain, par PYQ clear-all control missing hai; marketplace empty state mein clear filters present hai. [F1, M1] |
| 🟢 Present | **Show result count** — Not a must have, but this can be handy where it is meaningful for users to see what the total results value has reduced to. It will help users feel if their result is too narrow or broad, directing them to either add or remove filters. | PYQ filtered count updates in heading. [F1] |
| 🔴 Missing | **Empty state** — It's possible that a combination of filters can product no results. Explain this clearly and suggest adjusting or clearing filters to see results. | No matching questions par explanation aur clear/broaden suggestion missing hai; users blank list par ruk jaate hain. [F1] |

### 18. [Empty State — Web app](https://www.checklist.design/web-app/empty-state)

**Scope:** Shared EmptyState + real usages in history/bookmarks/study/PYQ/marketplace.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟢 Present | **Illustration or icon** — A visual that signals the empty state and gives the screen some personality, rather than feeling broken | Reusable icon fallback aur contextual study/library icons implemented hain. [E1, F2, M1] |
| 🟡 Partially present | **Clear heading** — A short, plain-language title naming what's missing | Bookmarks first-use vs no-match clear hai; shared default “Nothing here yet” generic hai aur PYQ mein dedicated empty heading nahi. [E1, F1, F2] |
| 🟡 Partially present | **Supporting description** — A brief explanation of what belongs in this space, most useful for first-time users | History/study useful descriptions dete hain; analytics ka “better than lying to yourself…” empty copy student ko blame karta hai—neutral next-step wording use karo. [R2, AN1] |
| 🟡 Partially present | **Primary action** — A CTA pointing toward the next step: creating, importing, connecting etc | History mein Explore Test Series aur marketplace mein Clear filters hain; PYQ empty results CTA missing hai. [R2, M1, F1] |
| 🟡 Partially present | **Zero state vs. no-results state** — A distinction between a screen that is empty because nothing has been created versus one that returned no search or filter results | Bookmarks/forum distinguish zero-content and no-results; marketplace always “match your search” bolta hai even zero inventory par. [F2, S1, M1] |
| 🟡 Partially present | **Error state variant** — A separate variant for when content failed to load, as opposed to genuinely being empty | Global SyncErrorBanner cached-data/retry explain karta hai, lekin individual collections load failure vs empty consistent inline variant nahi dikhate. [E2, E1] |

### 19. [Notification Settings — Web app](https://www.checklist.design/web-app/notification-settings)

**Scope:** NotificationSettings: browser notifications, not a multichannel notification centre.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟢 Present | **Categories** — Notification types organised into logical groups e.g. product activity, mentions, billing, security, marketing | Daily challenge, reminders, streak, tests, achievements aur timer categories listed hain. [N1] |
| ⚪ Not needed here | **Channel selection** — Controls for which channel each notification type comes through e.g. in-app, email, push, or SMS | Current panel browser notifications only controls karta hai; nonexistent email/SMS channels dikhana needed nahi. [N1] |
| 🟡 Partially present | **Frequency controls** — Where applicable, controls for how often notifications arrive e.g. immediately, daily digest, or weekly summary. | Scheduled reminders labels aur quiet-hours window hai; user reminder time/frequency directly choose nahi kar sakta. [N1] |
| 🟡 Partially present | **Global mute** — A way to temporarily silence all notifications without having to turn each one off individually | Quiet hours scheduled silence dete hain, lekin Mute all / pause for 1h-today toggle nahi; har category separately toggle karni padti hai. [N1] |
| 🔴 Missing | **Save confirmation** — A clear indication that preference changes have been saved. | Preferences update hote hain, lekin saved/auto-saved feedback nahi. “Sent!” sirf test notification ka status hai, preference save ka nahi. [N1] |

### 20. [Modal — Design system](https://www.checklist.design/design-system/modal)

**Scope:** ProfileModal, AuthModal aur CBT submission modal; semantics accessibility section mein bhi mapped hain.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟢 Present | **Title** — Clear, simple text explaining the action of the modal | Profile, account aur test submission dialogs ke purpose-specific headings hain. [P1, U1, T1] |
| 🟢 Present | **Actionable item** — A button or link to continue or close the event | Edit/save/cancel aur Back to Test/Submit actions explicit hain. [P1, U1, T1] |
| 🟡 Partially present | **Close action** — A way to exit the modal | Close/Cancel buttons hain, lekin sampled modal roots mein dialog semantics, Escape dismissal aur managed focus absent hain; keyboard users ke liye exit incomplete hai. [P1, U1, T1] |
| ❔ Can’t tell | **Responsiveness** — Consider the size of the modal on different device sizes, and whether a modal is suitable on all | Responsive width/padding/scroll classes exist; 320–430px, keyboard-open aur zoom screenshots se clipping/usable exit verify hoga. [P1, U1, T1] |
| 🟢 Present | **Background change behind modal** — Darken, blur or lighten - change the background behind the modal to bring focus to it | Backdrop darkening/blur explicitly defined hai; actual prominence visual review pending hai. [P1, U1, T1] |
| 🟢 Present | **Description** — Incase they require more information to understand how to make their decision | Test submission counts/consequence text aur account sections decision context dete hain. [P1, U1, T1] |

### 21. [Tabs — Design system](https://www.checklist.design/design-system/tabs)

**Scope:** AuthCard plus analytics tabs; visual items not inferred from CSS alone.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟢 Present | **Labels** — Name of each tab | Create Account/Sign In aur Overview/Time/Patterns/Performance labels descriptive hain. [A1, AN1] |
| 🟢 Present | **Content area** — Where the content for the active tab is displayed | Selected state se corresponding content conditionally render hota hai. [A1, AN1] |
| ❔ Can’t tell | **Style** — How the active tab and inactive tabs differentiate visually, as well as the tab container overall | Active/inactive styles defined hain, lekin contrast and distinction screenshot ke bina pass nahi. Both states ke desktop/mobile captures chahiye. [A1, AN1] |
| 🟢 Present | **Item order** — Consider the arrangement of tabs to be ordered by popularity or familiarity | Authentication options together aur analytics overview first logical order hai; usage popularity analytics available nahi. [A1, AN1] |
| 🟡 Partially present | **States** — Default, active, hover are the key states | Selected/hover states CSS mein hain; auth tabs par arrow-key navigation, roving tabindex aur tab↔panel associations missing hain. [A1] |

### 22. [Loading — Design system](https://www.checklist.design/design-system/loading)

**Scope:** AppShell auth/lazy-view spinners + auth/CBT submit buttons.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟢 Present | **Visual indicator** — A clear representation that content is loading or in progress of change | Lazy view/auth loading spinners aur busy action indicators implemented hain. [L1, A1, T1] |
| 🟡 Partially present | **Text** — Explaining the loading state | Some actions show Setting up/Evaluating text, but AppShell auth and lazy-view fallback spinner-only hain; loading ka reason/status absent hai. [L1, O1, T1] |
| ❔ Can’t tell | **Time** — Determine how long the time between two actions must be to require a loading component | Slow-device/network timing measured nahi; throttled loading captures determine karenge ki indicator late/flashes ya indefinite hota hai. |
| 🟡 Partially present | **Accessibility** — Ensure your loading state can be clearly seen | Primary fallback spinners lack accessible status text/live announcement; contrast/light-theme visibility requires render checks. [L1] |
| ⚪ Not needed here | **Visuals** — Entertain the user with an illustration during the loading state | Short utility loading ke liye entertaining illustration zaroori nahi; clear status more useful hai. |

### 23. [Accessibility — Design system](https://www.checklist.design/design-system/accessibility)

**Scope:** Source-level accessibility assessment; WCAG certification ya screen-reader test result nahi.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🔴 Missing | **Target conformance level** — The WCAG conformance target the team has committed to documented and referenced in contribution guidelines. AA as a baseline for most products, with AAA achievable for specific criteria such as text contrast. | Reviewed project/docs mein explicit WCAG target/contribution acceptance criteria nahi mile; AA target aur test expectations document karo. [X1] |
| ❔ Can’t tell | **Colour contrast standards** — The contrast ratios verified across all text and interactive element colour combinations (4.5:1 for normal text, 3:1 for large text and UI components) | Computed contrast ratios measured nahi; dark/light screenshots and browser-computed styles needed for normal text, large text and UI states. |
| 🟡 Partially present | **Focus indicator design** — A visible, high-contrast focus indicator designed for every interactive component | Many fields have focus-border/ring styling, but PYQ selects focus:outline-none without replacement use karte hain; shared consistently visible focus treatment missing hai. [F1, X1] |
| 🟡 Partially present | **Keyboard navigation patterns** — Standard keyboard interaction patterns documented and applied consistently e.g. arrow keys for menus and listboxes, Enter and Space for activation, Escape for dismissal | Native buttons work by keyboard, but modal Escape/focus lifecycle and auth tabs/radio arrow-key behavior incomplete hain. [A1, P1, U1] |
| 🟡 Partially present | **ARIA pattern library** — Attributes that make web content accessible to those who use assistive technologies with roles, states, and properties defined for every interactive component pattern | Auth alerts/tab/radio states aur mobile nav landmark good starts hain; dialogs lack role/aria-modal and several form labels are unassociated. [A1, O1, P1, U2] |
| ❔ Can’t tell | **Screen reader testing** — Components tested with at least VoiceOver on Safari and NVDA on Chrome before shipping | VoiceOver/Safari aur NVDA/Chrome runs nahi kiye; checked source/docs mein test evidence nahi mila. Real AT sessions hi is row ko settle karenge. |
| ❔ Can’t tell | **Accessibility annotations in design** — A shared annotation kit used in design files to specify ARIA labels, roles, reading order, and focus behaviour | Figma/design annotations provided nahi; design file/annotation kit needed to assess this. |
| 🔴 Missing | **Accessibility in contribution guidelines** — Ensuring accessibility requirements are part of the component contribution checklist | Reviewed docs mein component contribution ka accessibility gate nahi mila; keyboard, labels, contrast, screen-reader and reduced-motion checks add karo. [X1] |

### 24. [Privacy — Website](https://www.checklist.design/website/legal-privacy)

**Scope:** LegalPages + unauthenticated gate in AppShell; UX/content review, legal opinion nahi.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟡 Partially present | **Privacy policy** — A clear document explaining what data is collected, how it is used, how long it is kept, and how users can request deletion | Privacy content exists, but retention period missing hai; AppShell login gate aur default signup mein legal links na hone se pre-signup access incomplete hai. [LG1, L1, A3] |
| 🟡 Partially present | **Terms of service** — The agreement governing use of the product (user responsibilities, acceptable use, limitation of liability) | Terms document exists, but default unauthenticated flow se accessible link/public rendering nahi; signup se pehle readable terms do. [LG1, L1, A3] |
| 🟡 Partially present | **Cookie policy** — A clear explanation of which cookies are used, what they do, and how users can control them | Cookies & Local Storage paragraph purpose/clearing batata hai; actual cookies/providers/controls inventory absent hai. [LG1] |
| 🟡 Partially present | **Last updated date** — A clear timestamp on every legal document so users know if they are reading the current version | “Last updated” shown hai, lekin new Date() current viewing day banata hai, actual revision date nahi. Fixed policy revision date use karo. [LG1] |
| 🔴 Missing | **Version history or changelog** — For products with engaged users, a log of what changed between policy versions — builds trust and reduces enquiries. | Policy revisions/change summary absent hai; dated concise changelog se material changes traceable banao. [LG1] |
| 🔴 Missing | **Contact for legal queries** — A dedicated email or address for data, privacy, or legal enquiries as required by most regulations. | “Contact us” wording hai, lekin legal/privacy email ya address nahi. Deletion/privacy queries ka actionable contact do. [LG1] |

### 25. [404 — Website](https://www.checklist.design/website/404)

**Scope:** NotFoundView inside authenticated shell; unknown URL routing not runtime-tested.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟢 Present | **Logo** — Either your complete logo or a symbol mark | Authenticated navbar brand remains; standalone not-found body search icon use karta hai. [U3, U4] |
| 🟢 Present | **Title** — Make it clear the user is on the 404 page | 404 · Page not found heading explicit hai. [U3] |
| 🟢 Present | **Description** — Explain why the user has landed on this page | Missing/moved page aur URL checking description present hai. [U3] |
| 🟡 Partially present | **Links to other pages** — Offer pathways to stick around | Go Home/Go Back available hain, but home hardcodes student dashboard rather than role-home; parent/teacher/admin recovery role-aware karo. [U3] |
| 🟢 Present | **Illustrations, patterns, visual flair** — This page is a great opportunity to show off your brand's personality | SearchX icon illustration role nibhata hai; additional decorative art needed nahi. [U3] |

### 26. [Checkout — Web app](https://www.checklist.design/web-app/checkout)

**Scope:** StudentMarketplaceView: explicitly unfinished DEMO purchase, real paid checkout nahi.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟢 Present | **Order summary** — A clear breakdown of what the user is purchasing (item names, quantities, and prices) | Demo confirmation title, author, type aur listed price summarize karta hai. [M1] |
| ⚪ Not needed here | **Total cost** — The final amount the user will be charged, including any taxes, fees, or discounts applied | Current flow no-charge demo hai; real final tax/fees/discount total payment launch se pehle required hoga. [M1] |
| ⚪ Not needed here | **Payment method** — Fields or options for entering payment details (card, PayPal, Apple Pay, or other available methods) | Provider UI intentionally “coming soon” hai; is unfinished demo ko working payment flow ya design failure nahi label kiya. Real purchase launch isse complete nahi maana ja sakta. [M1] |
| ⚪ Not needed here | **Billing and shipping address** — Fields for the user to enter or confirm their billing and delivery address | Digital demo material ki shipping nahi; billing collection real gateway requirements ke saath define karo. [M1] |
| ⚪ Not needed here | **Promo code** — A field to apply a discount code, positioned visibly within the order summary. | Promo program specified nahi, so coupon field required nahi. |
| ⚪ Not needed here | **Security indicators** — Visual signals that the transaction is secure e.g. lock icons, SSL badges, or recognised payment logos | No payment data collected; fake trust/security badges add mat karo. Gateway launch par factual indicators add karo. [M1] |
| 🟢 Present | **Confirmation step** — A final review before the payment is submitted, giving users a chance to check before committing | Cancel aur Confirm Demo Purchase ke pehle item review shown hai; live purchase test nahi kiya. [M1] |

### 27. [User Management — Web app](https://www.checklist.design/web-app/user-management)

**Scope:** InstitutionDashboard students/faculty tabs; IDs education-specific identifiers hain.

| Status | Checklist item — original description | Evidence / kya improve karna hai |
|---|---|---|
| 🟡 Partially present | **User list** — A table of all users showing name, email, role, and account status | Student list name/ID/batch/metrics dikhati hai; account/enrollment status column and consistent faculty status management missing hain. [I1] |
| 🟡 Partially present | **Invite user action** — A clear way to add new members by email, with an option to set their role before sending | Student ID-based add action acceptable domain alternative hai; full faculty/admin invite + permission choice flow this screen par nahi. [I1] |
| 🔴 Missing | **Roles and permissions** — The ability to assign and change what each user can see and do within the product | This management screen par per-member roles/permissions change controls nahi; navbar ka “switch role view” user-access management ka substitute nahi. [I1] |
| ⚪ Not needed here | **Pending invitation status** — A view of invitations sent but not yet accepted, with the option to resend or revoke | Reviewed institution ID-add flow direct enrollment hai, email invitation flow nahi; nonexistent pending email invites ki resend/revoke requirement impose nahi ki. If consent-based invitations are introduced, add this state. [I1] |
| 🔴 Missing | **Search and filter** — The ability to find users quickly by name, email, role or other additional user information that applies | Enrolled-student table mein name/ID search/filter control nahi; real school roster grow hone par users manually scan karenge. [I1] |
| 🔴 Missing | **Remove or deactivate user** — A clear way to revoke access, with a distinction between temporary deactivation and permanent removal | Student/faculty management rows mein revoke/deactivate/remove action nahi; departed members ko UI se manage karna incomplete hai. [I1] |

## Beyond the checklists — apni observations

1. **Mobile AI button is offered where the assistant is not mounted.** `App.tsx` ke `NO_ASSISTANT_VIEWS` mein `doubt-chat`, `chat`, `teacher-doubts`, `cbt-engine`, `cbt-live` excluded hain. `MobileBottomNavigation.tsx:16–17,104–108` sirf `cbt-live` par navigation hide karta hai aur AI button only `setIsAIAssistantOpen(true)` karta hai. Chat mein assistant open karne ka source path incomplete hai; chat se allowed destination par navigate karke open karo, ya honest disabled/hidden affordance. This is source-determined wiring; browser reproduction pending.
2. **Institution “View Progress” leads to a deliberately restricted screen.** `InstitutionDashboard.tsx:645–650` every student row se `setCurrentView('syllabus')` karta hai, while `SyllabusTracker.tsx:52–90` institution admins ko “Student Syllabus Micro-Tracking Restricted” screen dikhata hai. Existing privacy restriction weaken mat karo: action ko allowed cohort/report view tak route karo aur label accurately name karo, ya student-level progress action remove karo. Source mein this is a navigation/promise mismatch, not unauthorized access.

## Rendered / interaction verification still needed

In checks ko run kiye bina “poori website passed” bolna sahi nahi hoga. Screenshots visual checks settle karenge; delivery, focus, navigation aur persistence ko actual interaction test chahiye.

| Test | Expected evidence / acceptance |
|---|---|
| Responsive widths: 320, 375/390, 430, 768, 1024, 1440px | Auth, dashboard, PYQ filters, roster, profile, chat and CBT screenshots; no inaccessible clipping. `overflow-x:hidden` by itself is not a responsiveness pass. |
| Mobile keyboard + safe area | Chat composer, long profile form, OTP and confirm actions remain visible/reachable; fixed bottom nav cannot cover actions. |
| 200% zoom / 400% reflow | Main content and dialogs readable; no content loss; intentional table/map horizontal scroll has a usable container. |
| Both light and dark themes | Contrast measurement for text 4.5:1, large text/UI 3:1; include muted 8–11px labels, disabled, hover, error and focus states. |
| Keyboard-only navigation | Tab order, visible focus, native controls, auth tab/radio arrows, modal open/close/restore and chart/tooltip access. |
| Assistive technology | VoiceOver/Safari and NVDA/Chrome: labels, errors, status, dialog announcements, selected nav/tab state, charts/data alternatives. |
| Reduced motion | CSS rule exists; test motion/react, smooth scrolling, animated numbers and transitions with OS reduced motion enabled. CSS presence alone does not prove JS animation compliance. |
| Logged-out routes | Privacy/terms accessible without login; genuine unknown URL has intended not-found/recovery behavior. |
| Four roles | Student, parent, teacher and institution admin: home/back/forward, permissions visibility, role-correct empty state, progress context. Use authorized test accounts only. |
| Authentication and recovery | Invalid/expired OTP, resend wait, wrong password, Google cancel/error, remember-me, reset success; actual delivery messages must be reviewed. |
| Persistence & outages | Profile save on slow/offline/rejected request: device vs cloud acknowledgement; reload and cross-device check. Read-only source audit has not proved durability. |
| Chat history | Incoming message while scrolled up, multi-day timestamps, sending/failed delivery, actual read acknowledgement, long text and attachments. |
| Exams | Timer expiry, unanswered review, submit confirmation, navigation warning, scoring failure/retry and exported PDF; test only sandbox data. |
| Empty / loading / error states | Distinguish first use, restrictive filters, permissions, loading, offline cached data and failed sync—especially PYQs and marketplace. |
| Paid marketplace | Not ready for real payment sign-off: current checkout explicitly demo. Review real totals, payment failure/retry and receipt UX once gateway exists. |

**Next step:** Current live/preview URL plus authorized screenshots of logged-in role screens would allow visual follow-up. No passwords, OTPs, tokens or private student data should be shared in chat; redact personal data from screenshots. Interactive/destructive flows require a separate agreed test scope.

## Evidence index

Line references below refer to source at audit time; later changes may shift them. Source was inspected using read-only file/range/search commands. No build/unit test/accessibility automation was run for this documentation-only assessment; those would not substitute for rendered UX evidence anyway.

- **[A1]** [src/components/auth/AuthCard.tsx](../src/components/auth/AuthCard.tsx), lines 82–109, 127–268, 324–371, 380–802 — Default auth, messages, controls and recovery.
- **[A2]** [src/services/authService.ts](../src/services/authService.ts), lines 58–77 — rememberMe default and session storage selection.
- **[A3]** [src/components/auth/LoginPage.tsx](../src/components/auth/LoginPage.tsx), lines 102–438 — Default/standalone selection, OAuth recovery, brand and footer.
- **[O1]** [src/components/auth/OnboardingPage.tsx](../src/components/auth/OnboardingPage.tsx), lines 25–406 — Step state, validation, required data, review and finish.
- **[D1]** [src/components/dashboard/StudentDashboard.tsx](../src/components/dashboard/StudentDashboard.tsx), lines 25–193, 265–773 — Derived metrics, welcome, goals, quick actions and recent tests.
- **[D2]** [src/components/dashboard/ParentDashboard.tsx](../src/components/dashboard/ParentDashboard.tsx), lines 120–473 — Parent portal tabs, linking and reports.
- **[P1]** [src/components/modals/ProfileModal.tsx](../src/components/modals/ProfileModal.tsx), lines 166–247, 311–388, 419–650, 1180–1201, 1307–1620 — Profile view/editor, save, security, deletion and modal.
- **[P2]** [src/context/AppContext.tsx](../src/context/AppContext.tsx), lines 1614–1625, 2006–2008 — Profile/institution state update methods.
- **[P3]** [src/context/AppContext.tsx](../src/context/AppContext.tsx), lines 1972–2003 — Deletion completion, session reset and login transition.
- **[C1]** [src/components/chat/DoubtChatSystem.tsx](../src/components/chat/DoubtChatSystem.tsx), lines 220–233 — Unconditional new-message bottom scroll.
- **[C2]** [src/components/chat/DoubtChatSystem.tsx](../src/components/chat/DoubtChatSystem.tsx), lines 1660–1683 — Single-line main message composer.
- **[C3]** [src/components/chat/DoubtChatSystem.tsx](../src/components/chat/DoubtChatSystem.tsx), lines 1240–1565 — Sender, attachments, timestamps, inferred Seen and reactions.
- **[AN1]** [src/components/analytics/StudyAnalyticsView.tsx](../src/components/analytics/StudyAnalyticsView.tsx), lines 57–135, 210–370, 550–711 — Study stats, tabs, heatmap, empty copy and bar charts.
- **[AN2]** [src/components/dashboard/PerformanceTrendsAnalytics.tsx](../src/components/dashboard/PerformanceTrendsAnalytics.tsx), lines 42–80, 118–178, 312–345, 450–630 — Fetch, range selection, growth definition and chart labels.
- **[R1]** [src/components/test-engine/TestResultView.tsx](../src/components/test-engine/TestResultView.tsx), lines 8–140, 193–339 — Report context, summary, PDF export and review filters.
- **[R2]** [src/components/history/TestHistoryView.tsx](../src/components/history/TestHistoryView.tsx), lines 7–110 — History zero state, launch action and attempt cards.
- **[F1]** [src/components/pyq/PYQExplorer.tsx](../src/components/pyq/PYQExplorer.tsx), lines 15–46, 126–218 — Query/count/filter controls; direct map without no-result branch.
- **[F2]** [src/components/bookmarks/BookmarksView.tsx](../src/components/bookmarks/BookmarksView.tsx), lines 175–340 — Bookmark search/filter/reset and separate empty headings.
- **[E1]** [src/components/layout/EmptyState.tsx](../src/components/layout/EmptyState.tsx), lines 4–40 — Reusable icon/title/description/optional action API.
- **[E2]** [src/components/layout/SyncErrorBanner.tsx](../src/components/layout/SyncErrorBanner.tsx), lines 16–55 — Cached-data warning and soft retry UI.
- **[N1]** [src/components/settings/NotificationSettings.tsx](../src/components/settings/NotificationSettings.tsx), lines 22–157 — Categories, settings changes, test notification, quiet hours.
- **[U1]** [src/components/modals/AuthModal.tsx](../src/components/modals/AuthModal.tsx), lines 15–45 — Auth overlay structure and close action.
- **[U2]** [src/components/layout/MobileBottomNavigation.tsx](../src/components/layout/MobileBottomNavigation.tsx), lines 16–157 — Role-home navigation, tap target classes and AI button.
- **[U3]** [src/components/layout/NotFoundView.tsx](../src/components/layout/NotFoundView.tsx), lines 10–51 — Not-found recovery controls.
- **[U4]** [src/components/layout/Navbar.tsx](../src/components/layout/Navbar.tsx), lines 96–131, 165–240 — Role-aware logo destination and branding.
- **[T1]** [src/components/test-engine/CBTTestEngine.tsx](../src/components/test-engine/CBTTestEngine.tsx), lines 170–240, 891–960 — Navigation warning, error/empty states, submit dialog.
- **[L1]** [src/App.tsx](../src/App.tsx), lines entire file; AppShell, ViewFallback, NO_ASSISTANT_VIEWS — Auth gate, legal rendering, lazy states and assistant mounting.
- **[LG1]** [src/components/layout/LegalPages.tsx](../src/components/layout/LegalPages.tsx), lines 15–116 — Terms/privacy content, absent contact, runtime date.
- **[M1]** [src/components/marketplace/StudentMarketplaceView.tsx](../src/components/marketplace/StudentMarketplaceView.tsx), lines 12–end — Search, inventory, library, demo checkout and feedback.
- **[I1]** [src/components/dashboard/InstitutionDashboard.tsx](../src/components/dashboard/InstitutionDashboard.tsx), lines 137–201, 316–420, 604–701 — Institution enrollment, roster and row actions.
- **[S1]** [src/components/forum/ForumView.tsx](../src/components/forum/ForumView.tsx), lines 121–185, 402–460 — Forum search, no-result distinction and answers.
- **[X1]** [src/index.css](../src/index.css), lines 325–405 plus reviewed docs/ and component sources — Overflow and CSS reduced motion; no conformance/testing guideline found in reviewed material.

Additional sampled files: `src/components/study/{StudyHub,RevisionHub,NCERTHub,FlashcardStudio}.tsx`, `src/components/syllabus/SyllabusTracker.tsx`, `src/components/goals/DailyGoalsTracker.tsx`, `src/components/social/{FriendsView,StudyGroupsView}.tsx`, `src/components/mindmap/MindMapView.tsx`, `src/components/ai/AITools.tsx`, `src/components/dashboard/TeacherDashboard.tsx`, `src/components/settings/UserPreferencesSettings.tsx`, `src/components/layout/{Sidebar,OfflineIndicator,ErrorBoundary}.tsx`. These inventory samples do not imply full checklist-by-checklist review of every nested interaction.
