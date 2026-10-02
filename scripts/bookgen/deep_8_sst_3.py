#!/usr/bin/env python3
"""
deep_8_sst_3.py - Class 8 Social Science, chapters 11-15.

Judiciary, citizenship, population, urban landscape, cultural currents.
Hinglish style.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Ch 11: The Role of the Judiciary in Our Society
# --------------------------------------------------------------------------
DEEP[(8, 'sst', 'ch11-judiciary')] = [
    ('h2', '1. Nyaypalika ka kaam'),
    ('p', 'Nyaypalika kanoon ki vyakhya karti hai aur vivad ka nirnay deti hai - usse koi dhan-bald '
          'ka na ho, sabko insaf mile. Do paksh - vivaadi (jo shikayat karta hai) aur prativadi '
          '(jiske khilaf shikayat hai) - dono ko suna jaata hai, gavaah aur saboot dekhe jaate hain, '
          'phir faisla hota hai. "Nirpeksh nyay" loktantra ka stambh hai - isliye nyayadhishon ka '
          'vip-veer aur unki suraksha ka khaas intzam hota hai.'),
    ('tbl', ['Kaam', 'Matlab'],
     [['Vivad ka nirnay', 'Do pakshon ke jhagde ka faisla'],
      ['Kanoon ki vyakhya', 'Kanoon ka matlab saaf karna - samvidhan sabse upar'],
      ['Mool adhikaron ki raksha', 'Kanoon tod ho to adalat rok lagati hai'],
      ['Nirnay ka nyayik punarvalokan', 'Nichi adalat ke faisle ki upar jaanch']]),
    ('h2', '2. Bharat ki ekal nyaypalika'),
    ('p', 'Bharat me ek "ekal nyaypalika (integrated judiciary)" chalti hai - Supreme Court sabse '
          'upar, phir High Court, phir jila (district) aur taluqa-adaltein. Yani ek hi vyavastha '
          'kendra aur rajya dono ke liye - kanoon ek, vyakhya ek. Mukhya nyayadhish (Chief Justice) '
          'Supreme Court ke pramukh hote hain; nyayadhishon ki niyukti rashtrapati karte hain '
          '(kanoon-salah ke aadhar par). Supreme Court ke faisle poore desh par lagu hote hain - '
          'isi liye use "samvidhan ka rakhwala" kehte hain.'),
    ('tbl', ['Adalat', 'Kshetra'],
     [['Supreme Court', 'Poora desh - sabse upar, mool adhikaron ka rakhwala'],
      ['High Court', 'Rajya - Supreme Court ke niche'],
      ['District/Taluqa adalat', 'Jila-taluqa - aam logon ke mukadme'],
      ['Tribunal/Family/Mobile', 'Khaas vivad - tax, parivar, maha-nagar']]),
    ('h2', '3. Faisle kaise hote hain?'),
    ('p', 'Mukadme ka safar: (1) shikayat (FIR/application) aur sunevai; (2) dono pakshon ko sunna - '
          'vakil ke zariye bahas; (3) gavaah (gavah) aur saboot (document, forensic); (4) '
          'nyayadhish ka faisla - sunne, saboot aur kanoon ke aadhar par; (5) appeal ka adhikar - '
          'faisla na mile to upar wali adalat ja sakte hain. Nyay ki teen buniyaadi baatein: '
          '(1) "sabhi sandeh se pareh (beyond reasonable doubt)" - criminal case me, (2) nishpaksh '
          'sunwai, (3) samaybaddh sunwai - bina wajah mukadma chalta nahi.'),
    ('tbl', ['Sidhanta', 'Matlab'],
     [['Nishpaksh sunwai', 'Dono paksh ko barabar sunna - bina pakshapaat'],
      ['Bina sandeh sabit', 'Criminal case me shak na bache - tabhi saza'],
      ['Vakil ka adhikar', 'Har aaropi ko vakil lene ka adhikar - adalat muft vakil bhi deti hai'],
      ['Appeal', 'Faisle se naash hua to upar wali adalat me jaa sakte hain']]),
    ('sol', 'Sawaal: Nyaypalika loktantra me kitni zaroori hai? Do kaam likho aur ek udaharan do.',
     '(1) Kaam 1: kanoon ki vyakhya aur vivad ka nirnay - bina iske shaktishali kamzor ko dabata '
     'rahega. (2) Kaam 2: mool adhikaaron ki raksha - jab adhikar ka hanan ho to adalat rok lagati '
     'hai. (3) Udaharan: agar police kisi nagrik ko bina mukadme kaid kare, to adalat habeas '
     'corpus ke zariye uski rihai ka aadesh de sakti hai. (4) Isi tarah adalat sarkar ke faisle '
     'bhi samvidhan ke saanche me paimti hai. (5) Aakhir me likho: isliye nyaypalika "loktantra '
     'ka sabse mazboot stambh" hai.'),
    ('warn', 'Galti: adalat ke faisle ko "sarkar ka faisla" samajhna. Nyaypalika sarkar se alag, '
             'swatantra aur svayam-prayojan (autonomous) hai - isi liye woh sarkar ke khilaf bhi '
             'faisla de sakti hai. Isi swatantrata ko bachana sabka kaam hai.'),
    ('note', 'Yaad rakho: "Judicial Review" - adalat dekh sakti hai ki kanoon samvidhan ke vidhaan '
          'se mel khaata hai ya nahi. Aur "PIL (Public Interest Litigation)" - koi bhi nagrik '
          'kisi bhi vyakti ke liye adalat ka darwaza khatkhat sakta hai - aam aadmi ki sunwai ka '
          'hathiyaar.'),
    ('quiz', 'Sabse badi adalat kaun?', 'Supreme Court - samvidhan ka rakhwala.'),
    ('quiz', 'Appeal kya hai?', 'Faisle se naash ho to upar wali adalat me jaane ka adhikar.'),
    ('try', 'Nyay ka chitra', 'Ek adalat ka chitra banao - nyayadhish, vakil, gavaah, munshi aur '
            'alaam. Neeche likho: kis-kis ka kaam kya hai.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Nyaypalika ke do kaam likho.', 'Kanoon ki vyakhya; mool adhikaaron ki raksha - aur vivad '
         'ka nirnay.'),
        ('Ekal nyaypalika ka matlab?', 'Ek hi vyavastha - Supreme Court se jila adalat tak, kendra '
         'aur rajya dono ke liye.'),
        ('Nyayadhishon ki niyukti kaun karta hai?', 'Rashtrapati - kanoon-salah ke aadhar par.'),
        ('Hamare adalat ka sauraksh-kaam kya?', 'Nirnay ki jaanch - apil, appeal sunwai.'),
        ('Sajaa kab dene ki avastha?', 'Jab sandeh se pareh sabit ho jaaye - Criminal case me.'),
        ('Supreme Court ko kya kehte hain?', 'Samvidhan ka rakhwala (guardian of the Constitution).'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Public Interest Litigation ka matlab?', 'Aam janta ke hit me adalat me jaanay ka rasta - '
         'koi bhi nagrik.'),
        ('High Court kis liye hai?', 'Rajya ke adalat - Supreme Court ke niche.'),
        ('Nishpaksh sunwai ka matlab?', 'Dono paksh ko barabar sunna - bina pakshapaat.'),
        ('Bina vakil sunwai ho sakti hai?', 'Haan - adalat muft vakil bhi deti hai.'),
        ('Ek line: nyay ki speed kyun zaroori?', 'Der se insaf bhi ek tarah ka anyay hai - samay me '
         'faisla zaroori hai.'),
        ('Ek line: nyaypalika ka sabse bada hathiyaar?', 'Samvidhan aur kanoon - nirpeksh vyakhya.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 12: Citizenship: Rights and Duties
# --------------------------------------------------------------------------
DEEP[(8, 'sst', 'ch12-citizenship')] = [
    ('h2', '1. Nagrik kaun?'),
    ('p', 'Nagrik (citizen) wo hota hai jo desh ka poora sadasya hai - uske paas adhikaar aur '
          'kartavya dono hote hain. Bharat ki nagrikta ke teen tarike: (1) janm se (janm chahe '
          'kahan hua ho, mata-pita Bharatiya), (2) mata-pita ke aadhar par (kuchh shartein), (3) '
          'naturalisation - kuchh saal rahne aur niyam maan kar. "Overseas Citizen of India (OCI)" '
          'alag cheez hai - unke paas kuchh adhikaar hote hain par vote ka nahi. Nagrikta aur '
          'nagrik-sambandhi kanoon - Nagrikta Adhiniyam 1955 - aur samvidhan ke bhaag 2 se chalta '
          'hai.'),
    ('tbl', ['Tarika', 'Udaharan'],
     [['Janm se', 'Bharat me janm - mata-pita Bharatiya'],
      ['Mata-pita se', 'Bahar janm par bhi mata-pita Bharatiya - shart ke saath'],
      ['Naturalisation', 'Kuchh saal ke nivaas aur niyam ke baad'],
      ['Parityag/nyun-rup', 'Doosri nagrikta leni ho to Bharatiya nagrikta chhodni padti hai']]),
    ('h2', '2. Mool adhikaar, mool kartavya'),
    ('p', 'Mool adhikaar (Fundamental Rights) samvidhan ke bhaag 3 me: (1) samanata (samana - Article '
          '14-18), (2) swatantrata (19 - bolne, ghoomne, vyapar ki azadi), (3) shoshan ke viruddh '
          '(23-24 - begar aur bachchon se kaam nahi), (4) dharm ki swatantrata (25-28), (5) '
          'shiksha-sanskriti (29-30), (6) samvaidhanik upay (32) - jisme adalat jaane ka adhikar. '
          'Mool kartavya (bhaag 4A, Article 51A) - 11 kartavya: samvidhan ka aadar, rashtriya '
          'dhwaj-gaan, ekta, svaasthya-vaatavaran ki raksha, shiksha aur bandhu-bhav.'),
    ('tbl', ['Mool adhikaar', 'Khaas baat'],
     [['Samanata (14-18)', 'Kanoon ke aage sab barabar - jaati-dharm bina bhedbhav'],
      ['Swatantrata (19)', 'Bhaashan, sabha, sangh, nagar, vyavsay-ajivika ki azadi'],
      ['Shoshan ke viruddh (23-24)', 'Begar, bal-majduri band - bachchon ka adhikar'],
      ['Dharm (25-28)', 'Apna dharm maanne-racaay rakhen - rashtriya aadarsh'],
      ['Shiksha (29-30)', 'Sanskriti aur shiksha ke adhikar - 6-14 saal muft shiksha (RTE)']]),
    ('h2', '3. Adhikaar aur kartavya ka rishta'),
    ('p', 'Adhikaar aur kartavya do pahiye hain - ek ke bina gaadi nahi chalti. Adhikaar ke saath '
          'zimmedari bhi: bolne ki azadi ke saath "jhooth aur nafrat na phailane" ki zimmedari; '
          'sampatti ke adhikar ke saath "kar bharna" ki zimmedari; vote ke adhikar ke saath '
          '"sahi chunav" ki zimmedari. Achha nagrik: kanoon maanta hai, kar bharta hai, safai '
          'rakhta hai, paani-bijli bachata hai, doosron ke adhikaar ka aadar karta hai. Aur '
          'zaroorat pade to adhikar ke liye awaaz uthata hai - kyunki adhikaar maangne se hi '
          'milte hain.'),
    ('tbl', ['Adhikaar', 'Saath ka kartavya'],
     [['Bolne ki azadi', 'Jhooth-nafrat se bachna, doosre ki raay sunna'],
      ['Safai ka adhikaar', 'Khud safai rakhna - ghar se bahar tak'],
      ['Shiksha ka adhikaar', 'Padhna aur bachchon ko padhana'],
      ['Vote ka adhikaar', 'Matdan karna - sahi ummidwar chunna']]),
    ('sol', 'Sawaal: Mool adhikaar aur mool kartavya me antar saaf karo - ek-ek udaharan do.',
     '(1) Mool adhikaar nagrik ko milta hai - samvidhan se (Justiciable) - uski raksha adalat '
     'kar sakti hai. (2) Mool kartavya nagrik ka farz hai - kanoon se; adalat se seedha lagu '
     'nahi hota par rashtra ke liye zaroori hai. (3) Udaharan adhikaar: Article 19 - bolne ki '
     'azadi. (4) Udaharan kartavya: Article 51A - rashtriya dhwaj-gaan ka aadar. (5) Aakhir me '
     'likho: adhikaar aur kartavya ek sikkke ke do pehlu hain - dono mil kar nagrik banate hain.'),
    ('warn', 'Galti: sirf adhikaar ki baat karna aur kartavya bhoolna. "Mujhe azadi chahiye" ka '
             'matlab "doosron ki azadi chhinu" nahi hota - har adhikaar ki ek seema hoti hai '
             '(public order, morality, doosron ke adhikaar).'),
    ('note', 'Yaad rakho: Article 32 ko "samvidhan ki aatma" kaha gaya - kyunki yahi adalat jaane '
          'ka rasta deta hai. Aur 86th samvidhan sanshodhan se shiksha ka adhikaar (6-14 saal) '
          'mool adhikaar bana - RTE kanoon 2009 se lagu.'),
    ('quiz', 'Bharat me nagrikta ke do tarike likho.', 'Janm se aur naturalisation se.'),
    ('quiz', 'RTE kis umar tak?', '6 se 14 saal - muft aur anivarya shiksha.'),
    ('try', 'Mere adhikaar-kartavya', 'Apne rozana ke 5 adhikaar aur 5 kartavya likho - jo tum '
            'school-ghar me use karte ho.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Nagrikta aur OCI me antar?', 'Nagrik ko sab adhikaar; OCI ko kuchh adhikaar - vote nahi.'),
        ('Mool adhikaar kitne aur kaun?', 'Chhe - samanata, swatantrata, shoshan ke viruddh, dharm, '
         'shiksha-sanskriti, samvaidhanik upay;'),
        ('Article 51A kis bare me?', 'Mool kartavya - 11 kartavya.'),
        ('Bolne ki azadi ki seema kya?', 'Jhooth, nafrat aur doosron ke adhikaar ka hanan nahi '
         'kar sakte - public order, morality ki seema.'),
        ('Ek mool kartavya likho.', 'Rashtriya dhwaj-gaan ka aadar / paryavaran ki raksha.'),
        ('Samvaidhanik upay ka matlab?', 'Adalat jaane ka adhikar - Article 32.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Nagrikta ka kanoon kaun sa?', 'Nagrikta Adhiniyam 1955.'),
        ('Kya do nagrikta rakh sakte hain?', 'Nahi - doosri leni ho to Bharatiya chhodni padti '
         'hai.'),
        ('Samana adhikaar ka udaharan?', 'Kanoon ke aage sab barabar - jaati-dharm se bhedbhav '
         'nahi.'),
        ('Bachchon ke adhikar ka Article?', '24 (14 saal se kam bachchon se kaam nahi).'),
        ('Ek line: adhikaar ka ghar?', 'Samvidhan - aur uski raksha adalat aur janta dono karti '
         'hai.'),
        ('Ek line: nagrik ka sabse bada kartavya?', 'Kanoon maanna aur desh ke hit me kaam karna.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 13: Dynamics of Population
# --------------------------------------------------------------------------
DEEP[(8, 'sst', 'ch13-population')] = [
    ('h2', '1. Jansankhya - ginti aur badlav'),
    ('p', 'Jansankhya kisi kshetra me rahne wale logon ki kul sankhya hai - 2011 ki ganana ke anusaar '
          'Bharat ki jansankhya 121 crore thi aur woh duniya me doosre sthaan par hai (China ke '
          'baad). Jansankhya ke teen aadhar: janm-dar (birth rate), mrityu-dar (death rate) aur '
          'palayan (migration). Jab janm-dar mrityu-dar se zyada ho to jansankhya badhti hai - ise '
          '"jansankhya vriddhi" kehte hain; jansankhya-vidya me "prabhavi vriddhi-dar" se pata '
          'chalta hai.'),
    ('tbl', ['Shabd', 'Matlab'],
     [['Janm-dar', 'Har 1000 logon par paida hone wale bachche'],
      ['Mrityu-dar', 'Har 1000 logon par marne wale log'],
      ['Palayan (migration)', 'Ek jagah se doosri jagah jaana - gaon se shehar'],
      ['Jansankhya ghanatva', 'Prati varg km me logon ki sankhya'],
      ['Ling-anupat', 'Striyon ki sankhya prati 1000 purush']]),
    ('h2', '2. Jansankhya ki sanrachna'),
    ('p', 'Jansankhya ki sanrachna: umar (age structure) - bachche (0-14), kaam-wale (15-59), '
          'bade-buzurg (60+); ling-anupat (sex ratio); saaksharta (literacy); kasba aur gaon ka '
          'baantwara. Umar-piramod (population pyramid) is sanrachna ka chitra hai - puraane '
          'deshon me piramod "ghanti" jaisa (number badhta) hota hai, aur vikasit deshon me '
          '"kumbh" jaisa (dono taraf barabar). Kaam-wale varga (working age) zyada ho aur bachche '
          'kam - ise "demographic dividend" kehte hain - tab desh tez tarakki kar sakta hai, agar '
          'unhe kaam aur shiksha mile.'),
    ('tbl', ['Ayu-varg', 'Sankhya ka vyavhaar'],
     [['0-14 (bachche)', 'Shiksha-svaasthya par kharch - dependant'],
      ['15-59 (kaam-wale)', 'Utpadak varg - kaam aur kamai'],
      ['60+ (buzurg)', 'Pension, ilaaj aur dekhabhal'],
      ['Kaam-nirbhar anupat', 'Nirbhar log ÷ kaam-wale log']]),
    ('h2', '3. Jansankhya ki samasyayein aur samadhaan'),
    ('p', 'Jansankhya ke badhne se samasyayein: bijli-paani-ghar-school-hospital kam padna, bhookh, '
          'berozgari, jameen ka batwara, kachra-pradushan aur sadak par bheed. Par jansankhya '
          'sirf "badhi" nahi - sahi tarika: shiksha (khaas kar ladkiyon ki), svaasthya, parivar '
          'niyojan ki jaankari - isse janm-dar dheere ghata hai jaise Kerala me hua. Ek aur '
          'pahlu: purane deshon me "badhti hui", kuchh Europe ke deshon me "ghatti hui" jansankhya '
          '- aur Bharat ke liye "demographic dividend ka mauka" - agar aaj shiksha-kaushal '
          'me nivesh ho.'),
    ('sol', 'Sawaal: Demographic dividend kya hai aur Bharat iska faayda kaise utha sakta hai?',
     '(1) Demographic dividend wo daur hai jab kaam-wale umar ke log zyada ho aur nirbhar (bachche-'
     'buzurg) kam - matlab zyada utpadak haath. (2) Is daur me kamai zyada, kharch kam - desh '
     'tez badh sakta hai. (3) Bharat me aaj kaam-wale varga bada hai - isliye yahi mauka hai. (4) '
     'Faayda uthane ke liye: achhi shiksha, kaushal training, svaasthya, aur rozgaar ke mauke '
     'banana zaroori hai. (5) Aakhir me likho: agar kaam nahi mila to yahi "dividend" "bojh" ban '
     'jaata hai - isliye nivesh samay par karna hai.'),
    ('warn', 'Galti: jansankhya ko "samay-rekha" samajhna ki "zyada log = barbadi". Asli sawaal '
             'utpadak aur nirbhar ka anupat hai - aur shiksha-svaasthya se yahi sudhrta hai. '
             'Isliye "kitne log" ke saath "kitne shikshit-svasth" bhi dekho.'),
    ('note', 'Yaad rakho: 2011 ki ganana ke anusaar saaksharta-dar 74% thi - purush 82% aur '
          'stri 65%. Aur Kerala me ling-anupat 1084 hai (stri zyada) - sabse achha; kuchh '
          'rajyon me 900 se kam - yahi samajhna hai ki ling-anupat sirf ginti nahi, samaj ka '
          'darpan hai.'),
    ('quiz', 'Jansankhya ke teen aadhar likho.', 'Janm-dar, mrityu-dar, palayan.'),
    ('quiz', 'Ling-anupat kya?', 'Prati 1000 purushon par striyon ki sankhya.'),
    ('try', 'Ghar ka survey', 'Apne ghar-ghar ke logon ka umar-varg wise likho - bachche, kaam-wale, '
            'buzurg. Kaam-nirbhar anupat nikaalo.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('2011 ki ganana me Bharat ki jansankhya?', 'Lagbhag 121 crore - duniya me doosra.'),
        ('Jansankhya ghanatva ka matlab?', 'Prati varg km me logon ki sankhya.'),
        ('Demographic dividend kab milta hai?', 'Jab kaam-wale varga bada ho aur nirbhar kam.'),
        ('Jansankhya ke badhne ki ek samasya?', 'Ghar-school-hospital ka kam padna - ya berozgari.'),
        ('Janm-dar ghatane ka ek tarika?', 'Ladkiyon ki shiksha, svaasthya suvidha aur parivar '
         'niyojan ki jaankari.'),
        ('Kaam-nirbhar anupat nikaalne ka formula?', 'Nirbhar (bachche+buzurg) ÷ kaam-wale.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Shiksha mein bachche kis varg me?', '0-14 umar varg - dependant.'),
        ('Buzurgon ki zyada sankhya ka matlab?', 'Pension-ilaaj-dekhabhal ka kharch badhna.'),
        ('Saaksharta-dar 2011 kitni thi?', '74% (purush 82%, stri 65%).'),
        ('Migration ka ek udaharan?', 'Gaon se shehar kaam ke liye jaana.'),
        ('Kya jansankhya sirf logon ki ginti hai?', 'Nahi - umar, ling, shiksha aur svaasthya ka poora chitra hai.'),
        ('Ek line: kaam kiske liye zaroori?', 'Kaam se hi kamai - yahi jansankhya ko "sampatti" '
         'banata hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 14: India's Urban Landscape
# --------------------------------------------------------------------------
DEEP[(8, 'sst', 'ch14-urban-landscape')] = [
    ('h2', '1. Shehar aur gaon'),
    ('p', 'Nagar (urban) wo jagah hai jahan zyada log, sadkein, dukaan, school, hospital aur kaam ke '
          'mauke hote hain. Gaon (rural) me kheti-pashu-palayan pramukh rojgaar hota hai - ghar '
          'bikhre hote hain aur khet ke paas. 2011 ki ganana ke anusaar Bharat ki 31% jansankhya '
          'shehron me rehti thi; 40 bade sheher "million-plus" (10 lakh se zyada) the - Mumbai, '
          'Delhi, Kolkata, Chennai, Bengaluru, Hyderabad, Pune wagairah. Bharat me shehar-badhti '
          '"shahari-karan (urbanisation)" ki raftaar ab tez hai - har saal lakhon log gaon se '
          'shehar aate hain.'),
    ('tbl', ['Baat', 'Gaon', 'Shehar'],
     [['Rojgaar', 'Kheti, pashu-palayan', 'Factory, dukaan, office, service'],
      ['Ghar', 'Bikhre - khet ke paas', 'Ghan - flat-makan, colony'],
      ['Suvidha', 'Kam - school-hospital door', 'Zyada - sadak-bijli-paani-network'],
      ['Safai', 'Khula - kachra khet me', 'Nagar-safai - garbage system']]),
    ('h2', '2. Shehar kaise bante hain?'),
    ('p', 'Shehar banne ke kaaran: (1) nadi ke kinare - paani aur kheti (Patna, Varanasi); (2) '
          'bandargah ke paas - vyapar (Mumbai, Kolkata, Chennai); (3) vyapar-maarg ke chorhe par - '
          'mandi (Delhi, Kanpur, Nagpur); (4) karkhane-khanij ke paas - udyog (Jamshedpur, '
          'Bhilai); (5) rajdhani-administrative kendra - raj-kaj (Delhi, Bhopal). Shehar ke '
          'bhaag: madhya vyapari ilaaka, aavaasi colony, karkhana area, slum-basti, aur naye '
          '"satellite town" - bade shehar ke aas-paas chhote shehar.'),
    ('tbl', ['Kaaran', 'Udaharan'],
     [['Nadi ke kinare', 'Patna, Varanasi, Nashik'],
      ['Bandargah', 'Mumbai, Kolkata, Kochi'],
      ['Vyapar chorha', 'Kanpur, Nagpur, Indore'],
      ['Khanij-udyog', 'Jamshedpur, Bhilai, Dhanbad'],
      ['Rajdhani', 'Delhi, Bhopal, Jaipur']]),
    ('h2', '3. Shehar ki samasyayein aur samadhaan'),
    ('p', 'Shehar ki samasyayein: ghar ki kami (slum), bheed-bhari sadakein (traffic), pradushan '
          '(hawa-paani-dhwani), kachra, paani-bijli ki kami, aur suvidhaon ka barabar na milna. '
          'Samadhaan: nagar-yojana (master plan), public transport (metro-bus), kachra-prabandhan '
          '(segregation-compost), hari-bhari (parks), rainwater harvesting, cheap housing aur '
          '"smart city" - takniki se suvidha behtar karna. Shehar sabka hai - safai, niyam '
          '(parking, kachra) aur masoom kar sabka dharm.'),
    ('sol', 'Sawaal: Shehar me traffic-bheed ki samasya ke teen samadhaan sujhaao.',
     '(1) Public transport - metro, bus, cycle - jisse kam gaadiyan chalein. (2) Car-pool aur '
     'office-samay alag-alag - peak hour ki bheed kam ho. (3) Road-rule-parking ka sakhti se '
     'paalan aur congestion-tax - kam gaadi. (4) Cycle-track aur paidal raaste - chhoti doori ke '
     'liye. (5) Aakhir me likho: samadhaan ek nahi - transport + niyam + yojana teenon mil kar '
     'chalenge tab bheed ghatti hai.'),
    ('warn', 'Galti: shehar badhne ko sirf "problem" samajhna. Shehar kaam, shiksha, ilaaj aur '
             'sanskriti ka kendra hota hai - isliye badhna swabhavik hai. Sawaal "band karna" nahi '
             '"yojana se saath chalna" hai.'),
    ('note', 'Yaad rakho: "Census" har 10 saal me hota hai - aakhri 2011 me tha. 2011 me 53 '
          '"million-plus" cities thi aur "urban" ki paribhasha: nagar-palika/notified area ya '
          '5000+ jansankhya-75% purush kasarat-wale. Shehar ki jansankhya ka aadha se zyada '
          '"kaam-wale" - isliye shehar desh ki kamai ka engine hote hain.'),
    ('quiz', 'Shehar ke teen kinare-kaaran likho.', 'Nadi-kinara, bandargah, karkhane/khanij.'),
    ('quiz', 'Urbanisation kya hai?', 'Gaon se shehar ki taraf badhta paimaana - shehar ka badhna.'),
    ('try', 'Mera shehar', 'Apne shehar-mohalle ke bare me likho: 5 achhi chezein aur 3 samasyayein '
            '. Har samasya ka ek samadhaan sujhaao.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Gaon aur shehar me ek-ek antar?', 'Rojgaar - gaon me kheti-pashu, shehar me factory-'
         'office.'),
        ('Shehar banne ke paanch kaaran likho.', 'Nadi-kinara, bandargah, vyapar-chorha, khanij-'
         'udyog, rajdhani.'),
        ('Nagar-yojana kya hai?', 'Shehar ke vikas ka master plan - sadak-ghar-paani-har-bhari.'),
        ('Slum kya hai?', 'Shehar me ghar ki kami se bani ghan-abadi - kam suvidha.'),
        ('Kachra-prabandhan ka sahi tarika?', 'Ghar me alag - geela-sukha - compost aur recycle.'),
        ('Smart city kya?', 'Takniki se shehar ki suvidha behtar - traffic, paani, kachra sab '
         'monitor.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Million-plus city ka matlab?', '10 lakh se zyada abadi wala shehar.'),
        ('2011 me nagar me kitne % log?', '31%.'),
        ('Public transport ka faayda?', 'Kam gaadiyan - kam bheed aur kam pradushan.'),
        ('Rainwater harvesting se kya bachta?', 'Paani - barish ka jal zameen me jama.'),
        ('Ek line: shehar ka engine kya?', 'Kaam aur vyapar - yahi shehar ko chalata hai.'),
        ('Ek line: shehar sabka - matlab?', 'Safai-niyam-suveidha me sabki bhaagidari - nagar ek '
         'team.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 15: Cultural Currents: 13th to 17th Centuries
# --------------------------------------------------------------------------
DEEP[(8, 'sst', 'ch15-cultural-currents')] = [
    ('h2', '1. Sanskriti ki dhaaraayein'),
    ('p', '13ve se 17ve sadi tak Bharat me sanskriti ki kai dhaaraayein chali - rajnitik (Saltanat-'
          'Mughal), bhakti, sufi, sikh, lok-bhasha aur kala-sangeet. Yeh daur "mel-milaap" ka '
          'daur tha: masjid-mandir dono ke naksh ek doosre se kuchh lete rahe; Farsi-Sanskrit '
          'shabd ek doosre me aaye; sangeet me dhrupad, qawwali aur khayal bane. Sanskriti sirf '
          'rajaon ki nahi hoti - woh lok-bhasha, bhakti-kavya aur kisan-mazdoor ke geeton se bhi '
          'banti hai.'),
    ('tbl', ['Dhara', 'Khaas baat', 'Naam'],
     [['Bhakti andolan', 'Bhagwan tak pyaar se - lok-bhasha me', 'Kabir, Mirabai, Tulsidas, Surdas'],
      ['Sufi andolan', 'Ishq aur khuda ke saath rishta - qawwali, langar', 'Khwaja Moinuddin, '
       'Baba Farid, Amir Khusrau'],
      ['Sikh panth', 'Ek onkar, seva aur sangat', 'Guru Nanak se Guru Gobind Singh tak'],
      ['Kala-sangeet', 'Raga, miniature painting, sangeet', 'Tansen, kabir-panthi, Dara Shikoh']]),
    ('h2', '2. Bhakti aur Sufi andolan'),
    ('p', 'Bhakti andolan ka sandesh: pyaar aur samarpan se Bhagwan ko paaya ja sakta hai - bina '
          'jaati-varn ke, apni bhasha me. Kabir ne "nirgun" Brahm ki baat ki aur Hindu-Muslim ke '
          'bhedbhav par kadi aawaaz uthai (kabir ke dohe aaj bhi ghoomte hain). Mirabai ne '
          'Krishna ke liye sab chhod diya; Surdas ne "Sursagar"; Tulsidas ne "Ramcharitmanas" '
          'Awadhi me likha - "Ramayan" logon ki bhasha me. Sufi sant bhi poore Bharat me faile - '
          'unke "dargah-chaddar-qawwali-langar" ka mel bhakti se hua. Dono dhara ke geeton me '
          '"pyaar", "shraddha" aur "chardhakram" ek jaisa hai - isi liye ise "bhakti-sufi '
          'samavesh" kehte hain.'),
    ('tbl', ['Sant', 'Bhasha', 'Khaas rachna'],
     [['Kabir', 'Bhojpuri-mel-Hindi', 'Dohas - nirgun bhakti, samaj-par-sawaal'],
      ['Mirabai', 'Rajasthani (Braj-mel)', 'Bhajan - Krishna-prem'],
      ['Tulsidas', 'Awadhi', 'Ramcharitmanas'],
      ['Surdas', 'Braj', 'Sursagar - Krishna leela'],
      ['Guru Nanak', 'Punjabi', 'Shabad - ek ishwar, seva, sangat']]),
    ('h2', '3. Kala, bhasha aur mel-milaap'),
    ('p', 'Is daur ki aur khaas baatein: (1) Bhasha - Sanskrit se aage badhkar Hindi, Awadhi, Braj, '
          'Bengali, Marathi, Tamil, Telugu jaise lok-bhashaayein saahitya ki bhasha bani. (2) Kala '
          '- miniature chitrkala, calligraphy, sangeet-kavya, nakkashi-hasta-shilp. (3) Sangeet - '
          '"Tansen" aur Amir Khusrau ne raga ke dhaache bane - dhrupad, khayal, qawwali, tarana. '
          '(4) Bhavan-kala - Fatehpur Sikri, mandir-masjid ke mixed naksh, gumbad-mehrab-shikhra '
          'saath. (5) Bhakti-Sufi dono ne "bhaagidari aur prema-purna aastha" ka sandesh sab tu '
          'ka diya - naye vichar chale. Isi virasat me "Hindustani sangeet" aur "Hindustani '
          'sanskriti" ke beej pade.'),
    ('sol', 'Sawaal: Bhakti andolan ne samaj par kya asar daala? Teen baat likho.',
     '(1) Bhagwan ki bhakti aam aadmi ki bhasha me mili - bhasha-jaati-pandit ki zaroorat khatam '
     'hui. (2) Jaati-bhed aur chhua-chhoot par chot padi - sabhi bhakton ko barabar jagah mili. (3) '
     'Kavya-sangeet ki nayi bhashaayein bani - Hindi-Awadhi-Braj-Bengali me bada saahitya. (4) '
     'Lok-katha aur lok-geet rojmarra me aaye - mandir-mela me log jodte rahe. (5) Aakhir me likho: '
     'bhakti ne "andar se badlaav" ka rasta dikhaya - isliye woh aaj tak logon ki bhasha me '
     'zinda hai.'),
    ('warn', 'Galti: bhakti aur sufi ko alag-alag deewar samajhna. Dono me "pyaar aur samarpan" ka '
             'saajha tha - aur dono ne "shuddh-purush (brahmin/padha-likha)" ke rakhwale ko '
             'challenge kiya. Isliye ise "mel-milaap ki dhaara" kehte hain.'),
    ('note', 'Yaad rakho: is daur ki do bhashaayein - "Braj" Krishna-bhakti ki bhasha aur "Awadhi" '
          'Ram-bhakti ki - aur "Punjabi" Guru-rachna ki. Aur Amir Khusrau ko "Hindustani sangeet '
          'ka pitamaha" kaha jaata hai - unke geet aaj bhi gae jaate hain.'),
    ('quiz', 'Bhakti andolan ke do kavi ka naam?', 'Kabir aur Mirabai (Tulsidas, Surdas bhi).'),
    ('quiz', 'Sufi santon ka khaas sthaan kya kehlata hai?', 'Dargah - jahan qawwali aur langar '
            'hota hai.'),
    ('try', 'Ek bhajan-doha suno', 'Koi ek doha (Kabir) ya bhajan (Mira) suno aur uska aarth apne '
            'shabdon me likho. Neeche likho: woh aaj bhi logon ko kyun pasand hai?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Bhakti andolan ki mukhya baat?', 'Pyaar-samarpan se bhakti, lok-bhasha me, bina jaati-bhed.'),
        ('Kabir ke dohe kya sikhate hain?', 'Jaati-bhed aur dhong ka virodh - saaf-sachchi bhakti.'),
        ('Ramcharitmanas kis bhasha me aur kisne?', 'Awadhi me Tulsidas ne.'),
        ('Sufi andolan ka ek udaharan?', 'Khwaja Moinuddin Chishti (Ajmer), Baba Farid, qawwali-'
         'langar.'),
        ('Hindustani sangeet me kaun khaas?', 'Amir Khusrau - unhe sangeet ka pitamaha kehte hain.'),
        ('Is daur ka sabse bada sabak?', 'Mel-milaap - bhasha-bhakti-kala sabne milkar sanskriti '
         'banayi.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Guru Nanak ka sandesh?', 'Ek ishwar, seva aur sangat - bhedbhav nahi.'),
        ('Mirabai kis dev ke bhakta?', 'Krishna.'),
        ('Surdas ki rachna ka naam?', 'Sursagar.'),
        ('Miniature painting kya?', 'Chhoti-chitrakala - darbar, prakruti aur bhakti ke chitra.'),
        ('Lok-bhasha ka faayda?', 'Bhakti-sahitya aam log tak pahuncha.'),
        ('Ek line: 13th-17th sadi ko "mel-milaap ka daur" kyun kehte hain?', 'Kyunki dharma-'
         'bhasha-kala sabne ek doosre se liya aur milkar nayi sanskriti banayi.'),
    ]),
]
