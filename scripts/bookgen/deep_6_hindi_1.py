#!/usr/bin/env python3
"""
deep_6_hindi_1.py - Class 6 Hindi, chapter 1-5 ka poora bhav-arth.

Yahan sab kuch school-roman me likha hai (jaise baaki Hindi kitaabein); chhapai
ke waqt deva_books.py ise saaf-saaf Devanagari me badal deta hai. Har chapter
me parichay, saar, shabd-arth, kavya saundarya, hal kiye prashn aur abhyas.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Chapter 1: Matribhumi
# --------------------------------------------------------------------------
DEEP[(6, 'hindi', 'ch01-matribhumi')] = [
    ('h2', '1. Kavita ka parichay'),
    ('p', 'Matribhumi ek deshbhakti kavita hai. Isme kavi apni janmabhoomi - maa ki bhoomi - ke liye apna '
          'prem prakat karta hai. Kavita ka mool bhav yeh hai ki desh swarg se bhi badhkar hai, kyonki yahan '
          'humara janm hua, yahan hum bade hue, aur yahan ki mitti humein apne bachche ki tarah rakhti hai.'),
    ('p', 'Kavita me kavi pahad, nadi, khet, hawa aur logon ka varnan karta hai. Bhasha saral hai, par har '
          'pankti me bhav ki gahrai hai. "Matribhumi" shabd do shabdon se bana hai - matri (maa) aur bhumi '
          '(dharti) - matlab maa ke samaan pyari bhoomi.'),
    ('h2', '2. Kavita ka saar, pankti-dar-pankti'),
    ('p', 'Pehli panktiyon me kavi desh ki sundarta ka varnan karta hai - mitti ki sugandh, nadiyon ka jal, '
          'pahadon ki oonchai. Iske baad wo kehta hai ki bhale hi koi swarg me rehna chahe, use apni '
          'matribhumi hi pikari lagti hai.'),
    ('p', 'Aage kavi tyag aur balidan ki baat karta hai. Desh ke liye kuch kar guzarne ka josh uski kavita me '
          'saaf dikhta hai. Aakhir me sandesh yeh hai: desh ki raksha aur seva hi sabse bada dharm hai. Isi bhav '
          'ko veer ras kehte hain - jahan josh, utsah aur saahas ki baat ho.'),
    ('p', 'Kavita padhne par yeh bhi dikhta hai ki kavi ke liye desh sirf ek zameen ka tukda nahi hai. Desh '
          'me jo log rehte hain, unki bhasha, unke tyohar aur unka pyaar - ye sab milkar matribhumi banti hai. '
          'Isliye desh prem ka matlab hai sab deshwasiyon se prem.'),
    ('tbl', ['Shabd', 'Arth'],
     [['Matribhumi', 'maa ke samaan pyari bhoomi; janmabhoomi'],
      ['Balidan', 'kisi achhe kaam ke liye jaan dena; tyag'],
      ['Shraddha', 'bharosa, aastha'],
      ['Tyag', 'apne sukh ko chhod kar doosron ke liye karna'],
      ['Varnan', 'kisi cheez ka shabdon me chitr khinchna'],
      ['Sugandh', 'khushbu']]),
    ('h2', '3. Kavya saundarya: ras aur alankar'),
    ('p', 'Is kavita ka pradhan ras veer ras hai, kyonki isme desh prem, saahas aur balidan ki baat hai. '
          'Bhakti aur prem ka bhav hone par kabhi-kabhi vatsalya ras ki jhalak bhi milti hai - jaise kavi apni '
          'bhoomi ko maa kehkar pukarta hai.'),
    ('p', 'Alankar me "matribhumi" khud ek roopak hai - desh ko maa maan lena. Anupras bhi milega, jaise ek '
          'hi akshar ki aawaz baar-baar aana. Chhand mukt hai, isliye kavita geet ki tarah padhi ja sakti hai.'),
    ('sol', 'Prashn: Kavita "Matribhumi" ka saar apne shabdon me likho.',
     '(1) Sabse pehle ek mukhya vaakya likho: kavi apni janmabhoomi se prem karta hai. (2) Phir do-teen bindu '
     'likho - desh ki sundarta ka varnan, swarg se badhkar desh ka bhav, tyag-balidan ka sandesh. (3) Aakhir me '
     'likho ki desh ki seva hi sabse bada dharm hai. (4) Yahi kram pariksha me bhi poore ank dilaata hai.'),
    ('warn', 'Yahan galti hoti hai: kavita ka saar likhte samay sirf kahani suna dena. Saar me bhav bhi likhna '
             'chahiye - kavi kya kehna chahta hai aur uska sandesh kya hai. Aur shabd-arth ko saar me mat '
             'milaa dena.'),
    ('note', 'Yaad rakho: deshbhakti kavitaon me veer ras, josh aur tyag ke shabd dhoondho. Pariksha me poochha '
             'jaaye "ras kaun sa hai?" to kaaran ke saath likho - veer ras, kyonki isme josh aur balidan ki '
             'baat hai.'),
    ('quiz', '"Matribhumi" shabd ka matlab kya hai?', 'Maa ke samaan pyari bhoomi - janmabhoomi.'),
    ('quiz', 'Is kavita ka pradhan ras kaun sa hai?', 'Veer ras - kyonki isme desh prem aur balidan ka josh hai.'),
    ('try', 'Apni matribhumi', 'Apne gaon ya shahar ki 4 achhi baatein likho - jaise nadi, bagicha, mela, '
            'school. Phir do panktiyan apne desh ke liye likho. Isse tumhari apni chhoti kavita ban jaayegi.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Kavi apne desh ko kya kehta hai?', 'Maa ke samaan pyari matribhumi - swarg se bhi badhkar.'),
        ('Kavi ke liye desh swarg se badhkar kyun hai?', 'Kyunki yahi hamari janmabhoomi hai - yahan janm, '
         'yahan bachpan, yahan ke log aur mitti se prem hai.'),
        ('"Balidan" shabd ka arth likho.', 'Kisi achhe kaam ya desh ke liye jaan dena; tyag.'),
        ('Kavita ka sandesh ek line me likho.', 'Desh ki seva aur raksha hi sabse bada dharm hai.'),
        ('Kavita me kaun-kaun se drishy dikhaye gaye hain?', 'Mitti, nadi, pahad, khet, hawa aur desh ke log.'),
        ('Anupras alankar kya hota hai? Ek udaharan do.', 'Ek hi akshar ki aawaz baar-baar aana; jaise "mitti '
         'ki mahak, mandir ki mala".'),
    ]),
    ('ex', 'Aur abhyas: bhasha aur bhav', [
        ('Deshbhakti ka matlab ek line me likho.', 'Apne desh se pyaar karna aur uski bhalaai ke liye kaam '
         'karna.'),
        ('"Veer ras" ki pehchaan likho.', 'Josh, saahas, yuddh aur balidan ki baat - jaise is kavita me.'),
        ('Vatsalya ras kab aata hai?', 'Jab maa-bachche ya bade-chhote ke sneha ki baat ho - jaise desh ko '
         'maa kehkar pukarna.'),
        ('Kavita aur kahani me ek farak likho.', 'Kavita panktiyon aur chhand me hoti hai; kahani ghatnaon ke '
         'kram me chalti hai.'),
        ('Apni pasandida deshbhakti kavita ka naam likho.', 'Vande Mataram, Sare Jahan Se Achha, ya koi bhi '
         'deshbhakti geet.'),
        ('"Shraddha" shabd ka arth kya hai?', 'Bharosa, aastha - kisi par vishwas karna.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 2: Gol (Sansmaran)
# --------------------------------------------------------------------------
DEEP[(6, 'hindi', 'ch02-gol')] = [
    ('h2', '1. Sansmaran kya hota hai?'),
    ('p', 'Sansmaran ka matlab hai apni yaadon ka likha hua chitr. Is paath me lekhak apne bachpan ka "gol" '
          'khel yaad karte hain - wo khel jisme zameen par gol (ghera) banakar khela jaata tha. Bachpan ki '
          'yaadein hamesha meethe hoti hain, isliye sansmaran padhne me aisa lagta hai jaise koi apni kahani '
          'sunaa raha ho.'),
    ('p', 'Sansmaran me lekhak "main" ki bhasha me likhta hai. Isliye paath padhte waqt hum khud us bachpan me '
          'pahunch jaate hain - gaon ki galiyan, dost, dhoop, mitti aur khel ke shor, sab saamne aa jaata '
          'hai.'),
    ('h2', '2. Paath ka saar'),
    ('p', 'Lekhak batate hain ki unke bachpan me khel-kood hi jeevan thi. Gol khel me niyam bahut simple the: '
          'ek gol (ghera) banao, sab bachche usi ke aas-paas daudein, aur jo gol ke andar aa jaaye wo out. '
          'Na koi bada maidan chahiye tha, na mehnga saamaan - sirf dost aur khushiyan.'),
    ('p', 'Gaon ke khelon me ek baat khaas thi: bade-chhote sab saath khelte the. Koi umar ka bhed nahi tha. '
          'Shahar ke bachche aaj video game aur mobile me uljhe hain, par tab ke bachche bahar khelte the - '
          'isse shareer mazboot hota tha aur dost bhi zyada bante the.'),
    ('p', 'Aakhir me lekhak yeh kehte hain ki aaj ke bachche bahar khelna chhod rahe hain, isliye unhe wo aanand '
          'nahi milta jo mitti me khelne se milta hai. Paath ka sandesh yeh hai: khel sirf khel nahi, wo '
          'seekhne, hasne aur saath rehne ka ek tarika hai.'),
    ('tbl', ['Shabd', 'Arth'],
     [['Sansmaran', 'purani yaadein - unhe likh kar batana'],
      ['Gol', 'ghera; zameen par banaya hua vritt'],
      ['Niyam', 'khel ya kaam ke kaayde'],
      ['Anand', 'khushi, aaram'],
      ['Sahayog', 'milkar kaam karna'],
      ['Parishram', 'mehnat']]),
    ('h2', '3. Bhasha aur shaili'),
    ('p', 'Paath ki bhasha saral aur ghar-jaisi hai. Isme aise shabd aate hain jo hum roz bolte hain - jaise '
          '"gol", "daud", "shor", "mitti". Sanskrit ke shabd bhi milte hain - sansmaran, anand, sahayog - jo '
          'likhit bhasha ko saaf aur sudh banaate hain.'),
    ('p', 'Lekhak chhoti-chhoti ghatnaon ka chitr khinchte hain. Isi kala ko "chitran" kehte hain. Padhte '
          'waqt tum bhi socho: agar tum apna bachpan likho, to kaunsi ek baat saamne rahegi? Wahi tumhara '
          'sansmaran hoga.'),
    ('sol', 'Prashn: Gol khel ke niyam likho. Hal kaise likhein?',
     '(1) Pehle khel ka naam aur tarika likho: zameen par gol banaya jaata tha. (2) Phir niyam likho - khelne '
     'wale gol ke andar nahi aa sakte, out hone par baari doosre ki. (3) Aakhir me likho ki khelne ke liye '
     'kisi mehnge saamaan ki zaroorat nahi thi. (4) Rakho jawab chhota par poora - yahi achha uttar hota hai.'),
    ('warn', 'Galti: sansmaran aur kahani ko ek maan lena. Sansmaran me lekhak apni asli yaad likhta hai '
             '("main"), aur kahani me kalpit ghatnayein hoti hain ("kisi gaon me ek raja tha"). Pariksha me '
             '"sansmaran kisne likha" poochha jaaye to paath ka naam likhna, apna naam nahi.'),
    ('note', 'Yaad rakho: purani yaadein, bachpan, gaon, khel - ye sansmaran ke pakke chinh hain. In shabdon '
             'se paath ki vidha turant pahchani jaati hai.'),
    ('quiz', 'Sansmaran kya hota hai?', 'Apni yaadon ka likha hua chitr - purani ghatnaon ka varnan.'),
    ('quiz', 'Gol khel me kya banana padta tha?', 'Zameen par ek gol (ghera), jisme khelne walon ko nahi '
            'aana tha.'),
    ('try', 'Apna ghera khel', 'Maidan me ya chhat par ek gol banao aur 5 dost ke saath khelo - jo gol ke '
            'andar aaye wo out. Khelne ke baad likho: kaunse niyam sabse mazedaar lage aur kyun.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Paath "Gol" ka vishay kya hai?', 'Lekhak ke bachpan ka gol khel, gaon ke khel aur khel ki khushi.'),
        ('Gaon aur shahar ke khelon me kya farak bataya gaya hai?', 'Gaon me bachche bahar milkar khelte the; '
         'shahar me aaj video game aur mobile zyada ho gaye hain.'),
        ('Gaon ke khelon ki ek khaas baat likho.', 'Bade aur chhote sab saath khelte the - umar ka bhed nahi '
         'tha.'),
        ('Sansmaran ki bhasha kaisi hai?', 'Saral, ghar-jaisi aur bhavnayein bharpoor.'),
        ('Khel se kya-kya seekh milti hai?', 'Milkar rehna, niyam maanna, shareer ka vikas aur dost banna.'),
        ('"Parishram" shabd ka arth kya hai?', 'Mehnat - kasht uthakar kaam karna.'),
    ]),
    ('ex', 'Aur abhyas: yaadein aur bhasha', [
        ('"Main" ki bhasha me likhi vidha ka naam batao.', 'Sansmaran ya aatmkatha.'),
        ('Sansmaran aur aatmkatha me ek samaan baat likho.', 'Dono apni yaadon aur apne jeevan ki baat karte '
         'hain.'),
        ('Lekhak bachpan ke khelon ko kyun yaad karte hain?', 'Kyunki wo samay khushi, dost aur azaadi ka '
         'samay tha.'),
        ('Ek vaakya likho jisme "anand" shabd aaye.', 'Gaon me mela dekh kar bachchon ko bahut anand aaya.'),
        ('Aaj ke bachche bahar khelne kyun kam jaate hain?', 'Mobile, video game aur padhai ke bojh ke '
         'kaaran; aur khelne ki jagah bhi kam ho gayi hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 3: Pehli Boond
# --------------------------------------------------------------------------
DEEP[(6, 'hindi', 'ch03-pehli-boond')] = [
    ('h2', '1. Kavita ka parichay'),
    ('p', 'Pehli Boond ek prakriti-prashansa kavita hai. Isme barish ki pehli boond ka sundar varnan hai. '
          'Sookhi dharti par jab pehli boond girti hai to aisa lagta hai jaise maa apne bachche ko chhu rahi '
          'ho. Kavita me boond, dharti, kisan, khet, mendhak aur mor - sab jeevan se bhar jaate hain.'),
    ('p', 'Kavi ke liye boond sirf paani nahi hai; wo jeevan, aasha aur daya ki pratik hai. Isi liye kavita '
          'padh kar aankhon ke saamne barish ka pura drishy khinchna lagta hai.'),
    ('h2', '2. Bhav-arth, pankti-dar-pankti'),
    ('p', 'Shuruaat me sookhi hui dharti ki haalat batayi gayi hai - mitti phate, patte murjhave, kisan aakash '
          'ki taraf dekhta hua. Tab pehli boond girti hai. Boond ke girete hi mitti se sugandh uthti hai, '
          'dhool baithti hai aur mausam thanda ho jaata hai.'),
    ('p', 'Aage kavi batata hai ki kis tarah paudhe raahon me ho jaate hain, mendhak talaabon me khelte hain, '
          'mor nachta hai aur kisan ke chehre par muskaan aati hai. Boond sirf khet ko nahi, poore paryavaran '
          'ko jeevan deti hai.'),
    ('p', 'Aakhir me kavi yeh sandesh deta hai ki paani jeevan hai - isliye use bachaana humara kartavya hai. '
          'Agar hum paani bachaayenge, to dharti hari-bhari rahegi aur kisan khush honge. Yeh sanket paryavaran '
          'sanrakshan ka hai.'),
    ('tbl', ['Shabd', 'Arth'],
     [['Boond', 'paani ki chhoti boond'],
      ['Sookhi', 'paani ke bina, jhulsi hui'],
      ['Dharti', 'zameen, prithvi'],
      ['Dhool', 'mitti ka bareek kan'],
      ['Pakshi', 'chidiyan aur doosre pankh wale jeev'],
      ['Fasal', 'khet me ugayi hui anaj']]),
    ('h2', '3. Ras, alankar aur chhand'),
    ('p', 'Is kavita me shringar ras hai - kyonki isme prakriti ki sundarta ka varnan hai - aur karuna ras ki '
          'jhalak bhi hai, jab sookhi dharti ka dukh dikhaya jaata hai. Khushi ke samay vatsalya ka bhav bhi '
          'aata hai; jaise boond dharti ko bachche ki tarah sehlati hai.'),
    ('p', 'Alankar me anupras hota hai - "boond, barish, bhumi" jaise shabdon ki aawaz milti hai. Persony '
          '(manavikaran) bhi hai - dharti ko pyaasi maa jaisa dikhana. Boond ko "pehli" kehna uski khaas '
          'aham dikhata hai.'),
    ('sol', 'Prashn: Pehli boond kaise kehlati hai? Kisan ki pratik kya hai?',
     '(1) Barish ke mausam me sabse pehle girne wali boond ko pehli boond kehte hain. (2) Bhav-arth likho: '
     'wo nayi aasha aur jeevan laati hai. (3) Kisan ke liye boond khushi aur fasal ki aasha hai - isliye kisan '
     'pratik hai aasha aur parishram ka. (4) Pariksha me pratik aur kaaran dono likhna.'),
    ('warn', 'Galti: kavita ka saar likhte samay sirf "barish aayi" likh dena. Poore bhav likho - pehle '
             'sookh, phir boond, phir khushi, phir sandesh. Dono ke beech ka farak hi asli saar hai.'),
    ('note', 'Yaad rakho: prakriti ki kavitaon me aksar shringar ras, anupras aur manavikaran milte hain. '
             '"Boond ne kaha", "dharti pyaasi" jaisi panktiyan manavikaran ka udaharan hain.'),
    ('quiz', 'Pehli boond kis mausam me girti hai?', 'Barish ke mausam ke shuru me - garmi ke baad jab pehli '
            'barish hoti hai.'),
    ('quiz', 'Boond se kis-kis ko khushi hoti hai?', 'Kisan, paudhe, pakshi, mendhak, mor aur saare jeev.'),
    ('try', 'Barish ka pani bachao', 'Ek kagaz ka paimana (glass) chhat par rakho aur ek baar barish hone par '
            'kaafi jaal lene ke baad paani naap lo. Ghar me paani bachane ke 3 tarike likho - jaise tap band '
            'karna, bucket ka upyog, waste ki paani se paudhon ko sinchna.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Kavita "Pehli Boond" me kya bataya gaya hai?', 'Barish ki pehli boond se aayi hariyali, khushi aur '
         'kisan ki aasha ka varnan.'),
        ('Boond ke padne par kisan ke chehre par muskaan kyun aati hai?', 'Kyunki fasal achhi hone ki aasha '
         'jaagti hai aur uski mehnat ka phal milta hai.'),
        ('Is kavita ka sandesh kya hai?', 'Paani jeevan hai - isliye paani bachao aur ped lagao.'),
        ('"Fasal" shabd ka arth likho.', 'Khet me ugayi hui anaj - gehun, dhan, aadi.'),
        ('Manushikaran alankar ka ek udaharan kavita se do.', '"Dharti pyaasi hui, boond ne apne haath '
         'badhaye".'),
        ('Agar barish hi na ho to kya hoga?', 'Khet sukh jaayenge, nadi-talaab sookh jayenge, paudhe mar '
         'jayenge aur sabko paani ka kasht hoga.'),
    ]),
    ('ex', 'Aur abhyas: prakriti aur bhasha', [
        ('Prakriti shabd ka arth kya hai?', 'Paryavaran - ped, paudhe, nadi, pahad, hawa, mausam.'),
        ('Barish ke baad mitti ki sugandh kyun aati hai?', 'Kyunki boond se mitti ki dhool baithti hai aur '
         'khaas sugandh uthti hai.'),
        ('"Sookhi" ka vilom shabd likho.', 'Hari-bhari (ya geeji).'),
        ('Anupras alankar kya hai?', 'Ek hi varga ke aksharon ki aawaz baar-baar aana.'),
        ('Ped lagane se barish par kya asar padta hai?', 'Ped badal rachete hain, jisse barish achhi hoti hai '
         'aur zameen ka jal bachta hai.'),
        ('Varsha ritu ka ek tyohaar likho.', 'Teej, Raksha Bandhan ya Onam - koi bhi.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 4: Haar ki Jeet
# --------------------------------------------------------------------------
DEEP[(6, 'hindi', 'ch04-haar-ki-jeet')] = [
    ('h2', '1. Kahani ka parichay'),
    ('p', 'Haar ki Jeet ek prerak kahani hai. Iska sandesh yeh hai ki asli haar tab hoti hai jab hum koshish '
          'karna chhod dete hain. Patra baar-baar asafal hota hai, phir bhi lagan se kaam karta rehta hai, aur '
          'aakhir me jeet uski hoti hai. Isi liye kahani ka naam "haar ki jeet" hai - haar ke andar hi jeet '
          'chhupi thi.'),
    ('p', 'Kahani me do bhavnein saath-saath chalti hain: nirashaa (asafal hone ka dukh) aur aasha (phir se '
          'koshish karne ka josh). Isi jhagde se kahani ruchi bani rehti hai.'),
    ('h2', '2. Kahani ka saar'),
    ('p', 'Kahani ke shuru me paatra ko log kamzor samajhte hain. Wo kisi bhi kaam me safal nahi ho paata. '
          'Doosre uspar hansi udaate hain, par uska manobal tootne ke bajay aur mazboot hota hai. Wo '
          'galtiyon se seekhta hai aur phir se mehnat karta hai.'),
    ('p', 'Beech me uske saamne ek mushkil pariksha aati hai. Sab log usse har mann lene ko kehte hain, par wo '
          'haar nahi maanta. Dheere-dheere uski mehnat rang laati hai; logon ko uski lagan par vishwas hone '
          'lagta hai.'),
    ('p', 'Aakhir me paatra jeet jaata hai - par jeet sirf inaam ki nahi, izzat aur aatmavishwas ki hoti hai. '
          'Kahani ka seekh: mehnat aur sahanshilta se bade se bada kaam bhi ho sakta hai; jo gire aur phir uth '
          'jaaye, wahi asli vijeta hai.'),
    ('tbl', ['Shabd', 'Arth'],
     [['Haar', 'kamzori se peechhe reh jaana; shikast'],
      ['Jeet', 'kaam me safal hona; vijay'],
      ['Lagan', 'ek hi kaam me lage rehna'],
      ['Sahanshilta', 'sabr rakhna, jaldi na karna'],
      ['Nirashaa', 'aasha ka tootna'],
      ['Aatmavishwas', 'apne aap par bharosa']]),
    ('h2', '3. Paath ko samajhne ki kunjee'),
    ('p', 'Kahani padhte samay ghatna ke teen hisse socho: (a) shuruaat me samasya, (b) beech me sangharsh '
          '(mehnat aur mushkilan), (c) aakhir me samadhan (jeet aur sandesh). Har kahani me ye kram hota hai. '
          'Yahi tumhara "kahani ka dhancha" hai.'),
    ('p', 'Kahani ki bhasha me muhavare aur lokoktiyan bahut aati hain - jaise "haar kar baith jaaana", '
          '"kamyabi ki seedhi chadhnaa". Muhavaron ka arth shabd ke seedhe arth se nahi, bhav samajh kar likho.'),
    ('sol', 'Prashn: Kahani ka naitik shiksha (sekh) likho.',
     '(1) Ek line me sekh likho: "Mehnat aur lagan se haar bhi jeet me badal jaati hai." (2) Ek udaharan '
     'kahani se jodo - paatra baar-baar asafal hua, phir bhi rukna nahi. (3) Aakhir me apne jeevan se jodo - '
     'pariksha me kam ank aane par manobal na toote. (4) Yahi teen kadam se sekh ka jawab poora ho jaata '
     'hai.'),
    ('warn', 'Galti: sekh likhte samay bahut lambi kahani suna dena. Sekh do-teen line me likho aur kahani '
             'ke ek-do udaharan se saaf karo. Zyada likhne se ank nahi badhte - sahi aur saaf likhne se '
             'badhte hain.'),
    ('note', 'Kahani ke paatra jaisa hai rehna nahi; par jaisa sanskar dikhaye, wahi asli paatra ka gun hai. '
             'Pariksha me "paatra ka charitra-chitran" poochha jaaye to teen gun likho aur har gun ka udaharan '
             'do.'),
    ('quiz', 'Kahani ka naam "Haar ki Jeet" kyun hai?', 'Kyunki paatra ki baar-baar ki haar ke baad hi uski '
            'asli jeet hui.'),
    ('quiz', 'Lagan ka matlab kya hai?', 'Ek hi kaam me lage rehna, bina umeed chhode.'),
    ('try', 'Apni jeet ki kahani', 'Apne jeevan ka ek aisa kaam likho jisme tum pehle asafal hue aur phir '
            'koshish se safal hue - jaise cycle chalana, tairna, ya kisi khel me jeet. Aakhir me ek line likho: '
            'is mushkil se tumne kya seekha.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Kahani ka mukhya paatra kaisa hai?', 'Mehnati, sahansheel aur atmmavishwasi - jo haar kar bhi nahi '
         'rukta.'),
        ('Log paatra par hansi kyun udaate hain?', 'Kyunki wo unke saamne asafal ho jaata tha; unhe uski '
         'lagan samajh nahi aati thi.'),
        ('Asafal hone par paatra kya karta hai?', 'Galti se seekhta hai aur phir se mehnat karta hai - manobal '
         'nahi todta.'),
        ('Kahani ka sandesh ek line me likho.', 'Mehnat aur lagan se haar bhi jeet me badal jaati hai.'),
        ('"Sahanshilta" shabd ka arth kya hai?', 'Sabr rakhna, jaldi bina kaam ko poora karna.'),
        ('Is kahani se tumne kya seekha?', 'Kisi bhi mushkil se ghabrana nahi; koshish karte rehna chahiye.'),
    ]),
    ('ex', 'Aur abhyas: kahani ke gun', [
        ('Kahani ke teen bhaag ke naam likho.', 'Shuruaat (samasya), beech (sangharsh) aur aakhir (samadhan).'),
        ('Ek muhavara likho jiska arth "himmat nahi harna" ho.', '"Hausla na khona" ya "haar na maanna".'),
        ('Patra ka charitra-chitran 3 bindu me likho.', 'Mehnati, sahansheel, aatmavishwasi.'),
        ('Nirashaa aur aasha ka rishta kya hai?', 'Dono ulta hain - nirashaa mein ummeed khatam hoti hai, '
         'aasha mein nayi shuruaat hoti hai.'),
        ('Kya haar hamesha buri hoti hai? Kaaran likho.', 'Nahi - agar haar se seekh lein aur phir koshish '
         'karein, to wo hi jeet ki seedhi ban jaati hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 5: Rahim ke Dohe
# --------------------------------------------------------------------------
DEEP[(6, 'hindi', 'ch05-rahim-ke-dohe')] = [
    ('h2', '1. Rahim aur doha'),
    ('p', 'Rahim (Abdul Rahim Khan-e-Khanan) Krishna bhakti aur niti ke kavi the. Unke dohe chhote hote hain '
          'par unme jeevan ki gehri seekh chhupi hoti hai. Isliye kaha jaata hai - "Rahiman doha kahat hain, '
          'sun lo kaan khole" - matlab dhyan se suno.'),
    ('p', 'Doha ek chhota chhand hai jisme do panktiyan hoti hain. Har pankti me 24 matrayein hoti hain. '
          'Kam shabdon me badi baat kehna - yahi dohe ki khaas kala hai.'),
    ('h2', '2. Dohe ka bhav-arth, doha-dar-doha'),
    ('p', 'Pehla doha: "Bin paani sab soon". Isme Rahim kehte hain ki paani ke bina sab kuch soona (khali) '
          'hai. Isi tarah dhairya, sanyam aur vinamrata ke bina manushya ka jeevan bhi soona ho jaata hai. '
          'Jaisa mitti me paani - waise manushya me sahanubhuti aur preet.'),
    ('p', 'Doosra bhav: "Rahiman deenhe data ka, baray manaiye" - matlab denewale ko chhota na samjho. Dene '
          'wala badshah ho ya garib, sabka samman karo. Aur mitra, dhan aur samay - teenon ka sahi upyog karo, '
          'kyonki teenon bina kaam ke chale jaate hain.'),
    ('p', 'Teesra bhav: sahyog aur karuna. Rahim kehte hain ki phoolon se bagicha mehka rehta hai aur paani '
          'sabko jeevan deta hai - isi tarah sajjan log sabke kaam aate hain. Karuna aur daya ke bina sab kuch '
          'soona hai.'),
    ('tbl', ['Doha ka bhav', 'Seekh'],
     [['Elaichi ki sujhaav', 'Dene wale ko chhota na samjho - chhoti cheez bhi bada kaam karti hai'],
      ['Bin paani sab soon', 'Vinamrata aur prem ke bina jeevan soona hai'],
      ['Dhan ki tulna', 'Dhan wahi achha jo kaam aaye; bina kaam ka dhan kaam nahi aata'],
      ['Mitra aur samay', 'Mitra, dhan, samay - teenon ko sammat samay par kaam me lo'],
      ['Sahyog', 'Sajjan log sabke kaam aate hain - jaise paani sabko jeevan deta hai']]),
    ('h2', '3. Doha padhne ka tarika'),
    ('p', 'Doha padhte samay do cheezein dekho: (1) pad-dar-pad arth karo, (2) poore dohe ka bhav nikaalo. '
          'Pehle har shabd ka arth likho, phir bhav likho. Isi kram se pariksha me poore ank aate hain.'),
    ('p', 'Bhasha me Braj aur Avadhi ke shabd hain - jaise "bin", "soon", "deenh", "baray". Ye shabd kavita '
          'me madhurata badhaate hain. Doha chhand ek dhoon me padha jaata hai, isliye ise gungunakar yaad '
          'karna aasan hai.'),
    ('sol', 'Prashn: "Bin paani sab soon" doha ka arth likho aur iski seekh batao.',
     '(1) Shabd-arth likho: bin = bina, paani = jal, soon = khali. (2) Bhar likho: bina paani sab kuch khali '
     'hai. (3) Gehra arth likho: manushya me prem, dhairya aur vinamrata ki kami ho to uska jeevan bhi soona '
     'hai. (4) Seekh likho: vinamrata aur sahanubhuti ko jeevan me apnao.'),
    ('warn', 'Galti: doha ka arth pad-dar-pad karne ke bajay seedha bhav likh dena - isse shabd-arth ke '
             'ank kat jaate hain. Hamesha pehle shabd-arth, phir bhav aur aakhir me sandesh.'),
    ('note', 'Rahim ke dohe me "Rahiman", "Rahim" jaise sambodhan aate hain. Ye kavi ka apne naam se khud ko '
             'pukarna hai - inhe dohe ka hissa maano, arth me na uljho.'),
    ('quiz', 'Doha ka chhand kaunsa hota hai aur usme kitni matrayein hoti hain?', 'Doha chhand; do panktiyan, '
            'har pankti me 24 matrayein.'),
    ('quiz', '"Bin paani sab soon" ka seedha arth kya hai?', 'Bina paani sab kuch khali hai.'),
    ('try', 'Doha yaad karo', 'Rahim ka koi bhi ek doha Moti ke saath sunao ya likh kar yaad karo. Phir usko '
            'apni bhasha me do line me likho - kya seekh milti hai. Class me sunao aur doosron se ek aur doha '
            'ik.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Rahim ke dohe kis vishay par hain?', 'Niti, vinamrata, sahyog, mitrata aur jeevan ki samajh par.'),
        ('"Doha" ki do khaas baatein likho.', 'Do panktiyan, har pankti me 24 matrayein; chhota par gehri '
         'seekh.'),
        ('"Bin paani sab soon" me kavi ne paani kise kaha hai?', 'Vinamrata, prem aur sahyog ko - jo manushya '
         'ko jeevan dete hain.'),
        ('Rahim ne dene wale ke baare me kya kaha?', 'Dene wale ko chhota na samjho - de kar bhi uski izzat '
         'karo.'),
        ('Mitra, dhan aur samay ke baare me Rahim ki seekh likho.', 'Teenon ka samay par sahi upyog karo, '
         'warna teenon haath se nikal jaate hain.'),
        ('Dohe ki bhasha kaunsi hai? Do shabd likho.', 'Braj/Avadhi - jaise "bin" aur "soon".'),
    ]),
    ('ex', 'Aur abhyas: niti ki baatein', [
        ('Vinamrata ka matlab kya hai?', 'Narmi aur namrata se rehna; ghamand na karna.'),
        ('Sahyog se kya labh hota hai?', 'Kaam aasan ho jaata hai aur sab milkar aage badhte hain.'),
        ('Ek aur niti doha likho jo tumhe yaad ho.', 'Jaise "Rahiman dhaga prem ka, mat todo chatkai" - ya koi '
         'bhi niti doha.'),
        ('Sajjan aur dushman me Rahim ne kya farak bataya?', 'Sajjan sabke kaam aate hain; isliye unka '
         'sangat karna chahiye.'),
        ('Dohe ka ek muhavara likho.', '"Bin paani sab soon" khud ek kahavat jaisa hai.'),
        ('Rahim ke dohe aaj bhi kyun padhe jaate hain?', 'Kyunki unki seekh sadaabahar hai - aaj bhi vinamrata '
         'aur sahyog ki zaroorat hai.'),
    ]),
]
