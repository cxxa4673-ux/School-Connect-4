#!/usr/bin/env python3
"""
deep_6_sanskrit_1.py - Class 6 Sanskrit, paath 1-5 ka poora bhav-arth.

Sanskrit kitaab ka content school-roman me likha jaata hai (jaise baaki kitaab);
deva_books.py ise 'sa' register me Devanagari banata hai - visarga aur halant
sahi lagte hain. Hindi vivran roman me hi hai, jaisa paath me hai.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Paath 1: Vayam Varnamalam Pathamah
# --------------------------------------------------------------------------
DEEP[(6, 'sanskrit', 'ch01-varnamala')] = [
    ('h2', '1. Varnamala kya hai?'),
    ('p', 'Varnamala bhasha ki neev hai - jaise ghar ki eent. Sanskrit me varn (letters) ko do bhaagon me '
          'baantte hain: svar (vowels) aur vyanjan (consonants). Svar swayam bolne me aate hain aur vyanjan '
          'svar ke sahaare bolne me aate hain.'),
    ('p', 'Sanskrit ki varnamala me 13 svar aur 33 vyanjan hote hain. Svar: a, aa, i, ee, u, oo, ri, e, ai, '
          'o, au - inke saath am (anusvar) aur ah (visarg) ko plat maana jaata hai. Inhi se saare shabd bante '
          'hain.'),
    ('p', 'Vyanjan ke paanch samuh hote hain: sparsh (25), anunasik (5), antasth (4), ushm (4) aur '
          'sanyutk (2 - ksh, gya). Har samuh me varga ke hisaab se paanch varga '
          '(\u0915-\u0935\u0930\u094d\u0917, \u091a-\u0935\u0930\u094d\u0917, \u091f-\u0935\u0930\u094d\u0917, \u0924-\u0935\u0930\u094d\u0917, \u092a-\u0935\u0930\u094d\u0917) hote hain. Isi liye Sanskrit ko "varnamala ka shastra" kehte hain.'),
    ('tbl', ['Svar', 'Uchcharan', 'Udaharan'],
     [['अ', 'hrasva', 'अमर'],
      ['आ', 'deergha', 'आम (aam)'],
      ['इ / ई', 'hrasva / deergha', 'इति / ईश'],
      ['उ / ऊ', 'hrasva / deergha', 'उमा / ऊन'],
      ['ऋ', 'svar', 'ऋषि'],
      ['ए, ऐ, ओ, औ', 'sandhyakshar', 'एक, ऐरावत, ओख, औषध']]),
    ('tbl', ['Samuh', 'Varn', 'Ginti'],
     [['स्पर्श (sparsh)', 'क ख ग घ ङ - च छ ज झ ञ - ट ठ ड ढ ण - त थ द ध न - प फ ब भ म', '25'],
      ['अनुनासिक (anunasik)', 'ङ ञ ण न म', '5'],
      ['अन्तस्थ (antasth)', 'य र ल व', '4'],
      ['ऊष्म (ushm)', 'श ष स ह', '4'],
      ['संयुक्त (sanyutk)', 'क्ष, ज्ञ', '2']]),
    ('h2', '2. Likhne ke niyam'),
    ('p', 'Vyanjan ke neeche jab koi matra nahi hoti, to usme "a" chhupa hota hai - jaise "k" ka uchcharan '
          '"ka" hota hai. Kisi vyanjan ko bina svar ke likhna ho to halant lagate hain - jaise क् (k bina svar ke). Do '
          'vyanjan mil kar sanyutk akshar banate hain - jaise k + sh = ksh.'),
    ('p', 'Matraayein vyanjan ke baad lagti hain: kaa, ki, kee, ku, koo, ke, kai, ko, kau. Isi tarah r ki '
          'matra (ri) aur anusvar (am) bhi lagti hai. Shabd likhte samay matra ki jagah galat hone se arth badal '
          'jaata hai - isliye shabd ko bol kar likho.'),
    ('h2', '3. Varnavichchhed (shabd todna)'),
    ('p', 'Varnavichchhed ka matlab hai shabd ke varn alag-alag karke likhna. Jaise "ramah" = r + a + m + a '
          '+ h. Isse varn ki pahchan pakki hoti hai aur likhne me galti kam hoti hai.'),
    ('p', 'Varnamala sabhi vidyaon ki kunjee hai - padhna, likhna, shabd-arth aur vaakyam banana, sab isi se '
          'shuru hota hai. Isi liye pehla paath varnamala ka hai.'),
    ('sol', 'Prashn: "Vayam varnamalam pathamah" - is vaakya ka arth likho.',
     '(1) Shabdon ko alag karo: vayam = hum, varnamalam = varnamala ko, pathamah = padhte hain. (2) Poore '
     'arth likho: hum varnamala padhte hain. (3) Kriya (pathamah) vaakya ke ant me aati hai - Sanskrit ka '
     'kram yaad rakho. (4) Aise hi apne vaakya banaiye: vayam shlokam pathamah.'),
    ('warn', 'Yahan galti hoti hai: "a" aur "aa" ki matra ko ek samaan likhna, aur halant lagana bhool jaana. '
             'Jaise rama aur ramah alag hain. Shabd bol kar likho - aawaz hi sahi matra batati hai.'),
    ('note', 'Yaad rakho: svar = 13 (a se au tak 11 + am, ah), vyanjan = 33. Kul 46 varn maane jaate hain. '
             'Paanchve varga (\u092a-\u0935\u0930\u094d\u0917) me m, aur ushm me \u0936, \u0937, \u0938, \u0939 aate hain.'),
    ('quiz', 'Sanskrit me kitne svar hote hain?', '13 - 11 svar (a se au) + am + ah.'),
    ('quiz', '"ksh" aur "gya" kis samuh ke vyanjan hain?', 'Sanyutk vyanjan - do vyanjon se bane hain.'),
    ('try', 'Varnamala gao', 'Varnamala ko dhoon me gao - "a aa i ee u oo ri, e ai o au am ah". Phir apne '
            'naam ke akshar gino aur likho: mere naam me kitne svar aur kitne vyanjan hain?'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Svar aur vyanjan me kya farak hai?', 'Svar swayam bole jaate hain; vyanjan svar ke sahaare bole '
         'jaate hain.'),
        ('Varnamala ki ginti likho.', '13 svar aur 33 vyanjan - kul 46 varn.'),
        ('Halant ka kya kaam hai?', 'Vyanjan ko bina svar ke dikhane ke liye - jaise k ka halant roop.'),
        ('"Pathamah" ka arth kya hai?', 'Hum padhte hain - kriya hai.'),
        ('Sparsh vyanjon ki ginti batao.', '25 - paanch vargon me 5-5.'),
        ('Anusvar aur visarg ka ek-ek udaharan do.', 'Anusvar: am (jaise "gachchhami"), visarg: ah (jaise '
         '"ramah").'),
    ]),
    ('ex', 'Aur abhyas: varna abhyas', [
        ('"Varnamala" shabd ka varnavichchhed likho.', 'व + र + ् + ण + म + ा + ल + ा.'),
        ('Do sanyutk vyanjon ke naam likho.', 'क्ष (k + sh) aur ज्ञ (j + ny).'),
        ('Hrasva aur deergha svar me farak likho.', 'Hrasva chhota (a, i, u), deergha lamba (aa, ee, oo).'),
        ('"Vayam" ka arth likho.', 'Hum (uttam purush, bahu vachan).'),
        ('Apne naam ke pehle akshar ka varnavichchhed likho.', 'Jaise "kamal" = k + a + m + a + l.'),
        ('Sanskrit shabd likhte samay kya dhyan rakhna chahiye?', 'Matra aur halant sahi lagao; shabd bol kar '
         'likho.'),
    ]),
]

# --------------------------------------------------------------------------
# Paath 2: Eshah Kah? Esha Ka? Etat Kim?
# --------------------------------------------------------------------------
DEEP[(6, 'sanskrit', 'ch02-eshah-kah')] = [
    ('h2', '1. Sarvanam (pronoun) kya hota hai?'),
    ('p', 'Jo shabd sangya ke badle aata hai, use sarvanam kehte hain - jaise eshah (ye), sah (wo), aham '
          '(main), tvam (tum). Sanskrit me sarvanam ling (gender) ke hisaab se badalta hai - isliye ek hi '
          'shabd ke teen roop hote hain.'),
    ('p', 'Ling teen prakar ke hote hain: pulling (masculine), striling (feminine) aur napunsak (neuter). '
          'Balak ke liye "eshah", balika ke liye "esha" aur phool ke liye "etat" prayog hota hai. Isi tarah '
          'sah / sa / tat (wo) bhi badalte hain.'),
    ('tbl', ['Ling', 'Nikat (ye)', 'Door (wo)', 'Udaharan'],
     [['Pulling', 'eshah (एषः)', 'sah (सः)', 'eshah balakah'],
      ['Striling', 'esha (एषा)', 'sa (सा)', 'esha balika'],
      ['Napunsak', 'etat (एतत्)', 'tat (तत्)', 'etat pushpam']]),
    ('h2', '2. Vachan ke roop'),
    ('p', 'Sanskrit me teen vachan hote hain: ek vachan (ek), dvi vachan (do) aur bahu vachan (do se zyada). '
          'Sarvanam ke roop vachan ke saath badalte hain - jaise sah (wo ek), tau (wo do), te (wo sab).'),
    ('tbl', ['Vachan', 'Pulling (sah)', 'Striling (sa)', 'Napunsak (tat)'],
     [['Ek vachan', 'sah', 'sa', 'tat'],
      ['Dvi vachan', 'tau', 'te', 'te'],
      ['Bahu vachan', 'te', 'tah', 'tani']]),
    ('p', 'Prashn karne ke liye bhi yahi shabd kaam aate hain: kah (kaun - pulling), ka (kaun - striling), '
          'kim (kya - napunsak). Isi liye paath ka naam hai "Eshah kah? Esha ka? Etat kim?".'),
    ('h2', '3. Prayog kaise karein'),
    ('p', 'Vaakya me sarvanam sangya ke saath ling aur vachan me mel khana chahiye. Jaise "eshah chhatrah '
          'pathati" (ye chhatra padhta hai) sahi hai; "esha chhatrah" galat hai.'),
    ('p', 'Sarvanam ke saath kriya bhi milti hai - eshah pathati (ye padhta hai), esha pathati (ye padhti '
          'hai), etat hasati (ye hansata hai). Isi mel ko "anvay" kehte hain.'),
    ('sol', 'Prashn: "Eshah kah?" aur "Esha ka?" - dono ka uttar likho.',
     '(1) "Eshah kah?" me pulling sangya aayegi: eshah balakah (ye balak hai). (2) "Esha ka?" me striling '
     'sangya aayegi: esha balika (ye balika hai). (3) Dono me ek hi arth "ye kaun" hai, par ling badalne se '
     'roop badal jaata hai. (4) Yaad rakho: pullng = eshah, striling = esha.'),
    ('warn', 'Galti: pulling sangya ke saath "esha" lagana. "Esha balakah" galat hai - sahi roop "eshah '
             'balakah" hai. Har baar sangya ka ling dekho, phir sarvanam chuno.'),
    ('note', 'Yaad rakho: kah - pulling, ka - striling, kim - napunsak. Yahi jodi prashn-vachak sarvanam me '
             'sabse zyada kaam aati hai.'),
    ('quiz', '"Etad pushpam" ka arth kya hai?', 'Ye phool hai - napunsak ling.'),
    ('quiz', 'Dvi vachan me "wo do balak" Sanskrit me kaise likhenge?', 'Tau balakau.'),
    ('try', 'Kaksha me prashn', 'Apni kaksha me 5 vastuein chuno (pustak, ghat, chhatrah, balika, phool) aur '
            'har ek ke liye sahi sarvanam ke saath vaakya banao - eshah / esha / etat. Phir ek mitra se poochho '
            '"eshah kah?" aur uttar likho.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Sarvanam kise kehte hain?', 'Jo shabd sangya ke badle aaye - jaise eshah, sa, tat.'),
        ('Ling ke teen bhed likho.', 'Pulling, striling aur napunsak.'),
        ('"Esha balika" me kaunsa ling hai?', 'Striling, kyunki balika stri hai.'),
        ('Napunsak ling me "ye" kaise likhte hain?', 'Etat.'),
        ('Vachan kitne prakar ke hote hain?', 'Teen - ek, dvi aur bahu vachan.'),
        ('"Te pathanti" ka arth likho.', 'Wo sab padhte hain (bahu vachan).'),
    ]),
    ('ex', 'Aur abhyas: ling aur vachan', [
        ('"Nadi" ka ling kya hai aur uske saath kaunsa sarvanam aayega?', 'Striling; esha nadi.'),
        ('"Vrikshah" ke saath sarvanam jodo.', 'Eshah vrikshah (pulling).'),
        ('Rikta sthan bharo: ___ phalam madhuram asti.', 'Etat (napunsak - phalam).'),
        ('Dvi vachan ke ek udaharan me vaakya banao.', 'Tau balakau khelatah (wo do balak khelte hain).'),
        ('Sarvanam aur sangya me kya farak hai?', 'Sangya naam batati hai; sarvanam us naam ke badle aata '
         'hai.'),
        ('"Aham" ka arth kya hai aur kaunsa purush hai?', 'Main - uttam purush.'),
    ]),
]

# --------------------------------------------------------------------------
# Paath 3: Aham Cha Tvam Cha (As dhatu)
# --------------------------------------------------------------------------
DEEP[(6, 'sanskrit', 'ch03-aham-cha-tvam-cha')] = [
    ('h2', '1. Kriya aur dhatu'),
    ('p', 'Kriya ka matlab hai kaam karne wala shabd - jaise padhna, khelna, hona. Har kriya ka mool roop '
          'dhatu hota hai; "as" dhatu ka arth hai hona. Isi dhatu se asmi, asi, asti jaise roop bante hain.'),
    ('p', 'Dhatu me purush, vachan aur kal ke hisaab se pratyay (ending) lagti hain. Sanskrit me teen purush '
          'hote hain: pratham purush (wo), madhyam purush (tum) aur uttam purush (main).'),
    ('tbl', ['Purush', 'Ek vachan', 'Dvi vachan', 'Bahu vachan'],
     [['Pratham (wo)', 'asti (अस्ति)', 'stah (स्तः)', 'santi (सन्ति)'],
      ['Madhyam (tum)', 'asi (असि)', 'sthah (स्थः)', 'stha (स्थ)'],
      ['Uttam (main)', 'asmi (अस्मि)', 'svah (स्वः)', 'smah (स्मः)']]),
    ('h2', '2. As dhatu ke vaakya'),
    ('p', 'As dhatu se hum batate hain ki koi cheez hai ya nahi. Jaise: aham balakah asmi (main balak hoon), '
          'tvam balikah asi (tum balak ho), sah chhatrah asti (wo chhatra hai). Yahan "aham-tvam-sah" '
          'sarvanam hain aur asmi-asi-asti kriyaayein.'),
    ('p', 'Bahu vachan me: vayam balakah smah (hum balak hain), yuyam balakah stha (tum sab balak ho), te '
          'balakah santi (wo sab balak hain). Dhyan do: kriya ke roop purush ke saath mel khate hain.'),
    ('tbl', ['Vakya (Sanskrit)', 'Arth'],
     [['Aham chhatrah asmi', 'Main chhatra hoon'],
      ['Tvam chhatrah asi', 'Tum chhatra ho'],
      ['Sah chhatrah asti', 'Wo chhatra hai'],
      ['Vayam chhatrah smah', 'Hum chhatra hain']]),
    ('h2', '3. Sadharan vaakya banana'),
    ('p', 'Vaakya banane ka kram: pehle kartaa (karne wala), phir karm ya visheshan, ant me kriya. Jaise '
          '"aham varnamalam pathami" me aham kartaa hai, varnamalam karm hai aur pathami kriya hai.'),
    ('p', 'Jab do baatein jodni ho to "cha" lagate hain: aham cha tvam cha - main aur tum. Yahi "cha" ka '
          'arth "aur" hota hai. Isi se paath ka naam bana hai.'),
    ('sol', 'Prashn: "Aham cha tvam cha" ka arth likho aur ek vaakya banao.',
     '(1) aham = main, tvam = tum, cha = aur. (2) Arth: main aur tum. (3) Vaakya banao: aham cha tvam cha '
     'vidyalayam gachchhavah (main aur tum vidyalaya jaate hain). (4) Dhyan: bahu vachan ki kriya '
     'gachchhavah hai kyunki do log hain.'),
    ('warn', 'Galti: kriya ko kartaa ke saath mel na khana. "Aham chhatrah asti" galat hai - sahi "aham '
             'chhatrah asmi" hai. As dhatu ke saathe pratyay yaad rakho: asmi, asi, asti.'),
    ('note', 'Yaad rakho: as dhatu ke roop - asmi, asi, asti; svah, sthah, stah; smah, stha, santi. Purush '
             'ka kram pratham, madhyam, uttam (wo-tum-main) hai.'),
    ('quiz', '"Vayam chhatrah ___" me kya aayega?', 'Smah - bahu vachan, uttam purush.'),
    ('quiz', '"Cha" ka arth kya hai?', 'Aur.'),
    ('try', 'Swayam parichay', 'Sanskrit me 5 vaakya banao apne parichay ke: aham (naam) asmi, aham (kaksha) '
            'pathami, mama mitram (naam) asti, aham (gaon) nivasaami. Sab me kriya ke sahi roop par gaur '
            'karo.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Dhatu kise kehte hain?', 'Kriya ka mool roop - jaise "as" (hona).'),
        ('As dhatu ke ek vachan ke teen roop likho.', 'Uttam: asmi, madhyam: asi, pratham: asti.'),
        ('"Sah pathati" ka arth kya hai?', 'Wo padhta hai (pratham purush, ek vachan).'),
        ('Teen purush kaun-kaun hain?', 'Pratham (wo), madhyam (tum), uttam (main).'),
        ('"Yuyam" ka arth kya hai?', 'Tum sab (madhyam purush, bahu vachan).'),
        ('Vaakya me kriya kahan aati hai?', 'Aam taur par ant me - Sanskrit ka kram kartaa-karm-kriya hai.'),
    ]),
    ('ex', 'Aur abhyas: kriya abhyas', [
        ('"Aam" khane wala vaakya banao.', 'Aham aam khadami (main aam khaata hoon).'),
        ('Rikta sthan bharo: tvam chhatrah ___ .', 'Asi.'),
        ('Bahu vachan me "vayam" ke saath kya aayega?', 'Smah - vayam chhatrah smah.'),
        ('"Cha" ka prayog karke ek vaakya banao.', 'Aham cha bhrata cha pathavah.'),
        ('Hindi aur Sanskrit ke vaakya-kram me kya farak hai?', 'Hindi me kriya beech/ant me aa sakti hai; '
         'Sanskrit me aam taur par ant me aati hai.'),
        ('"Asmi" ka kaal kya hai?', 'Vartman kal (abhi ka samay).'),
    ]),
]

# --------------------------------------------------------------------------
# Paath 4: Aham Pratah Uttishthami (Dincharya)
# --------------------------------------------------------------------------
DEEP[(6, 'sanskrit', 'ch04-pratah-uttishthami')] = [
    ('h2', '1. Dincharya kya hai?'),
    ('p', 'Dincharya ka matlab hai din bhar ka niyamit kram - subah uthna, daant saaf karna, snan, bhojan, '
          'padhai, khel aur raat me sona. Swasth rehne ke liye dincharya ka palan karna zaroori hai.'),
    ('p', 'Is paath me pratah (subah) se shuru karke poore din ka varnan hai. Har kaam ke aage kriya hoti '
          'hai - uttishthami (uthata hoon), karomi (karta hoon), gachchhami (jaata hoon), pathami (padhta '
          'hoon).'),
    ('tbl', ['Samay', 'Sanskrit vakya', 'Arth'],
     [['Pratah', 'aham pratah uttishthami', 'Main subah uthta hoon'],
      ['Pratah', 'dantadhavanam karomi', 'Daant saaf karta hoon'],
      ['Pratah', 'snanam karomi', 'Snan karta hoon'],
      ['Purvahne', 'vidyalayam gachchhami', 'Vidyalaya jaata hoon'],
      ['Madhyahne', 'bhojanam khadami', 'Bhojan khaata hoon'],
      ['Sayam', 'pathyam pathami', 'Shaam ko padhai padhta hoon'],
      ['Ratrau', 'swapami', 'Raat me sota hoon']]),
    ('h2', '2. Kriya ke pratyay'),
    ('p', 'Uttam purush ek vachan ki kriya aksar "-ami" par khatam hoti hai: karomi, gachchhami, pathami, '
          'khadami, pibami, likhami. Isi tarah madhyam purush me -asi (karosi, gachchhasi) aur pratham '
          'purush me -ati (karoti, gachchhati, pathati).'),
    ('p', 'Yaad rakhne ka aasan niyam: main = -ami, tum = -asi, wo = -ati. Isi niyam se tum kai nayi kriyaayein '
          'khud bana sakte ho - jaise has + ati = hasati (hansata hai).'),
    ('tbl', ['Kriya (dhatu)', 'Main (-ami)', 'Tum (-asi)', 'Wo (-ati)'],
     [['kri (karna)', 'karomi', 'karosi', 'karoti'],
      ['gam (jaana)', 'gachchhami', 'gachchhasi', 'gachchhati'],
      ['path (padhna)', 'pathami', 'pathasi', 'pathati'],
      ['khad (khaana)', 'khadami', 'khadasi', 'khadati'],
      ['likh (likhna)', 'likhami', 'likhasi', 'likhati']]),
    ('h2', '3. Dincharya ka mahatva'),
    ('p', 'Jo bachcha samay par uthta hai, use din bhar aaram aur taakat milti hai. Niyamit dincharya se '
          'padhai me dhyan lagta hai aur shareer swasth rehta hai. Isi liye kehte hain - swasth shareer me '
          'swasth mann.'),
    ('p', 'Dincharya me mitrata aur aadar bhi shaamil hain: sabko namaskaram (praNAm) karna, bade ka aadar '
          'karna aur chhote se prem karna. Yahi sanskar humein manushya banate hain.'),
    ('sol', 'Prashn: Apni dincharya Sanskrit me 4 vaakya me likho.',
     '(1) Aham pratah uttishthami. (2) Dantadhavanam karomi. (3) Vidyalayam gachchhami. (4) Sayam pathyapustakam '
     'pathami. Har vaakya me kriya "-ami" par khatam honi chahiye, kyunki kartaa "aham" hai.'),
    ('warn', 'Galti: "aham pratah uttishthati" likh dena - yahan kartaa main hai, isliye "uttishthami" aayega. '
             '"Ati" tab lagti hai jab kartaa "sah" ho.'),
    ('note', 'Yaad rakho: pratah (subah), madhyahne (dopahar), sayam (shaam), ratrau (raat). In shabdon ke '
             'saath kriya ka kaal bhi mel khana chahiye.'),
    ('quiz', '"Aham pathami" ka arth kya hai?', 'Main padhta hoon.'),
    ('quiz', '"Wo khaata hai" Sanskrit me likho.', 'Sah khadati.'),
    ('try', 'Meri dincharya likho', 'Apni ek din ki dincharya Sanskrit me 6 vaakya me likho - subah se raat '
            'tak. Har vaakya me kriya ke sahi roop ko circle karo aur mitra se padhwa kar sunao.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Dincharya kya hota hai?', 'Din bhar ka niyamit kram - uthna, padhai, bhojan, khel aur sona.'),
        ('"Dantadhavanam" ka arth kya hai?', 'Daant saaf karna (daant-dhulai).'),
        ('Uttam purush ek vachan ki kriya ka pratyay kya hai?', '-ami (jaise pathami, karomi).'),
        ('"Bhojanam khadami" ka arth likho.', 'Main bhojan khaata hoon.'),
        ('"Vidyalayam gachchhati" me kartaa kaun hai?', 'Sah (wo) - kyunki kriya -ati par khatam hai.'),
        ('Dincharya ka palan kyun karna chahiye?', 'Swasth shareer, dhyan aur samay ka sahi upyog ke liye.'),
    ]),
    ('ex', 'Aur abhyas: kriya banao', [
        ('"Sah hasati" ka arth likho.', 'Wo hansata hai.'),
        ('"Main likhta hoon" Sanskrit me likho.', 'Aham likhami.'),
        ('"Tvam pathasi" ka Hindi arth likho.', 'Tum padhte ho.'),
        ('Rikta sthan bharo: vayam vidyalayam ___ .', 'Gachchhavah (hum vidyalaya jaate hain).'),
        ('Sayam ke samay tum kya karte ho? Sanskrit me likho.', 'Sayam aham pathami (kheladi cha kridami).'),
        ('"Namaskaram karomi" ka arth kya hai?', 'Main namaskar (praNAm) karta hoon.'),
    ]),
]

# --------------------------------------------------------------------------
# Paath 5: Shurah Vayam Dhirah Vayam
# --------------------------------------------------------------------------
DEEP[(6, 'sanskrit', 'ch05-shurah-vayam')] = [
    ('h2', '1. Shlok ka parichay'),
    ('p', '"Shurah vayam dhirah vayam" ek atm-vishwas ka shlok hai. Isme kaha gaya hai ki hum shurveer '
          '(bahadur) hain aur dhiraj wale hain. Shlok kehta hai ki jeevan me mushkil aaye to ghabrana nahi - '
          'karm karte rehna chahiye.'),
    ('p', 'Sanskrit ka shlok chhote-chhote charanon me hota hai. Har charan me varn ki ginti hoti hai. Isi '
          'liye shlok gaane me sahi lagta hai aur yaad karna aasan ho jaata hai.'),
    ('tbl', ['Shabd', 'Arth'],
     [['Shurah', 'shurveer, bahadur'],
      ['Vayam', 'hum'],
      ['Dhirah', 'dhiraj wala, shaant'],
      ['Parakramah', 'bahaduri, talwar ka jor'],
      ['Vinamrah', 'vinamr, namra'],
      ['Satatam', 'hamesha, sada']]),
    ('h2', '2. Bhav-arth aur sandesh'),
    ('p', 'Shlok me shurveer aur dheer ko yaad dilaya jaata hai ki bal sirf shareer ka nahi, mann ka bhi hota '
          'hai. Jo mushkil me nahi ghabraata aur sahi raah par chalta rehta hai, wahi asli shurah hai.'),
    ('p', 'Aage ke charanon me kehte hain ki hum parakram karte rahenge aur kabhi haar nahi maanenge. Saath '
          'hi vinamr (namra) rehna bhi zaroori hai - kyunki ghamand wala shurveer jaldi gir jaata hai.'),
    ('p', 'Paath ka sandesh: atm-vishwas aur dhiraj se badi se badi mushkil bhi paar hoti hai. Mehnat karte '
          'raho - safalta ek din zaroor milegi.'),
    ('h2', '3. Visheshan aur sandhi'),
    ('p', 'Shurah, dhirah, vinamrah - ye visheshan hain, jo sangya ki akriti batate hain. Sanskrit me visheshan '
          'sangya ke ling-vachan me hi lagte hain: shurah balakah, shurah vayam (bahu vachan me bhi yahi '
          'roop).'),
    ('p', 'Shabd ke beech "aha" sandhi bhi dikhti hai: shura + shurah. Sandhi ka matlab hai do varnon ka mel. '
          'Isi se shabd ka roop badal jaata hai - ise dhyan se padho.'),
    ('sol', 'Prashn: "Shurah vayam dhirah vayam" ka bhav likho.',
     '(1) Pehle shabd jodo: shurah = bahadur, vayam = hum, dhirah = dhiraj wale. (2) Bhav likho: hum bahadur '
     'aur dhiraj wale hain. (3) Sandesh likho: himmat mat chhodo, karm karte raho. (4) Iske saath apna '
     'udaharan jodo - jaise mushkil sawaal ko haar maane bina hal karna.'),
    ('warn', 'Galti: shlok ko sirf ratt kar padh dena aur bhav na samajhna. Shlok ka shabd-arth aur sandesh '
             'dono likho - pariksha me poore ank isi se milte hain.'),
    ('note', 'Yaad rakho: visheshan sangya se pehle ya baad aa sakta hai, par ling-vachan me mel khana chahiye '
             '- shurah vayam, dhiro janah, vinamrah chhatrah.'),
    ('quiz', '"Vinamrah" ka arth kya hai?', 'Namra, vinamr; jo doosron ka aadar kare.'),
    ('quiz', '"Vayam" ka arth aur vachan batao.', 'Hum - bahu vachan, uttam purush.'),
    ('try', 'Mera atm-vishwas', 'Apne jeevan ka ek mushkil samay yaad karo aur likho: kaun si baat ne himmat '
            'di? Phir sanstkrit me 2 vaakya banao - aham shuh asmi (main bahadur hoon) jaisa atm-vishwas ka '
            'sandesh.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Shlok ka mukhya sandesh kya hai?', 'Atm-vishwas aur dhiraj se mushkil paar hoti hai; himmat mat '
         'chhodo.'),
        ('"Shurah" aur "dhirah" ka arth likho.', 'Shurah = bahadur; dhirah = dhiraj wala.'),
        ('Shlok kya hota hai?', 'Chhand me likhi rachna, jisme charan aur varn-ginti ka niyam hota hai.'),
        ('Visheshan kise kehte hain?', 'Sangya ka gun batane wala shabd - jaise shurah, dhirah.'),
        ('Kya ghamand karna chahiye? Kaaran likho.', 'Nahi - kyunki ghamand wale vyakti ki buddhi nasht ho '
         'jaati hai.'),
        ('"Satatam" ka arth kya hai?', 'Hamesha, sada.'),
    ]),
    ('ex', 'Aur abhyas: shabd aur bhav', [
        ('Ek ka vaakya banana hai to kya aayega - vayam ya aham?', 'Aham (ek vachan).'),
        ('"Vinamrah" ka vilom shabd likho.', 'Darpah / ghamandi (garv).'),
        ('Rikta sthan bharo: ___ vayam dhirah vayam.', 'Shurah.'),
        ('Do visheshan likho jo mitra ke liye use honge.', 'Satyavadi, udyar / parishrami.'),
        ('Sandhi ka ek udaharan do.', 'shura + shurah = shurah (varnon ka mel).'),
        ('Shlok jaldi yaad karne ka ek tarika likho.', 'Chhand ke saath ga kar padho, chhote-tukdon me tod '
         'kar yaad karo.'),
    ]),
]
