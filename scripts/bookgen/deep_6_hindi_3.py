#!/usr/bin/env python3
"""
deep_6_hindi_3.py - Class 6 Hindi, chapter 10-13 ka poora bhav-arth.

School-roman me likha gaya hai; chhapai ke waqt deva_books.py ise Devanagari
banata hai. Nibandh, kahani, pathan samagri aur deshbhakti kavita - sab me
saar, shabd-arth, hal kiye prashn aur abhyas.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Chapter 10: Pariksha (Kahani)
# --------------------------------------------------------------------------
DEEP[(6, 'hindi', 'ch10-pariksha')] = [
    ('h2', '1. Kahani ka parichay'),
    ('p', 'Pariksha ek aisi kahani hai jisme pariksha ka darr aur usse jeetne ki baat hai. Kahani ka patra '
          'pehle darr aur ghabrahat me rehta hai - usse lagta hai ki wo kabhi safal nahi hoga. Phir mehnat, '
          'taiyari aur sahi dost ke sahyog se wo apna darr bhula deta hai.'),
    ('p', 'Kahani sirf imtihaan ki nahi hai; ye zindagi ki har pariksha ke baare me hai - nayi class, naya '
          'kaam, nayi zimmedari. Har pariksha humein kuch sikhaati hai.'),
    ('h2', '2. Kahani ka saar'),
    ('p', 'Kahani ke shuru me patra pariksha ke dinon me theek se padhai nahi kar paata - ghabrahat ke kaaran '
          'uska man bhatakta rehta hai. Uski maa aur teacher usse kehte hain: darr ki jagah taiyari par dhyan '
          'do. Wo ek samay-table banaata hai aur roz thoda-thoda padhna shuru karta hai.'),
    ('p', 'Beech me ek mushkil aati hai - ek vishay usse samajh nahi aata. Wo sharm chhod kar dost se poochhta '
          'hai aur teacher se bhi madad maangta hai. Isse pata chalta hai ki madad maangna kamzori nahi, '
          'samajhdari hai.'),
    ('p', 'Pariksha ke din wo shaant rehta hai. Aakhir me uske achhe ank aate hain - aur usse sabse badi seekh '
          'yeh milti hai: mehnat aur imaandaari se darr khatam ho jaata hai. Paath ka sandesh: pariksha se '
          'mat daro, apni taiyari ko mazboot karo.'),
    ('tbl', ['Shabd', 'Arth'],
     [['Pariksha', 'imtihaan; jaane ki koshish'],
      ['Taiyari', 'pehle se ki hui mehnat'],
      ['Imaandaari', 'sachchai se kaam karna'],
      ['Ghabrahat', 'darr aur bechaini'],
      ['Samay-table', 'kaam ka samay-bantwara'],
      ['Sahayog', 'madad, saath dena']]),
    ('h2', '3. Paath se seekhne yogya baatein'),
    ('p', 'Darr se koi kaam nahi hota; darr ko samajh kar usse ladna chahiye. Chhoti-chhoti mehnat roz karna '
          'bade bojh se achha hai - isi liye samay-table kaam aata hai.'),
    ('p', 'Kahani me patra apni galti maanta hai - yahi uska sabse bada gun hai. Jo apni galti maan kar sudhar '
          'le, wahi aage badhta hai. Yahi seekh humein har pariksha me kaam aati hai.'),
    ('sol', 'Prashn: "Pariksha ka darr kaise kam hota hai?" jawab likho.',
     '(1) Pehla bindu likho: taiyari se - jo padha hua hota hai, usme darr kam hota hai. (2) Doosra bindu: '
     'samay-table se - kaam chhote hisson me bat jaata hai. (3) Teesra bindu: madad maangna - teacher, maa-baap '
     'aur dost se poochhne se shanka door hoti hai. (4) Aakhir me likho: darr ko chhupa kar nahi, samajh kar '
     'jeeta jaata hai.'),
    ('warn', 'Galti: prashn "pariksha ka darr" poochhne par sirf "padhai karo" likh dena. Teen alag-alag '
             'kadam likho - taiyari, samay-table aur madad. Isse uttar poora aur saaf hota hai.'),
    ('note', 'Yaad rakho: kahani ke prashn me "seekh/sandesh" alag poochha jaata hai. Wo ek line me likho '
             'aur kahani ke ek-do udaharan se saaf karo.'),
    ('quiz', 'Patra ka sabse bada gun kya hai?', 'Apni galti maan kar sudharna aur madad maangna.'),
    ('quiz', 'Pariksha ka darr kam karne ka ek tarika likho.', 'Roz thoda-thoda padhna aur samay-table banana.'),
    ('try', 'Mera samay-table', 'Apne ek hafte ka samay-table banao - padhai, khel, aaram aur neend ke liye. '
            'Roz 30 minute padhai ka samay likho aur ek hafta usko nibhao. Aakhir me likho: kya farak dikha?'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Kahani ka mukhya vishay kya hai?', 'Pariksha ka darr aur usse mehnat, taiyari aur imaandaari se '
         'jeetna.'),
        ('Patra ko kaun-kaun madad karte hain?', 'Uska teacher, maa aur dost - taiyari aur himmat dene me.'),
        ('Patra pariksha ke din kaise rehta hai?', 'Shaant - kyonki usne pehle se taiyari kar li thi.'),
        ('"Imaandaari" shabd ka arth likho.', 'Sachchai se kaam karna; dhokha na dena.'),
        ('Kahani ka sandesh ek line me likho.', 'Darr se nahi, mehnat aur sahi taiyari se pariksha jeeti '
         'jaati hai.'),
        ('Madad maangna kamzori kyun nahi hai?', 'Kyunki seekhne ke liye poochhna samajhdari hai - isse shanka '
         'door hoti hai aur kaam sahi hota hai.'),
    ]),
    ('ex', 'Aur abhyas: padhai ke tareeke', [
        ('Roz padhne ke do fayde likho.', 'Padha hua yaad rehta hai aur pariksha me darr nahi hota.'),
        ('Ek samay-table ki do line likho.', 'Jaise: shaam 5 baje - ganit; raat 8 baje - Hindi abhyas.'),
        ('"Ghabrahat" ka vilom shabd likho.', 'Shaanti, saatvikta.'),
        ('Padhai me dhyan lagane ka ek tarika batao.', 'Mobile door rakho, ek jagah baithein, chhote break '
         'lo.'),
        ('Agar koi vishay samajh na aaye to kya karna chahiye?', 'Sharm chhod kar teacher ya dost se poochho '
         'aur dobara abhyas karo.'),
        ('Pariksha ke baad galtiyon ka kya karna chahiye?', 'Galtiyon ko likh kar sudharna chahiye, taaki '
         'dobaara wahi galti na ho.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 11: Ped ki Baat (Nibandh)
# --------------------------------------------------------------------------
DEEP[(6, 'hindi', 'ch11-ped-ki-baat')] = [
    ('h2', '1. Nibandh ka parichay'),
    ('p', 'Ye nibandh ped ki zubani likha gaya hai - matlab ped khud apni baat kehta hai. Ped batata hai ki '
          'wo kitna kaam aata hai: phal, chhaya, lakdi, oxygen aur thandak. Isi kala ko manavikaran kehte '
          'hain - nirjiv cheez ko bolne wala bana dena.'),
    ('p', 'Ped ka sandesh saaf hai: jab hum uska faayda lete hain, to uski dekhbhaal bhi karni chahiye. Ped '
          'katne se paryavaran par bura asar padta hai - garmi badhti hai, barish kam hoti hai aur hawa '
          'dushit hoti hai.'),
    ('h2', '2. Paath ka saar'),
    ('p', 'Ped kehta hai: main sabko deta hoon - thake hue pathik ko chhaya, bhookhe ko phal, chidiyon ko ghar '
          'aur sabko saans lene ke liye oxygen. Badle me mujhe sirf paani aur pyaar chahiye.'),
    ('p', 'Phir ped dukh bhare shabdon me kehta hai ki log mujhe kaat dete hain. Meri kami se mitti kate, '
          'baadh aati hai aur garmi badhti hai. Ped yaad dilata hai ki wo bina kuch maange rehta hai, phir '
          'bhi uski raksha nahi hoti.'),
    ('p', 'Aakhir me ped prerna deta hai: ek ped lagao, use bada karo - wo tumhare bachchon ko bhi chhaya dega. '
          'Paath ka sandesh: ped lagao, paani do, aur jungle ko bachao - yahi dharti bachane ka sabse aasan '
          'tarika hai.'),
    ('tbl', ['Shabd', 'Arth'],
     [['Ped', 'vriksh, per'],
      ['Chhaya', 'saayaa, thandak'],
      ['Paryavaran', 'hamare aas-paas ki prakriti'],
      ['Oxygen', 'saans lene ke liye zaroori vayu'],
      ['Dushit', 'ganda, kharab hua'],
      ['Van', 'jangal, bade pedon ka samuh']]),
    ('h2', '3. Manushikaran aur bhasha'),
    ('p', 'Is nibandh ki sabse badi kala manavikaran hai. Ped bolta hai, hastaa hai, dukh batata hai - '
          'isliye paath padhte waqt ped ko ek dost jaisa mehsoos hota hai. Isse bhav aur asar badh jaata hai.'),
    ('p', 'Bhasha saral aur bhaavnapoorn hai. "Main sabko deta hoon, mujhe kuch nahi chahiye" jaisi panktiyan '
          'padh kar man par gehra asar hota hai - yahi lekhak ki kala hai.'),
    ('sol', 'Prashn: Ped humein kya-kya deta hai? Apne shabdon me 5 bindu likho.',
     '(1) Phal aur phool - khaane aur sajane ke liye. (2) Chhaya - garmi se bachaata hai. (3) Oxygen - saans '
     'lene ke liye. (4) Lakdi - farsh, kursi aur ghar ke liye. (5) Baarish ka sahaara - badal banne me madad '
     'karta hai. Aakhir me likho: ped denewala hai, isliye uski raksha humara kartavya hai.'),
    ('warn', 'Galti: nibandh ka jawab likhte samay sirf pet-bhar ki baatein likh dena. Har bindu ke saath ek '
             'chhota kaaran ya udaharan likho - isse uttar gehra lagta hai aur achhe ank milte hain.'),
    ('note', 'Yaad rakho: "manavikaran" me nirjiv cheez bolti hai ya manushya jaisa kaam karti hai - jaise ped '
             'khud apni kahani suna raha hai.'),
    ('quiz', 'Ped kaise paani banata aata hai?', 'Ped jar ke zariye paani kheenchta hai aur patton se hawa me '
            'chhodta hai - isse baarish ka chakra bandha rehta hai.'),
    ('quiz', 'Ped katne se do bura asar likho.', 'Garmi badhti hai; barish aur oxygen ki kami hoti hai.'),
    ('try', 'Ek ped ka dost', 'Apne school ya ghar ke paas ek ped chuno. Uska naam rakho, mahine me ek baar '
            'uski oonchai naap lo, paani do aur uske neeche saafai karo. Akshar me likho - usse tumhe kya '
            'mila.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Nibandh kis zubani likha gaya hai?', 'Ped ki zubani - manavikaran ke roop me.'),
        ('Ped ka sabse bada tyag kya hai?', 'Bina kuch maange sabko dena - phal, chhaya, oxygen aur lakdi.'),
        ('Ped katne se paryavaran par kya asar padta hai?', 'Mitti kate, barish kam ho, garmi badhe aur hawa '
         'dushit ho.'),
        ('Paath ka sandesh ek line me likho.', 'Ped lagao aur unki raksha karo - yahi dharti bachane ka '
         'tarika hai.'),
        ('"Dushit" shabd ka arth kya hai?', 'Ganda ya kharab; jaise dushit hawa.'),
        ('Manushikaran ka ek udaharan paath se do.', '"Main thake pathik ko chhaya deta hoon" - ped bol raha '
         'hai.'),
    ]),
    ('ex', 'Aur abhyas: paryavaran ki raksha', [
        ('Ped lagane ka sahi samay kaun sa hai?', 'Barish ke mausam ke shuru me - jaisa saawan ka mahina.'),
        ('Paryavaran bachane ke do kaam likho.', 'Ped lagao aur paani bachao; kooda-daan ka upyog karo.'),
        ('"Van" shabd ka arth likho.', 'Jangal; bade pedon ka samuh.'),
        ('Kooda jalane se kya nuksaan hota hai?', 'Hawa dushit hoti hai aur saans ki bimariyan badhti hain.'),
        ('Ped se hamein thandak kyun milti hai?', 'Patte sooraj ki kirnon ko rokte hain aur paani chhodte '
         'hain - isse mausam thanda hota hai.'),
        ('Ek ped ka jeevan-chakra 3 bindu me likho.', 'Beej - ankur - paudha - ped; phir phool-phal se naye '
         'beej.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 12: Pathan Samagri - Pushp ki Abhilasha aur Ek Daud Aisi Bhi
# --------------------------------------------------------------------------
DEEP[(6, 'hindi', 'ch12-pathan-samagri-1')] = [
    ('h2', '1. Do rachnayein, do sandesh'),
    ('p', 'Is paath me do rachnayein hain. "Pushp ki Abhilasha" kavi Makhanlal Chaturvedi ki kavita hai, '
          'jisme phool ki ichchha batayi gayi hai. "Ek Daud Aisi Bhi" me aisi daud ki baat hai jisme sab '
          'saath chalte hain - koi peechhe nahi chhootta.'),
    ('p', 'Dono rachnayein alag hain, par sandesh ek hi hai: apne aap se badhkar doosron aur desh ke liye '
          'socho. Pushp maalaa ban kar sundar dikhne ke bajay veer ke maathe par chadhna chahta hai.'),
    ('h2', '2. Pushp ki Abhilasha - saar'),
    ('p', 'Phool kehta hai: mujhe vaise sundar ban kar dikhne ki ichchha nahi hai. Main chaahta hoon ki mujhe '
          'kisi veer ke maathe par sajaaya jaaye - jo desh ke liye ladhe. Ye ichchha tyag aur balidan ki hai, '
          'sirf shobha ki nahi.'),
    ('p', 'Kavita me phool ki yahi abhilasha veerta aur deshbhakti ka pratik hai. "Mujhe tod kar maalaa me na '
          'pirona" - isse pata chalta hai ki phool ke liye izzat aur balidan sundarta se badhkar hai.'),
    ('h2', '3. Ek Daud Aisi Bhi - saar'),
    ('p', 'Is rachna me aisi daud (race) ki baat hai jisme kaun pehle pahunche ye nahi dekha jaata. Sab log '
          'mil kar daudte hain, ek-doosre ka haath pakadte hain aur jo peeche reh jaaye uski madad karte '
          'hain. Is daud me jeet sabki hoti hai.'),
    ('p', 'Iska sandesh hai: asli jeet doosron ko saath le kar chalne me hai. Aaj ke samaj ko aisi hi daud '
          'ki zaroorat hai - jisme koi bhookha na soye aur koi bachcha school se bina padhe na chhoote.'),
    ('tbl', ['Shabd', 'Arth'],
     [['Abhilasha', 'tez ichchha, aasha'],
      ['Pushp', 'phool'],
      ['Daud', 'tez chalna; race'],
      ['Balidan', 'desh ya doosron ke liye jaan dena'],
      ['Maala', 'phoolon ki mala, haar'],
      ['Saath', 'sang, ek doosre ke saath']]),
    ('h2', '4. Ras, alankar aur sandesh'),
    ('p', 'Kavita me veer ras ka bhav hai - phool veer ban kar desh ke liye jaana chahta hai. Isi ke saath '
          'karuna aur prem ka bhav bhi hai, kyonki daud me sabki madad ki baat hoti hai.'),
    ('p', 'Anupras aur roopak jaise alankar dono rachnaon me hain. "Pushp ki Abhilasha" kavita hai, isliye '
          'isme chhand aur gaane jaisi lilti hai; aur "Ek Daud Aisi Bhi" me laukik daud ka jeeva chitr hai.'),
    ('sol', 'Prashn: Pushp ki abhilasha kya hai aur wo kya kehna chahta hai?',
     '(1) Pehle ichchha likho: phool veer ke maathe par sajaana chahta hai, maalaa ban kar nahi. (2) Phir bhav '
     'likho: uske liye balidan aur izzat sundarta se badhkar hai. (3) Phir sandesh likho: desh aur samaj ke '
     'liye socho, sirf apne liye nahi. (4) Aakhir me do line likho ki yeh kavita prerna deti hai.'),
    ('warn', 'Galti: dono rachnaon ka saar ek hi jawab me mila dena. Har rachna ka saar alag likho - pehle '
             '"Pushp ki Abhilasha", phir "Ek Daud Aisi Bhi" aur aakhir me common sandesh.'),
    ('note', 'Yaad rakho: "Pushp ki Abhilasha" ke kavi Makhanlal Chaturvedi hain, jinke jeevan me desh prem '
             'aur sahitya dono ek saath the.'),
    ('quiz', '"Pushp ki Abhilasha" ke kavi kaun hain?', 'Makhanlal Chaturvedi.'),
    ('quiz', 'Pushp maalaa ban kar kyun nahi jaana chahta?', 'Kyunki wo veer ke maathe par sajaana chahta hai '
            '- balidan aur samman ke liye.'),
    ('try', 'Aisi daud ka tarika', 'Apni class ke liye ek "daud" ka tarika banao jisme koi na haare - jaise '
            'sab mil kar daudna, aur jo peeche aaye uska haath pakad kar saath laana. Niyam likho aur ek din '
            'khelo. Aakhir me likho - kisne kya seekha.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('"Pushp ki Abhilasha" ka mool bhav kya hai?', 'Sundarta se badhkar balidan aur desh seva - phool veer '
         'ke maathe par sajaana chahta hai.'),
        ('Phool kis se kehta hai ki mujhe maalaa me na pirona?', 'Maali aur sajane walon se - jo phoolon ki sajavat '
         'karte hain.'),
        ('"Ek Daud Aisi Bhi" me daud kaisi hai?', 'Aisi daud jisme sab saath chalte hain aur koi peeche nahi '
         'chhootta.'),
        ('Is daud me asli jeet kiski hoti hai?', 'Sabki - kyonki koi akela nahi jeetta, sab milkar aage '
         'badhte hain.'),
        ('"Abhilasha" shabd ka arth likho.', 'Tez ichchha, aasha.'),
        ('Dono rachnaon ka common sandesh likho.', 'Apne se badhkar doosron aur desh ke liye socho.'),
    ]),
    ('ex', 'Aur abhyas: sandesh aur bhasha', [
        ('Ek aisi daud ka naam likho jo sabki madad kare.', 'Sahyog daud, ya "fun run" jisme goal saath '
         'pahunchna ho.'),
        ('"Balidan" shabd ka arth likho.', 'Doosron ya desh ke liye jaan dena; bada tyag.'),
        ('Kavita aur nibandh me ek farak likho.', 'Kavita panktiyon aur chhand me hoti hai; nibandh saaf '
         'paragraphs me.'),
        ('Phool ka sandesh apne shabdon me likho.', 'Sundar dikhne se badhkar acha hai kisi bade kaam ke liye '
         'jaana.'),
        ('Aaj ke samaj ko aisi daud ki zaroorat kyun hai?', 'Kyunki kai log peeche reh jaate hain - sabko '
         'saath le kar chalna chahiye.'),
        ('Aap desh ke liye kya kar sakte ho? Do bindu likho.', 'Padhai karo aur imaandaari se rehna; ped '
         'lagao, safai rakho.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 13: Aao Bachcho Tumhe Dikhayen Jhaanki Hindustan Ki
# --------------------------------------------------------------------------
DEEP[(6, 'hindi', 'ch13-aao-bachcho')] = [
    ('h2', '1. Kavita ka parichay'),
    ('p', 'Ye ek deshbhakti kavita hai jisme bachchon ko Bharat ki jhaanki dikhayi jaati hai. Kavi kehta '
          'hai - aao bachcho, main tumhe Hindustan ki sundarta dikhaaun. Himalaya se Kanyakumari tak, Ganga '
          'se Taj Mahal tak, har roop humare desh ka gaurav hai.'),
    ('p', 'Kavita ka mool bhav ekta hai: yahan alag-alag bhasha, dharm aur tyohaar hain, par sab log ek hi '
          'desh ke hain. Bahut si rangon wali, phir bhi ek - yahi Bharat ki khaas pehchaan hai.'),
    ('h2', '2. Kavita ka saar'),
    ('p', 'Kavi pehle Himalaya dikhata hai - jo desh ke shish par mukut jaisa hai. Phir Ganga aur doosri '
          'nadiyon ka varnan aata hai - jo kheton ko paani deti hain. Uske baad Taj Mahal, mandir-masjid, '
          'gurudwara aur girja - sab ek doosre ke bagal me khade dikhte hain.'),
    ('p', 'Kavi batata hai ki Bharat me har mausam alag hai - barish, garmi, sardi - aur har rajya ki khana-'
          'peena aur kapde alag hain. Phir bhi sab ek hi desh ke bachche hain. Yahi vividhata mein ekta '
          'Bharat ki sabse badi khaasiyat hai.'),
    ('p', 'Aakhir me kavi bachchon se kehta hai: is desh ki raksha aur tarakki tumhare haath me hai. Padhai '
          'karo, mehnat karo aur sab deshwasiyon ko apna maano. Sandesh: desh prem ka matlab sirf jhanda '
          'lehena nahi - apna kaam imaandaari se karna aur doosron ki madad karna bhi desh seva hai.'),
    ('tbl', ['Shabd', 'Arth'],
     [['Jhaanki', 'ek chhoti jhalak, dikhaava'],
      ['Vividhata', 'tarah-tarah ke rang aur roop'],
      ['Ekta', 'milkari, sab ek saath'],
      ['Sanskriti', 'reet-rivaaj, kala aur bhasha'],
      ['Gaurav', 'izzat, garv'],
      ['Himalaya', 'hima + aalay - barf ka ghar; sabse ooncha pahad']]),
    ('h2', '3. Ras, alankar aur chhand'),
    ('p', 'Kavita me desh prem ka bhav hai, isliye isme veer ras aur shringar ras dono milte hain - desh ki '
          'sundarta ka varnan shringar hai, aur desh ki raksha ka josh veer ras.'),
    ('p', 'Alankar me anupras aur roopak hain - Himalaya ko "mukut" kahna roopak hai. Chhand mukt aur '
          'gaane yogya hai, isliye bachche ise aasani se yaad kar lete hain. "Aao bachcho" ka pukar dene '
          'se kavita seedhe dil tak pahunchti hai.'),
    ('sol', 'Prashn: "Vividhata mein ekta" ka kya matlab hai? Udaharan ke saath likho.',
     '(1) Pehle arth likho: alag-alag bhasha, dharm, khaan-paan aur tyohaar hone par bhi sab ek hi desh ke '
     'log hain. (2) Udaharan 1: Kerala aur Punjab ki bhasha alag hai, par dono Bharat ke hain. (3) Udaharan 2: '
     'Diwali, Eid, Christmas aur Baisakhi sab mil kar manaye jaate hain. (4) Aakhir me likho: yahi vividhata '
     'hamari sabse badi shakti hai, kamzori nahi.'),
    ('warn', 'Galti: desh prem ke prashn ka jawab sirf bade-bade shabdon me likh dena. Do-teen thos '
             'udaharan likho - nadi, pahad, tyohaar ya ekta ki ghatna. Udaharan se uttar jaanadaar lagta hai.'),
    ('note', 'Yaad rakho: "Bharat ki khoj" karte samay ekta ke aise udaharan dhoondho - alag bhasha aur '
             'tyohaar, par ek hi tiranga, ek hi samvidhaan, ek hi desh.'),
    ('quiz', 'Kavita me Himalaya ko kya kaha gaya hai?', 'Desh ke shish par mukut - sabse ooncha pahad.'),
    ('quiz', 'Bharat me ekta ka ek udaharan likho.', 'Alag-alag tyohaar aur bhasha hone par bhi sab ek desh '
            'ke log hain.'),
    ('try', 'Mera Bharat - ek poster', 'Ek chart par Bharat ke 4 drishy banao ya chipkao - pahad, nadi, '
            'smarak aur tyohaar. Neeche 2 line likho ki tum apne desh ke liye kya karna chahte ho. Class me '
            'sab mil kar ek badi "Bharat ki jhaanki" deewar banao.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Kavi bachchon ko kya dikhana chahta hai?', 'Hindustan ki jhaanki - pahad, nadi, smarak, tyohaar aur '
         'log.'),
        ('Kavita ka mool bhav kya hai?', 'Desh prem aur vividhata mein ekta.'),
        ('Bharat ki do khaas baatein likho.', 'Bahut si bhasha aur tyohaar; Himalaya se samudra tak phaila '
         'desh.'),
        ('"Vividhata" shabd ka arth kya hai?', 'Tarah-tarah ke rang, roop aur bhashayein.'),
        ('Desh prem ke do aasan tarike likho.', 'Imaandaari se padhai karna; safai rakhna aur logon ki '
         'madad karna.'),
        ('"Gaurav" shabd ka arth likho.', 'Garv, izzat - kisi achhi baat par maan karna.'),
    ]),
    ('ex', 'Aur abhyas: desh aur hum', [
        ('Ekta ka ek acche udaharan likho.', 'Chahe bhasha koi bhi ho, tiranga sabka ek hi hai.'),
        ('Bharat ke do smarak likho.', 'Taj Mahal, India Gate, Qutub Minar - koi bhi do.'),
        ('"Sanskriti" shabd ka arth likho.', 'Reet-rivaaj, kala, bhasha aur tyohaar.'),
        ('Bharat ke do pahad aur do nadiyan likho.', 'Pahad: Himalaya, Aravalli; Nadi: Ganga, Yamuna.'),
        ('Ek tyohaar likho jo kheti se juda ho.', 'Baisakhi, Pongal, Bihu, Onam - koi bhi.'),
        ('Apne desh ke liye paanch panktiyan likho.', 'Uski sundarta, uske log, uski ekta aur tumhara '
         'kartavya samet 5 panktiyan.'),
    ]),
]
