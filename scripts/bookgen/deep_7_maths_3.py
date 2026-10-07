#!/usr/bin/env python3
"""
deep_7_maths_3.py - Class 7 Maths, chapter 11-15.

HCF-LCM, dashamlav ka guna-bhaag, graph (x-y aksh), construction-tiling aur
samikaran (equation) hal karna - sab solved steps ke saath.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Chapter 11: Finding Common Ground (HCF and LCM)
# --------------------------------------------------------------------------
DEEP[(7, 'maths', 'ch11-finding-common-ground')] = [
    ('h2', '1. Guna aur bhajak ki yaad'),
    ('p', 'Kisi number ke bhajak (factors) woh numbers hote hain jo usse poora bhaag karein - 12 ke '
          'bhajak: 1, 2, 3, 4, 6, 12. Guna (multiples) woh hote hain jo us number ke table me aate hain - '
          '12 ke guna: 12, 24, 36, 48... Do ya zyada numbers ke sajha bhajak me sabse bada "M.S." (HCF) '
          'aur sajha guna me sabse chhota "L.S." (LCM) hota hai.'),
    ('tbl', ['Shabd', 'Matlab', 'Udaharan (12, 18)'],
     [['Bhajak (factor)', 'poora bhaag karne wale', '12 ke: 1, 2, 3, 4, 6, 12'],
      ['Guna (multiple)', 'table ke number', '12, 24, 36...'],
      ['HCF (M.S.)', 'sabse bada sajha bhajak', '6'],
      ['LCM (L.S.)', 'sabse chhota sajha guna', '36']]),
    ('h2', '2. HCF-LCM nikaalne ke tarike'),
    ('p', 'Abhajya gunankhand (prime factorisation) se: 12 = 2 x 2 x 3, 18 = 2 x 3 x 3. HCF = sajha '
          'prime ka chhota power = 2 x 3 = 6. LCM = saare prime ka bada power = 2 x 2 x 3 x 3 = 36. '
          'Doosra tarika: bhag-fal (long division) se HCF nikaalte hain.'),
    ('tbl', ['Sankhya', 'Prime factor', 'HCF', 'LCM'],
     [['12, 18', '2^2x3, 2x3^2', '6', '36'],
      ['24, 36', '2^3x3, 2^2x3^2', '12', '72'],
      ['15, 25', '3x5, 5^2', '5', '75'],
      ['8, 12, 16', '2^3, 2^2x3, 2^4', '4', '48']]),
    ('h2', '3. Sunehra niyam aur istemal'),
    ('p', 'Do numbers ke liye: HCF x LCM = pehla number x doosra number. Jaise 12 aur 18 ke liye 6 x 36 = '
          '216 aur 12 x 18 = 216 - barabar! Isi niyam se anjaan number nikal sakte hain.'),
    ('p', 'HCF-LCM roz kaam aate hain: mithai barabar bantne me (HCF), ghadiyaan phir ek saath bajne me '
          '(LCM), aur tile lagane me (HCF - sabse bada barabar tile).'),
    ('sol', 'Sawaal: Do ghadiyan hain - ek har 12 minute aur doosri har 18 minute bajti hai. Dono phir '
            'ek saath kab bajengi?',
     '(1) Sawaal "ek saath" ka hai - isliye LCM nikaalo. (2) 12 = 2x2x3, 18 = 2x3x3. (3) LCM = 2x2x3x3 = '
     '36. (4) Matlab 36 minute baad dono phir ek saath bajengi. (5) HCF ka jawab hota jab "sabse badi '
     'barabar" banti - yahan "ek saath" hai, isliye LCM. (6) Ant me likho: "ek saath kab" = LCM, '
     '"barabar sabse bada" = HCF.'),
    ('warn', 'Galti: HCF L.C.M. ke example me ulat dena. Yaad rakho: "ek saath milna" (ghanti, bus, '
             'cycle) = LCM; "barabar bantna" (sabse bada hissa, sabse badi tile) = HCF.'),
    ('note', 'Yaad rakho: 1 har number ka bhajak hota hai, aur har number khud apna sabse bada bhajak '
             'hota hai. Do sa-prime numbers (jaise 8 aur 9) ka HCF 1 aur LCM unka guna (72) hota hai.'),
    ('quiz', '12 aur 18 ka HCF?', '6.'),
    ('quiz', 'HCF x LCM = ?', 'Dono numbers ka guna.'),
    ('try', 'Ghar ka LCM', 'Apne ghar ke 3 kaam chuno jo har 2, 4 aur 6 din me hote hain (jaise safai, '
            'kapde dhona). Socho: teenon kab ek hi din honge? LCM nikaalo aur likho.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('20 aur 30 ka HCF?', '10.'),
        ('4 aur 6 ka LCM?', '12.'),
        ('Prime number kya hai?', 'Wo number jo sirf 1 aur khud se bhaage - 2, 3, 5, 7.'),
        ('15 aur 45 ka HCF?', '15.'),
        ('8 aur 12 ka LCM?', '24.'),
        ('Sa-prime numbers ka HCF?', '1.'),
    ]),
    ('ex', 'Aur abhyas: socho aur lagao', [
        ('63 aur 84 ka HCF (factorisation se)?', '21.'),
        ('6, 8 ka LCM?', '24.'),
        ('Sabse badi tile jisse 24 aur 36 dono ki jagah poore bhar jaayein?', 'HCF = 12.'),
        ('Ek line likho: HCF-LCM kaam kahan aate hain?', 'Ghanti, tile, mithai batna, aur samay ka hisaab.'),
        ('HCF kabhi LCM se bada ho sakta hai?', 'Sirf jab dono numbers barabar ho (us waqt dono barabar).'),
        ('45 aur 60 ka LCM?', '180.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 12: Another Peek Beyond the Point
# --------------------------------------------------------------------------
DEEP[(7, 'maths', 'ch12-another-peek-beyond-the-point')] = [
    ('h2', '1. Dashamlav ka 10-100-1000 se guna'),
    ('p', 'Dashamlav ko 10 se guna karo to bindu ek jagah dayein khisak jaata hai. 100 se - do jagah, '
          '1000 se - teen jagah. Bhaag me bindu baayin khisakta hai. Jaise 1.75 x 100 = 175; 250 ÷ 100 = '
          '2.5.'),
    ('tbl', ['Kriya', 'Bindu', 'Udaharan'],
     [['x 10', '1 jagah dayein', '2.45 x 10 = 24.5'],
      ['x 100', '2 jagah dayein', '1.75 x 100 = 175'],
      ['x 1000', '3 jagah dayein', '0.4 x 1000 = 400'],
      ['÷ 10', '1 jagah baayin', '36.5 ÷ 10 = 3.65'],
      ['÷ 100', '2 jagah baayin', '250 ÷ 100 = 2.5']]),
    ('h2', '2. Dashamlav ka aapas me guna'),
    ('p', 'Pehle bindu hata kar aam numbers ki tarah guna karo, phir dono numbers me bindu ke baad jitne '
          'digit the unhe joro aur utna hi bindu jawab me lagao. Jaise 0.5 x 0.2: 5 x 2 = 10; dono me '
          'kul 2 digit bindu ke baad - isliye 0.10 = 0.1.'),
    ('p', 'Bhaag me: agar bhaajak dashamlav ho to dono numbers me bindu utni jagah dayein khiskao ki '
          'bhaajak poora number ban jaaye. Jaise 1.2 ÷ 0.4 = 12 ÷ 4 = 3.'),
    ('tbl', ['Sawaal', 'Kaise', 'Jawab'],
     [['0.5 x 0.2', '5x2=10, 2 digit', '0.10 = 0.1'],
      ['2.5 x 1.2', '25x12=300, 2 digit', '3.00 = 3'],
      ['1.2 ÷ 0.4', '12 ÷ 4', '3'],
      ['0.36 ÷ 0.6', '3.6 ÷ 6', '0.6'],
      ['4.5 x 0.1', '45 x 1 = 45, 2 digit', '0.45']]),
    ('h2', '3. Roz ke hisaab me'),
    ('p', 'Rupya-paisa: 2.5 kg chawal x 42.50 rupye/kg = 106.25 rupye. Lambai: 0.25 m x 8 = 2 m. Bijli: '
          '1200 unit x 0.45 rupye = 540 rupye. Decimal ka guna-bhaag rate, weight aur hisaab ka kaam '
          'hai.'),
    ('sol', 'Sawaal: 1.5 kg seb ka daam 120 rupye hai. 1 kg ka daam? 2.5 kg ka daam?',
     '(1) 1.5 kg = 120 rupye. (2) 1 kg = 120 ÷ 1.5 = 1200 ÷ 15 = 80 rupye. (3) 2.5 kg = 80 x 2.5 = 200 '
     'rupye. (4) Check: 1.5 + 1 = 2.5 - 120 + 80 = 200. (5) Ant me likho: pehle ikai ka rate nikaalo, '
     'phir kisi bhi maatra ka daam.'),
    ('warn', 'Galti: bindu ki ginti bhool jaana - 0.5 x 0.2 ko 1.0 likh dena. Dono me total 2 digit '
             'bindu ke baad hain, isliye jawab 0.10 hai. Aur bhaag me bindu khiskana bhool jaana.'),
    ('note', 'Yaad rakho: 0.1 se guna karna matlab 10 se bhaagna - 45 x 0.1 = 4.5. Isi tarah 0.25 se '
             'guna = chauthai hissa. Rate ka hisaab isi se hota hai.'),
    ('quiz', '3.6 x 10 = ?', '36.'),
    ('quiz', '0.4 x 0.3 = ?', '0.12.'),
    ('try', 'Bill ka hisaab', 'Ek dukaan ka bill banao: 2.5 kg aalu (35.50/kg), 1.2 kg tamatar '
            '(42.00/kg), 0.5 kg chini (48.00/kg). Teenon ka daam nikaalo aur kul bill likho. Ant me '
            'likho: 500 rupye me se kitna bachega.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('2.45 x 10 = ?', '24.5.'),
        ('36.5 ÷ 10 = ?', '3.65.'),
        ('0.25 x 100 = ?', '25.'),
        ('1.2 x 0.5 = ?', '0.6.'),
        ('4.8 ÷ 0.6 = ?', '8.'),
        ('7.5 x 0.1 = ?', '0.75.'),
    ]),
    ('ex', 'Aur abhyas: rate ke sawaal', [
        ('1 m kapde ka daam 85.50 - 2.4 m ka?', '205.20 rupye.'),
        ('0.75 kg ghee ka daam 450 - 1 kg ka?', '600 rupye.'),
        ('Ek line likho: decimal guna-bhaag kahan kaam aata hai?', 'Rate, bikri, bijli-paani bill aur '
         'naap-tol me.'),
        ('3.75 x 4 = ?', '15.'),
        ('9.6 ÷ 0.8 = ?', '12.'),
        ('0.05 x 200 = ?', '10.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 13: Connecting the Dots (Graphs)
# --------------------------------------------------------------------------
DEEP[(7, 'maths', 'ch13-connecting-the-dots')] = [
    ('h2', '1. X-Y grap kya hai?'),
    ('p', 'Grap par hum do cheezein dikhate hain - x-aksh (horizontal, dayein-baayin) aur y-aksh '
          '(vertical, upar-neeche). Dono ke milne ke bindu ko "mool-bindu" (origin, 0) kehte hain. Kisi '
          'bhi bindu ko do numbers se dikhate hain - (x, y): pehle x (kitna dayein), phir y (kitna '
          'upar).'),
    ('tbl', ['Bindu', 'x', 'y', 'Matlab'],
     [['O', '0', '0', 'mool-bindu'],
      ['A', '3', '2', '3 dayein, 2 upar'],
      ['B', '0', '4', 'y-aksh par'],
      ['C', '5', '0', 'x-aksh par']]),
    ('h2', '2. Grap kaise banate hain'),
    ('p', 'Kaam ke kadam: (1) x aur y aksh banao, dono par barabar doori ke nishaan lagao. (2) Table se '
          'values lo. (3) Har (x, y) ke liye bindu lagao. (4) Binduon ko milao - seedhi line, ya jo '
          'aakaar bane. (5) Aksh aur binduon par naam likho - warna grap padhne me galti hoti hai.'),
    ('tbl', ['Sthiti', 'Grap me'],
     [['Aage-baayin (negative x)', 'baayin taraf'],
      ['Neeche (negative y)', 'x-aksh se neeche'],
      ['x badhe to line upar (positive)', 'seedhi badhti line'],
      ['x badhe to line neeche', 'ulti line']]),
    ('h2', '3. Grap se kahani padhna'),
    ('p', 'Seedhi line ka matlab: dono cheezein ek hi dar se badalti hain - jaise 1 ghante me 5 km. Tedi '
          'line ka matlab: dar badal rahi hai. Grah par samay ke saath taapman, doori, ya paisa - kuch '
          'bhi dikha sakte hain. Isi liye science aur news me grap sabse zyada use hote hain.'),
    ('sol', 'Sawaal: Ek gaadi ki doori: 1 ghante me 40 km, 2 me 80, 3 me 120. Grap kaise banega aur '
            'grap kaisa dikhega?',
     '(1) x-aksh par samay (1, 2, 3 ghante) aur y-aksh par doori (40, 80, 120 km) le lo. (2) Bindu lagao: '
     '(1,40), (2,80), (3,120). (3) Teenon bindu mila kar ek seedhi line banegi. (4) Line ka matlab: gaadi '
     'ek hi raftaar (40 km/h) se chal rahi hai. (5) Ant me likho: seat hi line = ek jaisi gati.'),
    ('warn', 'Galti: x aur y ke bindu ulat likhna - (40, 1) likh dena (1, 40) ki jagah. Pehle x (dayein) '
             'phir y (upar) - yahi kram yaad rakho.'),
    ('note', 'Yaad rakho: mool-bindu (0, 0) par dono aksh milte hain. x-aksh par sabhi binduon ka y = 0 '
             'aur y-aksh par sabhi ka x = 0 - yahi binduon ki pehchaan hai.'),
    ('quiz', 'Mool-bindu kya hai?', 'Wahan dono aksh milte hain - (0, 0).'),
    ('quiz', '(2, 5) ka matlab kya?', '2 dayein (x) aur 5 upar (y).'),
    ('try', 'Mera pehla grap', 'Ek table banao: tumhari aayu aur us saal ki apni lambai (andaze se bhi '
            'chalega). x-aksh par saal aur y-aksh par lambai le kar grap banao. Ant me likho: line kaisa '
            'bana - seedha ya teds.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('x-aksh kaunsi taraf hota hai?', 'Horizontal - dayein-baayin.'),
        ('y-aksh par kaunse bindu hote hain?', 'Jinke x = 0 - jaise (0, 3).'),
        ('(4, 0) kahan hoga?', 'x-aksh par - char kadam dayein.'),
        ('(1, 2), (2, 4), (3, 6) milane par kya banta hai?', 'Seedhi line upar jaati hui.'),
        ('Grap ka fayda kya hai?', 'Bade data ko ek nazar me samjhaata hai.'),
        ('Samay-dhaar grap me seedhi line kya dikhati hai?', 'Ek hi raftaar - uniform speed.'),
    ]),
    ('ex', 'Aur abhyas: bindu aur aksh', [
        ('Kya (3, 3) x-aksh par hai?', 'Nahi - y bhi 3 hai, mool-bindu se tirchha.'),
        ('Line ulti (ulta) kab banegi?', 'Jab x badhe par y ghate.'),
        ('Ek line likho: grap se kya pata chalta hai?', 'Data ka dhaara, muqabla aur badlav.'),
        ('Table se bindu kaise nikalte hain?', 'Har jodi (x, y) ko bindu bana kar lagao.'),
        ('Kya grap bina naama ke chalega?', 'Nahi - aksh ke naam ke bina grap padha nahi jaata.'),
        ('(0,0), (1,1), (2,2) milane par?', '45 degree ki seedhi line.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 14: Constructions and Tilings
# --------------------------------------------------------------------------
DEEP[(7, 'maths', 'ch14-constructions-and-tilings')] = [
    ('h2', '1. Aakaar banana - scale aur compass se'),
    ('p', 'Geometry me hum sirf "haath se" nahi, scale aur compass (parikar) se aakaar banate hain - taaki '
          'hissa bilkul sahi ho. Compass se hum barabar doori naap sakte hain aur chakkar kheench sakte '
          'hain - isi se barabar bhuja aur kone bante hain.'),
    ('tbl', ['Auzar', 'Kaam'],
     [['Scale', 'seedhi line khichna aur naap'],
      ['Compass', 'barabar doori naapna, gola/chhap kheench'],
      ['Protector', 'kona naapna aur banana'],
      ['Pencil (sharp)', 'saaf nishaan']]),
    ('h2', '2. Tiling - farsh par aakaar'),
    ('p', 'Tiling ka matlab hai kisi aakaar ko baar-baar sajaeina - bina khali jagah aur bina overlap ke. '
          'Har bindu par jo aakaar milte hain unke kono ka jod 360° hona chahiye, warna tiling nahi hoti. '
          'Isliye samkon, tribhuj, chaukor, sam-shadbhuj tiles achhe lagte hain; gole (circle) se tiling '
          'nahi hoti.'),
    ('tbl', ['Aakaar', 'Tiling?', 'Kyun'],
     [['Chaukor (square)', 'haan', '4 x 90° = 360°'],
      ['Samabahu tribhuj', 'haan', '6 x 60° = 360°'],
      ['Sam-shadbhuj', 'haan', '3 x 120° = 360°'],
      ['Regular panchbhuj', 'nahi', '108° se 360 nahi banta'],
      ['Gola (circle)', 'nahi', 'beech me khali jagah bachti hai']]),
    ('h2', '3. Kone banane ka tarika'),
    ('p', 'Compass se 60° ka kona: (1) line khicho aur us par bindu A. (2) Compass kholi hui doori se A '
          'se chhap lagao. (3) Wahi doori le kar X (milne wale bindu) se phir chhap - milne par aur 60° '
          'ka kona. (4) 90° ke liye 60° ko aadha kar lo (bisector) ya lambwat khicho. (5) 120° ke liye '
          '60° ke bahar ka hissa.'),
    ('sol', 'Sawaal: Sam-shadbhuj (regular hexagon) ki tiling kyun hoti hai, panchbhuj ki nahi?',
     '(1) Sam-shadbhuj ka har kona 120° hota hai. (2) Ek bindu par 3 shadbhuj milte hain: 120 x 3 = 360°. '
     '(3) Panchbhuj ka kona 108° hota hai. (4) 108 x 3 = 324°, 108 x 4 = 432° - 360 nahi banta. (5) Isliye '
     'panchbhuj se tiling nahi hoti - khali jagah bachti hai. (6) Ant me likho: tiling ka niyam = bindu par '
     '360°.'),
    ('warn', 'Galti: compass ko zor se dabana ya bina naap badle ghumana - isse doori badal jaati hai aur '
             'aakaar galat ban jaata hai. Compass ki sui par dhyaan do aur pencil sharp rakho.'),
    ('note', 'Yaad rakho: tiling me rang badal sakte hain, aakaar wahi rehna chahiye. Bees ke chhatte '
          '(honeycomb) sam-shadbhuj ki tiling ka qudrati udaharan hai - sabse kam material me sabse zyada '
          'jagah.'),
    ('quiz', 'Kisi aakaar ki tiling ke liye kono ka jod kitna chahiye?', 'Har bindu par 360°.'),
    ('quiz', 'Chaukor se tiling hoti hai kyun?', '4 x 90° = 360° - poora ho jaata hai.'),
    ('try', 'Meri tiling', 'Ek kaagaz par chhote chaukor (2 cm) kaate aur poora page bhar do - bina khali '
            'jagah. Phir tribhuj se bhi karo. Ant me likho: kya khali jagah bachi.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Compass ka kaam kya hai?', 'Barabar doori naapna aur chhap/gola kheench.'),
        ('Tiling kya hai?', 'Aakaar ko bina khali jagah aur bina overlap sajaeina.'),
        ('Gole se tiling kyun nahi hoti?', 'Gol ke beech khali jagah bachti rehti hai.'),
        ('Samabahu tribhuj ke kone se tiling kyun?', '6 x 60° = 360° hota hai.'),
        ('Protector kis kaam aata hai?', 'Kona naapne aur banane me.'),
        ('Farsh ki tiles ka aakaar zyada kaunsa?', 'Chaukor ya sam-shadbhuj.'),
    ]),
    ('ex', 'Aur abhyas: khud banao', [
        ('Bina protector 90° kaise banao?', 'Lambwat bisector - compass se.'),
        ('120° ke liye kaunsa kona kaam aata hai?', '60° ka dohra (60 + 60).'),
        ('Sam-shadbhuj me kitne kone hote hain?', '6 kone, har ek 120°.'),
        ('Ek line likho: construction kyun sikhate hain?', 'Sahi naap aur saaf kaam ki aadat ke liye - '
         'engineer-architect ka kaam.'),
        ('Tiling me rang ka kya niyam?', 'Koi niyam nahi - rang badal sakte hain, aakaar nahi.'),
        ('Ek aakaar jo tiling nahi karta?', 'Gola (circle) ya regular panchbhuj.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 15: Finding the Unknown (Simple Equations)
# --------------------------------------------------------------------------
DEEP[(7, 'maths', 'ch15-finding-the-unknown')] = [
    ('h2', '1. Samikaran kya hai?'),
    ('p', 'Samikaran (equation) ek taraju hai - dono taraf barabar. Jaise x + 5 = 12 ka matlab hai "kuch '
          'number me 5 joro to 12 aata hai". Is "kuch" ko x maana. Samikaran ka hal karne ka matlab hai x '
          'ki value nikaalna - taaki dono taraf barabar rahe.'),
    ('tbl', ['Samikaran', 'Hal', 'Check'],
     [['x + 5 = 12', 'x = 7', '7 + 5 = 12'],
      ['x - 3 = 8', 'x = 11', '11 - 3 = 8'],
      ['3x = 21', 'x = 7', '3 x 7 = 21'],
      ['x/2 = 6', 'x = 12', '12/2 = 6'],
      ['2x - 3 = 9', 'x = 6', '12 - 3 = 9']]),
    ('h2', '2. Hal karne ka niyam - dono taraf barabar'),
    ('p', 'Samikaran me jo bhi karo, dono taraf karo. Jodne se chhutkara paane ke liye ghatav karo, '
          'guna se chhutkara ke liye bhaag karo - aur ulta bhi. Jaise 2x - 3 = 9: pehle +3 dono taraf: 2x '
          '= 12; phir ÷2 dono taraf: x = 6. Har kadam likho aur ant me check karo.'),
    ('p', 'Ek aur misaal: 5x + 4 = 24. (1) -4 dono taraf: 5x = 20. (2) ÷5 dono taraf: x = 4. (3) Check: 5 '
          'x 4 + 4 = 24 - sahi. Yahi "sandarbh ulatne" ka tarika hai - pehle jod-ghatav, phir guna-bhaag.'),
    ('h2', '3. Shabd se samikaran tak'),
    ('p', 'Sawaal ko padho aur x maan lo: "Ek number ka 3 guna me 4 joro to 19 aata hai" - x maan lo, '
          'samikaran: 3x + 4 = 19. Hal: 3x = 15, x = 5. Aise sawaal roz aate hain - umar, paisa, number ke '
          'khayaal. Isliye pehle samikaran banao, phir hal karo.'),
    ('sol', 'Sawaal: "Mere paas kuch rupye hain. Maa ne 50 rupye diye, ab 120 rupye hain. Pehle kitne '
            'the?" - samikaran banao aur hal karo.',
     '(1) Maan lo pehle x rupye the. (2) Maa ne 50 diye: x + 50. (3) Ab 120: x + 50 = 120. (4) Dono taraf '
     '50 ghato: x = 120 - 50. (5) x = 70. (6) Check: 70 + 50 = 120 - sahi. Ant me likho: jawab 70 rupye.'),
    ('warn', 'Galti: sirf ek taraf jodna/ghatana - taaki taraju toot jaata hai. Aur ek galti: jawab ka '
             'check na karna. Har baar x ki value daal kar dekho - dono taraf barabar aaye to jawab sahi.'),
    ('note', 'Yaad rakho: samikaran ka "=" ka chinh barabari ka vaada hai. Isi liye "2x = 10" ka matlab '
             'hai 2x aur 10 barabar - x akela karne ke liye dono taraf 2 se bhaago.'),
    ('quiz', 'x + 9 = 15 - x?', '6.'),
    ('quiz', '4x = 32 - x?', '8.'),
    ('try', 'Apna samikaran banao', 'Apni umar ko x maan kar teen samikaran banao - jaise "x + 5 = 17" '
            '(5 saal baad), "2x = 24" (do guna). Phir ek dost se hal karwao aur check karo.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Samikaran kya hai?', 'Barabari ka vaada - dono taraf barabar, jisme anjaan number x hota hai.'),
        ('x - 7 = 10 - x?', '17.'),
        ('2x + 5 = 17 - x?', '6.'),
        ('x/3 = 4 - x?', '12.'),
        ('Dono taraf same kaam kyun karte hain?', 'Taaki barabari bani rahe - warna samikaran toot jaata '
         'hai.'),
        ('Hal ke baad kya karna?', 'Check - x daal kar dono taraf barabar dekho.'),
    ]),
    ('ex', 'Aur abhyas: shabd se samikaran', [
        ('"Number ka 5 guna 45 hai" - samikaran?', '5x = 45, x = 9.'),
        ('"Number me 12 joro to 30" - samikaran?', 'x + 12 = 30, x = 18.'),
        ('"Aadha number 15 hai" - x?', 'x/2 = 15, x = 30.'),
        ('"3 guna se 6 kam 21 hai" - x?', '3x - 6 = 21, x = 9.'),
        ('Ek line likho: samikaran ka fayda?', 'Anjaan cheez bhi hisaab se nikal aati hai.'),
        ('Check ke bina galti kaise pakdein?', 'Mushkil hai - isliye har hal ke baad check zaroor karo.'),
    ]),
]
