#!/usr/bin/env python3
"""
deep_6_school_extra_2.py - Class 6 School Extra (GK + Art), chapter 9-17.

India ki bhoogol aur rajnitik bantwar, virasat, mahaan neta, samvidhaan-adhikar,
roz-marra ka vigyan, kala ke tatva, rang-siddhant, drawing technique aur lok-kala.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Chapter 9: India - Physical and Political Divisions
# --------------------------------------------------------------------------
DEEP[(6, 'school-extra', 'ch09-india-geography')] = [
    ('h2', '1. Bharat ka bhoogolik (physical) bantwar'),
    ('p', 'Bharat ka dhaancha teen bade bhaagon me baanta jaata hai: uttar me pahad (Himalaya), beech me '
          'maidan (Ganga-Sindhu ke maidan) aur dakshin me pathar (Deccan ka plateau). Isi tarah pashchim me '
          'registan (Thar) aur dono taraf samudra hain.'),
    ('tbl', ['Bhaag', 'Kahan', 'Khaas baat'],
     [['Himalaya (pahad)', 'uttar me', 'sabse ooncha, barf, nadiyon ka janm'],
      ['Maidan (plain)', 'uttar-beech me', 'upjaau zameen - kheti, ghani aabadi'],
      ['Deccan (plateau)', 'dakshin me', 'patthar, kaali mitti, kheti-khanan'],
      ['Registan (Thar)', 'pashchim me', 'ret, oont, kam baarish'],
      ['SamudrataT', 'purva-dakshin-pashchim', 'bandargah, machhli, namak']]),
    ('p', 'Himalaya barf se dhaka hai; wahin se Ganga, Yamuna, Brahmaputra jaise saal-bhar chalne wali '
          'nadiyan nikalta hain. Deccan ke plateau me loha-koyla jaise khaniz milte hain, aur wahan ki kaali '
          'mitti kapas ke liye mashhoor hai.'),
    ('h2', '2. Rajnitik bantwar - rajya aur rajdhani'),
    ('p', 'Rajnitik bantwar ka matlab hai desh ka rajyon, kendrashasit pradeshon aur rajdhani me baantna. '
          'Bharat me 28 rajya aur 8 kendrashasit pradesh hain. Delhi rashtriya rajdhani hai. Har rajya ka '
          'apna mukhya mantri, vidhan sabha aur rajdhani hoti hai.'),
    ('tbl', ['Kshetra', 'Udaharan'],
     [['Rajya', 'Rajasthan, Kerala, Assam, Bihar, Uttar Pradesh'],
      ['Kendrashasit pradesh', 'Delhi, Ladakh, Puducherry, Chandigarh'],
      ['Rajdhani', 'nayi Dilli (Delhi) - rashtriya rajdhani'],
      ['Sabse bada rajya (kshetra)', 'Rajasthan'],
      ['Sabse chhota rajya (kshetra)', 'Goa (abhijit - Sikkim/GOA jaise batate hain)']]),
    ('h2', '3. Seemaayein aur padosi'),
    ('p', 'Bharat ki seema 7 padosi deshon se milti hai: Pakistan, Afghanistan, China, Nepal, Bhutan, '
          'Bangladesh aur Myanmar. Samundri padosi Sri Lanka aur Maldives hain. Uttar me Himalaya ek qudrati '
          'deewar jaisa hai; dakshin me Hindu Mahasagar.'),
    ('sol', 'Sawaal: Bharat ka bhoogolik bantwar likho aur har bhaag ka ek fayda batao.',
     '(1) Utttar me Himalaya: barf se nadiyan, mausam sanyantrit aur suraksha. (2) Beech ke maidan: upjaau '
     'zameen - kheti aur badi aabadi. (3) Dakshin ka Deccan: khaniz aur mitti; aur samundri seema se vyapar. '
     '(4) Ant me likho: teen bhaag milkar Bharat ko vibhinnta - hara, pahadi aur samundri - dete hain.'),
    ('warn', 'Galti: rajya (state) aur kendrashasit pradesh (union territory) ko ek samajhna. UTs ka '
             'prabandh kendra seedha karta hai - jaise Delhi, Ladakh, Puducherry - par unke paas apni vidhan '
             'sabha bhi ho sakti hai.'),
    ('note', 'Yaad rakho: Bharat ka kshetrafal lgbhag 32.8 lakh varg km hai - duniya ka saatva sabse bada '
             'desh. Tropic of Cancer (23.5 degree uttar) Bharat ke beech se guzarti hai.'),
    ('quiz', 'Bharat me kitne rajya hain?', '28 rajya.'),
    ('quiz', 'Bharat ki rajdhani kahan hai?', 'Nayi Dilli (Delhi).'),
    ('try', 'Bharat ka naksha', 'Bharat ka outline naksha lo aur usme Rang - Himalaya ko bhura, maidan ko '
            'hara, Deccan ko peela, Thar ko peela, samudra ko neela. 5 rajya aur 3 padosi desh bhi likho.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Bharat ke teen bhoogolik bhaag likho.', 'Himalaya (pahad), maidan aur Deccan ka plateau.'),
        ('Rajnitik bantwar kise kehte hain?', 'Desh ka rajyon, kendrashasit pradeshon aur rajdhani me '
         'baantna.'),
        ('Bharat ke padosi desh kitne hain?', 'Saat - Pakistan, Afghanistan, China, Nepal, Bhutan, Bangladesh, '
         'Myanmar (aur samundri: Sri Lanka, Maldives).'),
        ('Sabse bada rajya (kshetra) kaunsa hai?', 'Rajasthan.'),
        ('Kendrashasit pradesh kise kehte hain?', 'Wo kshetra jo seedha kendra sarkaar chalati hai - '
         'jaise Delhi, Ladakh.'),
        ('Deccan ka plateau kya deta hai?', 'Khaniz (loha, koyla) aur kaali mitti wali kheti.'),
    ]),
    ('ex', 'Aur abhyas: naksha par dhoondho', [
        ('Ganga ka janm kahan se hota hai?', 'Himalaya (Gangotri) se.'),
        ('Thar registan kis rajya me hai?', 'Rajasthan (pashchim).'),
        ('Sabse lamba samudrataT wala rajya?', 'Gujarat (lgbhag 1600 km).'),
        ('Konkan aur Coromandel kis taraf hain?', 'Konkan - pashchim (Maharashtra-Goa), Coromandel - purva '
         '(Tamil Nadu).'),
        ('Ek line likho: Bharat ke bhoogol ka fayda?', 'Pahad, maidan, plateau aur samundri seema milkar '
         'har tarah ki kheti aur vyapar dete hain.'),
        ('Bharat ki sabse badi nadi kaunsi hai?', 'Ganga (saal bhar chalti hai, Brahmaputra bhi bada).'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 10: Indian Heritage and Culture
# --------------------------------------------------------------------------
DEEP[(6, 'school-extra', 'ch10-indian-heritage')] = [
    ('h2', '1. Virasat (heritage) kya hai?'),
    ('p', 'Virasat ka matlab hai wahi cheezein jo humein purvajon se mili hain - imaaratein, kalaayein, '
          'granth, rivaz aur soch. Virasat do tarah ki hoti hai: praakritik virasat (sundar pahad, jangal, '
          'biodiversity) aur sanskritik virasat (smarak, nritya, sangeet, tyohaar, bhasha).'),
    ('p', 'Virasat sirf purani cheez nahi hoti - wo humari pehchaan hai. Jo imaaratein sadiyon tak khadi '
          'rehti hain, veekhaan humein apne purvajon ke hunar aur vichaaron se jodti hain.'),
    ('tbl', ['Virasat', 'Udaharan'],
     [['Smarak (monuments)', 'Taj Mahal, Lal Qila, Konark, Khajuraho, Hampi'],
      ['Nritya', 'Kathak, Bharatanatyam, Kathakali, Odissi, Kuchipudi'],
      ['Chitrakala', 'Madhubani, Warli, Pattachitra'],
      ['Sangeet', 'Hindustani aur Carnatic - tabla, veena, sitar'],
      ['Tyaohaar', 'Diwali, Onam, Pongal, Bihu, Eid, Christmas, Guru Purab']]),
    ('h2', '2. UNESCO dharohar'),
    ('p', 'Kuch jagah itni khaas hoti hain ki unhe duniya bhar me "World Heritage Site" kehlate hain - '
          'UNESCO aisi jagahon ki suchi rakhata hai aur unki dekhbhal me madad karta hai. Bharat me Taj '
          'Mahal, Qutub Minar, Konark ka Surya Mandir, Sundarbans (praakritik) jaise kai naam is suchi '
          'me hain.'),
    ('h2', '3. Virasat ki dekhbhal'),
    ('p', 'Humein virasat ko bachana hai: smarak par likhna nahi, kooda na karna, purani cheezon ko todna '
          'nahi. Har bachcha "heritage protector" ban sakta hai - photo kheencho, jaankari likho, aur '
          'doosron ko batao. Isi tarah kalaayein bhi bachti hain: lok nritya seekhna, hoonar sikhana.'),
    ('sol', 'Sawaal: Sanskritik virasat ke paanch prakar likho aur har ek ka ek udaharan do.',
     '(1) Smarak: Taj Mahal. (2) Nritya: Kathak ya Bharatanatyam. (3) Chitrakala: Madhubani. (4) Sangeet: '
     'Hindustani sangeet - tabla. (5) Tyaohaar: Diwali/Onam. (6) Ant me likho: ye sab milkar Bharat ki '
     'pehchaan banate hain.'),
    ('warn', 'Galti: virasat ko sirf "imarat" samajhna. Virasat me nritya, sangeet, bhasha, tyohaar aur '
             'khaana bhi shaamil hai - inhe "intangible heritage" bhi kehte hain, jo cheezon se zyada '
             'seekhne-parakhne wali hoti hai.'),
    ('note', 'Yaad rakho: 18 April ko "World Heritage Day" manaaya jaata hai. Isi tarah 2023 me Bharat me '
             'G20 ke dauran "Bharat Mandapam" jaise naye smarak bhi sakshya bane.'),
    ('quiz', 'Virasat ke do prakar likho.', 'Praakritik (jungle-pahad) aur sanskritik (smarak-kala).'),
    ('quiz', 'Taj Mahal kahan hai?', 'Agra, Uttar Pradesh.'),
    ('try', 'Mera virasat', 'Apne kshetra ke 3 virasat likho (mandir, mela, kala, khaana) aur har ek ke '
            'baare me 2 line likho: kya hai aur kyun zaroori hai. Ant me likho: isse bachane ke liye main '
            'kya karunga.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Virasat kya hai?', 'Purvajon se mili cheezein - smarak, kalaayein, granth, rivaz aur soch.'),
        ('Praakritik aur sanskritik virasat me farak likho.', 'Praakritik me pahad-jangal-nadi aate hain; '
         'sanskritik me smarak, nritya, sangeet, tyohaar.'),
        ('Bharat ke do smarak likho.', 'Taj Mahal (Agra) aur Konark ka Surya Mandir (Odisha).'),
        ('UNESCO World Heritage Site kya hoti hai?', 'Duniya ke liye khaas dharohar wali jagah - UNESCO '
         'suchi me hoti hai.'),
        ('Virasat bachane ke do kaam likho.', 'Smarak par na likhna/kooda na karna, aur purani cheez na '
         'todna.'),
        ('Madhubani kala kis rajya ki hai?', 'Bihar ki.'),
    ]),
    ('ex', 'Aur abhyas: kala aur lok katha', [
        ('Bharat ka rashtriya pashu aur pakshi kaun?', 'Bagh (royal Bengal tiger) aur Mor.'),
        ('Ek lok nritya aur uski cheez likho.', 'Bhangra - Punjab; dhol ke saath hota hai.'),
        ('Kathak kis rajya se juda hai?', 'Uttar Pradesh (awadh) - Hindustani sangeet ke saath.'),
        ('Ek line likho: virasat hamari pehchaan kaise hai?', 'Isse pata chalta hai hum kaun hain aur '
         'kahan se aaye hain.'),
        ('Ek tyohaar jo fasl se juda hai?', 'Baisakhi (Punjab), Pongal (Tamil Nadu), Onam (Kerala), Bihu '
         '(Assam).'),
        ('Purani haveli ya mandir ki dekhbhal kaun karta hai?', 'ASI (Archaeological Survey of India) aur '
         'sthaaniya log.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 11: Great Leaders and Thinkers
# --------------------------------------------------------------------------
DEEP[(6, 'school-extra', 'ch11-great-leaders')] = [
    ('h2', '1. Mahaan sochne wale kaun the?'),
    ('p', 'Bharat ki parampara me aise bahut se log hue jinhone soch, karuna aur nyay se duniya badalne ki '
          'koshish ki. Mahaatma Gandhi, Swami Vivekananda, Gautam Buddha, Chhatrapati Shivaji, Rani '
          'Lakshmibai aur Dr. B.R. Ambedkar jaise naam desh ke aatma-bal ke prateek hain.'),
    ('p', 'In sab ka ek sajha gund: saahi baat, sahasi faisla aur desh-priya. Kuch ne satya ke raah chuni, '
          'kuch ne ahimsa ki, kuch ne vidya aur samvidhaan ke liye kaam kiya.'),
    ('tbl', ['Neta', 'Mool sandesh', 'Yaad ka vaaki'],
     [['Gautam Buddha', 'karuna aur madhyam marg', 'Sarnath me pehla updesh'],
      ['Mahatma Gandhi', 'ahimsa aur satya', 'Dandi Yatra (1930)'],
      ['Swami Vivekananda', 'aatm-vishwas aur seva', 'Chicago ka bhasaan (1893)'],
      ['Dr. B.R. Ambedkar', 'samaan adhikar aur shiksha', 'samvidhaan ke mukhya rachanakaar'],
      ['Rani Lakshmibai', 'sahasi satya', 'Jhansi ki Rani (1857)'],
      ['Chhatrapati Shivaji', 'surajya aur swaraj', 'Maratha samrajya ke sansthaapak']]),
    ('h2', '2. Inki seekh'),
    ('p', 'Gandhi ji ki ahimsa ka sabak aaj bhi kaam aata hai - jhagde bina jeet sakte hain. Vivekananda ki '
          '"utho, jago aur lakshya tak pahucho" jaisi baat bachchon ko himmat deti hai. Buddha ki kahaani '
          'batati hai ki prem se sab jeete jaate hain. Ambedkar ji ki mehnat se humein adhikar mile.'),
    ('tbl', ['Sikh', 'Aaj kaam kaise aata hai'],
     [['Sach bolo', 'jab galti ho to maan lena - bharosa banta hai'],
      ['Kisi ko chhota na samjho', 'class me sab se baat karo, sabko khel me lo'],
      ['Mehnat karo', 'padhai me dhairya rakho, hasil milega'],
      ['Himmat rakho', 'naye kaam se daro na, koshish karo'],
      ['Desh ka aadar', 'niyam maano, safai rakho, vote ke din yaad dilao']]),
    ('sol', 'Sawaal: Gandhi ji ki ahimsa ki seekh aaj school me kaise use kar sakte ho?',
     '(1) Jhagda hone par maar-peet ki jagah baat karke suljhana. (2) Bully karne wale ko datna nahi, '
     'samjhaana aur teacher ko batana. (3) Kisi ko mazak ka nishana nahi banana. (4) Ant me likho: ahimsa '
     'kamzori nahi, sabse bada sahasa hai.'),
    ('warn', 'Galti: mahaan neta ko "sirf ek kahaani" samajhna. Unki baatein hamare roz ke faislon me lagti '
             'hain - isliye jawab me ek aaj ka udaharan zaroor likho.'),
    ('note', 'Yaad rakho: 2 October (Gandhi Jayanti) aur 14 April (Ambedkar Jayanti) rashtriya avkaash hain. '
             '15 August (Swatantrata Diwas) aur 26 January (Gantantra Diwas) desh ke bade din hain.'),
    ('quiz', 'Swami Vivekananda ka mashhoor bhasaan kahan hua?', 'Chicago (1893) me, dharm sansad me.'),
    ('quiz', 'Buddha ne pehla updesh kahan diya?', 'Sarnath me.'),
    ('try', 'Mera priya neta', 'Apne priya neta par 5 line likho: kaun, kahan, kya kaam kiya, kya seekh '
            'mili aur aaj tum kya kar sakte ho. Ant me unka ek prasiddh vaaki likho.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Gandhi ji ki do baatein likho.', 'Ahimsa aur satya; satyagraha aur swadeshi.'),
        ('Dr. Ambedkar ka mukhya kaam kya tha?', 'Samvidhaan ke mukhya rachanakaar aur samaan adhikar ke '
         'liye sangharsh.'),
        ('Rani Lakshmibai kis liye yaad ki jaati hain?', '1857 ke swatantrata sangram me Jhansi ke liye '
         'sahasi ladai.'),
        ('Buddha ka mool sandesh kya tha?', 'Karuna aur madhyam marg - kisi ko dukh na pahunchna.'),
        ('Vivekananda ne kya sikhaya?', 'Aatm-vishwas, himmat aur doosron ki seva.'),
        ('Shivaji ki khaas baat kya thi?', 'Swaraj aur aisa surajya jahan sabki suraksha ho.'),
    ]),
    ('ex', 'Aur abhyas: soch aur vyavhaar', [
        ('Kisi ki madad karna kaunse neta ki seekh hai?', 'Vivekananda ki "seva" wali seekh.'),
        ('Ek line likho: satya bolne ka fayda?', 'Doosron ka bharosa milta hai aur dil halka rehta hai.'),
        ('Class me sabko saath le kar khelna kaunsi seekh hai?', 'Samaan adhikar aur bhai-chare ki.'),
        ('Mushkil me himmat rakhna kis neta se seekh sakte ho?', 'Rani Lakshmibai / Shivaji / Vivekananda.'),
        ('Ek line likho: swatantrata ka kya matlab hai?', 'Apne desh me apne niyam se rehna - gulami se '
         'azaadi.'),
        ('Gandhi ji ne swadeshi kyun kaha?', 'Kyunki deshi cheez use karne se desh ka kaam-paisa bachta hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 12: Our Constitution and Rights
# --------------------------------------------------------------------------
DEEP[(6, 'school-extra', 'ch12-constitution-rights')] = [
    ('h2', '1. Samvidhaan kya hai?'),
    ('p', 'Samvidhaan desh ka sabse bada niyam-granth hai. Usme likha hota hai ki sarkaar kaise chalegi, '
          'kaun kya faisla lega, aur nagrikon ko kya adhikar milenge. Bharat ka samvidhaan duniya ka sabse '
          'lamba likhit samvidhaan hai.'),
    ('p', 'Ise 26 November 1949 ko apnaaya gaya aur 26 January 1950 se lagu hua. Isi liye 26 January ko '
          'Gantantra Diwas (Republic Day) manaate hain. Dr. B.R. Ambedkar samvidhaan samiti ke mukhya '
          'rachanakaar the.'),
    ('tbl', ['Tareekh', 'Kya hua'],
     [['26 Nov 1949', 'samvidhaan apnaaya gaya (Constitution Day)'],
      ['26 Jan 1950', 'samvidhaan lagu hua - Bharat gantantra bana'],
      ['26 Jan', 'Gantantra Diwas - parade aur jhanda'],
      ['26 Nov', 'Samvidhaan Diwas - bachchon me jaankari failana']]),
    ('h2', '2. Mool adhikar (Fundamental Rights)'),
    ('p', 'Samvidhaan ne har nagrik ko chhah mool adhikar diye hain: samaanata ka adhikar, swatantrata ka '
          'adhikar, shoshan ke khilaf adhikar, dharm ki swatantrata, sanskritik-shiksha ka adhikar, aur '
          'samvidhaanik upay ka adhikar (court jaane ka).'),
    ('tbl', ['Adhikar', 'Matlab', 'Udaharan'],
     [['Samaanata', 'sab barabar - koi bhed nahi', 'sab bachche ek hi school me padh sakte hain'],
      ['Swatantrata', 'bolne, likhne, ghumne ki azaadi', 'apni baat kehna'],
      ['Shoshan ke khilaf', 'kaam karane ka galat fayda uthana rokna', 'chhote bachche se kaam na karana'],
      ['Dharm', 'apna dharm maanne ki azaadi', 'sab apna tyohaar mana sakte hain'],
      ['Sanskritik-shiksha', 'bhasha-sanskriti bachana, padhna', 'apni bhasha me padhne ka adhikar'],
      ['Samvidhaanik upay', 'court se nyay maangna', 'adhikar cheenne par court jaana']]),
    ('h2', '3. Adhikar ke saath kartavya'),
    ('p', 'Har adhikar ke saath kartavya bhi hai. Hamara adhikar hai padhna, par kartavya hai school jaana '
          'aur niyam maanna. Adhikar hai saaf paani, par kartavya hai paani bachana. Adhikar hai kehna, par '
          'kartavya hai doosron ki baat sunna.'),
    ('sol', 'Sawaal: Samvidhaan ne humein kya-kya diya - do adhikar aur do kartavya likho.',
     '(1) Adhikar: samaanata (sab barabar) aur swatantrata (bolne ki azaadi). (2) Kartavya: niyam maanna '
     'aur sabka aadar karna. (3) Kaam: school jaana aur safai rakhna. (4) Ant me likho: adhikar aur '
     'kartavya dono milkar achha nagrik banate hain.'),
    ('warn', 'Galti: adhikar se matlab "jo chahe karo" samajhna. Adhikar ke saath doosron ka adhikar bhi '
             'hai - tumhari azaadi kisi ke nuksaan ke liye nahi hai.'),
    ('note', 'Yaad rakho: samvidhaan ke shuruaati hisse ko "Preamble" kehte hain. Usme shabd aate hain - '
             'samman, swatantrata, samaanata aur bhaichara. Rashtra ke sab nagrik ek hain.'),
    ('quiz', 'Bharat ka samvidhaan kab lagu hua?', '26 January 1950 ko.'),
    ('quiz', 'Mool adhikar kitne hain?', 'Chhah.'),
    ('try', 'Adhikar aur kartavya', 'Ek page par do column banao - "Mere Adhikar" aur "Mere Kartavya". '
            'Har ek me 5 baatein likho apni zindagi se (school, ghar, mohalla). Ant me likho: kaunsa '
            'kartavya main abhi se nibhaunga.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Samvidhaan kya hai?', 'Desh ka sabse bada niyam-granth - sarkaar aur adhikar batata hai.'),
        ('Preamble kya hai?', 'Samvidhaan ka shuruaati hissa - desh ka saar aur aadarsh.'),
        ('Mool adhikar kitne hain naam likho.', 'Chhah - samaanata, swatantrata, shoshan ke khilaf, dharm, '
         'sanskritik-shiksha, samvidhaanik upay.'),
        ('Kya adhikar aur kartavya alag hain?', 'Nahi - dono saath chalte hain. Adhikar lena aur kartavya '
         'nibhana dono zaroori hai.'),
        ('Samvidhaan Diwas kab manaate hain?', '26 November.'),
        ('Dr. Ambedkar ka samvidhaan me kya yogdan tha?', 'Wo samvidhaan samiti ke mukhya rachanakaar the.'),
    ]),
    ('ex', 'Aur abhyas: nagrik ka kaam', [
        ('Samaanata ka adhikar ka ek udaharan do.', 'Sab bachche ek hi school me padh sakte hain.'),
        ('Shoshan ke khilaf adhikar bachchon ki kaise madad karta hai?', 'Chhote bachchon se mehnat karana '
         'mana hai - wo padh sakte hain.'),
        ('Dharm ki swatantrata ka matlab?', 'Sab apna dharm maan sakte hain aur tyohaar mana sakte hain.'),
        ('Court jaane ka adhikar kab kaam aata hai?', 'Jab koi adhikar cheenta hai - nyay maangne ke liye.'),
        ('Ek line likho: achha nagrik kaisa hota hai?', 'Niyam maanta hai, adhikar ke saath kartavya bhi '
         'nibhata hai.'),
        ('Ek kartavya likho jo safai se juda hai.', 'Kooda daan me daalna, safai rakhna.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 13: Science in Everyday Life
# --------------------------------------------------------------------------
DEEP[(6, 'school-extra', 'ch13-science-daily-life')] = [
    ('h2', '1. Ghar me vigyan'),
    ('p', 'Science sirf lab me nahi hota - ghar ke har kaam me hota hai. Pressure cooker me bhaap ka dabav '
          'khana jaldi pakaata hai; fridge ka thanda hona gas ke failne se hota hai; bijli ke bulb me '
          'taar garam hokar roshni deta hai.'),
    ('tbl', ['Cheez', 'Vigyan ka kaam'],
     [['Pressure cooker', 'bhaap ka dabav - khana jaldi pakaata hai'],
      ['Fridge/AC', 'gas ke failne par thanda - cooling'],
      ['Diya/mombatti', 'jalne (combustion) se roshni aur garmi'],
      ['Bijli ka bulb', 'taar garam hokar roshni deta hai'],
      ['Chhata/pankha', 'hawa aur bhaap ka chalna - air pressure']]),
    ('h2', '2. Roz-marra me badalnA'),
    ('p', 'Doodh se dahi jamna (bacteria ki madad se), aate ka fulna (yeast), sabzi ka namak dal kar '
          'paani chhodna (osmosis), kapde ka sukhna (evaporation) - ye sab vigyan ke roop hain. Chai me '
          'cheeni ghulna "dissolving" hai aur gehu ka aata "grinding".'),
    ('tbl', ['Ghatna', 'Vigyan ka naam'],
     [['Paani ka bhaap banna', 'Evaporation (vaaspikaran)'],
      ['Doodh se dahi', 'Fermentation - bacteria'],
      ['Aate ka fulna', 'Yeast (fungus) ka kaam'],
      ['Cheeni ka ghulna', 'Dissolving (ghulna)'],
      ['Sabzi ka murjhana', 'Osmosis se paani nikalna']]),
    ('h2', '3. Safe rehna - vigyan se'),
    ('p', 'Vigyan hamari suraksha bhi karta hai: bijli ke taar bhige haath se nahi chhune, gas ko band '
          'karke hi stove jalaana, aag par paani na daalna (tel ki aag me), aur dhoop me topi/chaon '
          'lena. Aise chhote niyam bade haadse bachaate hain.'),
    ('sol', 'Sawaal: Pressure cooker khana jaldi kyun pakaata hai?',
     '(1) Cooker band dabbe me bhaap bahar nahi nikal pati. (2) Isse andar ka dabav badhta hai. (3) Dabav '
     'badhne se paani ka ubaal (boiling point) 100 degree se upar chala jaata hai. (4) Zyada garmi se khana '
     'jaldi naram pakaata hai. (5) Ant me likho: isi liye cooker me chana-daal jaldi pakti hai.'),
    ('warn', 'Galti: gas stove par tel ki aag dekh kar paani daal dena - aag aur bhadakti hai. Tel ki aag '
             'me dhakkan (lid) ya kapda daal kar hawa band karo aur gas band karo.'),
    ('note', 'Yaad rakho: vigyan ke saare "jaadu" ke peeche kaaran hote hain - koi cheez apne aap nahi hoti. '
             'Poochhna "ye kyun hua?" hi scientist banne ka pehla kadam hai.'),
    ('quiz', 'Fridge thanda kaise hota hai?', 'Uske andar gas failti (expand) hai - isse thanda hona hota '
            'hai.'),
    ('quiz', 'Doodh se dahi kaise banta hai?', 'Achhe bacteria ki madad se (fermentation).'),
    ('try', 'Ghar ka vigyan', 'Apne ghar me 5 cheezein dhoondho jahan vigyan kaam kar raha ho (cooker, '
            'fridge, pankha, bulb, chhata). Har ek ke saamne ek line likho - kaunsa vigyan kaam kar raha '
            'hai.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Vigyan roz-marra ki zindagi me kahan dikhta hai?', 'Khana pakane, thanda karne, roshni, safai aur '
         'safar - har jagah.'),
        ('Cooker me khana jaldi kyun pakta hai?', 'Bhaap ke dabav se paani ka ubaal point badh jaata hai.'),
        ('Evaporation kya hai?', 'Paani ka bhaap banna - kapde sukhne me dikhta hai.'),
        ('Yeast ka kya kaam hai?', 'Aate ko fulata hai (fermentation).'),
        ('Bijli se bachav ke do niyam likho.', 'Bhige haath se switch na chhuna, kharab taar turant bade ko '
         'batana.'),
        ('Sabzi me namak dalne par paani kyun aata hai?', 'Osmosis - paani namak ki taraf nikalta hai.'),
    ]),
    ('ex', 'Aur abhyas: socho aur samjho', [
        ('Mombatti jalne me kya hota hai?', 'Combustion - oxygen ke saath jalna, roshni aur garmi.'),
        ('Barish ke baad mitti ki khushbu kyun aati hai?', 'Mitti ke bacteria se nikalne wali gas aur '
         'tel - "petrichor".'),
        ('Kapde dhoop me jaldi kyun sukhte hain?', 'Dhoop se evaporation tez hota hai.'),
        ('Chhata barish me kaam kyun aata hai?', 'Wo paani ko rokta hai - waterproof kapda/plastic.'),
        ('Ek line likho: vigyan ke bina ghar kaisa hota?', 'Khane-thanda-roshni sab mushkil - vigyan ne '
         'zindagi aasan banayi.'),
        ('Hamming me thermometer kya batata hai?', 'Temperatur - kitna garm/thanda hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 14: Elements of Art
# --------------------------------------------------------------------------
DEEP[(6, 'school-extra', 'ch14-elements-of-art')] = [
    ('h2', '1. Kala ke tatva kya hain?'),
    ('p', 'Har tasveer kuch asaas cheezon se banti hai - line, shape, form, rang, texture, space aur value. '
          'Inhe kala ke "elements" kehte hain. Jaise bhasha shabdon se banti hai, waise tasveer in saat '
          'tatvon se banti hai.'),
    ('tbl', ['Tatva', 'Kya hai', 'Udaharan'],
     [['Line', 'khinchav/khadi lakeer', 'seedhi, ghoomti, zigzag'],
      ['Shape', '2D dhaancha', 'gola (circle), chaukor (square)'],
      ['Form', '3D roop', 'ball, ghana, dhakkan - gehrai ke saath'],
      ['Rang (Colour)', 'roop - laal, neela, peela', 'rang chakra'],
      ['Texture', 'chhune ka ehsas', 'khurakdaar, smooth, mulayam'],
      ['Space', 'khaali jagah', 'aage-peeche, oopar-neeche'],
      ['Value', 'ghere aur halke ki tarang', 'kaala safed, chhaon']]),
    ('h2', '2. Line - kala ki pehli seekh'),
    ('p', 'Line sabse zaroori tatva hai. Seedha line dikhati hai kadi mehnat aur sthairya; ghoomti line '
          'dikhati hai narmi aur josh; tirchi (slanted) line dikhati hai tez gati; zigzag se aakaar aur '
          'utraav. Rangoli se lekar comic tak, sab line se shuru hota hai.'),
    ('tbl', ['Line ka prakar', 'Kaisa ehsas deta hai'],
     [['Seedhi (vertical/horizontal)', 'sthir, shaant, badi'],
      ['Ghoomti (curved)', 'narm, sundar, pyaar'],
      ['Tirchi (diagonal)', 'gati, tez, josh'],
      ['Zigzag/Tooti', 'utraav, khatra, energy'],
      ['Lahardaar (wavy)', 'paani, sangeet, behta']]),
    ('h2', '3. Shape, form aur space'),
    ('p', 'Shape do napaas (2D) hota hai - jaise kaagaz par banaya gola ya tribhuj. Form teen napaas (3D) '
          'hai - jaise gend. Space batata hai kaun cheez aage hai aur kaun peeche - chhoti cheez door '
          'dikhti hai, badi paas. In sab ko milkar banayi gayi tasveer "composed" kehlati hai.'),
    ('sol', 'Sawaal: Ek tasveer me panch elements dhoondh kar likho (apne school bag ya ghar ke kamre se).',
     '(1) Line: almari ka kinara seedhi line. (2) Shape: table ka chaukor. (3) Form: bag ka ghana (3D). '
     '(4) Rang: deewar ka neela. (5) Texture: farash ka khurakdaar. (6) Value: khidki ki chhaon. (7) Ant me '
     'likho: yahi saat tatva har tasveer me hote hain.'),
    ('warn', 'Galti: shape aur form ko ek samajhna. Shape 2D hai (kaagaz par), form 3D hai (gehrai ke '
             'saath). Isi tarah rang ka gaada-halka (value) aur asli rang (hue) alag cheezein hain.'),
    ('note', 'Yaad rakho: artist pehle halke se sketch (line) banata hai, phir shape bharta hai, phir '
             'chhaon-rang (value) lagata hai. Isi kram se tasveer jaan padti hai.'),
    ('quiz', 'Kala ke saat tatva gino.', 'Line, shape, form, rang, texture, space, value.'),
    ('quiz', 'Texture ka matlab kya hai?', 'Chhoone ka ehsas - khurakdaar, smooth ya mulayam.'),
    ('try', 'Saat tatva ki khoj', 'Ek purani magazine ka page lo aur usme saaton tatva dhoondh kar circle '
            'karo - line, shape, form, rang, texture, space, value. Ant me likho: kaunsa tatva sabse zyada '
            'dikha.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Kala ke elements kya hote hain?', 'Wo asaas cheezein jinse tasveer banti hai - line, shape, form, '
         'rang, texture, space, value.'),
        ('Shape aur form me farak likho.', 'Shape 2D (chapta), form 3D (gehra).'),
        ('Do line ke prakar aur unka ehsas likho.', 'Seedhi - sthir; ghoomti - narm.'),
        ('Rang chakra kya dikhata hai?', 'Rangon ka rishta - kaun kiska milaap banata hai.'),
        ('Space ka kaam kya hai?', 'Aage-peeche aur doori ka ehsas dikhana.'),
        ('Value ka matlab kya hai?', 'Rang ka gaada-halka - roshni aur chhaon.'),
    ]),
    ('ex', 'Aur abhyas: chhote kaam', [
        ('Tum tasveer me gehrai (doori) kaise dikhaoge?', 'Chhoti cheezein door, badi paas - space ke '
         'niyam se.'),
        ('Zigzag line kaisa ehsas deti hai?', 'Josh, utraav ya khatra.'),
        ('Texture banane ka ek tarika likho.', 'Pencil se halke-halke dots ya chhote strokes.'),
        ('Ek line likho: line ke bina tasveer?', 'Line ke bina tasveer nahi banti - line sabse pehla tatva '
         'hai.'),
        ('Kala me safed jagah ka kya kaam hai?', 'Aaram, khulaapan aur roshni dikhata hai.'),
        ('Composition kya hai?', 'Saat tatvon ko sundar tarah se ek jagah sajaana.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 15: Colour Theory
# --------------------------------------------------------------------------
DEEP[(6, 'school-extra', 'ch15-colour-theory')] = [
    ('h2', '1. Rang chakra (colour wheel)'),
    ('p', 'Rang chakra ek gola hai jisme saare rang unke rishton ke hisaab se sajaye jaate hain. Isse pata '
          'chalta hai konsa rang kisse mil kar banta hai aur konsa rang kiske saamne khubsurat lagta hai. '
          'Teen "primary" rang hote hain: laal, neela aur peela - inhe kisi ke milaap se nahi banaya ja '
          'sakta.'),
    ('tbl', ['Rang ka prakar', 'Kya hai', 'Udaharan'],
     [['Primary', 'asal rang - mix nahi hote', 'laal, neela, peela'],
      ['Secondary', 'do primary ka milaap', 'narangi, hara, baingani'],
      ['Tertiary', 'primary + secondary', 'laal-narangi, neela-hara']]),
    ('tbl', ['Milaap', 'Rang'],
     [['Laal + peela', 'narangi'],
      ['Neela + peela', 'hara'],
      ['Laal + neela', 'baingani'],
      ['Laal + safed', 'gulabi'],
      ['Kaala + safed', 'salla (grey)']]),
    ('h2', '2. Garam aur thande rang'),
    ('p', 'Rang do mehsoos karate hain - garam (laal, narangi, peela) aur thande (neela, hara, baingani). '
          'Garam rang josh aur garmi dikhate hain; thande rang shaanti aur thandak. Isi liye cricket team ka '
          'jershi laal-narangi ho sakta hai aur hospital ki deewar halki neeli.'),
    ('tbl', ['Rang', 'Ehsaas', 'Kahan use hota hai'],
     [['Laal', 'josh, khatra, pyaar', 'traffic light, jhanda'],
      ['Peela', 'khushi, roshni', 'suraj, school bus'],
      ['Neela', 'shaanti, bharosa', 'aasman, bank logo'],
      ['Hara', 'taazgi, suraksha', 'ped, "go" signal'],
      ['Baingani', 'shahi, rahasyamay', 'design, shaadi ke card']]),
    ('h2', '3. Rang ka mel (harmony)'),
    ('p', 'Achhi tasveer ke liye rang ka mel zaroori hai. "Complementary" rang chakra me aamne-saamne hote '
          'hain - jaise laal-hara ya neela-narangi; ye saath rakhne par ek doosre ko chamkate hain. '
          '"Analogous" rang paas-paas hote hain - jaise neela, neela-hara, hara; ye shaant aur sundar lagte '
          'hain.'),
    ('sol', 'Sawaal: Narangi, hara aur baingani rang kaise bante hain?',
     '(1) Narangi: laal + peela. (2) Hara: neela + peela. (3) Baingani: laal + neela. (4) Inhe "secondary" '
     'rang kehte hain kyunki ye do primary se bane. (5) Ant me likho: teeno primary ko barabar mila kar '
     'hum aur bhi rang bana sakte hain.'),
    ('warn', 'Galti: ye sochna ki safed aur kaala "rang" hain. Inhe "neutral" kehte hain - ye rang nahi '
             'banate, sirf gaada-halka (value) badalte hain. Isi liye laal+safed se gulabi banta hai.'),
    ('note', 'Yaad rakho: TV aur mobile me laal-neela-hara (RGB) light mila kar rang bante hain; paint aur '
             'chhapaai me cyan-magenta-yellow-kaala (CMYK) use hota hai. Dono ka tarika alag hai.'),
    ('quiz', 'Primary rang teen kaunse hain?', 'Laal, neela aur peela.'),
    ('quiz', 'Laal + peela se kya banta hai?', 'Narangi.'),
    ('try', 'Rang chakra banao', 'Ek kaagaz par gola banao aur 6 hisse karo - laal, peela, narangi, hara, '
            'neela, baingani. Phir likho: kaunse rang tumhe garam lagte hain aur kaunse thande.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Primary rang kya hote hain?', 'Asal rang jinhe mila kar nahi banaya ja sakta - laal, neela, peela.'),
        ('Secondary rang kaise bante hain?', 'Do primary rang milane se - narangi, hara, baingani.'),
        ('Garam aur thande rang likho.', 'Garam - laal, narangi, peela; thande - neela, hara, baingani.'),
        ('Complementary rang kise kehte hain?', 'Rang chakra me aamne-saamne wale rang - laal-hara, neela-'
         'narangi.'),
        ('Rang ka "value" kya hai?', 'Rang ka gaada ya halka roop - safed milane par halka hota hai.'),
        ('Hara rang kahan-kahan use hota hai?', 'Ped-paudhe, "go" signal, safai aur suraksha ke nishaan me.'),
    ]),
    ('ex', 'Aur abhyas: rang se khel', [
        ('Laal + neela se kya banta hai?', 'Baingani.'),
        ('Neela + peela se kya banta hai?', 'Hara.'),
        ('Kaala + safed se kya banta hai?', 'Grey (salla rang).'),
        ('Ek line likho: rang ka ehsaas kyun badalta hai?', 'Kyunki rang se hi garmi-thandak aur khushi-'
         'udaasi ka ehsaas judta hai.'),
        ('Traffic light me laal ka matlab?', 'Rukna - khatra.'),
        ('Ek tasveer me kitne rang theek lagte hain?', 'Koi niyam nahi - kam rang se shaant, zyada rang se '
         'rangeen dikhti hai; santulan zaroori hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 16: Drawing Techniques
# --------------------------------------------------------------------------
DEEP[(6, 'school-extra', 'ch16-drawing-techniques')] = [
    ('h2', '1. Drawing ke asaas'),
    ('p', 'Drawing ka matlab hai dekh kar ya soch kar kaagaz par roop banana. Iske liye pehle halke se '
          '"outline" (khaka) banate hain, phir usme gehrai (shading) daalte hain. Shading se tasveer 2D se '
          '3D jaisi lagti hai.'),
    ('p', 'Sabse pehle "proportion" sikhna zaroori hai - matlab kisi cheez ke hisse sahi naap me ho. Jaise '
          'chehra banate waqt aankh, naak, kaan ki jagah sahi honi chahiye.'),
    ('tbl', ['Shading ka tarika', 'Kaise hota hai', 'Kaisa lagta hai'],
     [['Hatching', 'ek hi taraf ki parallel lines', 'halka-gehra, jaldi'],
      ['Cross-hatching', 'do taraf ki lines ka jaal', 'gehra, purana look'],
      ['Stippling', 'chhote-chhote dots', 'mulayam, dhaana'],
      ['Scribbling', 'tez ghoomti lines', 'josh, loose look'],
      ['Smudging', 'pencil ko ungli se failana', 'smooth, soft']]),
    ('h2', '2. Roshni aur chhaon (light and shade)'),
    ('p', 'Tasveer me roshni ek taraf se aati hai - jis taraf roshni hoti hai wo halka, aur doosri taraf '
          'gehra (chhaon). Isi se gola (ball), ghana aur cheezein 3D dikhti hain. Ghere aur halke ka mel '
          'hi "value" kehlata hai.'),
    ('tbl', ['Roshni ka hissa', 'Kaisa banate hain'],
     [['Highlight', 'sabse halka - roshni wali jagah'],
      ['Middle tone', 'halka-gehra - beech ka'],
      ['Chhaon (shadow)', 'gehra - doosri taraf'],
      ['Reflected light', 'thoda halka - farash se wapas aayi roshni']]),
    ('h2', '3. Practice kaise karein'),
    ('p', 'Roz 10-15 minute practice karo: gola, ghana, chai ka cup, seb ya apne jute ki drawing banao. '
          'Pehle halke se shape, phir shading, phir kala kinara. Rubber se galti mitao, par har baar '
          '"kya sudharna hai" socho - isi tarah haath aur aankh dono tez hote hain.'),
    ('sol', 'Sawaal: Ek gola (ball) ki drawing me 3D kaise dikhaoge? Chaar step likho.',
     '(1) Halke se gola ka outline (khaka) banao. (2) Maan lo roshni upar-baayi taraf se aati hai - us '
     'jagah ko halka chhodo. (3) Neeche-dahini taraf cross-hatching ki dress - gehra chhaon. (4) Chhaon ke '
     'beech ke hisse ko halka rakh kar unglI se smudge karo. (5) Ant me neeche zameen ki chhoti chhaon '
     'banao - ball zameen par rakhi dikhegi.'),
    ('warn', 'Galti: sab kuch barabar gehra (kaala) kar dena. Agar highlight nahi chhodogi to tasveer '
             'chapti aur maili lagegi. Roshni ki jagah halki hi rahni chahiye.'),
    ('note', 'Yaad rakho: pencil ko "HB, 2B, 6B" jaise grade me milte hain - B wali naram aur gehra, H wali '
             'kadi aur halka. Shading ke liye 2B-4B achha rehta hai.'),
    ('quiz', 'Hatching kya hai?', 'Ek hi taraf ki parallel lines se shading karna.'),
    ('quiz', 'Highlight kya hota hai?', 'Tasveer me sabse halka (roshni wala) hissa.'),
    ('try', 'Shading ki practice', 'Ek kaagaz par 4 chaukor banao. Har chaukor me ek tarika - hatching, '
            'cross-hatching, stippling, scribbling - se gehraai banao. Ant me likho: kaunsa tarika tumhe '
            'sabse aasan laga.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Drawing me outline kya hai?', 'Halka khaka - pehla dhaancha jo pehle banate hain.'),
        ('Shading kis kaam aati hai?', 'Gehraai dikhane aur tasveer ko 3D jaisa banane me.'),
        ('Cross-hatching aur hatching me farak likho.', 'Hatching me ek taraf ki lines, cross-hatching me '
         'do taraf ki lines ka jaal.'),
        ('Stippling me kya use hota hai?', 'Chhote-chhote dots (bindu).'),
        ('Proportion kya hai?', 'Cheezon ke hisson ka sahi naap - jaise chehre me aankh-naak ki jagah.'),
        ('Roshni aur chhaon se kya banta hai?', 'Value - ghere aur halke ka mel, jisse gehrai dikhti hai.'),
    ]),
    ('ex', 'Aur abhyas: pencil aur kagaz', [
        ('Gola banane ke baad shading kis taraf?', 'Roshni ke ulti taraf - chhaon me.'),
        ('Smudging kya hai?', 'Pencil ke nishaan ko unglI ya tissue se failana.'),
        ('2B aur HB pencil me kya farak hai?', '2B naram aur gehra; HB beech ka.'),
        ('Ek line likho: practice se kya hota hai?', 'Haath sateek (control) hota hai aur dekhne ki nazar '
         'tez hoti hai.'),
        ('Tasveer me "reflected light" kya hai?', 'Farash/wastu se wapas aayi halki roshni - chhaon me bhi '
         'thoda ujala.'),
        ('Galti mitaane ke liye kya use karte ho?', 'Rubber (eraser) - halke haath se.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 17: Folk Art of India
# --------------------------------------------------------------------------
DEEP[(6, 'school-extra', 'ch17-folk-art')] = [
    ('h2', '1. Lok kala kya hai?'),
    ('p', 'Lok kala "logon ki kala" hai - jo gaon, tyohaar, vivaah aur rivaz se judi hui hai. Ye kisi ek '
          'school ki kala nahi, balki peedhiyon se maa-baap se bachchon tak chalti aayi kala hai. Isi liye '
          'ismein hamari parampara, kathayein aur pakriti dikhti hain.'),
    ('p', 'Lok kala ke sau roop hain: deewar par chitra (Madhubani), mitti ke khilone, rangoli, mehndi, '
          'kathputli, aur lok nritya bhi. Ye sab hat se nahi, dil aur yaad se banaye jaate hain.'),
    ('tbl', ['Lok kala', 'Rajya', 'Khaas baat'],
     [['Madhubani', 'Bihar', 'deewar par gehra rang, machhli-ped-suraj ke rup'],
      ['Warli', 'Maharashtra', 'safed rang, mitti ki deewar, chhote aadmi-nach'],
      ['Pattachitra', 'Odisha', 'kapde par katha, gehra rang, Mahabharat ke chitra'],
      ['Kalamkari', 'Andhra Pradesh', 'kapde par pen se katha, qudrati rang'],
      ['Gond', 'Madhya Pradesh', 'jungle-janvar, bindu-rekha se bhara'],
      ['Phulkari', 'Punjab', 'kapde par resham ke phool - kadhai']]),
    ('h2', '2. Madhubani aur Warli ko samjho'),
    ('p', 'Madhubani (Bihar, Mithila) me aurat apni deewar par poori kahani banati hai - machhli (paani), '
          'mor (pyaar), suraj-chand (shakti). Har chinh ka apna matlab hota hai. Warli (Maharashtra) me '
          'mitti ki deewar par safed rang se chhote-chhote aadmi, jaanvar aur naach dikhaate hain - '
          '"tarpa" nritya unki khaas baat hai.'),
    ('tbl', ['Rang', 'Kaunsa kala', 'Bana kaise'],
     [['Safed', 'Warli', 'chawal ka pisa paste'],
      ['Gehra laal/kaala', 'Madhubani', 'koniyan - praakritik rang'],
      ['Hara-peela', 'Madhubani', 'patte aur haldi - praakritik'],
      ['Chhote dots', 'Gond', 'bindu se bhar kar roop']]),
    ('h2', '3. Lok kala ka mahatva'),
    ('p', 'Lok kala se humein pata chalta hai ki hamare purvaj kaisa sochte the - unki katha, mausam aur '
          'tyohaar. Ye ghar ko sundar banati hai, pariwar ko jodti hai aur gaon ki pehchaan deti hai. Aaj '
          'ye kala kaagaz, kapde aur digital design me bhi ja rahi hai - par asli roop gaon ki deewaron par '
          'hi zinda hai.'),
    ('sol', 'Sawaal: Madhubani aur Warli kala me do samanta aur do farak likho.',
     '(1) Samanta: dono deewar par banti hain, dono praakritik rang se banti hain, dono lok kala hain. '
     '(2) Farak: Madhubani Bihar (Mithila) ki hai, Warli Maharashtra ki; Madhubani me gehra rang aur '
     'bhare hue roop, Warli me safed rang aur chhote geem-shape wale aadmi. (3) Ant me likho: dono apne '
     'kshetra ki pehchaan hain.'),
    ('warn', 'Galti: lok kala ko "ghatiya" ya "purana" kehna. Ye hamari asli jad hai - iska aadar modern '
             'art jitna hi hona chahiye. Aaj fashion aur design me ye kala sabse zyada chal rahi hai.'),
    ('note', 'Yaad rakho: Madhubani ko "Mithila painting" bhi kehte hain. 1960s ke sukhaal ke baad ye '
             'kaagaz par aa gayi aur duniya bhar me mashhoor hui.'),
    ('quiz', 'Warli kala kis rajya ki hai?', 'Maharashtra ki.'),
    ('quiz', 'Madhubani me kaunsa rang zyada dikhta hai?', 'Gehra laal, kaala, hara-peela - praakritik '
            'rang.'),
    ('try', 'Lok kala ka nakal', 'Ek kaagaz par Warli ya Madhubani ka chhota roop banao. Warli ke liye '
            'safed rang aur mitti ka rang use karo. Ant me likho: banane me kya mushkil aayi.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Lok kala kise kehte hain?', 'Gaon-tyohaar-rivaz se judi kala - jo peedhiyon se chalti hai.'),
        ('Madhubani kis rajya ki hai?', 'Bihar (Mithila) ki.'),
        ('Pattachitra kya hai?', 'Odisha ki kapde par katha-banane wali lok kala.'),
        ('Warli kala me kya banate hain?', 'Safed rang se aadmi, jaanvar aur nach ke chhote roop.'),
        ('Lok kala ka mahatva likho.', 'Ye pehchaan, parampara aur gaon ki katha bachati hai - ghar ko '
         'sundar banati hai.'),
        ('Rangoli kaunsi kala hai?', 'Lok kala - farsh par rang se banai jaati hai.'),
    ]),
    ('ex', 'Aur abhyas: kala ke roop', [
        ('Phulkari kis rajya ki kadhai hai?', 'Punjab ki.'),
        ('Gond kala kis rajya se hai?', 'Madhya Pradesh se.'),
        ('Ek line likho: lok kala bachane ke liye kya karoge?', 'Seekh kar banaunga, doosron ko sikhauonga '
         'aur uske baare me likhoonga.'),
        ('Kalamkari kis cheez par banti hai?', 'Kapde par - pen ki tarah tool se.'),
        ('Lok nritya ka ek naam likho.', 'Bhangra (Punjab), Garba (Gujarat), Bihu (Assam).'),
        ('Ehsaas ki ek line likho apni priya lok kala par.', 'Aap likho - jaise "Warli ki chhoti aadmi '
         'mujhe ghar jaisi lagti hai."'),
    ]),
]
