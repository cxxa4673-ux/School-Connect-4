#!/usr/bin/env python3
"""
deep_8_science_3.py - Class 8 Science, chapters 10-13.

Light: mirrors and lenses; keeping time with the skies; how nature works
in harmony; our home - Earth. Full textbook depth, Hinglish style.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Ch 10: Light - Mirrors and Lenses
# --------------------------------------------------------------------------
DEEP[(8, 'science', 'ch10-light-mirrors-lenses')] = [
    ('h2', '1. Roshni ka safar - reflection'),
    ('p', 'Roshni seedhi line me chalti hai; kisi chamakdar satah se takra kar palat jaati hai - ise '
          'reflection (paravartan) kehte hain. Reflection ke do niyam: (1) aapatti kone (i) = '
          'paravartan kone (r); (2) aapatti kiran, paravartit kiran aur normal (lambvat rekha) - '
          'teenon ek hi tal (plane) me hote hain. Isi niyam se darpan kaam karte hain. Samtal '
          'darpan (plane mirror) me pratibimb seedha, barabar aakaar ka hota hai, par bayen-dahine '
          'palti hoti hai - isliye ambulance me ulta likha hota hai.'),
    ('tbl', ['Darpan', 'Aakaar', 'Pratibimb', 'Upyog'],
     [['Samtal (plane)', 'Samtal', 'Seedha, barabar, virtual', 'Ghar, ambulance'],
      ['Avatal (concave)', 'Andar dhansa', 'Aakaar badal sakta - bada/chhota', 'Dentist, daadi/head light, telescope'],
      ['Uttal (convex)', 'Bahar ubha', 'Chhota, seedha, chaura', 'Gaadi ka rear-view, dukaan ka security mirror']]),
    ('h2', '2. Gol darpan ka fokus aur upyog'),
    ('p', 'Gol darpan (spherical mirror) me "fokus" (focus) ek khaas bindu hota hai jahan door ki '
          'kiranen milti hain. Avatal darpan ke paas rakh kar dekho to cheez bada dikhti hai - '
          'isliye dentist aur make-up me use hota hai; door ki cheez ko chhota-ulta dikhata hai. '
          'Uttal darpan hamesha chhota-seedha dikhata hai par bada ilaaka dikhata hai - isliye '
          'gaadi ke rear-view aur dukaan ki chhat (security) me lagta hai. Isse "blind spot" '
          '(beech ka andha hissa) bhi kam hota hai.'),
    ('tbl', ['Gol darpan', 'Pratibimb', 'Fayda'],
     [['Avatal', 'Paas me bada, khada; door me chhota, ula', 'Bada dekhta hai - make-up/dentist'],
      ['Uttal', 'Har haal me chhota, khada', 'Chaura ilaaka dikhta hai - rear-view']]),
    ('h2', '3. Lense (lens) - roshni ka modna'),
    ('p', 'Lens ek paardarshi (transparent) saancha hai jo roshni ko modta (refract) hai. Do '
          'mukhya lens: uttal lens (convex - beech me mota) kiranon ko milata hai - isse door ki '
          'cheez ka ul to bada pratibimb banta hai; yahi aankh, chapen aur microskop me kaam '
          'aata hai. Avatal lens (concave - beech me patla) kiranon ko failata hai - isse chhota, '
          'seedha pratibimb banta hai; chashma aur doorbeen me use hota hai. Aankh bhi ek lens ka '
          'kam karti hai - retina par pratibimb banta hai.'),
    ('tbl', ['Lens', 'Beech me', 'Kiranon ka kya', 'Upyog'],
     [['Uttal (convex)', 'Mota', 'Milati hain', 'Microskop, chapen, aankh'],
      ['Avatal (concave)', 'Patla', 'Failti hain', 'Chashma (nearsighted), doorbeen']]),
    ('sol', 'Sawaal: Gaadi ke rear-view mirror kaisa lagta hai aur kyun?',
     '(1) Rear-view ke liye uttal (convex) darpan lagta hai. (2) Uttal darpan chhota-seedha '
     'pratibimb banata hai. (3) Chhota hone se bada ilaaka frame me aa jaata hai - peeche ka pura '
     'raasta dikhta hai. (4) Isliye peechhe ki gaadiyan door lagti hain, par dikhti zyada hain - '
     'savdhani likhi jaati hai. (5) Aakhir me likho: usme "objects are closer than they appear" '
     'likha hota hai - doori andaza kam lagna chahiye.'),
    ('warn', 'Galti: surya-grahan (eclipse) ya suraj ko seedha darpan/lens se dekhna. Uttar'
             ' (magnify) karke aankh ko jala sakta hai - kagaz par pratibimb banao, aankh par nahi.'),
    ('note', 'Yaad rakho: door ki cheez se aane wali kiranen samaanantar (parallel) hoti hain. Avatal '
          'darpan unhe fokus par milata hai, uttal darpan unhe khaanesh failata dikhata hai. '
          'Periscope do samtal darpan se banta hai - deewar ke peeche dekhne ke liye.'),
    ('quiz', 'Reflection ke do niyam likho.', 'i = r; aapatti kiran, paravartit kiran aur normal ek '
            'hi tal me.'),
    ('quiz', 'Uttal lens kiranon ka kya karta hai?', 'Milata hai (converge) - door ki cheez ka bada '
            'ulta pratibimb.'),
    ('try', 'Chamach ke darpan', 'Ek sada chamach lo - andar wali taraf (avatal) aur bahar wali '
            'taraf (uttal) me apna chehra dekho. Dono me kya antar dikhta hai? Likho.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Samtal darpan me pratibimb kaisa hota hai?', 'Seedha, barabar aakaar, virtual; bayen-dahine '
         'palti.'),
        ('Dentist kaun sa darpan use karta hai?', 'Avatal - paas ki cheez bada dikhata hai.'),
        ('Uttal darpan ka ek upyog likho.', 'Gaadi ka rear-view mirror - chaura dikhata hai.'),
        ('Convex lens kiranon ko kya karta hai?', 'Milata hai - convergence.'),
        ('Aankh kaunse tarah ka lens hai?', 'Uttal (convex) jaisa - kiranen retina par milti hain.'),
        ('Chashme me kaunsa lens kab lagta hai?', 'Nearsighted - concave; farsighted - convex.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('"i = r" ka matlab batao.', 'Aapatti kone = paravartan kone.'),
        ('Ambulance me ulta likha kyun hota hai?', 'Gadi wale ke rear-view (samtal) me seedha '
         'padhne ke liye.'),
        ('Lens aur darpan me ek antar likho.', 'Darpan roshni palat-ta hai; lens roshni modta aur '
         'paar bhejta hai.'),
        ('Periscope kaise kaam karta hai?', 'Do samtal darpan 45° par - roshni do baar palat kar '
         'aankh tak.'),
        ('Chashme ka lens aankh par kaam kaise karta hai?', 'Roshni ko retina par theek jagah '
         'milata/failata hai.'),
        ('Ek line: assi (image) real aur virtual me antar?', 'Real - parde par ban jaye; virtual - '
         'parde par nahi banta.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 11: Keeping Time with the Skies
# --------------------------------------------------------------------------
DEEP[(8, 'science', 'ch11-keeping-time')] = [
    ('h2', '1. Samay kaise pata karte the?'),
    ('p', 'Pahle log suraj ki sthiti se samay jaanate the - subah, dopahar, shaam. Chhaya se pehle '
          '"dhoop-ghadi" (sundial) bani, phir paani-ghadi (water clock) aur baloo-ghadi (sand '
          'clock), aur aakhir me pendulam-ghadi (pendulum clock). Aaj hum atomic ghadi se samay '
          'naapte hain - duniya ki sabse sahi ghadi. Is safar me khagol (astronomy) ka bada haath '
          'raha - samay aur aakash dono jude hain.'),
    ('tbl', ['Saadhan', 'Kaise', 'Kami'],
     [['Suraj/chhaya', 'Chhaya ki lambai-disha', 'Baadal-rat me nahi'],
      ['Dhoop-ghadi', 'Chhaya ki disha se samay', 'Raat-baadal me nahi'],
      ['Paani/baloo ghadi', 'Bahaav-bahav se samay', 'Barabar nahi'],
      ['Pendulam', 'Zoolte bal ki samay', 'Safar-lene me nahi'],
      ['Atomic ghadi', 'Atam ke kampan (vibration) se', 'Bahut mahenga - par sabse sahi']]),
    ('h2', '2. Din, raat aur saal'),
    ('p', 'Prithvi apne aksh (axis) par 24 ghante me ek chakkar lagati hai - ise "ghurnan (rotation)" '
          'kehte hain, isse din-raat bante hain. Prithvi suraj ke charon taraf 365 din 6 ghante '
          '(lagbhag) me chakkar lagati hai - ise "parikraman (revolution)" kehte hain, isse saal '
          'banta hai. Woh 6 ghante har saal jodte jaate hain - char saal me 24 ghante bante hain, '
          'isliye leap year (366 din) aata hai. Ritu (seasons) bhi parikraman aur prithvi ke jhukav '
          '(tilt) se banti hain.'),
    ('tbl', ['Ghatna', 'Samay', 'Natija'],
     [['Rotation', '24 ghante', 'Din-raat'],
      ['Revolution', '365 din 6 ghante', 'Saal, ritu'],
      ['Leap year', 'Har 4 saal', 'February me 29 din'],
      ['Chandramaas', '29-30 din', 'Amavasya se purnima']]),
    ('h2', '3. Chaand ke phases aur tithi'),
    ('p', 'Chaand prithvi ke charon taraf ghoomta hai - 29-30 din me poora chakkar. Uska prakash '
          'apna nahi - suraj ka roshni palat kar aata hai. Isliye chaand ka aakaar badalta dikhta '
          'hai: amavasya (bilkul nahi dikhta) se purnima (poora) tak aur phir ulta - inhe "phases" '
          'ya tithi kehte hain. Isi se mahina, tyohar aur kheti ka calendar banta hai - jaise '
          'Diwali amavasya par, Holi purnima ke aas-paas.'),
    ('tbl', ['Tithi', 'Aakaar'],
     [['Amavasya', 'Nahi dikhta - suraj chaand ek taraf'],
      ['Purnima', 'Poora chaand - prithvi beech me'],
      ['Shukla paksh', 'Badhta chaand (amavasya se purnima)'],
      ['Krishna paksh', 'Ghatta chaand (purnima se amavasya)'],
      ['Grahan (eclipse)', 'Nirayan (solar) amavasya par, chandran (lunar) purnima par']]),
    ('sol', 'Sawaal: Din-raat aur saal kaise bante hain? Samjhao.',
     '(1) Prithvi apne aksh par ghoomti hai - ek chakkar 24 ghante me. (2) Jo hissa suraj ki taraf '
     'hoti hai wahan din, doosri taraf raat. (3) Isi ghoomne se subah-dopahar-shaam hote hain. '
     '(4) Prithvi suraj ke charon taraf 365 din 6 ghante me chakkar lagati hai - isse saal aur ritu '
     'bante hain. (5) Aakhir me likho: isliye 4 saal me ek leap year aata hai - 6 ghante jodte '
     'jaate hain.'),
    ('warn', 'Galti: chaand ka prakash apna samajhna. Chaand "darpan" jaisa hai - suraj ka roshni '
             'palat kar aata hai, isliye uske phases bante hain. Isi wajah se grahan bhi hote hain.'),
    ('note', 'Yaad rakho: prithvi ka aksh 23.5° jhuka hua hai - isi jhukav se ritu badalti hain. '
          'Dakshin golardh (southern hemisphere) me ritu ulti hoti hain - jab Bharat me garmi, wahan '
          'sardi. Aur "Vishwa Yoga Diwas" 21 June - sabse lamba din (Uttar golardh me).'),
    ('quiz', 'Rotation aur revolution me antar likho.', 'Rotation - aksh par ghoomna (24 gh, din-raat); '
            'revolution - suraj ke aas (365.25 din, saal).'),
    ('quiz', 'Chaand ke phases kyun bante hain?', 'Chaand prithvi ke charon taraf ghoomta hai - '
            'suraj roshni ka hissa alag-alag dikhta hai.'),
    ('try', 'Chhaya-ghadi banao', 'Ek kaagaz par ek keel (gnomon) gaadi aur din me har ghante uski '
            'chhaya ki lambai-disha likho. Suryast ke baad nishkarsh likho: chhaya kaise ghoomti '
            'hai?'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Pendulam ghadi kaise kaam karti hai?', 'Bal ka samay-samay par zoolna - har swing barabar '
         'samay leti hai.'),
        ('Leap year har 4 saal kyun aata hai?', '365 din ke baad bachte 6 ghante × 4 = 24 ghante = '
         'ek din.'),
        ('Aaj sabse sahi ghadi kaunsi hai?', 'Atomic ghadi - atam ke kampan se.'),
        ('Purnima kab hoti hai?', 'Jab chaand poori tarah suraj ki roshni se chamakta hai - prithvi '
         'beech me.'),
        ('Amavasya par chaand kyun nahi dikhta?', 'Chaand suraj-prithvi ke beech hota hai - roshni '
         'wala hissa prithvi ki taraf nahi.'),
        ('Grahan kab hote hain?', 'Solar - amavasya par; lunar - purnima par; teenon ek seedh me aayein '
         'to.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Ritu badalne ka kaaran kya hai?', 'Prithvi ka aksh ka jhukav aur parikraman.'),
        ('Ek din me kitne ghante?', '24.'),
        ('Ek chandramaas kitne din ka?', '29-30 din.'),
        ('Diwali kaunsi tithi par hoti hai?', 'Amavasya.'),
        ('Ek ghadi ka ek aur udaharan likho jo pahle thi.', 'Paani-ghadi (water clock).'),
        ('Ek line: samay ka sabse bada srot?', 'Aakash ki ghatnayein - suraj, prithvi aur chaand ki '
         'chal.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 12: How Nature Works in Harmony
# --------------------------------------------------------------------------
DEEP[(8, 'science', 'ch12-nature-harmony')] = [
    ('h2', '1. Paryavaran tantra (ecosystem)'),
    ('p', 'Ecosystem = jeev-jantu + paudhe + mitti + paani + hawa - sab milkar ek system. Isme '
          'har cheez ka apna kaam hai - paudhe khana banate hain (utpadak), jaanwar khate hain '
          '(upbhokta), aur bacteria-fungi mare hue jeevon ko mitti me badalte hain (sankhaan/'
          'decomposers). Yahi harmony (santulan) hai - ek bhi hissa kamzor hua to poora system '
          'bigadta hai. Ecosystem chhota bhi (talaab) aur bada bhi (jungle, samundar) ho sakta '
          'hai.'),
    ('tbl', ['Hissa', 'Kaam', 'Udaharan'],
     [['Utpadak', 'Khana banate hain', 'Ghaas, ped, algae'],
      ['Upbhokta', 'Khana khate hain', 'Hiran, sher, machhli'],
      ['Sankhaan', 'Mare jeevon ko mitti me badalte', 'Bacteria, fungi'],
      ['Nirjeev', 'Adhaar dete hain', 'Mitti, paani, hawa, dhoop']]),
    ('h2', '2. Khadyashreni (food chain) aur jaal (web)'),
    ('p', 'Khadyashreni: ghaas -> hiran -> sher. Har kadam par oorja ghatti hai - 10% niyam: jo '
          'khaya jaata hai us energy ka sirf lagbhag 10% agle kadam me pahunchti hai, baaki saans-'
          'garmi me nikal jaati hai. Isliye shreni chhoti (3-4 kadam) hoti hai. Bahut si chain mil '
          'kar "food web" banti hai; ek jeev ki sankhya girne se poora jaal hil jaata hai - jaise '
          'sher na ho to hiran badhenge aur ghaas khatam hogi.'),
    ('tbl', ['Kaam', 'Udaharan'],
     [['Khadyashreni', 'Ghaas -> tiddi -> mendhak -> saanp -> baaj'],
      ['Food web', 'Kai chain aapas me juri - ek jeev alag-alag kadam me'],
      ['Oorja ka 10% niyam', 'Har kadam par 90% oorja garmi me nikal'],
      ['Santulan', 'Sher, hiran aur ghaas - teenon sankhya me hon']]),
    ('h2', '3. Prakriti ke chakra aur manushya ka asar'),
    ('p', 'Prakriti ke bade chakra: paani ka chakra (samundar -> bhaap -> baadal -> baarish -> nadi '
          '-> samundar), oxygen-carbondioxide ka chakra (paudhe CO2 lete, O2 dete; jeev ulta), aur '
          'khadya-chakra (sankhaan mitti upjau karte). Manushya ka asar: jungle katna, pradushan, '
          'plastic, shikaar - inse yeh chakra bigadte hain aur "santulan" tootta hai. Isliye '
          'suraksha zaroori - national park, paudhe lagana, 3R aur pradushan kam karna.'),
    ('sol', 'Sawaal: Khadyashreni me oorja 10% hi pahunchti hai - iska kya matlab?',
     '(1) Jab ek jeev doosre ko khata hai to khane wale ki growth me sirf lagbhag 10% oorja pahunchti '
     'hai. (2) Baaki 90% jeev ke saans, chalne aur garmi rakhne me kharch ho jaati hai. (3) Isliye '
     'upar ke kadam (top predators) kam sankhya me hote hain - sher ke liye bahut hiran chahiye. '
     '(4) Isliye bhi food chain 3-4 kadam se lambi nahi hoti. (5) Aakhir me likho: insaan jo ghaas '
     'seedha khata hai (anaaj) usse zyada log pal sakte hain - yahi oorja ki samajh hai.'),
    ('warn', 'Galti: "Sher jungle ka raja hai, uske bina jungle kuchh nahi hota" samajhna. Sher na '
             'ho to bhi jungle rahega, par hiran-ghaas ka santulan bigdega - har jeev ka role hota '
             'hai, bada-chhota nahi.'),
    ('note', 'Yaad rakho: "sankhaan" (decomposers) jungle ke safai-karmachari hain - inke bina mare '
          'hue ped-jeev padhe rahenge aur mitti ki upjau shakti gir jaayegi. Isliye "mitti hi '
          'jeevan hai" - compost banao.'),
    ('quiz', 'Khadyashreni me utpadak kaun?', 'Paudhe (ghaas, ped) - khana banate hain.'),
    ('quiz', 'Sankhaan ke do udaharan likho.', 'Bacteria aur fungi.'),
    ('try', 'Talaab ka jaal banao', 'Apne aas ke talaab/bagiche ka khadyashreni-jaal banao - ghaas, '
            'tiddi, mendhak, machhli, pakshi. Teer se dikhao: kaun kise khata hai.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Ecosystem kise kehte hain?', 'Jeev + paudhe + mitti-paani-hawa ka aapas me juda system.'),
        ('Utpadak aur upbhokta me antar likho.', 'Utpadak khana banate hain; upbhokta khate hain.'),
        ('10% niyam kya hai?', 'Har kadam par lagbhag 10% oorja agle jeev tak pahunchti hai.'),
        ('Food web food chain se kaise alag?', 'Web me kai chain juri hoti hain - ek jeev kai jagah.'),
        ('Paani ka chakra chain me likho.', 'Samundar -> bhaap -> baadal -> baarish -> nadi -> samundar.'),
        ('Manushya ka ek kaisa nuksan hai?', 'Jungle katna ya pradushan - chakra/santulan bigadta '
         'hai.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Oxygen ka chakra kaun chalta hai?', 'Paudhe (O2 dete) aur jeev (CO2 dete) - aapas me.'),
        ('Compost kya hai?', 'Sankhaan se bani upjau khaad - kachre se.'),
        ('Ek bada ecosystem ka naam likho.', 'Jungle ya samundar.'),
        ('Sher kam kyun hote hain?', 'Oorja ka 10% niyam - upar ke kadam me kam jeev.'),
        ('Jungle katne se kya-kya hota hai?', 'Barish kam, mitti kat, jaanwar ghar kho, CO2 badhe.'),
        ('Ek line: insaan aur prakriti ka rishta kaisa?', 'Santulan ka - jo le, wapas de bhi.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 13: Our Home - Earth, a Unique Life Sustaining Planet
# --------------------------------------------------------------------------
DEEP[(8, 'science', 'ch13-our-home-earth')] = [
    ('h2', '1. Prithvi kyun khaas hai?'),
    ('p', 'Prithvi suraj se teesre sthan par hai - na bahut garam, na bahut thandi - isliye yahan '
          'paani teeno avastha me milta hai aur zindagi sambhav hai. Is "sahi doori" ko "goldilocks '
          'zone" kehte hain. Prithvi ke paas hawa (atmosphere), chaand (jis se jwar-bhaata) aur '
          'chumbakiya kshetra (magnetic field) bhi hai - yeh teen chaand (shield) hain, isliye hawa '
          'bikharne aur harmful radiation se jaan bachti hai.'),
    ('tbl', ['Khaas baat', 'Kyun zaroori'],
     [['Sahi doori', 'Na bahut garam na thandi - paani teen avastha me'],
      ['Vayumandal', 'Saans ki hawa, meter-jalna, UV se bachaav'],
      ['Magnetic field', 'Radiation aur solar hawa se bachaav'],
      ['Chaand', 'Jwar-bhaata, prithvi ka sthairya'],
      ['Paani', 'Jeevan ka aadhar - 71% satah par']]),
    ('h2', '2. Vayumandal ki paratein'),
    ('p', 'Vayumandal ki kai paratein hain: troposphere (0-12 km - yahan baadal-mausam), '
          'stratosphere (12-50 km - yahan ozone parat jo UV rokti hai), mesosphere (50-85 km - '
          'meter jalte hain), thermosphere (85-600 km - ionosphere, radio tarangein palat-ti hain) '
          'aur exosphere (sabse bahar). Ozone parat hamari suraksha-kavach hai - isme chhed (hole) '
          'CFC gas se banta hai, isliye air conditioner-fridge aur spray me CFC kam ki gayi.'),
    ('tbl', ['Parat', 'Kya khaas'],
     [['Troposphere', 'Mausam-baadal (aadhi hawa yahin)'],
      ['Stratosphere', 'Ozone parat - UV bachaav, vimaan udte hain'],
      ['Mesosphere', 'Meter jalte hain'],
      ['Thermosphere', 'Ionosphere - radio waves palat-ti hain'],
      ['Exosphere', 'Antariksh ka darwaza - satellite']]),
    ('h2', '3. Paani-bhoomi aur unki suraksha'),
    ('p', 'Prithvi par 71% paani hai, par meetha paani sirf 3% - aur usme se bhi zyadatar barf '
          '(glacier) me. Bhoomi (land) 29% hai. Isliye paani aur mitti dono ko bachana zaroori '
          'hai - paani: rainwater harvesting, drip, talaab; mitti: fasal-badal, jai-vik khaad, '
          'paudhe lagana. Aur pradushan (plastic, kachra, karkhane ka dhuan) kam karna - yeh sab '
          'hamari hi jaan ke liye hai. Isi liye "Vasudhaiva Kutumbakam" - duniya ek parivaar - '
          'hamari soch hai.'),
    ('sol', 'Sawaal: Prithvi ko "life sustaining planet" kyun kehte hain? Paanch kaaran likho.',
     '(1) Suraj se sahi doori - paani drav avastha me rehta hai. (2) Vayumandal - saans ki hawa aur '
     'harmful radiation se bachaav. (3) Paani hari jagah - jeevan ka aadhar. (4) Chumbakiya kshetra '
     'aur ozone parat - solar-wind aur UV se suraksha. (5) Upjau mitti aur sankhaan jeev - khana '
     'banane ka chakra. Aakhir me likho: inhi khaasaton se prithvi par jeevan hai - aur ise bachana '
     'hamari zimmedari hai.'),
    ('warn', 'Galti: "ozone hole" aur "greenhouse effect" ko ek samajhna. Ozone hole UV-roshni ka '
             'masla hai (CFC se banta hai); greenhouse gases (CO2, methane) se duniya garam hoti hai '
             '(global warming). Dono alag hain - dono ko kam karna hai.'),
    ('note', 'Yaad rakho: prithvi ki 71% satah par paani hai par peene yogya meetha paani sirf 3% - '
          'aur usme bhi zyadatar glacier-barf me. Isliye ek boond bhi bachana zaroori hai. "World '
          'Environment Day" 5 June aur "Earth Day" 22 April ko manaate hain.'),
    ('quiz', 'Prithvi suraj se kaunse sthan par hai?', 'Teesre sthan par - sahi doori wala '
            'goldilocks zone.'),
    ('quiz', 'Ozone parat kis parat me hai?', 'Stratosphere me - UV radiation rokti hai.'),
    ('try', 'Prithvi ka poster', 'Ek poster banao - "Prithvi - hamara ghar". Usme paani, jungle, '
            'hawa, jeev aur insaan sab ka chitra lagao. Neeche 3 line likho: prithvi ko bachane ke '
            'liye main kya karunga.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Prithvi khaas kyun hai?', 'Sahi doori, hawa, paani, mitti aur suraksha kavach - jeevan ke '
         'liye theek.'),
        ('Vayumandal ki paanch paratein likho.', 'Troposphere, stratosphere, mesosphere, thermosphere, '
         'exosphere.'),
        ('Mausam kaunsi parat me banta hai?', 'Troposphere me (0-12 km).'),
        ('Ozone parat ka kya kaam?', 'Ultraviolet (UV) kiranon se bachaav.'),
        ('Meetha paani kitna hai?', 'Sirf lagbhag 3% - usme bhi zyadatar barf/glacier me.'),
        ('Global warming ke do kaaran likho.', 'Greenhouse gases (CO2), jungle katna, pradushan.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Prithvi ka magnetic field kya karta hai?', 'Solar hawa aur harmful radiation ko rokti hai.'),
        ('Chaand prithvi par kya asar karta hai?', 'Jwar-bhaata (tides) aur sthairya.'),
        ('Jungle prithvi ke liye kya karte hain?', 'O2 dete, CO2 lete, barish laate, mitti pakde.'),
        ('Ek kaam: ghar me paani bachane ka.', 'Nal band karna, bucket se nahana, rain water '
         'collect karna.'),
        ('Ek shabd: duniya ek parivaar?', 'Vasudhaiva Kutumbakam.'),
        ('Ek line: prithvi ki sabse bada tohfa?', 'Jeevan - aur uski suraksha hamari zimmedari.'),
    ]),
]
