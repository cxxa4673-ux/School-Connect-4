/**
 * Legal pages — HINDI copy (Devanagari, aasan bhasha).
 *
 * Structure legalContentEn.ts ke saath ekdum same hai (same section ids, same
 * order). Roz-marra ke English shabd — account, email, OTP, AI, refund, order,
 * PDF — Devanagari me nahi likhe gaye, kyunki users unhe isi tarah padhte hain.
 *
 * Yahan security/architecture ka koi internal detail nahi likha gaya — sirf
 * user-facing baatein (owner instruction, 2026-10-02).
 */

import type { LegalDoc, LegalDocId } from './legalContentTypes';

export const LEGAL_DOCS_HI: Record<LegalDocId, LegalDoc> = {
  /* ====================================================================== */
  /*                             PRIVACY POLICY                             */
  /* ====================================================================== */
  privacy: {
    id: 'privacy',
    title: 'गोपनीयता नीति',
    tagline: 'हम क्या जानकारी लेते हैं, क्यों लेते हैं, और आपका कंट्रोल कैसे बना रहता है।',
    updatedLabel: '2 अक्टूबर 2026',
    updatedISO: '2026-10-02',
    intro:
      'School-Connect एक पढ़ाई और exam-preparation platform है — students, parents, teachers और institutions के लिए। यह नीति आसान भाषा में बताती है कि हम कौन सी जानकारी लेते हैं, क्यों लेते हैं, कौन देख सकता है, और आप क्या-क्या कर सकते हैं।',
    sections: [
      {
        id: 'summary',
        h: 'एक मिनट में पूरी बात',
        b: [
          'आपका data आपका है। हम उसे बेचते नहीं और ads के लिए इस्तेमाल नहीं करते।',
          'हम सिर्फ वही जानकारी लेते हैं जो platform चलाने के लिए ज़रूरी है — जैसे account details, आपके test attempts और आपके messages।',
          'आप अपना data देख सकते हैं, ठीक कर सकते हैं और delete कर सकते हैं। Account delete करने पर profile, study record और आपके upload किए content हट जाते हैं।',
          'जब आप AI feature इस्तेमाल करते हैं, तो आपका सवाल (और भेजी गई image, अगर कोई है) हमारे AI service partners को जवाब बनाने के लिए भेजा जाता है।',
          'अगर आप 18 साल से कम उम्र के हैं, तो School-Connect सिर्फ parent या legal guardian की permission और निगरानी में इस्तेमाल करें।',
          'Privacy से जुड़ा कोई भी सवाल हो — support@school-connect.app पर लिखें।',
        ],
      },
      {
        id: 'scope',
        h: 'यह नीति किन पर लागू होती है',
        p: [
          'यह नीति हर उस व्यक्ति पर लागू होती है जो School-Connect इस्तेमाल करता है: students, parents और guardians, teachers और authors, institution administrators, और वे visitors जो सिर्फ website देख रहे हैं।',
          'यह app, platform के public pages, और उनके अंदर के सारे features (tests, study material, chat, AI tools, Book Store और institute discovery) पर लागू होती है।',
        ],
      },
      {
        id: 'collect',
        h: 'हम कौन सी जानकारी लेते हैं',
        p: ['हम इन तरह की जानकारी लेते हैं:'],
        b: [
          'Account details जो आप देते हैं: नाम, email address, mobile number (अगर mobile code से sign in करते हैं), आपकी role (student, parent, teacher या institution), class या batch, target exam, school या coaching का नाम, शहर, और आपका School-Connect ID।',
          'Optional profile details जो आप खुद जोड़ना चाहें: profile photo, bio, qualifications, पढ़ाए जाने वाले subjects, experience, blood group जैसी जानकारी। इन्हें खाली भी छोड़ सकते हैं।',
          'Google या mobile sign-in से मिलने वाली जानकारी: नाम, email address और profile picture जैसी basic details, जो वह service हमें देती है।',
          'आपका study record: test attempts, answers, scores, लगा समय, bookmarks, notes, syllabus progress, flashcards, mind maps, daily goals और revision history।',
          'Chat और community content: direct messages, class या group chats, doubt chats, भेजी गई files और photos, voice notes, forum posts, और platform के अंदर आपके friends और groups।',
          'AI feature content: आपके टाइप किए सवाल और prompts, सवाल के साथ भेजी गई images, मिले हुए जवाब, और साधारण usage counters — ताकि AI features सबके लिए उपलब्ध और fair बने रहें।',
          'Book Store की जानकारी: आपके orders, payment status, खरीदा गया material, आपकी ratings और reviews, और (sellers के लिए) earnings और payout details। Card, UPI या bank की details payment service या आपका UPI app संभालता है — School-Connect उन्हें कभी save नहीं करता।',
          'Institution listing की जानकारी (institution administrators): वह जानकारी जो आप publish करना चुनते हैं — institute का नाम, address, phone number, batches, timings, seats, fees, facilities, results और reviews।',
          'Technical और safety जानकारी: IP address, device और browser का प्रकार, app version, error और crash reports, और कुछ sessions की सीमित diagnostic recordings — जो bugs ढूंढकर ठीक करने में मदद करती हैं। इन diagnostics का मकसद आपका password या payment details लेना नहीं है।',
          'आपकी notification preferences, और यह कि आपने ज़रूरी notices पढ़े या हटाए हैं या नहीं।',
        ],
      },
      {
        id: 'why',
        h: 'हम इसका इस्तेमाल क्यों करते हैं',
        b: [
          'आपका account बनाने और चलाने के लिए, और आपको signed in रखने के लिए।',
          'Tests चलाने, score निकालने, और आपको result, analysis और revision plan दिखाने के लिए।',
          'AI features के लिए — जैसे explanation, notes, quiz, flashcards और AI mentor।',
          'Chat, doubt sessions, voice और video calls, और community features उन लोगों तक पहुँचाने के लिए जिनसे आप जुड़े हैं।',
          'सही लोगों को progress दिखाने के लिए: आपका अपना dashboard, linked parent, आपके batch के teacher, या आपकी institution (जिन students को उसने enrol किया है)।',
          'Platform को सुरक्षित और fair रखने के लिए — misuse, cheating, spam, bullying और बिना permission access रोकने के लिए।',
          'आपकी मदद करने के लिए जब आप हमें लिखते हैं, और bugs ठीक करके product बेहतर बनाने के लिए।',
          'Book Store के orders, payments, refunds और seller payouts संभालने के लिए।',
          'उन legal, tax और record-keeping ज़िम्मेदारियों के लिए जो हम पर लागू होती हैं।',
        ],
      },
      {
        id: 'sharing',
        h: 'आपकी जानकारी कौन देख सकता है',
        b: [
          'आप खुद। आप अपना profile और study data कभी भी खोल सकते हैं।',
          'आपसे जुड़े लोग। Parent अपने बच्चे का data तभी देख पाता है जब student link accept करता है। Teacher अपने batches और उनके students देखता है। Institution administrator अपनी institution के enrolled students और faculty देखता है।',
          'जिनसे आप बात करते हैं। Chat, group, doubt thread या call में जो लोग शामिल हैं, वे वहाँ भेजा गया content देख सकते हैं।',
          'हमारे service partners। हम भरोसेमंद कंपनियों का इस्तेमाल करते हैं — hosting और database, sign-in, email और SMS delivery, AI processing, file storage, error monitoring और payments के लिए। ये कंपनियाँ जानकारी सिर्फ हमें यह service देने के लिए process करती हैं — अपनी advertising के लिए नहीं।',
          'Public। Institute profile pages और उनके reviews सबको दिखते हैं, उन visitors को भी जो signed in नहीं हैं। Forum posts और आपकी public की गई चीज़ें भी दूसरों को दिखती हैं।',
          'Legal और safety authorities। अगर कानून कहता है, अदालत का order हो, या किसी को नुकसान से बचाने के लिए सचमुच ज़रूरी हो, तो हम जानकारी दे सकते हैं।',
          'भविष्य में business खरीदने वाला। अगर platform कभी merge या sell हो, तो जानकारी उसके साथ जा सकती है। ऐसा होने से पहले हम आपको बताएंगे, और यह नीति लागू रहेगी।',
        ],
      },
      {
        id: 'public',
        h: 'क्या-क्या public होता है',
        p: ['School-Connect के कुछ हिस्से जान-बूझकर public हैं, इसलिए सोच-समझकर share करें:'],
        b: [
          'Institute profiles: institute का नाम, शहर, address, phone number, batches, fees और facilities public directory में दिखते हैं — जब institute उन्हें publish करता है।',
          'Institute reviews: review में लिखने वाले का नाम और role, verified badge के साथ दिखता है। Review सिर्फ enrolled students और parents लिख सकते हैं।',
          'Forum और community posts जिन्हें आप public करना चुनते हैं।',
        ],
        note:
          'Public pages पर अपना पूरा address, ID numbers, bank details या बच्चे की निजी जानकारी डालने से बचें।',
      },
      {
        id: 'never',
        h: 'हम कभी नहीं करते',
        b: [
          'हम आपकी personal जानकारी बेचते नहीं।',
          'हम बच्चों को targeted advertising नहीं दिखाते, और आपके study data का इस्तेमाल advertising के लिए नहीं करते।',
          'हम chat, email या phone पर आपका password, OTP या card details नहीं मांगते। अगर कोई मांगे, तो वह हम नहीं हैं।',
          'जब तक आप खुद share न करें, हम दूसरे students को आपके scores, chats या profile नहीं दिखाते।',
        ],
      },
      {
        id: 'ai',
        h: 'AI features और आपकी दी गई जानकारी',
        b: [
          'AI feature इस्तेमाल करने पर आपका सवाल — और image, अगर भेजी है — हमारे AI service partners को भेजा जाता है ताकि जवाब बन सके। उस processing पर उनकी अपनी terms और privacy practices लागू होती हैं।',
          'आपकी AI conversations आपके account में save रहती हैं, ताकि आप बाद में दोबारा खोल सकें।',
          'AI के जवाब गलत, अधूरे या पुराने हो सकते हैं। इन्हें पढ़ाई का सहायक मानें, आखिरी सच नहीं।',
          'AI tools में password, OTP, bank या card details, या किसी दूसरे की निजी जानकारी न डालें।',
          'सेहत, मानसिक स्वास्थ्य, कानूनी या paise से जुड़े मामलों में हमेशा किसी योग्य professional या भरोसेमंद बड़े से बात करें।',
        ],
      },
      {
        id: 'children',
        h: 'बच्चे और 18 साल से कम उम्र के students',
        p: [
          'School-Connect school और college के students के लिए बना है, इसलिए हमारे कई users 18 साल से कम उम्र के हैं। उनके data के साथ हम खास सावधानी रखते हैं:',
        ],
        b: [
          'अगर आप 18 साल से कम उम्र के हैं, तो platform सिर्फ parent या legal guardian की permission और उनके मार्गदर्शन में इस्तेमाल करें।',
          'Parent और guardian अपने बच्चे के account, उसके posts, और उसके login details सुरक्षित रखने के ज़िम्मेदार हैं।',
          'हम बच्चों के लिए behavioural tracking या targeted advertising नहीं चलाते।',
          'Parent support@school-connect.app पर लिखकर अपने बच्चे की जानकारी देख, ठीक या delete करवा सकते हैं। कार्रवाई से पहले हम रिश्ते का सबूत मांग सकते हैं।',
          'जब कोई institution किसी student को enrol करती है, तो वह पुष्टि करती है कि उसके पास इसकी अनुमति और अधिकार है।',
          'अगर हमें पता चलता है कि किसी बच्चे का data बिना उचित permission लिया गया है, तो हम उसे हटा देते हैं।',
        ],
      },
      {
        id: 'cookies',
        h: 'Cookies, browser storage और offline mode',
        b: [
          'हम advertising या cross-site tracking cookies इस्तेमाल नहीं करते।',
          'App आपको signed in रखने और आपकी settings याद रखने के लिए आपके browser की अपनी storage का इस्तेमाल करता है, और कुछ data आपके device पर रखता है — ताकि internet कमज़ोर या बंद होने पर पहले खोले गए pages काम करते रहें।',
          'Browser storage clear करने पर आप sign out हो सकते हैं और offline copy हट सकती है। आपका account data हमारी तरफ सुरक्षित रहता है।',
          'अगर हम कभी basic product analytics चालू करें, तो उसका इस्तेमाल सिर्फ यह समझने के लिए होगा कि product कैसे इस्तेमाल होता है और उसे बेहतर बनाया जाए — data बेचने या बच्चों को ads दिखाने के लिए कभी नहीं।',
        ],
      },
      {
        id: 'retention',
        h: 'हम आपका data कितने समय रखते हैं',
        b: [
          'जब तक आपका account चालू है, तब तक हम आपका account और study data रखते हैं।',
          'Account delete करने पर हम आपका profile, study record, upload किया गया content और आपके भेजे messages हटा देते हैं।',
          'कुछ records कानूनी कारणों से या सचमुच ज़रूरत होने पर सीमित समय तक रखे जा सकते हैं — जैसे accounts और tax के लिए order और payment records, और किसी गंभीर complaint होने पर safety records। इन्हें सिर्फ उसी मकसद के लिए रखा जाता है।',
          'Backups नियमित रूप से बदले जाते हैं, इसलिए delete की गई कोई चीज़ backup में थोड़े समय तक रह सकती है, फिर हट जाती है।',
        ],
      },
      {
        id: 'rights',
        h: 'आपके अधिकार और विकल्प',
        b: [
          'देखें कि हमारे पास आपकी कौन सी जानकारी है, और अपने profile और study data की copy लें।',
          'जो गलत है उसे ठीक करें — ज़्यादातर details आप सीधे profile में edit कर सकते हैं।',
          'अपना account और data delete करें।',
          'पहले दी गई कोई permission वापस लें, जैसे notifications।',
          'जहाँ कानून अनुमति देता है, वहाँ किसी खास इस्तेमाल को रोकने के लिए कहें।',
          'हमारे जवाब से संतुष्ट न हों तो हमसे, और उचित authority से, शिकायत करें।',
        ],
        note:
          'इन अधिकारों का इस्तेमाल करने के लिए अपने registered email से support@school-connect.app पर लिखें, या app की settings इस्तेमाल करें। हम आमतौर पर 7 working days में जवाब देते हैं।',
      },
      {
        id: 'delete-account',
        h: 'अपना account delete करना',
        p: [
          'आप app के अंदर से अपना account delete कर सकते हैं। आपकी सुरक्षा के लिए हम पहले पक्का करते हैं कि आप ही हैं — आपके current password से, या आपके registered email या mobile number पर भेजे गए code से।',
          'Delete होने के बाद आपका profile, study record, upload की गई files और भेजे गए messages हट जाते हैं, और आप sign out हो जाते हैं। Class group या chat thread जैसी साझा जगहें बाकी लोगों के लिए बनी रहती हैं, पर आपका account उनमें नहीं रहता।',
          'अगर आपका account किसी school या coaching institute के ज़रिए बना था, तो उस institution को भी बता दें।',
        ],
      },
      {
        id: 'security',
        h: 'हम आपके data की सुरक्षा कैसे करते हैं',
        b: [
          'हम industry-standard सुरक्षा उपाय, सीमित access और encryption का इस्तेमाल करते हैं — जब data आपके device और हमारे servers के बीच चलता है।',
          'Personal data सिर्फ उन्हीं लोगों तक पहुँचता है जिन्हें काम के लिए ज़रूरत होती है।',
          'कोई भी online service 100% सुरक्षा का वादा नहीं कर सकती। मज़बूत password रखें, OTP या password किसी से share न करें, और साझा device पर sign out करें।',
        ],
      },
      {
        id: 'transfers',
        h: 'आपका data कहाँ रखा जाता है',
        p: [
          'हम और हमारे service partners जानकारी भारत में या दूसरे देशों के servers पर रख और process कर सकते हैं। जहाँ भी process हो, हम इस नीति में बताई गई सुरक्षा का वही स्तर बनाए रखते हैं।',
        ],
      },
      {
        id: 'changes',
        h: 'इस नीति में बदलाव',
        p: [
          'अगर हम personal data संभालने का तरीका बदलते हैं, तो हम यह page update करेंगे और ऊपर की तारीख बदल देंगे। बड़े बदलावों के लिए हम app में notice दिखाएंगे या email भेजेंगे, ताकि School-Connect इस्तेमाल जारी रखने से पहले आप उसे देख सकें।',
        ],
      },
      {
        id: 'plan-availability',
        h: 'Plan उपलब्धता और price',
        p: [
          'School-Connect में free और paid plan available हैं। Paid plans को maintenance, price update या feature changes के लिए थोड़े समय के लिए pause किया जा सकता है। Plan pause होने पर उस plan की new purchases block हो जाती हैं, लेकिन मौजूदा subscribers कोplan benefitsTheir subscription period के अंत तक पूरी तरह मिलती रहती है।',
          'Price समय के साथ बदल सकते हैं। मौजूदा subscribers को price मिलता है (grandfathering) जब तक उनको renewal पर नया price लागू न हो।',
        ],
        note: 'अगर आप purchase कर रहे हों और plan pause हो जाए, तो आपके payment की processing आप check-out शुरू करने के समय दिखाई गई price और plan के अनुसार होगी।',
      },
      {
        id: 'analytics',
        h: 'Usage Analytics collect',
        p: [
          'हम platform के इस्तेमाल को समझने और service improve करने के लिए anonymised, aggregated usage data collect करते हैं। इसमें कितना user plan dekhता है, कितना free features use करता है, और कितना paid plan में upgrade करता है — इस तरह का data शामिल है।',
          'यह data plan और feature level पर collect होता है। Analytics के लिए हम sensitive personal information collect नहीं करते। आपका name, email, और अन्य personal details analytics data में नहीं होते।',
        ],
      },
      {
        id: 'contact',
        h: 'हमसे संपर्क करें',
        p: [
          'Privacy से जुड़े किसी भी सवाल के लिए, या अपने अधिकारों का इस्तेमाल करने के लिए support@school-connect.app पर लिखें। बच्चे की safety या privacy से जुड़ी बात हो तो subject में "Child safety" लिखें, ताकि वह जल्दी सही व्यक्ति तक पहुँचे।',
        ],
      },
      {
        id: 'disclaimer',
        h: 'Disclaimer, Acceptable Use और AI Notice (गोपनीयता)',
        kind: 'disclaimer',
        b: [
          'यह नीति हमारे data practices बताती है। यह कानूनी सलाह नहीं है, और कानून में मिले अधिकारों से ज़्यादा कुछ नहीं देती।',
          'कोई भी online platform पूरी तरह सुरक्षित नहीं होता। अपना password और OTP गुप्त रखना, और अपने device का ध्यान रखना, आपकी ज़िम्मेदारी है। अगर कोई आपकी जानकारी से आपके जानते हुए या आपके share करने की वजह से नुकसान पहुँचाता है, तो उसके लिए हम ज़िम्मेदार नहीं हैं।',
          'किसी दूसरे की निजी जानकारी बिना permission upload या post न करें। ऐसा करने पर content हटाया जा सकता है और account पर कार्रवाई हो सकती है।',
          'Public pages पर आप जो डालते हैं — institute listing, review, forum post — उसे कोई भी देख, copy और share कर सकता है। सिर्फ वही share करें जो आप सबके सामने रखने में सहज हों।',
          'AI के जवाब machine बनाती है। वे गलत हो सकते हैं, और आपके teacher, किताब या किसी योग्य professional की जगह नहीं ले सकते। आपका exam result कई चीज़ों पर निर्भर करता है और किसी AI feature की उसकी गारंटी नहीं होती।',
          'School-Connect से पहुँची third-party services (जैसे किसी institute की अपनी website) की अपनी terms और privacy policies होती हैं। जानकारी share करने से पहले उन्हें पढ़ें।',
          'अनुवाद में कोई अंतर हो तो English version मान्य होगा।',
        ],
      },
    ],
  },

  /* ====================================================================== */
  /*                          TERMS AND CONDITIONS                          */
  /* ====================================================================== */
  terms: {
    id: 'terms',
    title: 'नियम और शर्तें',
    tagline: 'School-Connect इस्तेमाल करने के नियम — आसान भाषा में।',
    updatedLabel: '2 अक्टूबर 2026',
    updatedISO: '2026-10-02',
    intro:
      'ये Terms आपके और School-Connect के बीच एक समझौता हैं। Account बनाकर या platform इस्तेमाल करके आप इन्हें स्वीकार करते हैं। एक बार पढ़ लें — ये जान-बूझकर छोटे और आसान रखे गए हैं।',
    sections: [
      {
        id: 'summary',
        h: 'एक मिनट में पूरी बात',
        b: [
          'School-Connect ईमानदारी से, अपनी पढ़ाई के लिए इस्तेमाल करें। Misuse न करें, और किसी दूसरे के data तक पहुँचने की कोशिश न करें।',
          '18 साल से कम उम्र हैं तो parent या legal guardian की permission और निगरानी में ही इस्तेमाल करें।',
          'आपका content आपका ही रहता है। Platform चलाने के लिए आप हमें उसे host और दिखाने की अनुमति देते हैं।',
          'Live exam paper कभी share न करें, किसी दूसरे का material न बेचें, और असली exam में cheating न करें।',
          'AI features सहायक हैं, गारंटी नहीं। ज़रूरी जवाब हमेशा खुद verify करें।',
          'Book Store में refund सीमित मामलों में मिलता है — पूरे नियम Refund Policy में हैं।',
          'इन Terms को तोड़ने वाले या दूसरों के लिए खतरा बनने वाले account पर हम रोक लगा सकते हैं।',
        ],
      },
      {
        id: 'acceptance',
        h: '1. इन Terms को स्वीकार करना',
        p: [
          'School-Connect पर sign up करके, sign in करके या उसका कोई भी हिस्सा इस्तेमाल करके आप इन Terms, हमारी Privacy Policy और Refund और Cancellation Policy से सहमत होते हैं। अगर आप सहमत नहीं हैं, तो platform इस्तेमाल न करें।',
          'अगर आप किसी school, coaching institute या संस्था की तरफ से School-Connect इस्तेमाल करते हैं, तो आप पुष्टि करते हैं कि आप उस संस्था की तरफ से ये Terms स्वीकार करने के लिए अधिकृत हैं।',
        ],
      },
      {
        id: 'eligibility',
        h: '2. Platform कौन इस्तेमाल कर सकता है',
        b: [
          'Account बनाते समय सही जानकारी दें — असली नाम, चालू email address, और जहाँ पूछा जाए वहाँ सही role, class और institution।',
          'एक account एक व्यक्ति के लिए है। दूसरों के account न बनाएं, किसी और का रूप न धरें, और अपना login किसी group के साथ share न करें।',
          'अगर आप 18 साल से कम उम्र के हैं, तो School-Connect सिर्फ parent या legal guardian की permission और निगरानी में इस्तेमाल करें।',
          'Parent या guardian होने के नाते, अपने बच्चे के platform इस्तेमाल की ज़िम्मेदारी आपकी है — इसमें बच्चे के posts और खरीदारी भी शामिल है।',
          'हम आपकी details की पुष्टि मांग सकते हैं, और गलत जानकारी वाले accounts बंद कर सकते हैं।',
        ],
      },
      {
        id: 'account-safety',
        h: '3. अपना account सुरक्षित रखना',
        b: [
          'अपना password और OTP गुप्त रखें। किसी को न बताएं — भले ही वह खुद को School-Connect का बताए।',
          'अगर लगता है कि किसी और के पास आपके account की पहुँच है, तो तुरंत support@school-connect.app पर बताएं।',
          'जब तक आप हमें compromise की जानकारी नहीं देते, आपके account से होने वाली गतिविधि की ज़िम्मेदारी आपकी है।',
          'साझा devices — जैसे school का computer या किसी दोस्त का phone — पर sign out करें।',
        ],
      },
      {
        id: 'use',
        h: '4. School-Connect का सही इस्तेमाल',
        p: ['School-Connect अपनी पढ़ाई और पढ़ाने के लिए है। आप सहमत हैं कि आप ऐसा नहीं करेंगे:'],
        b: [
          'Platform में घुसने, उसे overload करने, उसकी जाँच करने या उसके नियमों को bypass करने की कोशिश करना, या किसी दूसरे के account या data तक पहुँचना।',
          'Platform या उसके content को copy करना, scrape करना, बड़े पैमाने पर download करना या दोबारा बेचना, या bots/automation से access करना।',
          'Platform के test में गलत तरीके इस्तेमाल करना, या live या scheduled exam paper किसी के साथ share करना।',
          'कोई भी गैरकानूनी, नुकसान पहुँचाने वाला, नफ़रत भरा, अश्लील, भ्रामक या किसी दूसरे की निजी जानकारी वाला content upload करना।',
          'किसी user को परेशान करना, धमकाना, डराना या उसका पीछा करना, या chat और community features का इस्तेमाल किसी को नुकसान पहुँचाने के लिए करना।',
          'किसी और व्यक्ति, teacher, institution या खुद School-Connect का रूप धरना।',
          'अपना paid content, या ऐसा copyrighted material जो आपका नहीं है, दूसरों के साथ share करना।',
          'AI tools का इस्तेमाल गैरकानूनी, नुकसान पहुँचाने वाला या धोखा देने वाला content बनाने के लिए करना।',
        ],
        note:
          'इन नियमों को तोड़ने पर content हटाया जा सकता है, account suspend या हमेशा के लिए बंद किया जा सकता है, और जहाँ कानून कहता है वहाँ authorities को सूचित किया जा सकता है।',
      },
      {
        id: 'your-content',
        h: '5. आपका content',
        b: [
          'आप जो content बनाते हैं — अपने notes, questions, tests, posts और messages — उसके मालिक आप हैं।',
          'Platform के features चलाने के लिए आप School-Connect को सीमित अनुमति देते हैं कि वह उस content को store, दिखा और platform के अंदर share कर सके — जैसे आपका doubt आपके teacher तक पहुँचाना, या आपके notes उन students को दिखाना जिनके साथ आपने share किए।',
          'आप वादा करते हैं कि content आपका है, या असली मालिक से उसे upload करने की अनुमति आपके पास है।',
          'जो content इन Terms, कानून या किसी के अधिकारों के खिलाफ है, हम उसे हटा सकते हैं।',
        ],
      },
      {
        id: 'roles',
        h: '6. Students, parents, teachers और institutions',
        b: [
          'Students: अपना ही account इस्तेमाल करें, ईमानदारी से test दें, और अपना login share न करें।',
          'Parents और guardians: linked view तभी खुलता है जब student link accept करता है। आप सहमत हैं कि आप इसका इस्तेमाल अपने बच्चे की मदद के लिए करेंगे, अनुचित दबाव या निगरानी के लिए नहीं।',
          'Teachers: आप अपने batches और उनमें enrolled students देखते हैं। इस पहुँच का इस्तेमाल सिर्फ पढ़ाने, मार्गदर्शन और support के लिए करें।',
          'Institutions: सिर्फ उन्हीं students और faculty को enrol करने की ज़िम्मेदारी आपकी है जिनके लिए आपके पास सचमुच अधिकार और उनकी अनुमति है। Institution की actions record होती हैं, और admins को admin console का इस्तेमाल ज़िम्मेदारी से करना चाहिए।',
          'किसी institution के लिए upload किया गया school या institute material सिर्फ उसी institution के students को दिखता है, पूरे platform को नहीं।',
        ],
      },
      {
        id: 'sellers',
        h: '7. Teachers और authors जो material बेचते हैं',
        p: [
          'Teachers और institutions Book Store में अपने notes, tests और books publish कर सकते हैं। अगर आप paid content publish करते हैं, तो ये शर्तें लागू होती हैं:',
        ],
        b: [
          'Material आपका अपना original काम होना चाहिए, या ऐसा material जिसे बेचने का वैध licence आपके पास हो। NCERT की किताबें, board papers, किसी दूसरे publisher की किताब, या ऐसा कोई copyrighted material जो आपका नहीं है — इन्हें बेचना मना है।',
          'गलत details publish करना — गलत author name, गलत class, गलत subject या भ्रामक description — allowed नहीं है।',
          'School-Connect हर बिक्री पर platform commission लेता है, जो आपके seller panel में साफ दिखता है (फिलहाल 15%)। बाकी राशि आपकी earning होती है।',
          'Payout आपकी दी गई details पर, sales settle होने के बाद भेजा जाता है। उन details के सही होने की ज़िम्मेदारी आपकी है।',
          'आपकी बिक्री पर tax, invoice और GST या कोई अन्य कानूनी ज़िम्मेदारी आपकी है।',
          'अगर कोई order refund होता है, तो उससे जुड़ी earning (और commission) आपके account में वापस समायोजित (reverse) हो जाती है।',
          'जो material इन Terms को तोड़ता है, जिस पर बार-बार सही complaints आती हैं, या जो अपने description जैसी quality नहीं देता — उसे हम unpublish या हटा सकते हैं।',
          'आपके material की quality और delivery की ज़िम्मेदारी आपकी है — खरीदने वाले को वही मिलना चाहिए जो listing में लिखा है।',
        ],
      },
      {
        id: 'payments',
        h: '8. Orders, कीमतें और payments',
        b: [
          'कीमतें भारतीय रुपये में दिखाई जाती हैं और बदल सकती हैं। बदलाव उस order पर लागू नहीं होता जिसका payment आप पहले ही कर चुके हैं।',
          'Free items तुरंत मिल जाते हैं। Paid items का access tab मिलता है जब payment service से payment confirm हो जाए, या offline payment (जैसे UPI) seller या platform द्वारा verify हो जाए।',
          'Payments payment service या आपका UPI app संभालता है। हम आपके card, UPI PIN या bank credentials save नहीं करते।',
          'Order का status आपके account में दिखता है — pending, paid, cancelled या refunded।',
          'Refunds Refund और Cancellation Policy के हिसाब से होते हैं, जो इन Terms का हिस्सा है।',
        ],
      },
      {
        id: 'ai-terms',
        h: '9. AI features',
        b: [
          'AI के जवाब अपने आप बनते हैं और सिर्फ पढ़ाई में मदद के लिए हैं। वे अधूरे, पुराने या सीधे गलत हो सकते हैं।',
          'किसी भी ज़रूरी बात पर भरोसा करने से पहले उसे अपने teacher, किताब या official source से verify करें।',
          'AI कोई doctor, वकील, counsellor या financial adviser नहीं है, और ऐसे फैसलों के लिए इसका इस्तेमाल नहीं करना चाहिए।',
          'AI tools में password, OTP, card या bank details, या किसी दूसरे का निजी data न डालें।',
          'हम AI features पर उचित daily limits रख सकते हैं, ताकि service सबके लिए उपलब्ध और fair बनी रहे।',
        ],
      },
      {
        id: 'ip',
        h: '10. Platform और content का मालिकाना',
        b: [
          'School-Connect का नाम, design, software, और हमारी बनाई books, questions और study material — इनका मालिकाना School-Connect या हमारे licensors के पास है।',
          'NCERT material और दूसरा third-party content उनके असली मालिकों का है और पढ़ाई के लिए दिखाया जाता है।',
          'आपको platform को अपनी पढ़ाई या पढ़ाने के लिए इस्तेमाल करने की व्यक्तिगत, सीमित और non-transferable अनुमति मिलती है। आप इसे copy, बेच, publish या दोबारा distribute नहीं कर सकते।',
          'किसी institution, teacher या दूसरे author की बनाई books, papers या material उस author का होता है।',
        ],
      },
      {
        id: 'reviews',
        h: '11. Reviews और public posts',
        b: [
          'Institute के reviews सिर्फ enrolled students और parents लिख सकते हैं, ताकि वे सच्चे रहें।',
          'Reviews, ratings और forum posts ईमानदार और सम्मानजनक होने चाहिए। झूठे, paid, गाली-गलौज वाले या बदनाम करने वाले content हटा दिए जाएंगे।',
          'आप जो public करते हैं, उसे दूसरे पढ़ और share कर सकते हैं। Post करने से पहले सोचें, और बच्चे की निजी जानकारी कभी public न करें।',
        ],
      },
      {
        id: 'availability',
        h: '12. Service की उपलब्धता और बदलाव',
        b: [
          'Platform "as is" और "as available" आधार पर दिया जाता है। Features बदल, सुधर, maintenance के लिए रुक या बंद हो सकते हैं।',
          'इसके लिए internet connection, supported browser और चालू device चाहिए। Offline features सिर्फ वहीं काम करते हैं जहाँ app ने content पहले से store किया हो।',
          'हम किसी खास exam result या rank का वादा नहीं करते। पढ़ाई कई चीज़ों पर निर्भर है, सबसे ज़्यादा आपकी अपनी मेहनत पर।',
        ],
      },
      {
        id: 'suspension',
        h: '13. Account suspend या बंद करना',
        b: [
          'जो account इन Terms को तोड़ता है, दूसरे users को नुकसान पहुँचाता है, किसी के अधिकारों का उल्लंघन करता है, या platform के लिए कानूनी जोखिम बनाता है — उसे हम चेतावनी दे सकते हैं, सीमित कर सकते हैं या suspend कर सकते हैं।',
          'आप कभी भी app के अंदर से अपना account बंद कर सकते हैं।',
          'Account बंद होने पर paid content का access खत्म हो जाता है। Refund (अगर बनता है) Refund और Cancellation Policy के हिसाब से होगा।',
        ],
      },
      {
        id: 'liability',
        h: '14. हमारी ज़िम्मेदारी',
        p: [
          'हम School-Connect को सही और उपलब्ध रखने की पूरी कोशिश करते हैं, पर हर चीज़ के लिए ज़िम्मेदार नहीं हो सकते। कानून जितना अनुमति देता है, उतने तक:',
        ],
        b: [
          'हम indirect या परिणामी नुकसान के लिए ज़िम्मेदार नहीं हैं — जैसे कम marks, छूटा हुआ मौका या छूटा हुआ exam — जो platform के इस्तेमाल या किसी AI जवाब से हुआ हो।',
          'Teachers, authors या institutions के upload किए material के लिए हम ज़िम्मेदार नहीं हैं। कोई दिक्कत मिले तो बताएं, हम कार्रवाई करेंगे।',
          'किसी claim के लिए हमारी कुल ज़िम्मेदारी उतनी राशि तक सीमित है जो आपने claim से पहले के छह महीनों में हमें दी, या ₹1,000 — इनमें से जो ज़्यादा हो।',
          'इन Terms में कुछ भी consumer law से मिले उन अधिकारों को नहीं छीनता जिन्हें छोड़ा नहीं जा सकता।',
        ],
      },
      {
        id: 'indemnity',
        h: '15. आपके content पर claim होने पर',
        p: [
          'अगर आपके upload किए content, आपके platform इस्तेमाल, या इन Terms को तोड़ने की वजह से School-Connect पर कोई claim आता है, तो आप सहमत हैं कि आप हमारे साथ सहयोग करेंगे और उस claim की ज़िम्मेदारी लेंगे।',
        ],
      },
      {
        id: 'law',
        h: '16. कौन सा कानून और कहाँ का court',
        b: [
          'ये Terms भारत के कानूनों से नियंत्रित होते हैं।',
          'कोई विवाद हो तो पहले support@school-connect.app पर लिखें। हम अच्छे इरादे से उसे सुलझाने की कोशिश करेंगे।',
          'जब तक कानून कुछ और न कहे, कोर्ट का अधिकार क्षेत्र कोलकाता, पश्चिम बंगाल के courts के पास होगा।',
        ],
      },
      {
        id: 'general',
        h: '17. सामान्य बातें',
        b: [
          'हम ये Terms update कर सकते हैं। बड़े बदलाव लागू होने से पहले app में notice या email से बताया जाएगा।',
          'अगर इन Terms का कोई हिस्सा लागू न होने योग्य पाया जाता है, तो बाकी हिस्से लागू रहेंगे।',
          'किसी अधिकार का इस्तेमाल देर से करने का मतलब यह नहीं कि हमने वह छोड़ दिया।',
          'ये Terms, Privacy Policy और Refund और Cancellation Policy के साथ, platform के बारे में आपके और हमारे बीच पूरा समझौता हैं।',
        ],
      },
      {
        id: 'plan-management',
        h: '18. Plan Management',
        p: [
          'हम किसी भी plan, feature या price को jederzeit pause, modify या discontinue करने का अधिकार रखते हैं, बिना पहले notice के। मौजूदा subscribers को plan benefits और locked price उनकी current subscription period के अंत तक मिलती रहती है।',
          'Plan pause होने पर उस plan की new purchases block हो जाती हैं। अगर आप plan pause होने से पहले purchase शुरू कर चुके हों, तो आपका order start time पर दिखाई गई price और plan के अनुसार process होगा।',
          'Platform improve करने के लिए हम anonymised usage data (plan views, free usage, purchases, conversions) collect करते हैं। यह data aggregated होता है और आपकी personal information शामिल नहीं होती।',
        ],
      },
      {
        id: 'contact',
        h: '19. संपर्क',
        p: [
          'इन Terms के बारे में सवाल हो? support@school-connect.app पर लिखें। किसी content या व्यवहार की शिकायत के लिए page या user का नाम लिखें, और हो सके तो screenshot भेजें।',
        ],
      },
      {
        id: 'disclaimer',
        h: 'Disclaimer, Acceptable Use और AI Notice (नियम और शर्तें)',
        kind: 'disclaimer',
        b: [
          'School-Connect एक पढ़ाई का platform है। यह exam conduct करने वाली संस्था, school, coaching centre, doctor, वकील या financial adviser नहीं है।',
          'Platform पर दिखाए scores, predictions, percentiles, ranks और AI analysis practice के लिए अनुमान हैं। ये official results नहीं हैं और असली exam में क्या होगा — इसकी गारंटी कभी नहीं देते।',
          'Acceptable use: ईमानदार रहें, सम्मान से पेश आएं, अपना login सुरक्षित रखें, दूसरों की privacy का ध्यान रखें, और जो आपका नहीं है उसे copy या बेचें नहीं। असली exam में cheating, live paper share करना, किसी को परेशान करना, या platform या किसी दूसरे के account को नुकसान पहुँचाने की कोशिश — पूरी तरह मना है।',
          'AI notice: AI का output machine बनाती है और वह गलत, अधूरा या पक्षपाती हो सकता है। इस्तेमाल से पहले उसे जाँचें। सेहत, सुरक्षा, कानून या paise जैसे गंभीर विषयों में किसी योग्य व्यक्ति से बात करें।',
          'अगर हमें विश्वास हो कि कोई account platform या दूसरे users को नुकसान पहुँचाने के लिए इस्तेमाल हो रहा है, तो हम तुरंत कार्रवाई कर सकते हैं — जिसमें suspension भी शामिल है — और कानून के हिसाब से मामला दर्ज भी करा सकते हैं।',
          'यह आसान पढ़ाई के लिए सारांश है; आपके School-Connect इस्तेमाल पर ये Terms और लागू भारतीय कानून राज करेंगे।',
        ],
      },
    ],
  },

  /* ====================================================================== */
  /*                          CONTACT US AND SUPPORT                        */
  /* ====================================================================== */
  contact: {
    id: 'contact',
    title: 'संपर्क करें और सहायता',
    tagline: 'हर चीज़ के लिए एक ही email — हम हर message पढ़ते हैं।',
    updatedLabel: '2 अक्टूबर 2026',
    updatedISO: '2026-10-02',
    intro:
      'मदद चाहिए, कोई गलती मिली, या कुछ report करना है? हमें support@school-connect.app पर लिखें। यह page बताता है कि क्या लिखें, कहाँ जाता है, और जवाब में कितना समय लगता है।',
    sections: [
      {
        id: 'summary',
        h: 'एक नज़र में',
        b: [
          'Support email: support@school-connect.app',
          'हम आमतौर पर 24 से 48 working hours में जवाब देते हैं।',
          'बच्चे की safety या गंभीर abuse की रिपोर्ट को प्राथमिकता दी जाती है।',
          'हम कभी आपका password, OTP, UPI PIN या card details नहीं मांगते। अगर कोई मांगे, तो वह हम नहीं हैं — हमें ज़रूर बताएं।',
        ],
      },
      {
        id: 'how',
        h: 'हम तक कैसे पहुँचें',
        p: [
          'Email ही हमारा official support channel है: support@school-connect.app। Support के लिए हमारा कोई व्यक्तिगत WhatsApp number या personal phone line नहीं है, और हम social media comments या अनजान numbers से आई requests नहीं लेते।',
        ],
        note:
          'School-Connect का असली message कभी किसी व्यक्ति को पैसे भेजने, या password, OTP या bank details share करने को नहीं कहेगा। कोई कदम उठाने से पहले पुष्टि करें।',
      },
      {
        id: 'include',
        h: 'अपने email में क्या लिखें',
        b: [
          'अपना नाम, और वह email address या mobile number जिससे आप sign in करते हैं।',
          'आपकी role (student, parent, teacher या institution), और ज़रूरत हो तो class या institution।',
          'अगर पता है तो अपना School-Connect ID — इससे हम आपका account जल्दी ढूंढ पाते हैं।',
          'एक साफ subject (नीचे list देखें) और समस्या का छोटा description।',
          'समस्या screen से जुड़ी हो तो screenshot या screen recording।',
          'Orders के लिए: order ID, item का नाम, राशि और तारीख।',
          'Email में कभी अपना password या OTP न भेजें — हमें उनकी कभी ज़रूरत नहीं पड़ती।',
        ],
      },
      {
        id: 'subjects',
        h: 'Subject line में क्या लिखें',
        b: [
          '"Account" — sign-up, sign-in, password, email या mobile code, profile की दिक्कतें।',
          '"Payment" या "Refund" — order का status, दो बार payment कटना, access न मिलना, refund request।',
          '"Bug" — कुछ crash हो रहा है, load नहीं हो रहा, या गलत number दिख रहा है।',
          '"Wrong content" — कोई question, answer, solution या explanation गलत लगे — हो सके तो test का नाम और question number लिखें।',
          '"Report abuse" — bullying, harassment, नफ़रत भरा या असुरक्षित content, या fake account। बच्चे को खतरा हो सकता है तो "Urgent" लिखें।',
          '"Child safety" — किसी minor की safety या data से जुड़ी कोई भी बात।',
          '"Privacy" — personal data देखने, ठीक करने या delete करने की request।',
          '"Teacher" या "Institution" — batches, questions बनाना, publishing, payouts, या institution listing में मदद।',
          '"Grievance" — अगर complaint हल नहीं हुई और आप उसे ऊपर भेजना चाहते हैं।',
        ],
      },
      {
        id: 'timelines',
        h: 'हम कितना समय लेते हैं',
        b: [
          'सामान्य requests: 24 से 48 working hours।',
          'Payments और refunds: पहला जवाब 48 working hours में; final फैसला verification के बाद।',
          'Safety या बच्चों से जुड़ी reports: सबसे पहले देखी जाती हैं — कृपया "Urgent" लिखें।',
          'Privacy requests: आमतौर पर 7 working days में जवाब।',
          'अगर एक हफ्ते में जवाब न आए तो subject में "Follow-up" लिखकर दोबारा लिखें; कभी-कभी जवाब spam में चला जाता है।',
        ],
      },
      {
        id: 'parents',
        h: 'Parents और guardians के लिए',
        b: [
          'अपने बच्चे से link करने के लिए parent dashboard में "Add child" इस्तेमाल करें। आपके बच्चे को request accept करनी होती है — यह जान-बूझकर रखा गया safety step है।',
          'Link हटाने, या यह जानने के लिए कि हमारे पास आपके बच्चे का कौन सा data है, या उसे ठीक या delete करवाने के लिए अपने registered email से लिखें।',
          'बच्चे ने बिना बताए कोई खरीदारी की हो तो order details के साथ लिखें और subject में "Refund" डालें।',
        ],
      },
      {
        id: 'institutions',
        h: 'Schools और coaching institutes के लिए',
        b: [
          'Onboarding, batch setup, students को enrol या move करना, faculty listings, campus tests और institution profile approval — सब email से होते हैं।',
          'Payouts और seller से जुड़े सवालों के लिए पहले seller panel देखें — earnings, commission और payout status वहीं दिखते हैं।',
          'अनुरोध official institution email से भेजें, ताकि हम जल्दी verify कर सकें।',
        ],
      },
      {
        id: 'not-us',
        h: 'जिन चीज़ों में हम मदद नहीं कर सकते',
        b: [
          'Admit card, exam dates, result की घोषणा, re-evaluation या registration — ये NTA, आपका board या university देते हैं। उनकी official websites इस्तेमाल करें।',
          'School-Connect के बाहर सीधे किसी coaching या school को दी गई fees — उस institution से संपर्क करें।',
          'Medical, legal, financial या career के फैसले — किसी योग्य professional, school counsellor या भरोसेमंद बड़े से बात करें।',
          'हमारे platform के link से पहुँची किसी third-party website की समस्याएँ।',
        ],
      },
      {
        id: 'security-report',
        h: 'Safety या privacy की चिंता report करना',
        p: [
          'अगर आपको लगता है कि platform पर कुछ असुरक्षित है, या आपकी privacy या security से जुड़ी कोई चिंता है, तो subject "Report abuse" या "Privacy" लिखकर support@school-connect.app पर भेजें। कृपया इसे public में न लिखें — निजी रिपोर्ट से हम जल्दी कार्रवाई कर पाते हैं और दूसरे भी सुरक्षित रहते हैं। गंभीर रिपोर्ट का हम जल्दी जवाब देते हैं और कानून के हिसाब से कार्रवाई करते हैं।',
        ],
      },
      {
        id: 'disclaimer',
        h: 'Disclaimer, Acceptable Use और AI Notice (सहायता)',
        kind: 'disclaimer',
        b: [
          'Support सिर्फ हमारे official email address से मिलती है। School-Connect का नाम लेकर कोई और — personal number, social media account, "जल्दी support" के लिए fees — हम नहीं हैं। कुछ भी share करने से पहले पुष्टि करें।',
          'हम कभी आपका password, OTP, UPI PIN, card number या CVV नहीं मांगेंगे, और account "ठीक" करने के लिए screen-sharing app डालने को कभी नहीं कहेंगे।',
          'सबकी सुरक्षा के लिए, account में बदलाव करने से पहले support उचित पहचान-सबूत मांग सकता है (जैसे आपके registered email पर भेजा गया code)।',
          'Support हमारी team संभालती है। अगर कभी किसी automated या AI-assisted tool से किसी जवाब को sort, draft या translate किया जाए, तो escalated मामलों को human देखता है — और कोई जवाब गलत लगे तो आप हमेशा दोबारा जाँच के लिए कह सकते हैं।',
          'Support का इस्तेमाल सच्ची मदद के लिए करें। बार-बार spam, गाली-गलौज वाले messages या झूठी complaints पर account पर रोक लग सकती है।',
          'Support exam result नहीं बदल सकता, refund की गारंटी नहीं दे सकता, और legal, medical या financial सलाह नहीं दे सकता।',
        ],
      },
    ],
  },

  /* ====================================================================== */
  /*                       REFUND AND CANCELLATION POLICY                   */
  /* ====================================================================== */
  refund: {
    id: 'refund',
    title: 'रिफंड और कैंसिलेशन नीति',
    tagline: 'Book Store के साफ नियम — कब refund मिल सकता है और कब नहीं।',
    updatedLabel: '2 अक्टूबर 2026',
    updatedISO: '2026-10-02',
    intro:
      'यह नीति School-Connect Book Store से खरीदे गए paid digital material पर लागू होती है — teachers और institutions की publish की हुई notes, tests, practice sets, PDFs और books। खरीदने से पहले इसे एक बार पढ़ लें।',
    sections: [
      {
        id: 'summary',
        h: 'एक मिनट में पूरी बात',
        b: [
          'Digital material तुरंत मिल जाता है, इसलिए आमतौर पर यह final sale होता है।',
          'Refund सिर्फ नीचे लिखे कुछ खास मामलों में मिलता है — जैसे payment हो गया पर access नहीं मिला, या file खराब है और हम उसे ठीक नहीं कर पाते।',
          'Free material में payment ही नहीं होता, इसलिए refund का सवाल नहीं उठता।',
          'Refund के लिए अपने order में "Order → Support" इस्तेमाल करें, या 7 दिन के अंदर support@school-connect.app पर लिखें।',
          'Refund approve होने पर उस material का access हटा दिया जाता है।',
        ],
      },
      {
        id: 'covers',
        h: 'यह नीति किस पर लागू होती है',
        b: [
          'Book Store से खरीदे गए paid digital items पर, जैसे notes, e-books, test series और practice material।',
          'Payment service से किए गए orders पर, और offline (जैसे UPI) से settle हुए orders पर।',
        ],
        note:
          'यह लागू नहीं होती: platform के free features पर; School-Connect के बाहर किसी school, coaching institute या teacher को सीधे दी गई fees पर; या किसी दूसरी website से खरीदे गए third-party products पर।',
      },
      {
        id: 'final-sale',
        h: 'Digital material आमतौर पर final sale होता है',
        p: [
          'Digital material खरीदते ही आपको तुरंत मिल जाता है। इसलिए, और क्योंकि digital file "वापस" नहीं की जा सकती, खरीदारी आमतौर पर final होती है। Payment करने से पहले title, class, subject, author और description ध्यान से देख लें।',
        ],
      },
      {
        id: 'refundable',
        h: 'Refund कब मिल सकता है',
        p: ['Refund सिर्फ इन स्थितियों में विचार किया जाता है:'],
        b: [
          'Payment हो गया, पर access कभी नहीं मिला — पैसे कट गए, फिर भी item unlock नहीं हुआ, या order paid नहीं बना।',
          'गलती से एक ही item के दो बार पैसे कट गए।',
          'Material सचमुच खराब है — file खुलती ही नहीं, या link expire हो गया — और आपकी शिकायत के 3 working days के अंदर हमारी team उसे ठीक नहीं कर पाती।',
          'Deliver किया गया item listing के description से पूरी तरह अलग है, और उसे बदला या ठीक नहीं किया जा सकता।',
          '18 साल से कम उम्र के बच्चे ने parent या guardian की permission के बिना item खरीद लिया, material इस्तेमाल नहीं हुआ, और parent या guardian खरीद के 7 दिन के अंदर हमें लिखते हैं।',
        ],
        note:
          'Refund सिर्फ इन्हीं स्थितियों में विचार किया जाता है। फैसले से पहले हर request को order record से जाँचा जाता है।',
      },
      {
        id: 'not-refundable',
        h: 'Refund कब नहीं मिलेगा',
        b: [
          'आपको access मिल गया और material खुल या download हो गया।',
          'आपने गलती से दूसरा item खरीद लिया (payment से पहले title, class और subject देखें)।',
          'आप अपने marks, rank या exam performance से खुश नहीं हैं — पढ़ाई का platform result की गारंटी नहीं दे सकता।',
          'आपका मन बदल गया, या material की अब ज़रूरत नहीं है।',
          'आपने material इस्तेमाल ही नहीं किया।',
          'इन Terms को तोड़ने की वजह से account suspend या बंद हुआ।',
          'खरीद के 7 दिन बाद request की गई, या जाँच के लिए ज़रूरी order details नहीं दीं।',
          'Material free था, या payment पूरा ही नहीं हुआ (pending order बस cancel हो जाता है — कोई पैसा बकाया नहीं होता)।',
        ],
      },
      {
        id: 'how',
        h: 'Refund के लिए request कैसे करें',
        b: [
          'अपने account में order खोलें, "Support" चुनें, और छोटा note लिखकर भेजें।',
          'या अपने registered email से support@school-connect.app पर subject "Refund" के साथ लिखें।',
          'साथ में दें: order ID, item का नाम, राशि, तारीख और कारण। Screenshot मदद करता है।',
          'अपना password, OTP, UPI PIN या पूरा card number कभी न भेजें।',
        ],
      },
      {
        id: 'timeline',
        h: 'Refund में कितना समय लगता है',
        b: [
          'पहले हम order और कारण verify करते हैं — आमतौर पर 3 से 5 working days में।',
          'Refund approve हो और payment service के ज़रिए payment हुआ हो, तो पैसा उसी तरीके से वापस जाता है। Bank या payment service के हिसाब से यह 5 से 7 working days में दिखता है।',
          'Offline payments (जैसे UPI) के लिए refund आपकी दी गई account details पर भेजा जाता है, आमतौर पर verification के 7 से 10 working days के अंदर।',
          'Refund approve होने और process होने पर आपको email मिलता है।',
        ],
      },
      {
        id: 'partial',
        h: 'Partial refund और वापस समायोजन',
        b: [
          'कुछ मामलों में राशि का सिर्फ एक हिस्सा refund हो सकता है — जैसे bundle का कुछ हिस्सा इस्तेमाल हो चुका हो। ऐसा होने पर हम कारण और राशि साफ-साफ बताएंगे।',
          'Refund approve होने पर उस order की seller की earning और हमारा commission seller panel में वापस समायोजित (reverse) हो जाता है। यह platform और seller के बीच की बात है और आपको मिलने वाली राशि पर असर नहीं डालती।',
          'Payment service कोई fee लेती है, तो उसके अपने नियमों के हिसाब से वह fee काटी जा सकती है।',
        ],
      },
      {
        id: 'cancel',
        h: 'Order cancel करना',
        b: [
          'Pending order — जिसका payment पूरा नहीं हुआ — cancel किया जा सकता है। कोई पैसा नहीं कटता और कुछ बकाया नहीं होता।',
          'Order paid होते ही material तुरंत मिल जाता है, इसलिए paid order खुद cancel नहीं हो सकता। उसके लिए ऊपर लिखे refund नियम लागू होते हैं।',
          'Payment कभी न पहुँचने पर seller order cancel कर सकता है। यह आपकी order list में दिखता है, और आप item दोबारा खरीद सकते हैं।',
          'अगर कोई pending order अटक जाए, तो वह पर्याप्त पुराना होने पर आप खुद अपनी order list से clear कर सकते हैं — cancel करने से पहले हमारा server उसकी उम्र दोबारा जाँचता है।',
        ],
      },
      {
        id: 'dispute',
        h: 'हमारे फैसले से संतुष्ट न हों तो',
        b: [
          'उसी email पर subject "Grievance" के साथ जवाब दें और बताएं कि आप क्यों असहमत हैं। एक वरिष्ठ व्यक्ति order दोबारा जाँचेगा।',
          'यह नीति Consumer Protection Act, 2019 या आपकी रक्षा करने वाले किसी अन्य कानून से मिले अधिकारों को नहीं छीनती।',
        ],
      },
      {
        id: 'plan-purchases',
        h: 'Subscription Plan खरीदारी',
        p: [
          'यह नीति Book Store digital material के लिए है। Subscription plans (Pro Pass, Teacher Pro, AI Booster) की cancellation और refund rules नीचे दी गई हैं।',
        ],
        b: [
          'Plan payment के बीच pause: अगर plan checkout के दौरान pause हो जाए, तो payment order creation के समय दिखाई गई price और plan के अनुसार process होगा। Order normal तरीके से complete होगा और आपको plan benefits मिलेगी।',
          'Payment से पहले plan pause: अगर plan checkout शुरू होने से पहले pause हो गया हो, तो purchase पूरा नहीं कर पाएंगे और कोई money नहीं ली जाएगी।',
          'Price बदलाव: कीमतें बदल सकती हैं। मौजूदा subscribers को price मिलता है (grandfathering) जब तक renewal पर नया price लागू न हो।',
          'Plan cancellation: Subscription plans को account settings से cancel किया जा सकता है। Unused subscription days का refund locked price और remaining days के आधार पर निकाला जाता है।',
          'AI Booster Packs: AI Booster credits use होने के बाद non-refundable हैं। Unused credits purchase के 7 दिनों के अंदर refundable हैं jika कोई credit use नहीं हुआ है।',
        ],
      },
      {
        id: 'disclaimer',
        h: 'Disclaimer, Acceptable Use और AI Notice (Refunds)',
        kind: 'disclaimer',
        b: [
          'यह नीति सिर्फ School-Connect पर paid digital खरीदारी के लिए है। यह हर विवाद में refund का वादा नहीं है — हर मामला order record और ऊपर लिखे नियमों के आधार पर तय होता है।',
          'कीमतें, commission और items की सूची बदल सकती हैं, पर बदलाव उस order पर लागू नहीं होता जिसका payment आप पहले ही कर चुके हैं।',
          'Material खरीदने से marks, rank या admission नहीं मिलते। Content पढ़ाई में मदद करता है; result आपकी अपनी मेहनत और कई दूसरी चीज़ों पर निर्भर करता है।',
          'Acceptable use: ऐसा refund मांगना जिसका आप हकदार नहीं हैं, upload करके बाद में "file खराब है" कहना, या सच्चे payment पर झूठा विवाद करना — platform का misuse है और account पर कार्रवाई हो सकती है।',
          'AI notice: AI features पढ़ाई के अनुभव का हिस्सा हैं, और उनकी सटीकता की गारंटी वाला कोई paid product नहीं हैं। गलत AI जवाब refund का आधार नहीं है — कृपया उसे report करें ताकि हम सुधार कर सकें।',
          'अनुवाद में कोई अंतर हो तो English version मान्य होगा।',
        ],
      },
    ],
  },
};
