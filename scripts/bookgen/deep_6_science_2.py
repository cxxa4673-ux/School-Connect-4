#!/usr/bin/env python3
"""
deep_6_science_2.py - Class 6 Science (Curiosity), chapter 7-12 ka poora explanation.

Isi format me: har topic ka matlab, table, solved example, activity, galti ka
warning aur extra abhyas (jawab ke saath). Content school-roman me hai; Hindi
aur Sanskrit books ki tarah asli Devanagari chhapai ke waqt banti hai.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Chapter 7
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch07-temperature')] = [
    ('h2', '1. Garm aur thanda: ehsaas aur sach'),
    ('p', 'Hum haath se turant bata sakte hain ki koi cheez garm hai ya thandi - par ye sirf ehsaas (feel) hai, '
          'maap nahi. Ek hi paani thanda bhi lag sakta hai aur garam bhi, ye dekhne par ki tumhara haath pehle '
          'kahan tha. Ek prayog karo: teen bartan lo - ek me thanda paani, ek me garam (sambhal kar) aur ek me '
          'sadharan paani. Ek haath thande me aur doosra garam me 1 minute rakho, phir dono ko sadharan paani me '
          'daalo. Thanda haath use garam bataayega aur garam haath use thanda. Isliye ehsaas par bharosa nahi '
          'karte - hum taapman naapte hain.'),
    ('p', 'Taapman (temperature) ye batata hai ki koi cheez kitni garm ya thandi hai. Ise naapne ke liye '
          'taapman-mapaak (thermometer) istemal hota hai, aur iska maapak degree Celsius (degree C) hai - '
          'ya degree Fahrenheit (degree F) bhi.'),
    ('h2', '2. Thermometer: banawat aur kaam'),
    ('p', 'Thermometer me ek patli nali hoti hai jisme koi drav (liquid) bhara hota hai - aaj kal mercury ke '
          'bajaye alcohol ya digital sensor wale thermometer zyada chalte hain, kyunki mercury zehreeli hoti hai '
          'aur tootne par nuksan karti hai. Jab bulb garam hota hai, andar ka drav failta hai aur nali me upar '
          'chadhta hai; thanda hone par neeche utar aata hai - yahi padhne wala number taapman hai.'),
    ('tbl', ['Thermometer', 'Range', 'Kahan use hota hai', 'Khaas baat'],
     [['Clinical (bukhar wala)', '35 degree C se 42 degree C', 'Shareer ka bukhar', 'Chhota; tirchha padhne ke liye'],
      ['Lab (prayogshala)', '0 degree C se 100 degree C', 'Paani, rasayan garam karna', 'Bade nishaan, 1 degree C tak'],
      ['Digital', 'Aksar -50 se 150 degree C', 'Ghar, school, bukhar', 'Number screen par, jaldi padho'],
      ['Max-min (mausam)', 'Din-raat ka badlav', 'Mausam vigyan', 'Din ka sabse zyada-kam taapman yaad rakhta hai']]),
    ('h2', '3. Celsius scale aur padhne ka tarika'),
    ('p', 'Celsius scale par paani 0 degree C par jamta hai aur 100 degree C par ubalta hai (samundar tal ke '
          'paas). Isi liye 0 aur 100 ko hamesha yaad rakho - ye thermometer ki do nishaniyan hain. Shareer ka '
          'sadharan taapman 37 degree C (98.6 degree F) hota hai; 38 degree C ya usse zyada bukhar maana jaata '
          'hai.'),
    ('p', 'Thermometer se padhne ke niyam: (1) bulb ko poori tarah us cheez me doobao jiska taapman naap rahe ho, '
          '(2) bulb bartan ki deewar ya tala ko na chhue, (3) nali ko seedha (aankh ke samne) rakh kar padho '
          'taaki tirchhe se padhne ki galti na ho, (4) padhne se pehle 30-60 second ruk jao jab tak padha number '
          'sthir na ho jaaye, (5) clinical thermometer ko padhne se pehle saaf aur thanda karo, aur use garam '
          'paani me na dhoyo.'),
    ('eg', 'Ek clinical thermometer bukhar wale bachche ki bagal me 15 second rakhne par 39.2 degree C dikhaata '
           'hai. Kya bachche ko bukhar hai? Aur agar thermometer scale 35 se shuru hota hai to 39.2 kahan hoga?',
     '(1) 37 degree C sadharan hai, 39.2 degree C usse zyada hai - haan, bukhar hai (lagbhag 1.2 degree C zyada). '
     '(2) Scale par 35, 36, 37, 38, 39 ke baad 39 aur 40 ke beech 5 chhote khaane hain, to 39.2 doosra chhota '
     'nishaan hai - 39 se thoda upar. (3) Bukhar ki jaankari aage daktar ko batao; khud se dawa nahi.'),
    ('h2', '4. Tap aur taapman: dono alag cheezein'),
    ('p', 'Tap (heat) ek urja hai jo garam cheez se thandi cheez ki taraf apne aap bah jaati hai. Taapman ye '
          'batata hai ki wo cheez kitni garm hai. Ek bade mug me garam chai ho aur ek chhoti chammach me wahi '
          'chai ho - dono ka taapman ek hi hai, par mug me tap zyada hai, kyunki usme paani zyada hai. Isi liye '
          'ek badi degchi ko garam karne me zyada samay lagta hai.'),
    ('p', 'Thermometer me drav ka chunav bhi issi garmi-badlav se hota hai: mercury -39 degree C par jam jaati '
          'hai, isliye bahut thande ilaakon (Siberia, Antarctica) me alcohol wale thermometer chalte hain kyunki '
          'alcohol -114 degree C tak taral rehta hai.'),
    ('warn', 'Do galtiyan aam hain: (1) thermometer ko dekh kar bina number padhe "thoda garam hai" keh dena - '
             'hamesha number padho; (2) boiling water me thermometer daal kar seedha bahar dekhna, jisse scale '
             'padhne me tirchhaki ho. Ye galti answer-key me bhi galti kara deti hai.'),
    ('try', 'Apni thali ke taapman', 'Ek din ke teen samay - subah, dopahar aur raat - thermometer se ye '
            'taapman naapo: (a) hawa ka (chhaya me), (b) tap ke paani ka, (c) fridge band karne ke baad uske '
            'andar ka. Talika banao aur dekho ki jis cheez ka taapman jitna zyada tha, wo itni hi "garm" thi.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Taapman aur tap me kya farak hai?', 'Tap urja hai jo garm se thandi taraf behti hai; taapman ye degree '
         'batata hai ki cheez kitni garm hai (naap).'),
        ('Celsius scale par paani ke jamne aur ubalne ke taapman likho.', 'Jamna: 0 degree C; ubalna: 100 degree C '
         '(samundar tal par).'),
        ('Shareer ka sadharan taapman kitna hota hai?', 'Lagbhag 37 degree C (98.6 degree F).'),
        ('Clinical aur lab thermometer me ek farak likho.', 'Clinical chhota aur 35-42 degree C ka hota hai; lab '
         'wala bada, 0-100 degree C tak, aur usme 1 degree C ke chhote nishaan hote hain.'),
        ('Thermometer padhte samay bulb ko bartan ki deewar se kyun nahi chhoona chahiye?', 'Kyunki deewar ka '
         'taapman paani se alag hota hai; chhu jaane par galat padhne aa jaata hai.'),
        ('Thande ilaakon me alcohol thermometer kyun chalte hain?', 'Kyunki mercury -39 degree C par jam jaati '
         'hai, par alcohol -114 degree C tak taral rehta hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 8
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch08-states-of-water')] = [
    ('h2', '1. Paani ke teen roop'),
    ('p', 'Paani hamare aas-paas teen roopon me milta hai: thos (solid) - barf; drav (liquid) - paani; aur gas '
          '- bhaap (jise hum aksar dekh nahi paate). Eent ka matlab ye hai ki paani ke kan (particles) kitne '
          'paas-paas aur kitne tezi se hil rahe hain: barf me kan shanti se chipke rehte hain, paani me wo '
          'bahne lagte hain aur bhaap me tez udte hain.'),
    ('p', 'Taapman badhne se paani barf se paani banta hai aur phir bhaap me badal jaata hai; taapman ghatne par '
          'ye ulta safar karta hai - bhaap se paani aur paani se barf. Isi ko paani ke roop ka badlav kehte '
          'hain, aur ye badlav taapman ke saath saath hota rehta hai.'),
    ('tbl', ['Badlav', 'Naam', 'Taapman (samundar tal)', 'Roz ka udaharan'],
     [['Thos se drav', 'Pighalna (melting)', '0 degree C par barf pighalti hai', 'Baraf ka paani ban jana'],
      ['Drav se thos', 'Jamna (freezing)', '0 degree C', 'Fridge me barf jama'],
      ['Drav se gas', 'Bhaap banna (evaporation)', 'Har taapman par (garam me tez)', 'Geela kapda sookhna'],
      ['Gas se drav', 'Sanghanan (condensation)', 'Thanda hone par', 'Thande glass par boond'],
      ['Drav se gas (tez)', 'Ubalna (boiling)', '100 degree C par', 'Chai ki keetli, patila'],
      ['Thos se gas (seedha)', 'Sublimation', 'Khaas padarth (camphor)', 'Kapoor ka gayab hona']]),
    ('h2', '2. Bhaap banna (evaporation): kab tez, kab dheema'),
    ('p', 'Kapde sookhna, talab ka sookhna aur paseena sookhna - sab bhaap banne ke udaharan hain. Bhaap banna '
          'sirf ubalne par nahi hota; ye 100 degree C se pehle bhi hota rehta hai, bas tezi ka farak hota hai. '
          'Bhaap banne ki gati badhti hai jab: (1) taapman zyada ho, (2) paani ki satah (surface) badi ho, '
          '(3) hawa chalti ho (pankha), aur (4) hawa me pehle se nami kam ho.'),
    ('p', 'Isi liye plate me rakha paani glass me rakhe paani se jaldi sookhta hai (surface zyada), geela kapda '
          'pankhe ke neeche jaldi sookhta hai, aur dhoop me kapde jaldi sookhte hain (taapman zyada).'),
    ('p', 'Bhaap banne ke saath ek aur khoobsurat kirdaar hota hai - thanda hona. Jab paani bhaap banta hai, wo '
          'apne saath tap le jaata hai, isliye bache hue hisse ka taapman kam ho jaata hai. Yahi kaaran hai ki '
          'matka (mitki) ka paani thanda lagta hai, paseena aane par shareer thanda hota hai, aur geela kapda '
          'maathe par rakhne se bukhar me aaram milta hai.'),
    ('h2', '3. Jal-chakra (water cycle)'),
    ('p', 'Samundar, nadi, talab aur zameen ka paani sooraj ki garmi se bhaap banta hai aur hawa me chala jaata '
          'hai. Upar pahunch kar thanda hone par ye chhote-chhote boond me badal jaata hai (sanghanan). Ye '
          'boondein dhool ke kano par tik kar baadal banaate hain. Jab boondein bhaari ho jaati hain, to wo '
          'baarish ya barf ban kar neeche gir jaati hain (varsha), aur nadi-talab me mil jaati hain - aur yahi '
          'chakra phir shuru ho jaata hai.'),
    ('p', 'Baadal se girne wala paani kahin nadi me bahta hai, kahin zameen me sochh (soakh) kar bhoomigat paani '
          '(groundwater) ban jaata hai. Thandi subah me ghaas par jama boondein os (dew) kehlati hain, aur zameen '
          'ke paas bani badal ki moti teh ko kohra (fog) kehte hain.'),
    ('h2', '4. Paani kitna hai aur kitna bachaana hai'),
    ('p', 'Prithvi par paani bahut hai, par sab peene layak nahi. Lagbhag 97% paani samundro ka khaara (salty) '
          'paani hai, aur sirf 3% aisa hai jise hum peene ke liye saaf kar sakte hain - usme bhi zyada hissa '
          'pol aur barf bankar jama hai. Matlaab saaf paani bahut hi kam hai, aur isi liye hamein ise bachaana '
          'hai.'),
    ('p', 'Paani bachaane ke tarike: nal ko zaroorat par kholna, nahaate samay paani band karna, baarish ka paani '
          'ikatha karna (rainwater harvesting), kheti me drip ya spray sinchai, leak hote nal ko turant theek '
          'karana aur khele-khele paani barbaad na karna. Yaad rakho: paani baarbaad karna aane wale bachchon se '
          'udhaar lena hai.'),
    ('sol', 'Ek geela kapda dhoop me 2 ghante me sookha, par thandi aur hawa-bandi jagah me 6 ghante lagae. '
            'Kaaran batao.',
     '(1) Dhoop me taapman zyada tha, isliye bhaap banne ki gati tez thi. (2) Band kamre me hawa nahi chalti, '
     'isliye bhaap ke kan paas hi ruk jaate hain aur naya paani bhaap me badalna dheema ho jaata hai. '
     '(3) Yaad rakho: taapman zyada + hawa chalna = jaldi sookhna.'),
    ('warn', 'Ubalna aur bhaap banna ek nahi hai: ubalna sirf 100 degree C par poore paani me hota hai (keetli me '
             'chhap-chhap), par bhaap banna har taapman par seedha satah se hota hai - isliye thanda paani bhi '
             'rakh me dheere-dheere kam hota rehta hai.'),
    ('try', 'Boond banne ka khel', 'Ek glass me barf aur paani lo. Uske bahar ki taraf kuchh der me chhoti '
            'boondein dikhengi. Batao ye boondein kahan se aayi - glass ke andar se nahi, hawa ki bhaap se! Ab '
            'ek thali me paani rakh kar usko chhaay me aur ek ko dhoop me rakho, aur 1 ghante baad dekho ki kaunsa '
            'jaldi kam hua.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Paani ke teen roop likho aur ek-ek udaharan do.', 'Thos - barf; drav - paani; gas - bhaap (invisible '
         'water vapour).'),
        ('Pighalna aur jamna me farak likho.', 'Pighalna: thos se drav (0 degree C par barf pighalti hai). '
         'Jamna: drav se thos (paani 0 degree C par barf banta hai).'),
        ('Kapde dhoop aur hawa me jaldi kyun sookhte hain?', 'Taapman zyada hone se bhaap tez banti hai aur hawa '
         'chalne se bhaap door ud jaati hai, isliye sookhna jaldi hota hai.'),
        ('Matke ka paani thanda kyun rehta hai?', 'Matke ki deewaron se paani bhaap banta rehta hai; bhaap apne '
         'saath tap le jaata hai, isliye bacha paani thanda rehta hai.'),
        ('Jal-chakra ke chaar kadam likho.', 'Bhaap banna (evaporation) -> sanghanan se baadal -> varsha '
         '(precipitation) -> nadi-talab-zameen me ikattha hona; phir chakra dohrata hai.'),
        ('Paani bachaane ke do upay batao.', 'Rainwater harvesting aur nal ko zaroorat par band rakhna; leak '
         'theek karna aur sinchai me drip/ spray ka istemal.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 9
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch09-separation-methods')] = [
    ('h2', '1. Mishran aur shudh padarth'),
    ('p', 'Jab do ya zyada padarth bina aapas me mil kar ek naya padarth banaye ek saath rakhe jaate hain, to use '
          'mishran (mixture) kehte hain - jaise ret aur paani, namak aur paani, ya chawal aur kankad. Mishran me '
          'har padarth ka apna gun bana rehta hai, isliye unhe alag kiya ja sakta hai.'),
    ('p', 'Jab kisi mishran me ek padarth doosre me poori tarah ghul jaata hai, to wo ghol (solution) ban jaata '
          'hai - jaise cheeni ka paani. Ghulne wale padarth ko vilay (solute) aur jisme ghulta hai use vilayak '
          '(solvent) kehte hain. Namak-paani me namak vilay hai aur paani vilayak. Jo padarth nahi ghulta - '
          'jaise ret - use agalniya (insoluble) kehte hain.'),
    ('h2', '2. Aasan tarike: haath, dhaan, soop, chhalni, chumbak'),
    ('p', 'Kuch alag karne ke tarike itne aasan hain ki hum unhe roz istemal karte hain: (1) Haath se chunna '
          '(handpicking) - chawal me se kankad nikalna; (2) Dhana (threshing) - gehu ke daane ko bhoose se alag '
          'karna (ya danda mar kar); (3) Soop se udana (winnowing) - halka bhoosa hawa me ud jaata hai aur bhaari '
          'daane neeche gir jaate hain; (4) Chhalni se channa (sieving) - aate me se chokar alag karna, ya ret me '
          'se kankad; (5) Chumbak se alag karna (magnetic separation) - loha ka burada ret se chipka kar nikalna.'),
    ('tbl', ['Tarika', 'Kis liye', 'Udaharan'],
     [['Haath se chunna', 'Jab tukde bade aur alag-alag dikhein', 'Chawal me se kankad'],
      ['Dhana (threshing)', 'Anaj ko bhoose/sikka se alag', 'Gehu, chana'],
      ['Soop (winnowing)', 'Halka aur bhaari alag', 'Bhoosa aur daana'],
      ['Chhalni', 'Aakar ka farak', 'Aata aur chokar'],
      ['Chumbak', 'Chumbakiya padarth', 'Iron filings aur ret'],
      ['Sedimentation + decantation', 'Bhara padarth neeche baith jaaye', 'Geela paani saaf karna'],
      ['Filtration', 'Ghol na hone wala padarth', 'Chai channi, paani filter'],
      ['Vashpan (evaporation)', 'Ghula hua namak nikalna', 'Samudra se namak'],
      ['Mathan (churning)', 'Makhan alag karna', 'Dahi se makhan, lassi'],
      ['Utar (loading)', 'Halka padarth upar', 'Chai me patti baithna']]),
    ('h2', '3. Geela paani saaf karna: sedimentation, decantation, filtration'),
    ('p', 'Talab ka geela paani saaf karne ke liye pehle usko kuchh der shanti se chhod dete hain - mitti ke '
          'bhaari kan neeche baith jaate hain, ise avsadan (sedimentation) kehte hain. Phir upar ka saaf paani '
          'dheere se doosre bartan me utar dete hain - ise nivad (decantation) kehte hain.'),
    ('p', 'Jo paani aur saaf chahiye, use filter se guzaarte hain: filter kagaz (ya kapde/ret-kaanc ki teh) par '
          'ghulne wale kane ruk jaate hain. Filter par ruka hissa avshesh (residue) kehlata hai aur neeche gaya '
          'saaf paani filtrate kehlata hai. Ghar me chai ki channi, RO ka filter aur paani ke plant - sab isi '
          'sidhant par chalte hain.'),
    ('h2', '4. Ghule hue padarth ko alag karna: vashpan aur sanghanan'),
    ('p', 'Namak-paani ko filter karne se namak alag nahi hoga, kyunki namak ghul chuka hai aur filter se nikal '
          'jaayega. Iske liye paani ko bhaap banne dena padta hai: mishran ko garam karo, paani bhaap ban kar ud '
          'jaayega aur namak neeche reh jaayega - ise vashpan (evaporation) kehte hain. Isi tarike se samudra ke '
          'khaare paani se namak banate hain (kyaari/ salt pans).'),
    ('p', 'Agar bhaap ko thanda kar ke wapas paani banana hai, to uspar thanda bartan rakho ya usko nali me se '
          'guzaaro - bhaap thandi hokar boond ban jaayegi. Ise sanghanan (condensation) kehte hain. Yahi tarika '
          'paani ko saaf karne (distillation) me bhi lagta hai, jahan paani bhaap banta hai aur phir thanda '
          'hokar shudh paani milta hai.'),
    ('sol', 'Ret, namak aur paani ka mishran diya gaya hai. Saaf namak kaise nikaloge? Kadam likho.',
     '(1) Pehle filter karo - ret filter par ruk jaayega, namak ka paani neeche nikal jaayega. (2) Ab namak ke '
     'paani ko dhola se garam karo jab tak paani bhaap ban kar ud na jaaye. (3) Neeche safed namak bach jaayega. '
     '(4) Check: agar mishran me loha bhi hota, to sabse pehle chumbak se loha nikalte - phir filtration.'),
    ('warn', 'Filtration se ghula hua namak alag nahi hota - ye sabse badi galti hai. Filtration sirf un padarthon '
             'ko pakadta hai jo ghule nahi (ret, chokar, chai patti). Namak ke liye vashpan chahiye.'),
    ('h2', '5. Ghol aur uske galtiyan: kaise tez ghule'),
    ('p', 'Cheeni ya namak ko paani me ghulne ki gati badhane ke liye: (1) hilaana (stir), (2) garam karna, aur '
          '(3) padarth ko chhote-chhote chURN kar daalna. Jab itna padarth ghul jaaye ki aur ghul hi na sake, to '
          'us ghol ko santrpt (saturated) ghol kehte hain.'),
    ('p', 'Ghulne ke gun se hum kaam bhi letay hain: dawa ki goli, sherbet, aur detergent (sabun) sab ghul kar '
          'hi kaam karte hain. Aur isi gun se hum saaf karte hain - garam paani me sabun zyada jhaag deta hai, '
          'kyunki wo jaldi ghulta hai.'),
    ('try', 'Apna filter banao', 'Ek plastic botal ka upar ka hissa kaat lo, usme kram se halka kapda, ret aur '
            'kachra (charcoal) ki teh banao. Upar se geela paani dheere se daalo. Neeche jama paani dekho - wo '
            'pehle se saaf hai. Ab batao: kya is paani ko peena chahiye? (Nahi - isme sookshm jeev bache ho sakte '
            'hain; ubaalna zaroori hai.)'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Mishran aur ghol me kya farak hai?', 'Mishran me saare padarth apne gun ke saath bikhre rehte hain '
         '(ret+paani); ghol me ek padarth doosre me poori tarah ghul jaata hai (namak+paani).'),
        ('Vilay aur vilayak ko udaharan se samjhao.', 'Namak-paani me namak vilay (jo ghulta hai) aur paani '
         'vilayak (jisme ghulta hai).'),
        ('Soop se alag karna kab kaam aata hai?', 'Jab ek padarth halka aur doosra bhaari ho - jaise bhoosa aur '
         'gehu ke daane.'),
        ('Chai ki patti chai se kaise alag hoti hai?', 'Channi (filtration) se - patti filter par ruk jaati hai '
         'aur saaf chai neeche chali jaati hai.'),
        ('Ghule namak ko paani se kaise alag karenge?', 'Vashpan se - paani bhaap ban kar ud jaayega, namak '
         'neeche reh jaayega.'),
        ('Santrpt ghol kya hai?', 'Wo ghol jisme utna padarth ghul chuka hai ki ab aage ghul nahi sakta - '
         'thoda aur daalne par neeche baith jaata hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 10
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch10-living-creatures')] = [
    ('h2', '1. Saajiv (living) aur nirjeev (non-living) me farak'),
    ('p', 'Ek pathar aur ek chinti - dono dikhte hain, par dono ek jaise nahi hain. Saajiv jeevon me kuch khaas '
          'gun hote hain: wo badhte hain, saans lete hain, khana lete hain, gati karte hain, mahsoos karte hain, '
          'kachra bahar nikaalte hain aur naye jeev paida karte hain. Nirjeev cheezon me ye sab nahi hota.'),
    ('p', 'In gunon ko hum "jeevan ki kriyayein" (life processes) kehte hain: poshan (nutrition), shwasan '
          '(respiration), gati (movement), utsarg (excretion), samvedansheelta (sensitivity) aur janan '
          '(reproduction). Ek akela gun khali kaafi nahi hota - gaadi chalti hai par wo saajiv nahi; mobile '
          'bajta hai par wo saajiv nahi. Saare gun ek saath hone chahiye.'),
    ('tbl', ['Jeevan ki kriya', 'Kya hota hai', 'Paudha', 'Jaanwar'],
     [['Poshan', 'Khana banana ya lena', 'Sooraj ki roshni se banate hain', 'Khana khaate hain'],
      ['Shwasan', 'Urja ke liye saans', 'Patton ke chhidra (stomata)', 'Phephde, gills ya twacha'],
      ['Gati', 'Jagah ya hissa hilna', 'Sooraj ki taraf mudna', 'Chalna-daudna, tairna'],
      ['Utsarg', 'Kachra bahar nikalna', 'Patte jhadna, latex', 'Peshaab, paseena'],
      ['Samvedansheelta', 'Chhoti par badlav dekhna', 'Chhui-mui ka murna', 'Aankh-kaan-naak se'],
      ['Janan', 'Naye jeev banana', 'Beej, kale, spores', 'Aande, bachche']]),
    ('h2', '2. Badhna (growth)'),
    ('p', 'Badhna sirf aakaar bada hone ka naam nahi - ye naye koshikaon (cells) banne ka nateeja hai. Paudhe '
          'ziNdagi bhar badhte rehte hain, isliye purane ped aise mote ho jaate hain; jaanwar ek hadd tak badhte '
          'hain aur phir ruk jaate hain. Apne badhne ka hisaab rakhna seekho: mahine me apni lambai naapo '
          '(diwaar par pencil ka nishaan) aur germinating bean ka 5 din tak napaav karo.'),
    ('h2', '3. Khaana banana aur lena (nutrition)'),
    ('p', 'Hare paudhe apna khana khud banate hain - sooraj ki roshni, paani aur carbon dioxide se, aur ise '
          'prakaash-sansleshan (photosynthesis) kehte hain. Chlorophyll (hara rang) is kaam me madad karta hai. '
          'Isliye padhon ko "sva-poshi" (autotroph) kehte hain. Jaanwar khana khud nahi bana sakte - ve paudhon '
          'ya doosre jaanwaron ko khaate hain, isliye unhe "par-poshi" (heterotroph) kehte hain.'),
    ('p', 'Paudhon me shwasan bhi hota hai - din-raat, bina ruke. Patton ke chhote chhidra (stomata) se gason ka '
          'aana-jaana hota hai. Agar paudhe ko paani ki jagah tel do, to wo mar jaayega; isliye shwasan ke liye '
          'bhi sahi cheez chahiye.'),
    ('sol', 'Do paudhe same mitti aur same paani me rakhe gaye. Ek ko dhoop me rakha gaya, doosre ko ek band '
            'andhere kamre me. 7 din baad kya dikhega aur kyun?',
     '(1) Dhoop wala paudha hara aur swasth rahega, kyunki usne prakaash-sansleshan se khana banaya. '
     '(2) Andhere wala paudha peela padkar murjhaa jaayega - roshni ke bina khana nahi bana, isliye urja aur '
     'vikas dono ruk gaye. (3) Yaad rakho: ye prayog "ek samay par ek badlav" ka udaharan hai - baaki sab same '
     'rakha gaya.'),
    ('h2', '4. Gati, samvedansheelta aur saans'),
    ('p', 'Saajiv gati karte hain - par gati ke maayane alag hote hain. Paudhe sooraj ki taraf mudte hain '
          '(phototropism), chhui-mui ko chhoone par uske patte band ho jaate hain, aur jaanwar chalte, daudte ya '
          'tairte hain. Jaanwaron me badlav ko samajhne ke liye aankh, kaan, naak, twacha aur zubaan hoti hai; '
          'paudhe prakaash, paani aur sparsh me farak samajh lete hain.'),
    ('p', 'Saans lena aur shwasan alag baat hai: saans lena sirf hawa ka aana-jaana hai, par shwasan me khana '
          'toot kar urja banata hai aur carbon dioxide nikalta hai. Isliye jeev saans lete hain - jaanwar din-raat, '
          'paudhe bhi din-raat (din me prakaash-sansleshan bhijaayta hai, par shwasan to hamesha chalta rehta '
          'hai).'),
    ('h2', '5. Utsarg, janan aur jeevan-kaal'),
    ('p', 'Shareer me kaam karte rehne se kachra banta hai - use utsarg (excretion) ke zariye bahar nikalna '
          'zaroori hai. Jaanwar peshaab aur paseene se, paudhe patte jhaad kar aur kuch padarth chhodkar kachra '
          'nikalte hain.'),
    ('p', 'Janan (reproduction) se naye jeev aate hain - paudhe beej banate hain (phool se), jaanwar aande ya '
          'bachche paida karte hain. Har jeev ka jeevan-kaal (lifespan) alag hota hai: kit 2-3 hafte, kutta '
          '12-15 saal, aur kadamba ka ped sau saal se zyada. Insaan 70-80 saal.'),
    ('warn', 'Gati ko hi jeevan ka sabut na maan lo - cloud chalti hai, gaadi chalti hai, pankha ghoomta hai. '
             'Saajiv hone ke liye saare kriyaon ka hona chahiye: poshan, shwasan, janan, utsarg aur '
             'samvedansheelta.'),
    ('try', 'Beej ka safar', 'Ek chana le kar bheega hua kapde me lapeto aur ek rak men rakho. Hi din se 5 din '
            'tak har roz likho: lambai, rang, aur kuch naya dikha? Din 5 par batao ki beej ka kaunsa hissa pehle '
            'nikalta hai - jar (root) ya ankura (shoot)?',),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Saajiv aur nirjeev me do farak likho.', 'Saajiv: badhte, saans lete aur naye jeev banate hain. '
         'Nirjeev: aisa nahi karte (jaise pathar, kursi).'),
        ('Paudhe apna khana kaise banate hain?', 'Prakaash-sansleshan - sooraj ki roshni, paani aur carbon '
         'dioxide se, chlorophyll ki madad se.'),
        ('Sva-poshi aur par-poshi me farak likho.', 'Sva-poshi (autotroph) khana khud banate hain (hare paudhe); '
         'par-poshi (heterotroph) khana khate hain (jaanwar).'),
        ('Chhui-mui ka patta chhoone par murna kis gun ko dikhaata hai?', 'Samvedansheelta (irritability) - '
         'bahari badlav par pratikriya.'),
        ('Beej se paudha banne me kaunsa hissa pehle nikalta hai?', 'Jar (root) pehle neeche nikalta hai, phir '
         'ankura (shoot) upar aata hai.'),
        ('Saans aur shwasan me kya farak hai?', 'Saans: hawa ka aana-jaana. Shwasan: khana toot kar urja banana '
         'aur carbon dioxide nikalna - ye koshikaon me hota hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 11
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch11-natures-treasures')] = [
    ('h2', '1. Prakriti ke khazane (natural resources)'),
    ('p', 'Hawa, paani, mitti, jungle, jaanwar, dhoop aur khanij - ye sab woh khazane hain jo prakriti ne hume '
          'diye hain. Inhe prakritik sansadhan (natural resources) kehte hain. Hum in par zinda rehte hain: saans '
          'ke liye hawa, peene ke liye paani, khane ke liye mitti aur fasal, aur dhup se urja.'),
    ('p', 'Ye sansadhan do tarah ke hote hain: navikarniya (renewable) - jo phir se ban sakte hain ya rukte nahi, '
          'jaise dhoop, hawa, paani aur paudhe; aur anavikarniya (non-renewable) - jo simit matra me hain aur '
          'khatam ho sakte hain, jaise koyle, petroleum (khaas tel), gas aur khanij. Anavikarniya sansadhan '
          'lakhon saalon me bante hain - matlab ek baar khatam, hamesha ke liye khatam.'),
    ('h2', '2. Hawa (air): hamari pehli zaroorat'),
    ('p', 'Hawa me kai gason ka mishran hai: lagbhag 78% nitrogen (naitrojn), 21% oxygen (ksijn), thodi si '
          'carbon dioxide (0.04%) aur argon jaise doosri gas. Oxygen sabhi jeevon ke shwasan ke liye zaroori hai '
          'aur carbon dioxide paudhon ke khane banane ke liye.'),
    ('p', 'Hawa ko saaf rakhna hamara kaam hai. Gaadiyon ka dhuan, karkhanon ka dhuan, kachra jalana aur '
          'patakhe - ye hawa me zehreeli gason aur chhoti-moti dhool (PM) milaate hain. Pradushit hawa se khansi, '
          'dama aur lambe samay me phephdon ki beemaariyan hoti hain. Hawa saaf karne ke liye: ped lagao, '
          'public transport ya cycle chalao, kachra na jalao, aur mask pehen kar safai karo.'),
    ('tbl', ['Hawa me gas', 'Lagbhag matra', 'Kaam'],
     [['Nitrogen', '78%', 'Protein aur khad me kaam aati hai'],
      ['Oxygen', '21%', 'Shwasan aur jalne ke liye'],
      ['Carbon dioxide', '0.04%', 'Paudhon ka khana banana'],
      ['Argon aur anya', '0.93%', 'Kam matra me paida hoti hai'],
      ['Jal-bhaap', '0-4% (badalta hai)', 'Baadal aur baarish']]),
    ('h2', '3. Paani: zindagi ka aadhaar'),
    ('p', 'Hamare shareer ka lagbhag do-tihai (65-70%) hissa paani hai. Paani ke bina koi fasal nahi, koi janwar '
          'nahi, koi jeevan nahi. Phir bhi saaf paani bahut kam hai - 97% paani samundron ka khaara hai aur sirf '
          '3% meetha, jisme se bhi zyada pol aur barf me jama hai.'),
    ('p', 'Bhoomi ke andar jama paani ko bhoomigat jal (groundwater) kehte hain; uske upar ki satah ko jal-starr '
          '(water table) kehte hain. Agar hum bore-yayell se zyada paani nikaalein, to jal-star neeche chala '
          'jaata hai aur kuye sookhne lagte hain. Isliye baarish ka paani zameen me utaarna (rainwater '
          'harvesting) sabse zaroori kaam hai - yaad rakho: jitna paani hum nikaalte hain, utna hi wapas bhi '
          'jaana chahiye.'),
    ('tbl', ['Paani bachaane ka tarika', 'Kya karte hain', 'Fayda'],
     [['Rainwater harvesting', 'Chhat ka paani tanki/ zameen me bhejna', 'Jal-star bhara rehta hai'],
      ['Drip sinchai', 'Boond-boond paani sinchai', 'Kheti me 50% paani bachta hai'],
      ['Nal band rakhna', 'Brush/nahate samay nal band', 'Roz sau litre tak bachta hai'],
      ['Leak theek karna', 'Toote nal/pipe turant theek', 'Bekaar ka nuksan rukta hai']]),
    ('h2', '4. Mitti: hamari kheti ki maa'),
    ('p', 'Mitti pattharon ke tutne-futne se banti hai - isme saikdon saal lagte hain! Mitti ki upar wali teh me '
          'sade hue patte aur jeev mil kar humus banate hain, jo mitti ko palmewan (fertile) banata hai. Mitti '
          'ke teen kaam hain: paudhon ko sahara, paani rok-na aur poshan dena.'),
    ('p', 'Tez hawa, paani ka bahav aur ped kaatna mitti ko baha le jaate hain - ise mitti ka khatraav '
          '(soil erosion) kehte hain. Mitti bachaane ke liye: ped lagao, dhaan ke khet me seedhi dhalaan par '
          'seedhi (terrace) banao, kontur (contour) par hal chalao aur zameen ko khali na chhodo.'),
    ('h2', '5. Jungle, jaanwar aur khanij'),
    ('p', 'Jungle hawa saaf karte hain, baarish laate hain, mitti ko pakad kar rakhte hain aur hazaaron jeevon ko '
          'ghar dete hain. Jungle kaatne se baarish ka chakra bigadta hai, mitti bahti hai aur jaanwar beghar ho '
          'jaate hain. Isi liye rashtriya udyan (national parks), abhyaranya (sanctuaries) aur biosphere '
          'reserves banaye gaye hain, aur "Project Tiger" jaise karyakram chalte hain.'),
    ('p', 'Mitti ke andar milne wale dhaatuon aur padarthon ko khanij (minerals) kehte hain - loha, aluminium, '
          'taamba, sona, koyla aur petroleum. Ye anavikarniya hain, isliye inka samajhdari se istemal karo: '
          'recycle karo, bijli bachao (koyle se hi bijli banti hai), aur solar-wind jaisi navikarniya urja apnao.'),
    ('sol', 'Koyle, dhoop, paani aur petroleum me se kaun-kaun navikarniya hain aur kyun?',
     '(1) Navikarniya: dhoop aur paani - ye prakriti me lagatar milte rehte hain aur khatam nahi hote. '
     '(2) Anavikarniya: koyla aur petroleum - ye zameen ke andar lakhon saalon me bane hain aur simit hain. '
     '(3) Inka jalna hawa me carbon dioxide badhaata hai, isliye solar aur wind urja behtar hai.'),
    ('warn', 'Do aam galtiyan: (1) "paani to bahut hai, kabhi khatam nahi hoga" - nahi, saaf paani bahut kam hai; '
             '(2) "ped to har jagah ugte hain, kaatne se farak nahi" - nahi, jungle ek bar khatam hua to uske '
             'jeev aur mitti phir nahi lautte.'),
    ('try', 'Ek hafte ka paani audit', 'Ek hafte tak apne ghar me dekho: kitni baar nal khula chhoot gaya, '
            'kitna paani bekaar baha, aur kitne ped tumhare aas-paas kaate gaye. Ek kopi me likho aur ghar walon '
            'ke saath milkar ek chhota lakshya banao - jaise "saptah me 20 litre paani bachana".'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Prakritik sansadhan kya hain? Do naam likho.', 'Prakriti se milne wale upyogi padarth - jaise hawa, '
         'paani, mitti, jungle, khanij.'),
        ('Navikarniya aur anavikarniya me farak likho.', 'Navikarniya phir ban jaate hain (dhoop, hawa, paani); '
         'anavikarniya simit hain aur khatam ho jaate hain (koyla, petroleum).'),
        ('Hawa me oxygen ki matra kitni hai aur uska kya kaam hai?', 'Lagbhag 21% - ye shwasan (saans) ke liye '
         'zaroori hai.'),
        ('Jal-star (water table) kya hai?', 'Zameen ke andar paani ki upri satah, jiske neeche ki mitti paani '
         'se bhari hoti hai.'),
        ('Mitti ka khatraav rokne ke do tarike likho.', 'Ped lagana aur terrace/contour kheti - isse mitti '
         'bah kar nahi jaati.'),
        ('Bijli bachana koyle bachaane se kaise juda hai?', 'Bijli zyada tar koyle se banti hai; kam bijli = '
         'kam koyla = kam pradushan aur lambi umar.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 12
# --------------------------------------------------------------------------
DEEP[(6, 'science', 'ch12-beyond-earth')] = [
    ('h2', '1. Raat ke aakash me kya dekhte hain'),
    ('p', 'Saaf raat me aakash me hazaron chhote-chamakte nishaan dikhte hain - ye taare hain. Kuch aur bhi '
          'dikhta hai: chand, kayee grah (jaise shukra aur mangal) aur kabhi-kabhi ulta chalne wala "taara" '
          'jise hum ulka (meteor) kehte hain. Inhe dekhne ke liye zaroori hai ki koi roshni aadi na ho - gaon '
          'ya pahad ka aakash shehar se saaf dikhta hai.'),
    ('p', 'Taare aapas me jude hue mehsoos hote hain - jaise Saptarishi (Ursa Major), Kalpurush (Orion) aur '
          'Dhruv Tara. Dhruv Tara uttar disha me hamesha ek jagah rehta hai, isliye purane yatri isi se disha '
          'pata karte the. Vaigyanik taaron ko samooh me dekhte hain, aur hazaaron-karodon taaron ke bade samooh '
          'ko galaxi (galaxy) kehte hain; hamari galaxi ka naam Akash Ganga (Milky Way) hai.'),
    ('h2', '2. Taare, grah aur unki doori'),
    ('p', 'Taare khud roshni dete hain (unki garmi aur roshni apne andar ke reaction se aati hai), isliye wo '
          'timtimate (twinkle) hain. Grah apni roshni nahi dete - wo sooraj ki roshni ko chamakte hain, isliye '
          'unka prakaash sthir lagta hai. Hamara sooraj bhi ek taara hai - sabse nazdeek taara; isliye wo bada '
          'aur chamakdar dikhta hai.'),
    ('p', 'Aakash ki dooriyan itni badi hain ki kilometre se ginna mushkil ho jaata hai. Isliye vaigyanik '
          '"prakaash-varsh" (light year) istemal karte hain - prakaash ek saal me jitni doori tay karta hai, '
          'lagbhag 9.46 x 10^12 km (9,46,00,00,00,000 km). Dhruv Tara humse 433 prakaash-varsh door hai; matlab '
          'jo roshni aaj hum dekhte hain, wo 433 saal pehle chali thi!'),
    ('tbl', ['Kya', 'Doori / khaas baat'],
     [['Prithvi se chand', '3,84,400 km - sabse nazdeek khagoliya padosi'],
      ['Prithvi se sooraj', 'Lagbhag 15 crore km (1 AU)'],
      ['Sooraj ka prakaash prithvi tak', 'Lagbhag 8 minute 20 second'],
      ['1 prakaash-varsh', 'Lagbhag 9.46 x 10^12 km'],
      ['Sooraj', 'Ek taara; prithvi se 109 guna bada']]),
    ('h2', '3. Sooraj aur uske parivaar (solar system)'),
    ('p', 'Sooraj ke chaaron taraf jo bhi ghoomta hai - grah, upgrah, ulkapind aur dhool - sab milkar saura '
          'parivaar (solar system) banate hain. Grah apne-apne raaste par sooraj ki parikrama karte hain. Sooraj '
          'ke paas aath grah hain, doori ke kram se: Budh (Mercury), Shukra (Venus), Prithvi (Earth), Mangal '
          '(Mars), Guru (Jupiter), Shani (Saturn), Arun (Uranus) aur Varun (Neptune).'),
    ('p', 'Budh sabse chhota aur sooraj ke sabse paas hai; Shukra sabse garam (uska mota vayumandal garmi '
          'rokta hai); Prithvi hamara ghar; Mangal laal rang ka; Guru sabse bada; Shani ke chaaron taraf sundar '
          'chhalle (rings); Arun thanda aur tirchha ghoomta hai; aur Varun sabse door. Mangal aur Guru ke beech '
          'pattharon ki ek patti (asteroid belt) hai.'),
    ('tbl', ['Grah', 'Khaas baat', 'Sooraj se doori (crore km)'],
     [['Budh (Mercury)', 'Sabse chhota, sabse tez', '5.8'],
      ['Shukra (Venus)', 'Sabse garam aur sabse chamakdar', '10.8'],
      ['Prithvi (Earth)', 'Sirf yahi par jeevan', '15.0'],
      ['Mangal (Mars)', 'Laal grah, robot ghoomte hain', '22.8'],
      ['Guru (Jupiter)', 'Sabse bada, bada laal daag', '77.8'],
      ['Shani (Saturn)', 'Chhalle wala grah', '143'],
      ['Arun (Uranus)', 'Tirchha ghoomta hai', '287'],
      ['Varun (Neptune)', 'Sabse door, thanda', '450']]),
    ('h2', '4. Chand: hamara padosi'),
    ('p', 'Chand prithvi ka ekmatra prakritik upgrah (natural satellite) hai. Wo apni roshni nahi deta - wo '
          'sooraj ki roshni ko chamakta hai. Chand prithvi ke chaaron taraf lagbhag 27 din me ek chakkar '
          'poora karta hai, aur isi kaaran hume uski kalayein (phases) dikhti hain: amavasya (naya chand) -> '
          'badhta chand -> poornima (pura chand) -> ghatata chand -> phir amavasya.'),
    ('p', 'Jab chand sooraj aur prithvi ke beech aa jaata hai, to suraj grahan (solar eclipse) hota hai (amavasya '
          'ke din); jab prithvi sooraj aur chand ke beech aa jaati hai, to chand grahan (lunar eclipse) hota hai '
          '(poornima ke din). Suraj grahan ko kabhi nangi aankh se na dekho - aankh kharab ho sakti hai. Sooraj '
          'aur chand ke khinchav se samundar me do baar aane wala paani ka chadhav-jhavav (jaavar-bhaata) bhi '
          'hota hai.'),
    ('h2', '5. Prithvi se aage: upgrah aur antariksh yatra'),
    ('p', 'Chand ke baad insaan ne apne bane upgrah (artificial satellites) aakash me bheje. Ye upgrah TV, mobile, '
          'mausam ki bhavishyavani, GPS aur kheti ki jaankari kaam aate hain. Unhe sooraj ki urja se chalta hai '
          'ya khaas battery se. Dhoom-ketu, tara-grah aur door ki galaxiyon ko dekhne ke liye doorbeen '
          '(telescope) aur bade radio-antenna upyog hote hain.'),
    ('p', 'Bharat ne khaas tarakki ki hai: Chandrayaan-3 ne 23 August 2023 ko chand ke dakshin dhruv ke paas '
          'safal landing ki (hum duniya me pehla aisa desh bane), Mangalyaan 2014 me Mangal ki barik (orbit) me '
          'pahunch gaya (pehle hi prayas me - bade kaam), Aditya-L1 sooraj ke adhyayan ke liye bheja gaya, aur '
          'Gaganyaan par bharat ke antrikhsh-yatriyon ko bhejne ki taiyari chal rahi hai. ISRO ke in kaam se '
          'poora desh garv karta hai.'),
    ('sol', 'Ek bachcha kehta hai ki sooraj chand ke peeche chhup kar ghoomta hai. Is kathan me kya galat hai?',
     '(1) Sooraj chand se bada aur bahut door hai - sooraj ke aage chand nahi aa sakta. (2) Chand prithvi ke '
     'chaaron taraf ghoomta hai, prithvi sooraj ke chaaron taraf, aur sooraj khud apne sthan par lagbhag sthir '
     'hai (wo bhi galaxi ke saath chalta hai). (3) Din-raat prithvi ke apne dhure par ghoomne se hoti hai, '
     'sooraj ke chalne se nahi.'),
    ('warn', 'Sooraj ko nangi aankh se na dekho - na grahan ke din, na aam din. Telescope ya camera se bhi nahi, '
             'bina khaas filter ke. Aankh ki retina jal sakti hai aur dikhna hamesha ke liye kam ho sakta hai.'),
    ('try', 'Chand ki diary', 'Do hafte tak roz raat ek hi samay par chand dekho aur uska aakar (jaise '
            'aadha, pura, gayab) copy par banao. Ant me likho: kis raat sabse mota chand tha aur kis raat '
            'bilkul nahi dikha? Phir apni diary ko kalayein (phases) ke naam se milao.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Taare timtimate hain par grah nahi - kyun?', 'Taare khud roshni dete hain aur unki roshni hamare '
         'vayumandal se guzarte hue mudti hai; grah sooraj ki roshni chamakte hain, isliye sthir dikhte hain.'),
        ('Sooraj ke paas kitne grah hain? Doori ke kram se pehle chaar likho.', 'Aath grah - Budh, Shukra, '
         'Prithvi, Mangal (phir Guru, Shani, Arun, Varun).'),
        ('Prakaash-varsh kya hai?', 'Wo doori jo prakaash ek saal me tay karta hai - lagbhag 9.46 x 10^12 km.'),
        ('Chand ki kalayein kyun banti hain?', 'Kyunki chand prithvi ke chaaron taraf ghoomta hai aur uski '
         'roshni-wali satah hamari taraf ka hissa badalta rehta hai - isliye aakar badalta dikhta hai.'),
        ('Sooraj grahan aur chand grahan me farak likho.', 'Sooraj grahan: chand sooraj aur prithvi ke beech '
         '(amavasya). Chand grahan: prithvi sooraj aur chand ke beech (poornima).'),
        ('Bharat ke do antariksh abhiyanon ke naam likho.', 'Chandrayaan-3 (2023, chand par safal landing) aur '
         'Mangalyaan (2014, Mangal ki barik); Aditya-L1 bhi.'),
    ]),
]
