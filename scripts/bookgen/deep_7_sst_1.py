#!/usr/bin/env python3
"""
deep_7_sst_1.py - Class 7 Social Science (SST), chapters 1-4.

Indian farming, India & her neighbours, empires & kingdoms (6th-10th c.),
turning tides (11th-12th c.) - full textbook depth, Hinglish style.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Ch 1: The Story of Indian Farming
# --------------------------------------------------------------------------
DEEP[(7, 'sst', 'ch01-story-of-indian-farming')] = [
    ('h2', '1. Kheti ki shuruaat - 10,000 saal ki yatra'),
    ('p', 'Aaj se lagbhag 10,000 saal pehle insaan shikaar (hunting) aur phal-jamane se guzar-basar karta '
          'tha. Phir usne pakaya - ki beej boye jayein to paudhe ugte hain. Yahi "farming" ya kheti ka '
          'janm tha. Kheti ne insaan ko ek jagah ruk kar rehna sikhaya, gaon bane, anaaj (surplus) '
          'bacha, aur is bache hue anaaj se vyapar aur shahar bane. Isi liye kheti ko "civilisation ki '
          'neev" kehte hain.'),
    ('tbl', ['Samay', 'Bharat me kya hua'],
     [['~7000-3000 BCE', 'Mehrgarh, Baluchistan me gehun-jau ki kheti'],
      ['~3000 BCE', 'Indus Valley (Harappa) - sinchai, hal, godown'],
      ['~1500-500 BCE', 'Vedic kaal - kheti ka vistaar, gau-palan'],
      ['~500 BCE-1200 CE', 'Loha ke auzaar, tank, nahr, anaaj-vyapar'],
      ['1947 ke baad', 'Hari Kranthi, MSP, Green Revolution']]),
    ('h2', '2. Kheti ke liye kya chahiye'),
    ('p', 'Kheti ke paanch zaroori saadhan hote hain - (1) upjau mitti, (2) paani (barish ya sinchai), '
          '(3) dhoop/suitable mausam, (4) beej aur khad, (5) mehnat aur auzaar. Inme se koi ek kami ho '
          'to paidavar (yield) girti hai. Isliye kisan fasal chunte waqt mausam aur mitti dono dekhta '
          'hai.'),
    ('tbl', ['Saadhan', 'Bharat me udaharan'],
     [['Upjau mitti', 'Ganga ka maidan - alluvial'],
      ['Paani', 'Nahr, kuwa, boring, barish'],
      ['Mausam', 'Kharif (monsoon), Rabi (sardi)'],
      ['Beej', 'Unnat beej - HYV'],
      ['Auzaar', 'Hal, tractor, combine, sprinkler']]),
    ('h2', '3. Fasal ke prakar aur mausam'),
    ('p', 'Bharat me teen main fasal-kram hain - Kharif (June-July me boai, Oct-Nov me katai: dhan, '
          'makka, kapas, ganna), Rabi (Oct-Dec me boai, March-April me katai: gehun, chana, sarso) aur '
          'Zaid (March-April me boai, June me katai: tarbuz, kheera, moong). Barish ka pattern fasal ka '
          'sabse bada faisla karta hai.'),
    ('sol', 'Sawaal: Kheti ne insaan ke jeevan me kaun-se badlav laaye? Chaar baat likho.',
     '(1) Insaan shikaar karne ke bajaye ek jagah ruk gaya (settled ho gaya). (2) Gaon aur phir shahar '
     'basne lage. (3) Anaaj bachne laga to vyapar aur naye kaam shuru hue. (4) Mitti, paani aur mausam '
     'ka gyaan badha - vigyan ki shuruaat. (5) Aakhir me likho: isliye kheti hi Bharat ki sabhyata aur '
     'arthvyavastha ki neev hai.'),
    ('warn', 'Galti: ye sochna ki kheti sirf "anaaj ugna" hai. Kheti ek vyavastha hai - beej, paani, '
             'khad, auzaar, mandi, transport sab judte hain. Sawaal me "kisan ki zindagi" ya "kheti ke '
             'kadam" poocha jaaye to poora chain likho, sirf ek shabd nahi.'),
    ('note', 'Yaad rakho: "Hari Kranthi" (Green Revolution) 1960-70 ke dashak me aayi - unnat beej, '
             'khad aur sinchai se paidavar badhi. MS Swaminathan ko iska janak kehte hain. Punjab, '
             'Haryana aur Uttar Pradesh me iska sabse bada asar dikha.'),
    ('quiz', 'Kheti ki shuruaat kahan aur kab hue?', 'Baluchistan ke Mehrgarh me, ~7000-3000 BCE ke '
            'aas-paas.'),
    ('quiz', 'Kharif aur Rabi me main antar kya hai?', 'Kharif monsoon (June-July boai) ki fasal; Rabi '
            'sardi ki - Oct-Dec boai, March-April katai.'),
    ('try', 'Apne khet ka naksha', 'Apne area me koi khet dekho ya yaad karo. Kaagaz par naksha banao - '
            'well/tubewell, nahr, khet, mandi, sadak. Neeche likho: kaun-kaun se saadhan agaye wahan.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Kheti ke liye zaroori paanch saadhan likho.', 'Upjau mitti, paani, mausam, beej-khad aur '
         'auzaar-mehnat.'),
        ('Indus Valley ke log sinchai ke liye kya karte the?', 'Nahr aur tank banaate the - suni hui '
         'mitti me kheti.'),
        ('Rabi fasal ke do udaharan do.', 'Gehun aur chana.'),
        ('Zaid fasal kis mausam ki hoti hai?', 'Garmi (March-June) - tarbuz, kheera.'),
        ('Green Revolution ka kya asar hua?', 'Paidavar badha, khadyan-suraksha (food security) sudhri.'),
        ('Kheti ko "civilisation ki neev" kyun kehte hain?', 'Kyunki kheti se sthir jeevan, gaon-shahar '
         'aur vyapar shuru hua.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('"Surplus" ka kya matlab hai?', 'Zaroorat se zyada anaaj bachna.'),
        ('Mitti aur fasal ka rishta batao.', 'Upjau mitti (alluvial/kaali) me achhi fasal hoti hai.'),
        ('Sinchai ke do saadhan likho.', 'Kuwa/boring, nahr (canal).'),
        ('Kya kheti bina paani ho sakti hai?', 'Bahut kam - barish pe nirbhar "rain-fed" kheti hoti hai, '
         'par risk zyada.'),
        ('Tumhare ghar ka anaaj kahan se aata hai?', 'Mandi/kisan se - transport se dukaan tak.'),
        ('Ek line me likho: kisan ka sabse bada partner kaun?', 'Mausam aur mitti - ya "prakriti".'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 2: India and Her Neighbours
# --------------------------------------------------------------------------
DEEP[(7, 'sst', 'ch02-india-and-her-neighbours')] = [
    ('h2', '1. Bharat ke padosi - parichay'),
    ('p', 'Bharat ke saath zameen ki seema (land border) par saat desh hain - Pakistan, Afghanistan, '
          'China, Nepal, Bhutan, Myanmar aur Bangladesh. Samundri padosi (sea neighbours) do hain - '
          'Sri Lanka aur Maldives. Saaton ke saath rishta kyunki-nahi "parivaar jaisa" kaha jaata hai - '
          'kyunki khana, kapda, tyohar, bhasha aur logo ka aana-jaana hamesha se chalta raha hai.'),
    ('tbl', ['Padosi', 'Seema ki khaas baat'],
     [['Pakistan', 'Paschim me; Punjab, Rajasthan, Gujarat sirah'],
      ['Afghanistan', 'Sirf PoK ke zariye juda (kuchh maante hain)'],
      ['China', 'Uttar me Himalaya; Aksai Chin aur Tawang ke vivaad'],
      ['Nepal', 'Uttar me khula border - bina visa aana-jaana'],
      ['Bhutan', 'Uttar-poorv me chhota pahadi desh'],
      ['Myanmar', 'Poorv me; Purvanchal parvat'],
      ['Bangladesh', 'Poorv me; Bangla bhasha-bhaasha ka rishta'],
      ['Sri Lanka', 'Samundri padosi; Ram Setu ki kahani'],
      ['Maldives', 'Samundri padosi; tourism ke liye mashhoor']]),
    ('h2', '2. Padosiyon ke saath rishta - sabhyata aur vyapar'),
    ('p', 'Bharat aur uske padosiyon ke beech bhasha, dharm aur khane ki samanta hai. Nepal ke log '
          'Shiva-Parvati ki kahaniyaan maante hain, Sri Lanka me Ramayan se jude sthal hain, Bangladesh '
          'me Bangla bhasha bolne wale log hain. Vyapar aur safar se ye rishta aur gehra hua - '
          'Himalaya ke darre (passes) se raasta bana - jaise Nathu La, Shipki La, Rohtang.'),
    ('tbl', ['Kshetra', 'Bharat ka saath'],
     [['Shiksha', 'Foreign students ke liye scholarship, Nalanda-type seekh'],
      ['Vyapar', 'SAARC, SAFTA, BIMSTEC ke zariye'],
      ['Culture', 'Films, music, tyohar ka aadan-pradan'],
      ['Suraksha', 'Seema par BSF/army, shanti ki koshish']]),
    ('h2', '3. Seema ki chunautiyaan'),
    ('p', 'Padosi hone se sirf achhai nahi aati - kuchh chunautiyaan bhi hain: seema ke vivaad (China '
          'ke saath), ghuspaith (infiltration), smuggling aur aatankwad. Inse nipatne ke liye Bharat '
          'kadi nigrani, kootniti (diplomacy) aur seema-par vaarta (talks) karta hai. Achhe padosi se '
          'vyapar aur suraksha dono banti hai, isliye "padosi pehla dost" ki soch zaroori hai.'),
    ('sol', 'Sawaal: Bharat ke saat zameeni padosiyon ke naam likho aur kisi ek ke saath rishta samjhao.',
     '(1) Pakistan, (2) Afghanistan, (3) China, (4) Nepal, (5) Bhutan, (6) Myanmar, (7) Bangladesh. '
     '(3) Ab ek ke baare me: Nepal ke saath khula border hai - bina visa log aate-jaate hain, Nepal ke '
     'log Ramayan-Gita padhte hain aur mandir me jaate hain. (4) Paani aur bijli ke samjhauta bhi hua '
     'hai. (5) Aakhir me likho: isliye Nepal "sabse kareebi padosi" kaha jata hai.'),
    ('warn', 'Galti: samundri padosi (Sri Lanka, Maldives) ko bhool jaana. Zameen ki seema aur samudri '
             'seema dono poochhi ja sakti hai - dono alag likho.'),
    ('note', 'Yaad rakho: Bharat ka sabse lamba zameeni border Bangladesh ke saath hai (~4096 km) - '
             'isliye 2015 me LBA (Land Boundary Agreement) se seema ka badha hissa saaf hua. Nepal ke '
             'saath ~1751 km ka border hai.'),
    ('quiz', 'Bharat ke kitne zameeni padosi hain?', 'Saat - Pakistan, Afghanistan, China, Nepal, '
            'Bhutan, Myanmar, Bangladesh.'),
    ('quiz', 'Samundri padosi kaun-kaun hain?', 'Sri Lanka aur Maldives.'),
    ('try', 'Padosi ka postcard', 'Kisi ek padosi desh ka postcard banao - jhandha/map ka chitra, '
            'wahan ki ek bhasha, ek tyohar, ek khana. Neeche 5 line likho: hum dono desh kaise ek jaise '
            'hain.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Nepal ke saath border kaisa hai?', 'Khula - bina visa log aana-jaana karte hain.'),
        ('Bharat ka sabse lamba border kis desh se lagta hai?', 'Bangladesh se.'),
        ('Pahadi darre (passes) kya kaam aate hain?', 'Vyapar aur safar ke raaste banti hain - jaise '
         'Nathu La.'),
        ('SAARC kya hai?', 'South Asian Association for Regional Cooperation - padosi deshon ka sangathan.'),
        ('Seema par kaun-kaun si chunautiyaan hain?', 'Ghuspaith, smuggling, smuggled maal, aatankwad, '
         'vivaad.'),
        ('"Padosi pehla dost" ka matlab kya hai?', 'Achhe rishte se vyapar aur suraksha dono banti hai.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Map par Pakistan aur Bangladesh kin dishaon me hain?', 'Paschim aur Poorv me.'),
        ('Sri Lanka ke saath Bharat ka kya jod hai?', 'Ram Setu ki kahani aur Tamil-Buddha sanskriti ka '
         'rishta.'),
        ('BIMSTEC ka poora naam likho.', 'Bay of Bengal Initiative for Multi-Sectoral Technical and '
         'Economic Cooperation.'),
        ('Himalaya Bharat ke liye kya hai?', 'Suraksha ki deewar, barish laane wala, nadiyon ka srot.'),
        ('Ek padosi desh ki bhasha likho.', 'Nepali (Nepal), Bangla (Bangladesh), Sinhala (Sri Lanka).'),
        ('Kya sab padosiyon se rishta achha hai?', 'Zyadatar haan, par kuchh vivaad bhi hain - unhe '
         'baat-cheet se suljhaya jaata hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 3: Empires and Kingdoms (6th to 10th Centuries)
# --------------------------------------------------------------------------
DEEP[(7, 'sst', 'ch03-empires-kingdoms')] = [
    ('h2', '1. 6th-10th shatabdi ka samay'),
    ('p', 'Gupta samrajya ke patan ke baad Bharat me chhote-chhote rajya bane. Is daur me uttar me '
          'Harshavardhana ka raj raha, dakshin me Chola, Chalukya, Pallava jaise shaktishali rajavansh. '
          'Is daur ki khaas baat - mandir, kala, sahitya aur vyapar ka phalna-phoolna. Isliye ise '
          '"early medieval" ya "rajvanshon ka kaal" kehte hain.'),
    ('tbl', ['Rajvansh', 'Kendra', 'Khaas baat'],
     [['Harshavardhana', 'Kannauj (UP)', '606-647 CE; Banabhatta ki Harshacharita'],
      ['Pallava', 'Kanchipuram (TN)', 'Mahabalipuram ke rath-mandir'],
      ['Chalukya', 'Badami / Kalyani', 'Mandir-kala, Veer Shiva-shaili'],
      ['Rashtrakuta', 'Ellora (MH)', 'Kailasa mandir - chattan me kata'],
      ['Chola', 'Tanjore (TN)', 'Brihadeshwara mandir, gram-panchayat'],
      ['Pala', 'Bengal-Bihar', 'Buddh dharm ka sanrakshan, Nalanda']]),
    ('h2', '2. Harshavardhana aur unka raj'),
    ('p', 'Harsha ne 606 CE me Kannauj se raj shuru kiya. Woh ek shaktishali raja the - unke darbar me '
          'Banabhatta (Harshacharita ke lekhak) aur Xuanzang (Hiuen Tsang) naam ke cheen yatri aaye. '
          'Harsha ne dharm ke liye kaam kiya, Nalanda vishwavidyalaya ko madad di. Unke baad unka raj '
          'kamzor pada aur chhote rajya ubhare.'),
    ('tbl', ['Harsha ke baare me', 'Tathya'],
     [['Raj kaal', '606-647 CE'],
      ['Rajdhani', 'Kannauj'],
      ['Darbari lekhak', 'Banabhatta - Harshacharita'],
      ['Cheen yatri', 'Xuanzang - 17 saal Bharat me'],
      ['Dharm', 'Buddh aur Shiv dono ka aadar'],
      ['Sabse bada sammelan', 'Prayag me Kumbh-jaisa dharm-sammelan']]),
    ('h2', '3. Dakshin ke rajavansh aur mandir-kala'),
    ('p', 'Dakshin Bharat me Pallava, Chalukya, Rashtrakuta aur Chola ne mandir banane ki nayi shaili '
          'shuru ki. Mahabalipuram ke rath-mandir Pallava ne banwaye, Ellora ka Kailasa mandir '
          'Rashtrakuta ne ek hi chattan se katwaya, aur Chola raja Rajaraja Chola ne Tanjore me '
          'Brihadeshwara (Rajarajeshwar) mandir banwaya. Mandir hi kendra the - shiksha, kala, '
          'sangeet aur vyapar ke.'),
    ('tbl', ['Mandir', 'Kisne banwaya', 'Khaas baat'],
     [['Mahabalipuram rath', 'Pallava', 'Chattan me kate rath-jaisi banana'],
      ['Kailasa mandir, Ellora', 'Rashtrakuta', 'Ek chattan se - upar se neeche tak'],
      ['Brihadeshwara, Tanjore', 'Chola', 'Bada gopuram, Nandi murti'],
      ['Kanchipuram mandir', 'Pallava', 'Shiksha ka kendra bhi']]),
    ('sol', 'Sawaal: 6th-10th shatabdi me dakshin Bharat me mandir-kala kaise phali? Chaar baat likho.',
     '(1) Pallava ne Mahabalipuram me rath-mandir banwaye - chattan me kate hue. (2) Rashtrakuta ne '
     'Ellora ka Kailasa mandir ek hi patthar se banwaya. (3) Chola ne Tanjore me Brihadeshwara mandir '
     'banwaya - bada gopuram aur chabutara. (4) Mandir ke aas-paas nagar bane - vyapar, shilp aur '
     'sangeet phale. (5) Aakhir me likho: isliye mandir sirf pooja-sthal nahi, samaj ke kendra the.'),
    ('warn', 'Galti: Harsha ko "Gupta ke turant baad ka raja" maan lena. Beech me kai chhote rajya '
             'aur Pal, Chalukya jaisa samay tha. Timeline yaad rakho - Harsha 606-647 CE.'),
    ('note', 'Yaad rakho: "Harshacharita" Banabhatta ne likhi - ye Sanskrit ki pehli biography '
             'maani jaati hai. Xuanzang ke safarname "Si-Yu-Ki" se us daur ki samajh milti hai - '
             'Nalanda me 10,000 vidyarthi padhte the.'),
    ('quiz', 'Harsha ki rajdhani kaunsi thi?', 'Kannauj.'),
    ('quiz', 'Xuanzang kaun the?', 'Cheen se aaye yatri - 7th shatabdi me Bharat aaye, Nalanda me padha.'),
    ('try', 'Mandir ka naksha', 'Kisi mandir ka simple naksha banao - gopuram, garbhagriha, mandap, '
            'stambh. Neeche likho: kaunsa raja isse joda jaata hai (Pallava/Chola/Rashtrakuta).'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Harsha ne raj kab shuru kiya?', '606 CE me, Kannauj se.'),
        ('Harshacharita kisne likhi?', 'Banabhatta ne.'),
        ('Ellora ka Kailasa mandir kisne banwaya?', 'Rashtrakuta raja ne.'),
        ('Chola rajavansh ka sabse bada mandir kaunsa hai?', 'Tanjore ka Brihadeshwara mandir.'),
        ('Nalanda kya tha?', 'Buddh dharm ka bada vishwavidyalaya - shiksha ka kendra.'),
        ('Mandir samaj ke kendra kaise the?', 'Shiksha, kala, sangeet, vyapar aur panchayat sab wahan '
         'chalte the.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('"Early medieval" ka samay kaun sa hai?', 'Lagbhag 6th se 13th shatabdi.'),
        ('Pala rajavansh kahan raj karta tha?', 'Bengal-Bihar me.'),
        ('Cheen yatri ka naam aur desh likho.', 'Xuanzang (Hiuen Tsang), China.'),
        ('Ek shabd me: mandir banane wale pathar ka naam?', 'Chattan (granite) - patthar.'),
        ('Chola rajya me gaon ki sabha ko kya kehte the?', 'Ur / Sabha - gaon panchayat jaisa.'),
        ('Is daur ki do bhashaon ke naam likho.', 'Sanskrit aur Tamil (kshetriya bhashayein).'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 4: Turning Tides (11th and 12th Centuries)
# --------------------------------------------------------------------------
DEEP[(7, 'sst', 'ch04-turning-tides')] = [
    ('h2', '1. 11th-12th shatabdi - naya mod'),
    ('p', '11th aur 12th shatabdi me Bharat bahut se badlav ke daur se guzra. Uttar-paschim se '
          'Ghazni aur Ghor ke hamle hone lage (Mahmud Ghazni, Muhammad Ghori). Rajput rajvansh apas '
          'me ladte rahe. Dakshin me Chola rajya phoola-phala. Is daur me naye shahar, nayi mandiyan '
          'aur naye vesh (dress) - sab aaye. Isliye ise "turning tides" ya mudne wala samay kehte '
          'hain.'),
    ('tbl', ['Kshetra', '11th-12th shatabdi me kya hua'],
     [['Rajneeti', 'Rajput rajya, Chola rajya, Turk hamle'],
      ['Vyapar', 'Bahar se aaye vyapari, nayi mandiyan'],
      ['Kala-mandir', 'Khajuraho, Konark, Jain mandir'],
      ['Sahitya', 'Rajatarangini (Kalhana), sandesh-kavya'],
      ['Samaj', 'Chaturvanya ka kadi hona, bhakti ka aarambh']]),
    ('h2', '2. Rajput rajyashah aur mahatvapurn raja'),
    ('p', 'Is daur me Rajput rajavansh - Chahamana (Prithviraj Chauhan), Solanki (Gujarat), Paramara '
          '(Malwa), Chandela (Bundelkhand) - apne-apne ilaake me raj karte the. Chahamana raja '
          'Prithviraj Chauhan ne Tarain ki pehli ladaai (1191) me Muhammad Ghori ko haraya, par doosri '
          'ladaai (1192) me haar gaye - yeh Bharat ke itihaas ka nirnayak mod tha.'),
    ('tbl', ['Raja', 'Kshetra', 'Yaad rakhne ki baat'],
     [['Prithviraj Chauhan', 'Ajmer-Dilli', 'Tarain ki ladai 1191-1192'],
      ['Raja Bhoj (Paramara)', 'Malwa', 'Sahitya aur kala ke rakshak'],
      ['Jayasimha (Solanki)', 'Gujarat', 'Mandir aur vyapar'],
      ['Vidyadhara (Chandela)', 'Bundelkhand', 'Khajuraho ke mandir'],
      ['Kulottunga Chola', 'Tamil Nadu', 'Samudri vyapar, dakshin ka vistar']]),
    ('h2', '3. Sanskriti, sahitya aur samaj'),
    ('p', 'Is daur me sanskriti ka bahut vikas hua. Kalhana ne "Rajatarangini" (Kashmir ka itihaas) '
          'likhi - ye Bharat ki pehli itihaas ki kitab maani jaati hai. Mandir-kala bhi chhi gayi - '
          'Khajuraho (Chandela), Konark (Ganga raja), Dilwara (Jain). Samaj me jaati-pratha kadi hui, '
          'par bhakti aur sufi parampara ne logon ko joda - Kabir, Nanak aur Sufi santon ka samay aage '
          'aaya.'),
    ('sol', 'Sawaal: 11th-12th shatabdi ko "turning tides" kyun kaha jaata hai? Chaar kaaran likho.',
     '(1) Bahar se Turk hamle shuru hue - rajneeti ka rukh badla. (2) Rajput rajya apas ki ladaai me '
     'kamzor pade. (3) Nayi mandiyan aur vyapari aaye - vyapar ka vistar hua. (4) Kala aur sahitya '
     'phala - Khajuraho, Konark, Rajatarangini. (5) Aakhir me likho: isliye ye daur ek badlav ka '
     'sangam tha - na purana shesh, na naya poora.'),
    ('warn', 'Galti: Muhammad Ghori aur Mahmud Ghazni ko ek hi maan lena. Mahmud Ghazni 11th shatabdi '
             'me loot ke liye aaya (17 hamle); Ghori 12th shatabdi me raj karna chahta tha - Ladai '
             'Tarain me Hua.'),
    ('note', 'Yaad rakho: "Rajatarangini" ko Kalhana ne likhi - ye Kashmir ka itihaas hai aur Bharat ki '
             'pehli vidhivat itihaas-kitab maani jaati hai. Khajuraho ke mandir Chandela raja '
             'Vidyadhara ne 11th shatabdi me banwaye.'),
    ('quiz', 'Tarain ki doosri ladai kab hui aur kaun hara?', '1192 - Prithviraj Chauhan Ghori se hare.'),
    ('quiz', 'Rajatarangini kya hai?', 'Kashmir ka itihaas, Kalhana ki likhi - pehli itihaas-kitab.'),
    ('try', 'Do rajaon ki tulna', 'Prithviraj Chauhan aur Muhammad Ghori ki koi-do gun wali table banao '
            '- kshetra, ladai, mann (intention), hasil. Neeche likho: haar-jeet ka asli kaaran kya tha.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('11th shatabdi me Kisne Bharat par hamla kiya?', 'Mahmud Ghazni ne - loot ke liye kai hamle.'),
        ('Prithviraj Chauhan kaun the?', 'Ajmer ka Chahamana (Rajput) raja - Tarain ki doosri ladai me '
         'hare.'),
        ('Khajuraho ke mandir kisne banwaye?', 'Chandela rajvansh ne.'),
        ('Rajatarangini kisne likhi?', 'Kalhana ne.'),
        ('Is daur me samaj me kya badlav aaya?', 'Jaati-pratha kadi hui; bhakti-sufi parampara ne '
         'samaj ko jodne ki koshish ki.'),
        ('"Turning tides" ka matlab batao.', 'Mudne wala samay - jab purane rajneetik, aarthik aur '
         'sanskritik dhaanche badalne lage.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Dilwara mandir kis dharm se jude hain?', 'Jain dharm se.'),
        ('Konark mandir kisne banwaya?', 'Ganga rajavansh (Chodaganga) ne.'),
        ('Turks sirf loot ke liye aaye the - kya is baat ke kuchh saakshya hain?', 'Mahmud Ghazni ke '
         'hamle - mandir tod kar dhan le jana; yeh saakshya loot ka hai.'),
        ('Ek-shabd me: 11th shatabdi ka vyapari kaun tha?', 'Arab aur Gujarati vyapari - samudri '
         'vyapar me agraganya.'),
        ('Bhakti aur sufi me kya samanta hai?', 'Dono ek hi Parmatma-pyar, bhasha me lok-bhasha aur '
         'sabko jodne wali soch.'),
        ('Ek itihaas ki kitab aur ek kahani-kavya ka naam likho.', 'Rajatarangini (itihaas), '
         'Ramacharitmanas/Prithviraj Raso (kavya parampara).'),
    ]),
]
