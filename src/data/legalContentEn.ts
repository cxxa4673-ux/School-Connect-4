/**
 * Legal pages — ENGLISH copy (source of truth for the English tab).
 *
 * Rules this file follows (owner instruction, 2026-10-02):
 *  - Simple, short sentences. A student or a parent should understand it in one
 *    reading. No heavy legal jargon.
 *  - Only what the product actually does. No promises we cannot keep.
 *  - NOTHING about how the platform is built or protected internally: no
 *    database/provider internals, no security mechanisms, no endpoints, no
 *    architecture hints. Security is described only in user-facing language
 *    ("we protect your data, never share your password").
 *  - Every page ends with its own page-specific Disclaimer + Acceptable Use /
 *    AI notice (see the last section of each document).
 *
 * Hindi copy lives in legalContentHi.ts; both are wired together in
 * legalContent.ts and rendered by components/layout/LegalPages.tsx.
 */

import type { LegalDoc, LegalDocId } from './legalContentTypes';

export const LEGAL_DOCS_EN: Record<LegalDocId, LegalDoc> = {
  /* ====================================================================== */
  /*                             PRIVACY POLICY                             */
  /* ====================================================================== */
  privacy: {
    id: 'privacy',
    title: 'Privacy Policy',
    tagline: 'What we collect, why we collect it, and how you stay in control.',
    updatedLabel: '2 October 2026',
    updatedISO: '2026-10-02',
    intro:
      'School-Connect is a study and exam-preparation platform for students, parents, teachers and institutions. This policy explains, in simple words, what information we take, why we take it, who can see it, and what you can do about it.',
    sections: [
      {
        id: 'summary',
        h: 'In one minute',
        b: [
          'Your data belongs to you. We do not sell it and we do not use it to run ads.',
          'We collect only what the platform needs to work — like your account details, your test attempts and the messages you send.',
          'You can see, correct or delete your data. Deleting your account removes your profile, your study record and the content you uploaded.',
          'When you use an AI feature, your question (and the image you attach, if any) is processed by our AI service partners so they can generate the answer.',
          'If you are under 18, please use School-Connect only with the permission and supervision of a parent or legal guardian.',
          'Questions about privacy? Write to support@school-connect.app.',
        ],
      },
      {
        id: 'scope',
        h: 'Who this policy is for',
        p: [
          'This policy applies to everyone who uses School-Connect: students, parents and guardians, teachers and authors, institution administrators, and visitors who are only browsing.',
          'It covers the app, the public pages of the platform, and the features inside them (tests, study material, chat, AI tools, the Book Store and institute discovery).',
        ],
      },
      {
        id: 'collect',
        h: 'What information we collect',
        p: ['We collect the following kinds of information:'],
        b: [
          'Account details you give us: your name, email address, mobile number (if you sign in with a mobile code), your role (student, parent, teacher or institution), class or batch, target exam, institution or coaching name, city, and your School-Connect ID.',
          'Optional profile details you choose to add: profile photo, bio, qualifications, subjects you teach, experience, blood group and similar fields. You can leave these empty.',
          'Sign-in information from Google or mobile sign-in: your basic profile details such as name, email address and profile picture, shared by that service.',
          'Your study record: test attempts, answers, scores, time taken, bookmarks, notes, syllabus progress, flashcards, mind maps, daily goals and revision history.',
          'Chat and community content: direct messages, class or group chats, doubt chats, files and photos you attach, voice notes, forum posts, and your friends and groups inside the platform.',
          'AI feature content: the questions and prompts you type, the images you upload to a question, the answers you receive, and simple usage counters we keep so that AI features stay available and fair for everyone.',
          'Book Store information: your orders, payment status, the material you bought, your ratings and reviews, and (for sellers) your earnings and payout details. Card, UPI or bank credentials are handled by the payment service or your UPI app — they are never stored by School-Connect.',
          'Institution listing details (institution administrators): the information you choose to publish, such as the institute name, address, phone number, batches, timings, seats, fees, facilities, results and reviews.',
          'Technical and safety information: your IP address, device and browser type, app version, error and crash reports, and limited diagnostic recordings of some sessions that help us find and fix bugs. These diagnostics are not designed to capture your password or your payment details.',
          'Your notification preferences, and whether you have read or dismissed important notices.',
        ],
      },
      {
        id: 'why',
        h: 'Why we use it',
        b: [
          'To create and run your account, and to keep you signed in.',
          'To run tests, calculate your score, and show you your result, analysis and revision plan.',
          'To power AI features such as explanations, notes, quizzes, flashcards and the AI mentor.',
          'To deliver chat, doubt sessions, voice and video calls, and community features to the people you are connected with.',
          'To show progress to the right people: your own dashboard, your linked parent, your teacher for the batch you are in, or your institution for the students it has enrolled.',
          'To keep the platform safe and fair — preventing misuse, cheating, spam, bullying and unauthorised access.',
          'To give you support when you write to us, and to fix bugs and improve the product.',
          'To handle orders, payments, refunds and seller payouts in the Book Store.',
          'To meet legal, tax and record-keeping duties that apply to us.',
        ],
      },
      {
        id: 'sharing',
        h: 'Who can see your information',
        b: [
          'You. You can open your profile and your study data at any time.',
          'Your linked people. A parent sees their child only after the student accepts the link. A teacher sees the batches they teach and the students in them. An institution administrator sees the students and faculty enrolled with that institution.',
          'People you talk to. Whoever is part of a chat, group, doubt thread or call can see what you send there.',
          'Our service partners. We use trusted companies for hosting and databases, sign-in, email and SMS delivery, AI processing, file storage, error monitoring, and payments. They process information only to provide those services to us — not for their own advertising.',
          'The public. Institute profile pages and their reviews are visible to everyone, including visitors who are not signed in. Forum posts and anything you choose to post publicly are also visible to others.',
          'Legal and safety authorities. We may share information if the law requires it, if a court orders it, or if it is genuinely needed to protect someone from harm.',
          'A future buyer of the business. If the platform is ever merged or sold, information may move with it. We will tell you before that happens and this policy will continue to apply.',
        ],
      },
      {
        id: 'public',
        h: 'What is public',
        p: [
          'Some parts of School-Connect are public by design, so please share carefully:',
        ],
        b: [
          'Institute profiles: name, city, address, phone number, batches, fees and facilities are shown in the public directory once the institute publishes them.',
          'Institute reviews: a review shows the reviewer name and role with a verified badge. Only enrolled students and parents can write one.',
          'Forum and community posts you choose to publish.',
        ],
        note:
          'Please avoid posting personal details such as your full address, ID numbers, bank details or a child\'s personal information on public pages.',
      },
      {
        id: 'never',
        h: 'What we never do',
        b: [
          'We do not sell your personal information.',
          'We do not show targeted advertising to children, and we do not use your study data for advertising.',
          'We do not ask for your password, OTP or card details over chat, email or phone. If someone asks, it is not us.',
          'We do not let other students see your scores, chats or profile unless you share them yourself.',
        ],
      },
      {
        id: 'ai',
        h: 'AI features and your inputs',
        b: [
          'When you use an AI feature, your question — and the image, if you attached one — is sent to our AI service partners so that a reply can be generated. Their own terms and privacy practices apply to that processing.',
          'Your AI conversations are saved in your account so you can reopen them later.',
          'AI answers can be wrong, incomplete or out of date. Treat them as a study helper, not as a final authority.',
          'Please do not type passwords, OTPs, bank or card details, or another person\'s private information into AI tools.',
          'For health, mental-health, legal or financial matters, always talk to a qualified professional or a trusted adult.',
        ],
      },
      {
        id: 'children',
        h: 'Children and students under 18',
        p: [
          'School-Connect is built for school and college students, so many of our users are under 18. We treat their data with extra care:',
        ],
        b: [
          'If you are under 18, you may use the platform only with the permission of a parent or legal guardian, and with their guidance.',
          'Parents and guardians are responsible for their child\'s account, for what the child posts, and for keeping the child\'s login details safe.',
          'We do not run behavioural tracking or targeted advertising for children.',
          'A parent can ask to see, correct or delete their child\'s information by writing to support@school-connect.app. We may ask for proof of the relationship before we act.',
          'When an institution enrols a student, the institution confirms that it has the authority and the necessary permissions to do so.',
          'If we learn that a child\'s data was collected without proper permission, we will remove it.',
        ],
      },
      {
        id: 'cookies',
        h: 'Cookies, browser storage and offline mode',
        b: [
          'We do not use advertising or cross-site tracking cookies.',
          'The app keeps you signed in and remembers your settings using your browser\'s own storage, and it stores some data on your device so that pages you already opened keep working when the internet is weak or unavailable.',
          'If you clear your browser storage, you may be signed out and the offline copy will be removed. Your account data stays safe on our side.',
          'If we ever turn on basic product analytics, it will be used only to understand how the product is used and to improve it — never to sell data or to target ads at children.',
        ],
      },
      {
        id: 'retention',
        h: 'How long we keep your data',
        b: [
          'We keep your account and study data for as long as your account is active.',
          'When you delete your account, we delete your profile, your study record, the content you uploaded and the messages you sent.',
          'Some records may be kept for a limited period where the law requires it, or where it is genuinely needed — for example order and payment records for accounts and tax, and safety records if there was a serious complaint. They are kept only for that purpose.',
          'Backups are refreshed regularly, so a deleted item may remain in a backup for a short time before it is overwritten.',
        ],
      },
      {
        id: 'rights',
        h: 'Your rights and choices',
        b: [
          'See what we hold about you, and get a copy of your profile and study data.',
          'Correct anything that is wrong — most details can be edited directly in your profile.',
          'Delete your account and data.',
          'Withdraw a permission you gave earlier, such as notifications.',
          'Ask us to stop using your data for something specific, where the law allows it.',
          'Complain to us, and to the appropriate authority, if you are not satisfied with our answer.',
        ],
        note:
          'To use any of these rights, email support@school-connect.app from your registered email address, or use the in-app settings. We usually reply within 7 working days.',
      },
      {
        id: 'delete-account',
        h: 'Deleting your account',
        p: [
          'You can delete your account from inside the app. For your safety, we first verify that it is really you — with your current password, or with a code sent to your registered email or mobile number.',
          'After deletion, your profile, study record, uploaded files and the messages you sent are removed, and you are signed out. Shared spaces such as a class group or a chat thread continue to exist for the other participants, but your account is no longer part of them.',
          'If your account was created through a school or coaching institute, please also inform that institution.',
        ],
      },
      {
        id: 'security',
        h: 'How we protect your data',
        b: [
          'We use industry-standard safeguards, restricted access and encryption while data travels between your device and our servers.',
          'Only the people who need to, get access to personal data, and only for their work.',
          'No online service can promise 100% security. Please use a strong password, never share your OTP or password, and sign out on shared devices.',
        ],
      },
      {
        id: 'transfers',
        h: 'Where your data is stored',
        p: [
          'We and our service partners may store and process information on servers located in India or in other countries. Wherever it is processed, we require the same standard of protection described in this policy.',
        ],
      },
      {
        id: 'changes',
        h: 'Changes to this policy',
        p: [
          'If we change how we handle personal data, we will update this page and change the date at the top. For important changes we will also show a notice in the app or send you an email, so you can review it before you continue using School-Connect.',
        ],
      },
      {
        id: 'plan-availability',
        h: 'Plan Availability & Pricing',
        p: [
          'School-Connect offers free and paid plans. Paid plans may be paused temporarily for maintenance, price updates, or feature changes. When a plan is paused, new purchases of that plan are blocked, but existing subscribers keep full access to their plan benefits until the end of their subscription period.',
          'Prices may change over time. Active subscribers keep the price they paid (grandfathering) until their subscription renews at the new price.',
        ],
        note: 'If you are in the middle of a purchase and the plan is paused, your payment will be processed at the price and plan shown at the time you started checkout.',
      },
      {
        id: 'analytics',
        h: 'Usage Analytics Collection',
        p: [
          'We collect anonymous, aggregated usage data to understand how our platform is used and to improve our services. This includes data such as how many users view a plan, how many start using free features, and how many upgrade to a paid plan.',
          'This data is collected at the plan and feature level. We do not collect sensitive personal information for analytics purposes. Your name, email, and other personal details are never included in analytics data.',
        ],
      },
      {
        id: 'contact',
        h: 'Contact us',
        p: [
          'For any privacy question, or to use your rights, write to support@school-connect.app. For anything involving a child\'s safety or privacy, please mention "Child safety" in the subject so it reaches the right person quickly.',
        ],
      },
      {
        id: 'disclaimer',
        h: 'Disclaimer, Acceptable Use and AI Notice (Privacy)',
        kind: 'disclaimer',
        b: [
          'This policy explains our data practices. It is not legal advice, and it does not create rights beyond those the law gives you.',
          'No online platform is completely secure. You are responsible for keeping your password and OTP private, and for the device you use. We are not responsible for a loss caused by someone else using your login details with your knowledge or because you shared them.',
          'Please do not upload or post another person\'s private information without their permission. If you do, we may remove the content and take action on the account.',
          'Information you post on public pages — an institute listing, a review, a forum post — can be seen, copied and shared by anyone. Share only what you are comfortable making public.',
          'AI answers are generated by machines. They can be wrong, and they are not a substitute for your teacher, your textbook, or a qualified professional. Your exam result depends on many things and is never guaranteed by an AI feature.',
          'Third-party services that you reach from School-Connect (for example an institute\'s own website) have their own terms and privacy policies. Please read them before sharing your information.',
          'If this policy is translated, the English version will prevail in case of any difference.',
        ],
      },
    ],
  },

  /* ====================================================================== */
  /*                          TERMS AND CONDITIONS                          */
  /* ====================================================================== */
  terms: {
    id: 'terms',
    title: 'Terms and Conditions',
    tagline: 'The rules for using School-Connect — written in plain language.',
    updatedLabel: '2 October 2026',
    updatedISO: '2026-10-02',
    intro:
      'These Terms are an agreement between you and School-Connect. By creating an account or using the platform, you accept them. Please read them once — they are short and simple on purpose.',
    sections: [
      {
        id: 'summary',
        h: 'In one minute',
        b: [
          'Use School-Connect honestly, for your own studies. Do not misuse it, and do not try to reach another person\'s data.',
          'If you are under 18, use it with the permission and supervision of a parent or legal guardian.',
          'Your content stays yours. You give us permission to host and show it so the platform can work.',
          'Never share exam papers that are live, sell someone else\'s material, or cheat in a real examination.',
          'AI features are a helper, not a guarantee. Always verify important answers.',
          'Book Store refunds are limited — the full rules are in the Refund Policy.',
          'We may suspend an account that breaks these Terms or puts other users at risk.',
        ],
      },
      {
        id: 'acceptance',
        h: '1. Accepting these Terms',
        p: [
          'By signing up, signing in or using any part of School-Connect, you agree to these Terms, our Privacy Policy and our Refund and Cancellation Policy. If you do not agree, please do not use the platform.',
          'If you use School-Connect on behalf of a school, coaching institute or other organisation, you confirm that you are allowed to accept these Terms for that organisation.',
        ],
      },
      {
        id: 'eligibility',
        h: '2. Who can use the platform',
        b: [
          'You must give correct information when you create your account — your real name, a working email address and, where asked, your correct role, class and institution.',
          'One account is for one person. Do not create accounts for others, impersonate someone, or share your login with a group.',
          'If you are under 18, you may use School-Connect only with the permission of a parent or legal guardian, and under their supervision.',
          'If you are a parent or guardian, you are responsible for your child\'s use of the platform, including anything the child posts or buys.',
          'We may ask you to confirm your details, and we may close accounts that contain false information.',
        ],
      },
      {
        id: 'account-safety',
        h: '3. Keeping your account safe',
        b: [
          'Keep your password and OTP private. Never share them with anyone, including someone who claims to be from School-Connect.',
          'Tell us immediately at support@school-connect.app if you think someone else has access to your account.',
          'You are responsible for activity that happens through your account until you tell us it is compromised.',
          'Sign out on shared devices such as a school computer or a friend\'s phone.',
        ],
      },
      {
        id: 'use',
        h: '4. Using School-Connect properly',
        p: ['School-Connect is for personal study and teaching. You agree not to:'],
        b: [
          'Try to break into, overload, probe or bypass the platform, or reach another user\'s account or data.',
          'Copy, scrape, bulk-download or resell the platform or the content on it, or use bots or automation to access it.',
          'Use unfair means in a test on the platform, or share a live or scheduled exam paper with anyone.',
          'Upload anything illegal, harmful, hateful, obscene, misleading or someone else\'s private information.',
          'Harass, bully, threaten or stalk another user, or use the chat and community features to harm someone.',
          'Pretend to be another person, a teacher, an institution or School-Connect itself.',
          'Share your paid content, or copyrighted material you do not own, with others.',
          'Use AI tools to create content that is illegal, harmful or intended to deceive.',
        ],
        note:
          'Breaking these rules can lead to content removal, account suspension or permanent termination, and — where the law requires it — a report to the authorities.',
      },
      {
        id: 'your-content',
        h: '5. Your content',
        b: [
          'You own the content you create — your notes, questions, tests, posts and messages.',
          'You give School-Connect a limited permission to store, show and share that content inside the platform, so that the features work — for example showing your doubt to your teacher, or your notes to the students you shared them with.',
          'You promise that you own the content, or that you have permission from the real owner to upload it.',
          'We may remove content that breaks these Terms, the law, or someone else\'s rights.',
        ],
      },
      {
        id: 'roles',
        h: '6. Students, parents, teachers and institutions',
        b: [
          'Students: use your own account, attempt tests honestly, and do not share your login.',
          'Parents and guardians: a linked view opens only after the student accepts the link. You agree to use it to support your child, not to pressure or monitor them unfairly.',
          'Teachers: you see the batches you teach and the students enrolled in them. Use that access only for teaching, mentoring and support work.',
          'Institutions: you are responsible for enrolling only those students and faculty members you are genuinely authorised to enrol, and for having their permission. Institution actions are recorded, and institution administrators must use the admin console responsibly.',
          'School and institute material uploaded for a particular institution is shown only to that institution\'s students, not to the whole platform.',
        ],
      },
      {
        id: 'sellers',
        h: '7. Teachers and authors who sell material',
        p: [
          'Teachers and institutions can publish their own notes, tests and books in the Book Store. If you publish paid content, these conditions apply:',
        ],
        b: [
          'The material must be your own original work, or material you have a valid licence to sell. You must not sell NCERT textbooks, board papers, another publisher\'s book, or any other copyrighted material you do not own.',
          'Publishing false details — a wrong author name, wrong class, wrong subject, or a misleading description — is not allowed.',
          'School-Connect charges a platform commission on each sale, which is shown to you in your seller panel (currently 15%). You receive the rest as your earning.',
          'Payouts are made to the details you provide, after the sales are settled. You are responsible for the accuracy of those details.',
          'Taxes, invoices and any GST or other legal duty on your sales are your responsibility.',
          'If an order is refunded, the related earning (and commission) is reversed in your account.',
          'We may unpublish or remove material that breaks these Terms, receives repeated valid complaints, or is not the quality it promises.',
          'Quality and delivery of your material are your responsibility — buyers expect what your listing promises.',
        ],
      },
      {
        id: 'payments',
        h: '8. Orders, prices and payments',
        b: [
          'Prices are shown in Indian Rupees and may change. A change never applies to an order you have already paid for.',
          'Free items are available immediately. For paid items, access is given once the payment is confirmed through the payment service, or once an offline payment (for example UPI) is verified by the seller or platform.',
          'Payments are handled by the payment service or your UPI app. We do not store your card, UPI PIN or bank credentials.',
          'Order status is visible in your account, and you will see if an order is pending, paid, cancelled or refunded.',
          'Refunds follow the Refund and Cancellation Policy, which forms part of these Terms.',
        ],
      },
      {
        id: 'ai-terms',
        h: '9. AI features',
        b: [
          'AI answers are generated automatically and are a study aid only. They may be incomplete, out of date or simply wrong.',
          'You must verify anything important with your teacher, your textbook or an official source before you rely on it.',
          'AI is not a doctor, lawyer, counsellor or financial adviser, and it must not be used for such decisions.',
          'Do not enter passwords, OTPs, card or bank details, or another person\'s private data into AI tools.',
          'We may set reasonable daily limits on AI features so that the service stays available and fair for everyone.',
        ],
      },
      {
        id: 'ip',
        h: '10. Ownership of the platform and content',
        b: [
          'The School-Connect name, design, software, and the books, questions and study material created by us belong to School-Connect or our licensors.',
          'NCERT material and other third-party content belong to their respective owners and are shown for study purposes.',
          'You get a personal, limited, non-transferable permission to use the platform for your own study or teaching. You may not copy, sell, publish or redistribute it.',
          'Books, papers or material made by an institution, a teacher or another author belong to that author.',
        ],
      },
      {
        id: 'reviews',
        h: '11. Reviews and public posts',
        b: [
          'Reviews of institutes can be written only by enrolled students and parents, so that they stay genuine.',
          'Reviews, ratings and forum posts must be honest and respectful. Fake, paid, abusive or defamatory content will be removed.',
          'Anything you post publicly can be read and shared by others. Please think before you post, and never post a child\'s private details.',
        ],
      },
      {
        id: 'availability',
        h: '12. Availability and changes to the service',
        b: [
          'The platform is provided on an "as is" and "as available" basis. Features may change, improve, pause for maintenance or be discontinued.',
          'An internet connection, a supported browser and a working device are needed. Offline features work only where the app has already stored the content.',
          'We do not promise any particular exam result or rank. Learning depends on many things, most of all your own effort.',
        ],
      },
      {
        id: 'suspension',
        h: '13. Suspension and closing accounts',
        b: [
          'We may warn, restrict or suspend an account that breaks these Terms, harms other users, infringes someone\'s rights, or creates legal risk for the platform.',
          'You can close your account at any time from inside the app.',
          'When an account is closed, access to paid content ends. Refunds, if any, follow the Refund and Cancellation Policy.',
        ],
      },
      {
        id: 'liability',
        h: '14. Our responsibility to you',
        p: [
          'We work hard to keep School-Connect accurate and available, but we cannot be responsible for everything. To the extent allowed by law:',
        ],
        b: [
          'We are not liable for indirect or consequential losses — for example a lower mark, a lost opportunity, or a missed exam — arising from your use of the platform or from an AI answer.',
          'We are not responsible for material uploaded by teachers, authors or institutions. If you find a problem, report it and we will act.',
          'Our total responsibility for a claim is limited to the amount you paid us in the six months before the claim, or ₹1,000, whichever is higher.',
          'Nothing in these Terms takes away rights that consumer law gives you and that cannot be waived.',
        ],
      },
      {
        id: 'indemnity',
        h: '15. If a claim is made about your content',
        p: [
          'If someone makes a claim against School-Connect because of content you uploaded, because of how you used the platform, or because you broke these Terms, you agree to cooperate with us and to take responsibility for that claim.',
        ],
      },
      {
        id: 'law',
        h: '16. Governing law and disputes',
        b: [
          'These Terms are governed by the laws of India.',
          'If a dispute arises, please write to support@school-connect.app first. We will try to resolve it in good faith.',
          'Courts at Kolkata, West Bengal will have jurisdiction, unless a law requires otherwise.',
        ],
      },
      {
        id: 'general',
        h: '17. General',
        b: [
          'We may update these Terms. A significant change will be notified in the app or by email before it takes effect.',
          'If one part of these Terms is found to be unenforceable, the rest continues to apply.',
          'A delay in enforcing a right does not mean we give it up.',
          'These Terms, together with the Privacy Policy and the Refund and Cancellation Policy, are the complete agreement between you and us about the platform.',
        ],
      },
      {
        id: 'plan-management',
        h: '18. Plan Management',
        p: [
          'We reserve the right to pause, modify, or discontinue any plan, feature, or pricing at any time, without prior notice. Existing subscribers retain their plan benefits and locked price until the end of their current subscription period.',
          'When a plan is paused, new purchases of that plan are blocked. If you started a purchase before the plan was paused, your order will be processed at the price and plan shown at the time you began checkout.',
          'We collect anonymous usage data (plan views, free usage, purchases, and conversions) to improve our platform. This data is aggregated and does not include your personal information.',
        ],
      },
      {
        id: 'contact',
        h: '19. Contact',
        p: [
          'Questions about these Terms? Write to support@school-connect.app. For any complaint about content or conduct, please include the name of the page or the user, and a screenshot if possible.',
        ],
      },
      {
        id: 'disclaimer',
        h: 'Disclaimer, Acceptable Use and AI Notice (Terms)',
        kind: 'disclaimer',
        b: [
          'School-Connect is a study platform. It is not an examination body, a school, a coaching centre, a doctor, a lawyer or a financial adviser.',
          'Scores, predictions, percentiles, ranks and AI analysis shown on the platform are estimates for practice. They are not official results and they never guarantee what will happen in a real examination.',
          'Acceptable use: be honest, be respectful, protect your login, respect other people\'s privacy and do not copy or sell material that is not yours. Cheating in a real exam, sharing live papers, harassment, or any attempt to disturb the platform or another user\'s account is strictly prohibited.',
          'AI notice: AI output is generated by machines and may be inaccurate, incomplete or biased. Review it before you use it. For anything serious — health, safety, legal or financial — speak to a qualified person.',
          'If we reasonably believe that an account is being used to harm the platform or other users, we may act immediately, including suspension, and we may report the matter where the law requires it.',
          'This is a summary for easy reading; these Terms and the applicable Indian law govern your use of School-Connect.',
        ],
      },
    ],
  },

  /* ====================================================================== */
  /*                          CONTACT US AND SUPPORT                        */
  /* ====================================================================== */
  contact: {
    id: 'contact',
    title: 'Contact Us and Support',
    tagline: 'One email for everything — we read every message.',
    updatedLabel: '2 October 2026',
    updatedISO: '2026-10-02',
    intro:
      'Need help, found a mistake, or want to report something? Write to us at support@school-connect.app. This page explains what to write, where it goes, and how long a reply takes.',
    sections: [
      {
        id: 'summary',
        h: 'At a glance',
        b: [
          'Support email: support@school-connect.app',
          'We usually reply within 24 to 48 working hours.',
          'Reports about a child\'s safety or a serious abuse concern are given priority.',
          'We never ask for your password, OTP, UPI PIN or card details. If someone does, it is not us — please report it to us.',
        ],
      },
      {
        id: 'how',
        h: 'How to reach us',
        p: [
          'Email is our official support channel: support@school-connect.app. We do not run a personal WhatsApp number or a personal phone line for support, and we do not take support requests through social media comments or unknown numbers.',
        ],
        note:
          'A genuine School-Connect message will never ask you to pay a fee to an individual, or to share a password, OTP or bank details. Please verify before acting.',
      },
      {
        id: 'include',
        h: 'What to include in your email',
        b: [
          'Your name, and the email address or mobile number you use to sign in.',
          'Your role (student, parent, teacher or institution) and your class or institution, if relevant.',
          'Your School-Connect ID, if you know it — it helps us find your account faster.',
          'A clear one-line subject (see the list below) and a short description of the problem.',
          'A screenshot or screen recording, if the problem is visual.',
          'For orders: the order ID, the item name, the amount and the date.',
          'Never send your password or an OTP in an email — we will never need them.',
        ],
      },
      {
        id: 'subjects',
        h: 'What to write in your subject line',
        b: [
          '"Account" — sign-up, sign-in, password, email or mobile code, profile problems.',
          '"Payment" or "Refund" — order status, payment made twice, access not received, refund request.',
          '"Bug" — something is crashing, not loading, or showing a wrong number.',
          '"Wrong content" — a question, answer, solution or explanation that looks incorrect, with the test name and question number if possible.',
          '"Report abuse" — bullying, harassment, hateful or unsafe content, or a fake account. Please mention "Urgent" if a child may be at risk.',
          '"Child safety" — anything about a minor\'s safety or data.',
          '"Privacy" — a request to access, correct or delete personal data.',
          '"Teacher" or "Institution" — help with batches, question authoring, publishing, payouts, or your institution listing.',
          '"Grievance" — if a complaint was not resolved and you want it escalated.',
        ],
      },
      {
        id: 'timelines',
        h: 'How long we take',
        b: [
          'General requests: 24 to 48 working hours.',
          'Payments and refunds: an initial reply within 48 working hours; the final decision after verification.',
          'Safety or child-related reports: looked at at the earliest — please mark them "Urgent".',
          'Privacy requests: usually answered within 7 working days.',
          'If you do not get a reply within a week, please write again with "Follow-up" in the subject; sometimes a reply lands in spam.',
        ],
      },
      {
        id: 'parents',
        h: 'For parents and guardians',
        b: [
          'To link to your child, use the "Add child" option in the parent dashboard. Your child must accept the request — this is a deliberate safety step.',
          'To unlink, or to ask what data we hold about your child, or to have your child\'s data corrected or deleted, write from your registered email.',
          'For a purchase made by a child without your knowledge, write to us with the order details and mark the subject "Refund".',
        ],
      },
      {
        id: 'institutions',
        h: 'For schools and coaching institutes',
        b: [
          'Onboarding, batch setup, enrolling or moving students, faculty listings, campus tests and institution profile approval are all handled by email.',
          'For payouts and seller questions, please use the seller panel first — your earnings, commission and payout status are shown there.',
          'Please write from an official institution email address so we can verify your request faster.',
        ],
      },
      {
        id: 'not-us',
        h: 'Things we cannot help with',
        b: [
          'Admit cards, exam dates, result declarations, re-evaluation or registration — these come from NTA, your board or your university. Please use their official websites.',
          'Fees paid directly to a coaching institute or a school outside School-Connect — please contact that institution.',
          'Medical, legal, financial or career decisions — please talk to a qualified professional, your school counsellor or a trusted adult.',
          'Problems with a third-party website you reached from a link on our platform.',
        ],
      },
      {
        id: 'security-report',
        h: 'Reporting a safety or privacy concern',
        p: [
          'If you believe something on the platform is unsafe, or you have a privacy or security concern, write to support@school-connect.app with the subject "Report abuse" or "Privacy". Please do not post it publicly — private reporting helps us act faster and protects others. We will acknowledge serious reports quickly and act as the law requires.',
        ],
      },
      {
        id: 'disclaimer',
        h: 'Disclaimer, Acceptable Use and AI Notice (Support)',
        kind: 'disclaimer',
        b: [
          'Support is provided through our official email address only. Anyone else claiming to represent School-Connect — a personal number, a social media account, a "fee" for faster support — is not us. Please verify before sharing anything.',
          'We will never ask for your password, OTP, UPI PIN, card number or CVV, and we will never ask you to install a screen-sharing app to "fix" your account.',
          'To protect everyone, support may ask for reasonable proof of identity (for example a code sent to your registered email) before making changes to an account.',
          'Support is handled by our team. If an automated or AI-assisted tool is ever used to sort, draft or translate a reply, a human reviews escalated issues — and you can always ask us to re-check any reply that looks wrong.',
          'Please use support for genuine help. Repeated spam, abusive messages or fake complaints can lead to restrictions on your account.',
          'Support cannot change exam results, guarantee a refund, or give legal, medical or financial advice.',
        ],
      },
    ],
  },

  /* ====================================================================== */
  /*                       REFUND AND CANCELLATION POLICY                   */
  /* ====================================================================== */
  refund: {
    id: 'refund',
    title: 'Refund and Cancellation Policy',
    tagline: 'Clear rules for the Book Store — including when a refund is and is not possible.',
    updatedLabel: '2 October 2026',
    updatedISO: '2026-10-02',
    intro:
      'This policy applies to paid digital material bought in the School-Connect Book Store — notes, tests, practice sets, PDFs and books published by teachers and institutions. Please read it before you buy.',
    sections: [
      {
        id: 'summary',
        h: 'In one minute',
        b: [
          'Digital material is delivered instantly, so it is normally a final sale.',
          'A refund is given only in the limited cases listed below — for example, you paid but never received access, or the file is broken and we cannot fix it.',
          'Free material has no payment, so no refund question arises.',
          'To request a refund, use "Order → Support" inside your order, or email support@school-connect.app within 7 days.',
          'Once a refund is approved, access to that material is removed.',
        ],
      },
      {
        id: 'covers',
        h: 'What this policy covers',
        b: [
          'Paid digital items bought in the Book Store, such as notes, e-books, test series and practice material.',
          'Orders placed through a payment service, and orders settled offline (for example by UPI).',
        ],
        note:
          'It does not cover: free features of the platform; fees you paid directly to a school, coaching institute or teacher outside School-Connect; or third-party products bought from another website.',
      },
      {
        id: 'final-sale',
        h: 'Digital material is generally a final sale',
        p: [
          'When you buy digital material, it becomes available to you immediately. For that reason, and because a digital file cannot be "returned", a purchase is normally final. Please check the title, class, subject, author and description carefully before you pay.',
        ],
      },
      {
        id: 'refundable',
        h: 'When a refund can be given',
        p: ['A refund is considered only in these situations:'],
        b: [
          'You paid, but you never received access — the amount was charged, yet the item did not unlock, or the order did not become paid.',
          'You were charged twice for the same item by mistake.',
          'The material is genuinely broken — the file will not open, or the link has expired — and our team is unable to fix it within 3 working days of your report.',
          'The item delivered is completely different from what the listing described, and it cannot be replaced or corrected.',
          'A child under 18 bought the item without a parent\'s or guardian\'s permission, the material was not used, and the parent or guardian writes to us within 7 days of the purchase.',
        ],
        note:
          'These are the only situations in which a refund is considered. Every request is checked against the order record before a decision is made.',
      },
      {
        id: 'not-refundable',
        h: 'When a refund will not be given',
        b: [
          'You already got access and the material opened or downloaded.',
          'You bought the wrong item by mistake (check the title, class and subject before paying).',
          'You are unhappy with your marks, rank or exam performance — a study platform cannot promise a result.',
          'You changed your mind, or you no longer need the material.',
          'You did not use the material.',
          'The account was suspended or closed because these Terms were broken.',
          'The request is made after 7 days of the purchase, or without the order details we need to check it.',
          'The material is free, or the payment was never completed (a pending order is simply cancelled — no money is due).',
        ],
      },
      {
        id: 'how',
        h: 'How to request a refund',
        b: [
          'Open the order in your account and choose "Support", then send your complaint with a short note.',
          'Or email support@school-connect.app with the subject "Refund", from your registered email address.',
          'Include: order ID, item name, amount, date, and the reason. A screenshot helps.',
          'Never send your password, OTP, UPI PIN or full card number.',
        ],
      },
      {
        id: 'timeline',
        h: 'How long a refund takes',
        b: [
          'We first verify the order and the reason — usually within 3 to 5 working days.',
          'If the refund is approved and the payment was made through a payment service, the money goes back to the same method. It usually appears in 5 to 7 working days, depending on the bank or the payment service.',
          'For offline payments (for example UPI), the refund is made to the account details you provide, usually within 7 to 10 working days after verification.',
          'You will get an email when the refund is approved and when it is processed.',
        ],
      },
      {
        id: 'partial',
        h: 'Partial refunds and reversals',
        b: [
          'In some cases only a part of the amount may be refunded — for example if a bundle was partly used. If that happens, we will tell you the reason and the amount clearly.',
          'When a refund is approved, the seller\'s earning and our commission for that order are reversed in the seller panel. This is between the platform and the seller and does not affect the money you get back.',
          'If a payment service charges a fee, that fee may be deducted as per the payment service\'s own rules.',
        ],
      },
      {
        id: 'cancel',
        h: 'Cancelling an order',
        b: [
          'A pending order — one where the payment was not completed — can be cancelled. No money is taken, and nothing is due.',
          'Once an order is paid, the material is delivered instantly, so the order itself cannot be cancelled. The refund rules above apply instead.',
          'A seller may cancel an order if the payment never arrived. You will see that in your order list, and you are free to buy the item again.',
          'If a pending order ever gets stuck, you can clear it yourself from your order list once it is old enough — our server checks the age again before cancelling it.',
        ],
      },
      {
        id: 'dispute',
        h: 'If you are not satisfied with our decision',
        b: [
          'Reply to the same email with the subject "Grievance" and explain why you disagree. A senior person will re-check the order.',
          'Nothing in this policy takes away the rights you have under the Consumer Protection Act, 2019 or any other law that protects you.',
        ],
      },
      {
        id: 'plan-purchases',
        h: 'Subscription Plan Purchases',
        p: [
          'This policy applies to Book Store digital material. Subscription plans (Pro Pass, Teacher Pro, AI Booster) have their own cancellation and refund rules described below.',
        ],
        b: [
          'Plan Paused Mid-Payment: If a plan is paused during your checkout, your payment is processed at the price and plan shown at the time of order creation. The order completes normally and you receive the plan benefits.',
          'Plan Paused Before Payment: If the plan was paused before you started checkout, you will be unable to complete the purchase and no money is taken.',
          'Price Changes: Prices may change. Active subscribers keep their locked price until renewal (grandfathering).',
          'Plan Cancellation: Subscription plans can be cancelled from your account settings. Refunds for unused subscription days are calculated based on the locked price and remaining days.',
          'AI Booster Packs: AI Booster credits are non-refundable once consumed. Unused credits are refundable within 7 days of purchase if no credits have been used.',
        ],
      },
      {
        id: 'disclaimer',
        h: 'Disclaimer, Acceptable Use and AI Notice (Refunds)',
        kind: 'disclaimer',
        b: [
          'This policy covers paid digital purchases on School-Connect only. It is not a promise of a refund in every dispute — each case is decided on the order record and the rules above.',
          'Prices, commission and the range of items can change, but a change never applies to an order you have already paid for.',
          'Buying material does not buy marks, ranks or admission. Content is a study aid; your result depends on your own work and many other factors.',
          'Acceptable use: attempting to get a refund you are not entitled to, uploading and then claiming a broken file, or disputing a genuine payment falsely, is a misuse of the platform and can lead to action on the account.',
          'AI notice: AI features are part of the study experience and are not a paid deliverable whose accuracy is guaranteed. A wrong AI answer is not a ground for a refund — please report it so we can improve.',
          'If this policy is translated, the English version will prevail in case of any difference.',
        ],
      },
    ],
  },
};
