#!/usr/bin/env python3
"""
deep_8_school_extra_1.py - Class 8 school-extra units 1-7 (ch01-ch07).

Computer/IT: data-information, architecture, word processing, spreadsheets,
multimedia, internet, cyber ethics. Hinglish depth style.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Ch 1: Computer Fundamentals - Data and Information
# --------------------------------------------------------------------------
DEEP[(8, 'school-extra', 'ch01-data-information')] = [
    ('h2', '1. Data kya hai?'),
    ('p', 'Data kachche tathy (raw facts) hote hain - bina matlab ke tukde. Jaise "45, 60, 38, 72" '
          'likha ho to samajh nahi aata yeh kya hai. Jab unhe naam aur sandarbh (context) ke saath '
          'rakha jaata hai - "Vivek ke Science marks: 45, 60, 38, 72" - to wahi data "information" '
          'ban jaati hai. Isliye yaad rakho: data input hai, information output - aur beech me '
          '"processing" ka kamra hai.'),
    ('tbl', ['Shabd', 'Matlab', 'Udaharan'],
     [['Data', 'Kachcha tathya, bina matlab', '45, 60, 38'],
      ['Information', 'Arth wala roop', 'Vivek ke Science marks'],
      ['Processing', 'Data se matlab nikalna', 'Jodna, average, chart'],
      ['Database', 'Sangathit data ka bhandaar', 'School ka record'],
      ['DBMS', 'Database manage karne wala software', 'MySQL, MS Access']]),
    ('h2', '2. Data ke prakar aur unka sanyantra'),
    ('p', 'Data paanch tarah ka hota hai: text (naam), number (marks), image (photo), audio (awaaz) '
          'aur video (chalchitra). Computer inhe binary (0-1) me badal kar rakhta hai - isliye '
          'kaagaz ke record se computer ka record zyada surakshit aur dhondhne me aasan hota hai. '
          'Bada data jab sangathit ho jaata hai to use "big data" kehte hain. Isi se sahi '
          '"information" banti hai, aur sahi information se sahi faisla hota hai.'),
    ('tbl', ['Prakar', 'Udaharan', 'Kahan kaam aata hai'],
     [['Text', 'Naam, pata', 'Record, pata-vahak'],
      ['Number', 'Marks, daam', 'Hisaab, result'],
      ['Image', 'Photo, chitr', 'Aadhaar, poster'],
      ['Audio', 'Awaaz, gaana', 'Radio, bolne wala note'],
      ['Video', 'Chalchitra', 'CCTV, online class']]),
    ('sol', 'Sawaal: Class ke marks ke data se information kaise banaoge - ek udaharan do.',
     '(1) Marks ko "data" maano - jaise 5 students ke numbers: 40, 55, 62, 70, 83. (2) Ab ise '
     'process karo - jod (310), average (62), sabse zyada (83), sabse kam (40). (3) Ab matlab '
     'nikla: "class ka average 62 hai, sabse achha marks 83 hai". (4) Yeh ab "information" hai - '
     'isese decide hoga ki kaunse bachche ko extra help chahiye. (5) Isliye formula: Data + '
     'Processing = Information.'),
    ('warn', 'Galti: "Data aur information ek hi cheez hai" samajhna. Data bina arth ke rakha '
             'tathya hai; information me arth hota hai. Aur data ko delete kar diya to '
             'information dobara nahi ban sakti - isliye backup zaroori.'),
    ('note', 'Yaad rakho: computer ke andar sab kuch binary (0 aur 1) me hota hai - ek bit, aur 8 '
          'bit = 1 byte. Isliye 1 KB = 1024 byte, 1 MB = 1024 KB. Data ki suraksha ke liye '
          'backup, password aur antivirus - teenon chahiye.'),
    ('quiz', 'Data aur information me antar?', 'Data kachcha tathya; information matlab wala roop.'),
    ('quiz', 'DBMS ka ek udaharan do.', 'MySQL / MS Access.'),
    ('try', 'Data diary', 'Apne gharke 10 din ke temperature (ya bijli ke units) likho. Phir unka '
            'average aur sabse zyada din nikaalo - yeh ban gayi information.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Data ke paanch prakar likho.', 'Text, number, image, audio, video.'),
        ('Information banti kaise hai?', 'Data ko process karne se - jodna, sort karna, chart '
         'banana.'),
        ('1 byte me kitne bit?', '8 bit.'),
        ('Database ka faayda?', 'Data ek jagah sangathit - dhondhna aur badalna aasan.'),
        ('Sahi information ka faayda?', 'Sahi faisla - jaise sahi result aur sahi planning.'),
        ('Backup kyun zaroori?', 'Data chala jaane par information wapas nahi ban sakti.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 2: Computer Architecture Basics
# --------------------------------------------------------------------------
DEEP[(8, 'school-extra', 'ch02-architecture-basics')] = [
    ('h2', '1. Computer ke andar kya hai?'),
    ('p', 'Computer ka "architecture" uske andar ke bhaagon ka naksha hai - jaise hamare shareer '
          'me dil, dimaag, haath sab ka kaam tay hai, waise hi computer me CPU, memory, input aur '
          'output devices ka kaam tay hai. CPU (Central Processing Unit) computer ka dimaag hai - '
          'wahi hisaab karta hai aur aadesh chalata hai. Iske teen hisse: ALU (ganit-tark), CU '
          '(control) aur registers (turant yaad rakhne wali chhoti jagah).'),
    ('tbl', ['Bhaag', 'Kaam', 'Udaharan'],
     [['CPU', 'Hisaab aur aadesh - dimaag', 'Intel i3, Ryzen'],
      ['ALU', 'Jod-ghatav, tulna, tark', '2 + 3, 5 > 3'],
      ['CU', 'Aadesh ka kram chalana', 'Fetch-Decode-Execute'],
      ['Memory', 'Data aur program rakhna', 'RAM, ROM, hard disk'],
      ['Input/Output', 'Lena aur dena', 'Keyboard, mouse, screen']]),
    ('h2', '2. Memory - RAM, ROM aur storage'),
    ('p', 'Memory do tarah ki: RAM (aasthayi - computer band hone par khaali) aur ROM (sthayi - '
          'computer chalane ke liye zaroori aadesh). Storage (hard disk, SSD, pen drive) data ko '
          'pakka rakhti hai. CPU aur RAM ke beech ek chhota par bahut tez memory hota hai - cache. '
          'Aadesh chalane ka chakra: Fetch (aadesh lo) - Decode (samjho) - Execute (karo) - Store '
          '(rakho). Yeh chakra ek second me karodon baar chalta hai - isliye computer itna tez hai.'),
    ('tbl', ['Memory', 'Prakar', 'Khaas baat'],
     [['RAM', 'Aasthayi', 'Bijli jaye to data gaya'],
      ['ROM', 'Sthayi', 'Booting ke aadesh'],
      ['Cache', 'Sabse tez, chhoti', 'CPU ke bahut paas'],
      ['HDD/SSD', 'Pakka storage', 'SSD HDD se tez aur chhoti'],
      ['Pen drive', 'Sahi-jahi', 'Le jaane layak']]),
    ('sol', 'Sawaal: "Computer tez chalne ka raaz" - RAM aur cache ka kirdar samjhao.',
     '(1) CPU ko jab bhi data chahiye, woh pehle cache me dekhta hai - kyunki cache sabse paas aur '
     'sabse tez hai. (2) Cache me na mile to RAM me dekhta hai - RAM cache se dheemi par SSD se '
     'tez. (3) RAM me bhi na mile to hard disk/SSD se data aata hai - yahi sabse dheema kadam hai. '
     '(4) Isliye zyada RAM hone se ek saath zyada program chalte hain; SSD hone se computer der se '
     'nahi atakta. (5) Isliye rule: cache > RAM > storage - "jitna paas, utna tez".'),
    ('warn', 'Galti: RAM ki jagah storage ko "memory" samajhna. RAM aasthayi memory hai; hard disk '
             'storage hai. Computer band karte waqt save karna isliye zaroori hai - RAM khaali ho '
             'jaati hai.'),
    ('note', 'Yaad rakho: Fetch-Decode-Execute chakra CPU ka "dil ki dhadkan" hai - clock speed '
          '(GHz) batati hai woh ek second me kitni baar dhadakta hai. 3 GHz matlab 3 arab '
          'cycles per second! Isi liye naya processor purane se tez chalta hai.'),
    ('quiz', 'CPU ke teen mukhya hisse?', 'ALU, CU aur registers.'),
    ('quiz', 'RAM aur ROM me antar?', 'RAM aasthayi (bijli jaye to gaya), ROM sthayi.'),
    ('try', 'Mera computer ka naksha', 'Apne ya school ke computer ke bhaag chuno (CPU, monitor, '
            'keyboard, mouse, pen drive) aur unke kaam ek chart me likho.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('CPU ka poora naam?', 'Central Processing Unit.'),
        ('ALU ka kaam kya hai?', 'Ganit aur tark ke kaam - jod, tulna.'),
        ('Storage ke do udaharan?', 'Hard disk/SSD, pen drive.'),
        ('Cache memory kahan hoti hai?', 'CPU ke bahut paas - sabse tez.'),
        ('Fetch-Decode-Execute kya hai?', 'Aadesh chalane ka chakra - lo, samjho, karo.'),
        ('GHz kis cheez ko naapta hai?', 'Clock speed - CPU ek second me kitne cycle karta hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 3: Word Processing - Reports and Projects
# --------------------------------------------------------------------------
DEEP[(8, 'school-extra', 'ch03-word-reports')] = [
    ('h2', '1. Word processor kya hai?'),
    ('p', 'Word processor aise software ko kehte hain jisme hum patra, report aur project likh '
          'kar sundar dhang se sajate hain - jaise MS Word, Google Docs ya LibreOffice Writer. '
          'Isme sirf likhna nahi, "formatting" bhi hoti hai - matlab likhe hue ko sundar aur '
          'padhne layak banana. Report aur project ke liye zaroori hai: shirshak (title), '
          'tithi, vishay-suchi (contents), bhaag (headings) aur page number.'),
    ('tbl', ['Kaam', 'Kaise', 'Keyboard chhota-rasta'],
     [['Moti (bold) karna', 'Highlight karke Bold', 'Ctrl + B'],
      ['Tirchha (italic) karna', 'Highlight karke Italic', 'Ctrl + I'],
      ['Rekha (underline)', 'Highlight karke Underline', 'Ctrl + U'],
      ['Copy / Paste', 'Chuno, copy, phir paste', 'Ctrl + C / Ctrl + V'],
      ['Save karna', 'File me save', 'Ctrl + S'],
      ['Undo', 'Galti hatana', 'Ctrl + Z']]),
    ('h2', '2. Aage ke tools aur aadat'),
    ('p', 'Report sundar banane ke tools: (1) Heading styles - H1, H2 se bhaag saaf dikhte hain. '
          '(2) Page setup - margin, page size, orient (portrait/landscape). (3) Table - jaankari '
          'sutre me dikhane ke liye. (4) Picture aur Chart - report me jaan daalte hain. (5) '
          'Spell check aur Print Preview - chhapne se pehle ki jaanch. Aadat banado: har 5 '
          'minute me "Ctrl + S" - bijli gayi to kaam barbaad nahi hoga.'),
    ('tbl', ['Tool', 'Faayda'],
     [['Heading styles', 'Report me saaf bhaag aur contents page'],
      ['Table', 'Jaankari sutre me - tulna aasan'],
      ['Page setup', 'Chhapne layak - margin-page number'],
      ['Spell check', 'Vartani (spelling) ki galti pakadna'],
      ['Print preview', 'Chhapne se pehle dekho - kagaz bachao']]),
    ('sol', 'Sawaal: Ek project report banane ke chhah kadam likho.',
     '(1) Vishay chuno aur khaaka (outline) banao - kya-kya bhaag honge. (2) Naya document '
     'kholo, page setup karo - A4, margin, page number. (3) Shirshak likho aur Headings se '
     'bhaag banao (bhumika, jaankari, natija). (4) Data ke liye table aur chitr daalo - report '
     'me zaanch aasan hoti hai. (5) Spell check chalao aur Print Preview dekho. (6) File ko '
     'matlab bhare naam se save karo (Project_Water_hai.pdf) - aur backup rakh lo.'),
    ('warn', 'Galti: file ko "Document1" jaise naam se save karna aur ek hi copy rakhna. Naam me '
             'kya hai iska saaf pata chale, aur ek backup (pen drive/cloud) zaroor rakho - warna '
             'ghanton ka kaam ek pal me gaya.'),
    ('note', 'Yaad rakho: "PDF" file har computer par wahi dikhti hai - isliye report bhejne ke '
          'liye PDF banaiye ("Export as PDF"). Word file ka format kabhi-kabhi badal jaata hai, '
          'PDF nahi.'),
    ('quiz', 'Bold ka keyboard chhota-rasta?', 'Ctrl + B.'),
    ('quiz', 'Save ka chhota-rasta?', 'Ctrl + S.'),
    ('try', 'Mera mini project', 'Kisi ek vishay (jal sanrakshan ya mera school) par 1 page ka '
            'report banao - title, heading, ek table, ek chitr aur page number ke saath.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Word processor ke do udaharan?', 'MS Word, Google Docs / LibreOffice Writer.'),
        ('Formatting kya hai?', 'Likhe hue ko sundar aur padhne layak banana - font, bold, table.'),
        ('Heading styles ka faayda?', 'Bhaag saaf dikhte hain - contents page bhi asaan.'),
        ('Print Preview kyun dekhein?', 'Chhapne se pehle layout jaanch - kagaz bachta hai.'),
        ('Report bhejne ke liye kaun file?', 'PDF - har jagah wahi dikhti hai.'),
        ('Best aadat kya?', 'Har 5 minute me Ctrl + S - backup ke saath.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 4: Spreadsheet - Data Analysis
# --------------------------------------------------------------------------
DEEP[(8, 'school-extra', 'ch04-data-analysis')] = [
    ('h2', '1. Spreadsheet - hisaab ka jaadu'),
    ('p', 'Spreadsheet aise software ko kehte hain jismein hisaab kitaab ki tarah rows (pedhi) '
          'aur columns (stambh) hote hain - jaise MS Excel ya Google Sheets. Har chhote dabbe '
          'ko "cell" kehte hain - aur cell ka pata column+row se banta hai (A1, B3). Formula '
          'likhne se hisaab apne aap hota hai - isliye 500 students ke marks bhi minute me '
          'calculate ho jaate hain.'),
    ('tbl', ['Shabd', 'Matlab'],
     [['Row / Column', 'Pedhi / Stambh - 1, 2, 3 / A, B, C'],
      ['Cell', 'Ek dabba - jaise B3'],
      ['Formula', 'Ganit ka aadesh - hamesha = se shuru'],
      ['Range', 'Cells ka jhund - jaise A1:A10'],
      ['Chart', 'Data ka chitr - bar, line, pie']]),
    ('h2', '2. Sabse kaam ke function'),
    ('p', 'Paanch function sabse zyada kaam aate hain: SUM (jod), AVERAGE (ausat), MAX (sabse '
          'bada), MIN (sabse chhota) aur COUNT (ginti). Jaise =SUM(B2:B11) se B2 se B11 tak ka '
          'jod aata hai; =AVERAGE(B2:B11) se ausat. "Sort" se data kram me lagta hai aur '
          '"Filter" se sirf chahne wala data dikhta hai. Inse hisaab tez bhi hai aur galti ka '
          'khatra bhi kam.'),
    ('tbl', ['Function', 'Kaam', 'Udaharan'],
     [['=SUM(A1:A10)', 'Jod', 'Kul kharch'],
      ['=AVERAGE(A1:A10)', 'Ausat', 'Monthly average'],
      ['=MAX(A1:A10)', 'Sabse bada', 'Top score'],
      ['=MIN(A1:A10)', 'Sabse chhota', 'Lowest score'],
      ['=COUNT(A1:A10)', 'Ginti', 'Kitne aankde']]),
    ('sol', 'Sawaal: Ek mahine ke kharch ka hisaab spreadsheet me kaise karo ge?',
     '(1) Column A me din (1-30) aur column B me kharch likho - yeh data ban gaya. (2) B31 '
     'cell me =SUM(B2:B31) likho - mahine ka kul kharch aa gaya. (3) C me =AVERAGE(B2:B31) se '
     'rozana ka ausat kharch pata chalega. (4) =MAX / =MIN se sabse zyada aur kam kharch wala '
     'din pata chalega. (5) Ab chart banao - line chart se dekho kis hafte kharch badha; isi se '
     'agle mahine ki planning karo.'),
    ('warn', 'Galti: formula me "=" bhoolna ya galat range likhna. "=SUM(B2:B11)" sahi hai, '
             '"SUM B2 B11" nahi. Aur formula me cell ka pata galat ho gaya to jawab galat aayega '
             '- hamesha range ek baar dekh lo.'),
    ('note', 'Yaad rakho: cell me "#####" dikhe to column chhoti hai - sirf chaura kar do. Aur '
          '"####" wali galti se ghabrana nahi - woh data ka error nahi, sirf display ki dikkat '
          'hai.'),
    ('quiz', 'Jod ka function kaun sa?', '=SUM().'),
    ('quiz', 'Ausat nikaalne ka function?', '=AVERAGE().'),
    ('try', 'Meri hisaab-kitaab', 'Ek hafte ka apna kharch spreadsheet me likho aur SUM, AVERAGE, '
            'MAX nikaalo. Ek pie chart banao - kahan sabse zyada kharch hua.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Cell B3 ka matlab?', 'Column B, row 3.'),
        ('Formula kis chinh se shuru hota hai?', '= (barabar) se.'),
        ('Range A1:A10 ka matlab?', 'A1 se A10 tak ke cells - kul 10 cells.'),
        ('MAX aur MIN ka kaam?', 'Sabse bada aur sabse chhota aankda dhoondhna.'),
        ('Sort ka faayda?', 'Data kram me - chadhta ya ghatta.'),
        ('Chart kyun banate hain?', 'Data ko dekh kar samajhna aasan ho - tulna saaf dikhe.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 5: Multimedia and Presentation
# --------------------------------------------------------------------------
DEEP[(8, 'school-extra', 'ch05-multimedia')] = [
    ('h2', '1. Multimedia kya hai?'),
    ('p', 'Multimedia matlab kai madhyam (media) ka mel - text, chitr (image), dhwani (audio), '
          'chalchitra (video) aur animation ek saath. Padhai me multimedia ka jaadu yahi hai ki '
          'jo baat kitaab me mushkil lagti hai, woh video ya animation me turant samajh aa jaati '
          'hai - jaise paani ka chakra ya sooraj-moon ki chaal. Presentation software (MS '
          'PowerPoint, Google Slides) me slides banaate hain aur unhe multimedia se sajate hain.'),
    ('tbl', ['Media', 'Udaharan', 'Kahan kaam aata'],
     [['Text', 'Shabd, heading', 'Sab jagah'],
      ['Image', 'Photo, chitr', 'Slide me chitr'],
      ['Audio', 'Awaaz, sangeet', 'Narration'],
      ['Video', 'Chalchitra', 'Demonstration'],
      ['Animation', 'Chalti hui chitr', 'Process samjhana']]),
    ('h2', '2. Achhi presentation ke saat niyam'),
    ('p', 'Achhi presentation ke niyam: (1) ek slide - ek vichaar, (2) kam shabd - zyada chitr, '
          '(3) moti heading aur padhne layak font (18 pt se badi), (4) rang ka mel - 2-3 rang, '
          'chamakdar nahi, (5) audio-video chhote aur sandarbh se jude, (6) ant me "dhanyavaad" '
          'aur sawaal ke liye samay. Aur bolne wale ki aawaz, aankh se sabse sampark aur '
          'aatmavishwas - yeh teen slide se zyada asar karte hain'),
    ('tbl', ['Achhi aadat', 'Kyun'],
     [['Ek slide - ek vichaar', 'Yaad rakhna aasan - sunne wale bore nahi hote'],
      ['Kaam shabd', 'Bhaashan padha nahi jaata - suna jaata hai'],
      ['Bade font', 'Aakhri bench se bhi dikhe'],
      ['2-3 rang', 'Diqqat nahi - pehchaan saaf'],
      ['Chhoti video', 'Samay bache - dhyaan bana rahe']]),
    ('sol', 'Sawaal: "Paani ka chakra" par presentation banao ge to kaise karoge?',
     '(1) Pehla slide: shirshak "Paani ka Chakra" + ek sundar chitr (nadi, badal, barish) - ek '
     'vichaar. (2) Doosra slide: vaashpikaran - sun, samundar, bhaap (animation se bhaap uthti '
     'dikhao). (3) Teesra slide: sanghanan aur barish - badal aur boond. (4) Chautha slide: '
     'jameen me jaana, jal-srot aur phir nadi tak wapas. (5) Aakhri slide: "Paani bachao" - '
     '3 tips aur sawaal ke liye samay. Har slide me 5 shabd se zyada nahi, ek-ek chitr '
     'zaroor'),
    ('warn', 'Galti: slide me poori kahani likh dena aur usse padhkar sunana. Presentation '
             '"dikhane" ke liye hoti hai - "padhne" ke liye nahi. Slide me sirf bindu likho, '
             'baaki bol kar samjhao'),
    ('note', 'Yaad rakho: animation ka sahi upyog "dikhana" hai, "chamkana" nahi. Ek dhak-dhak '
          'karta slide samajh nahi laata, uljhan deta hai. Simple aur saaf presentation sabse '
          'asar-bhari hoti hai'),
    ('quiz', 'Multimedia me kya-kya shaamil hai?', 'Text, chitr, dhwani, video aur animation'),
    ('quiz', 'Achhi slide me kitne rang?', '2-3 - zyada nahi'),
    ('try', 'Meri 5-slide', 'Apne pasand ke vishay par 5 slide ki presentation banao (text + ek '
            'chitr) aur class me 2 minute sunao'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Presentation ke do software ke naam?', 'MS PowerPoint, Google Slides'),
        ('Slide me font kitna bada rakhein?', '18 pt se badi - peeche se bhi dikhe'),
        ('Animation ka faayda?', 'Process saaf dikhta hai - jaise paani ka chakra'),
        ('Bolne wale ki kya-kya baat asar karti hai?', 'Aawaz, aankh se sampark aur aatmavishwas'),
        ('Audio-video chhote kyun rakhein?', 'Samay aur dhyaan bana rahe'),
        ('Aakhri slide par kya rakhein?', 'Dhanyavaad aur sawaal ke liye samay'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 6: Internet - Web, Search and Apps
# --------------------------------------------------------------------------
DEEP[(8, 'school-extra', 'ch06-internet-web')] = [
    ('h2', '1. Internet aur web'),
    ('p', 'Internet duniya bhar ke computer ka jaal (network) hai - isse email, video call, '
          'online class aur shopping sab chalti hai. Web (World Wide Web) internet par chalne '
          'wali "kitaabein" hain - har page ka pata URL hota hai (jaise school-connect ka '
          'address). Browser (Chrome, Firefox) woh khidki hai jisse hum web dekhte hain, aur '
          'search engine (Google, Bing) woh dost hai jo batata hai - kaunsi jagah kya hai'),
    ('tbl', ['Shabd', 'Matlab'],
     [['Internet', 'Computer ka duniya-bhar ka jaal'],
      ['Web / Website', 'Internet par jaankari ke page'],
      ['Browser', 'Web dekhne ki khidki - Chrome, Firefox'],
      ['Search engine', 'Dhoondhne wala - Google, Bing'],
      ['URL', 'Page ka pata - https://...'],
      ['Email', 'Bijli ki tarah tez chitthi']]),
    ('h2', '2. Sahi tarike se search karna'),
    ('p', 'Search achhi karne ke tarike: (1) saaf-shabd likho - "Bharat ke rajya aur rajdhaani", '
          'nahi ki "bharat" (2) zaroori shabd quotes me - "jal sanrakshan ke upay" (3) "-" se '
          'hatao, "+" se jodo (4) padhiye pehle 2-3 natije, kisi ek par bharosa nahi (5) sarkari '
          'ya shiksha wali website (.gov / .edu) ko zyada bharosa do Internet par sab kuch sach '
          'nahi hota - isliye "soch kar bharosa karo"'),
    ('tbl', ['Kaam', 'Kyun', 'Sahi tareeka'],
     [['Talash (search)', 'Sahi jaankari mile', 'Saaf shabd + quotes'],
      ['Natija padho', 'Ek jagah par bharosa nahi', '2-3 website milao'],
      ['Website ka pata dekho', '.gov/.edu zyada bharosemand', 'Address bar dekho'],
      ['Screenshot/note', 'Baad me kaam aaye', 'Copy karne ki jagah apne shabd']]),
    ('sol', 'Sawaal: Internet se padhai karne ke laabhe aur ehtiyaat - dono likho',
     '(1) Labh: kisi bhi vishay par video, jaankari aur e-pustak turant milti hain (2) Labh: '
     'online class aur test se ghar baithe padhai - door ka mahsoos nahi (3) Ehtiyaat: har '
     'jaankari sach nahi hoti - 2-3 jagah mila kar jaancho (4) Ehtiyaat: samay ki seema '
     'rakho - warna padhai chhoot jaati hai (5) Ehtiyaat: niji jaankari (pata, photo, '
     'password) kisi ajnabi website par kabhi nahi'),
    ('warn', 'Galti: kisi bhi website se seedha copy-paste karke apna kaam samarpit kar dena. '
             'Yeh "copy-paste" galti padhai ka nuksaan karti hai aur shikshak turant pakad '
             'leta hai - apne shabdon me likho aur "source" ka naam likho'),
    ('note', 'Yaad rakho: "https" ka "s" surakshit (secure) ka matlab hai - isliye password '
          'wapas wali jagah par hamesha https dekho. Aur public Wi-Fi par bank ka kaam kabhi '
          'nahi - suraksha pehle'),
    ('quiz', 'Browser aur search engine me antar?', 'Browser web dekhne ki khidki; search engine '
            'dhoondhne wala'),
    ('quiz', 'URL kya batata hai?', 'Page ka pata'),
    ('try', 'Search ke saant', 'Ek vishay par 5 search karo - har baar thoda badal kar. Likh: '
            'kaunsi search se sabse achha natija mila aur kyun'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Web aur internet me antar?', 'Internet jaal hai; web us jaal par chalne wale page'),
        ('Search me quotes (" ") ka faayda?', 'Poore vaakya ko waise hi dhoondhta hai - sahi '
         'natija'),
        ('Kis website par zyada bharosa?', 'Sarkari/shiksha wali - .gov, .edu'),
        ('.gov kya batata hai?', 'Sarkari website'),
        ('Public Wi-Fi par kya nahi karna?', 'Bank ya password wala kaam'),
        ('Internet ke do labh likho', 'Jaankari turant; online class - ghar baithe padhai'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 7: Cyber Ethics and Security
# --------------------------------------------------------------------------
DEEP[(8, 'school-extra', 'ch07-cyber-ethics')] = [
    ('h2', '1. Cyber ethics kya hai?'),
    ('p', 'Cyber ethics aise niyam hain jo internet ke istemal me sahi aur galat ka farkh batate '
          'hain. Jaise asli duniya me chori karna galat hai, waise hi kisi ki photo bina '
          'ijazat daalna, jhoothi khabar (fake news) phailana, kisi ka account todna ya gaali '
          'dena (cyber bullying) - sab galat hai. Internet par bhi "sanskar" chalte hain - '
          'sammaan, sachchai aur doosre ke adhikaar ka aadar'),
    ('tbl', ['Galat kaam', 'Kyun galat'],
     [['Kisi ki photo bina ijazat', 'Niji zindagi ka ullanghan'],
      ['Jhoothi khabar phailana', 'Log dar-dar ke galat faisla karte hain'],
      ['Kisi ka account todna (hacking)', 'Kanoon ka ullanghan - jail'],
      ['Gaali-galoch / dhamki', 'Cyber bullying - doosre ko dukh'],
      ['Nakli website banana (phishing)', 'Chori-dhokha - paisa aur data chori']]),
    ('h2', '2. Suraksha ke saat niyam'),
    ('p', 'Suraksha ke niyam: (1) majboot password - akshar, ankh aur chinh ka mel, kisi ko na '
          'batao (2) do-kadam pehchaan (2-step verification/Otp) chalu rakho (3) anjaan link '
          'aur attachment par click mat karo (4) public computer par "logout" karna na bhoolo '
          '(5) antivirus aur update chalu rakho (6) apni niji jaankari - pata, school, photo - '
          'kam share karo (7) kuchh galat ho (dhamki, chori) to turant badon ko batao - sharm '
          'nahi, sahi kadam'),
    ('tbl', ['Khatra', 'Pehchaan', 'Bachav'],
     [['Phishing', 'Nakli link/email - "inaam jeeta"', 'Link mat kholo, address dekho'],
      ['Bechna (spam)', 'Anjaan se offer, lakh rupaye', 'Delete - kisi ko paisa nahi'],
      ['Password chori', 'Burnt roop se login', 'Majboot password + 2-step'],
      ['Cyber bullying', 'Gaali, dhamki, badnaam', 'Badon ko batao, save karo proof'],
      ['Virus', 'File dheemi, ads jamkar aana', 'Antivirus + update']]),
    ('sol', 'Sawaal: Achha password kaisa hota hai - chaar baatein likho aur ek udaharan do',
     '(1) Lamba ho - kam se kam 8-10 akshar (2) Akshar-mel - bade-chhote akshar, ankh aur chinh '
     '(&, #, @) ka mel (3) Sadharan shabd na ho - "123456" ya "password" jaise aasan password '
     'turant toot jaate hain (4) Har jagah alag - ek hi password sab jagah na lagao. Udaharan: '
     '"Sky@#2024!blue" aisa password aadha naam se bhi na milta ho (5) Yaad rakhna: password '
     'kabhi kisi ko nahi - dost ko bhi nahi'),
    ('warn', 'Galti: kisi anjaan link par click karna aur apni jaankari bhar dena. Bank, school '
             'ya sarkar kabhi email/WhatsApp se password ya OTP nahi maangte - mangne wala '
             'dhokhebaaz hai'),
    ('note', 'Yaad rakho: internet par jo bhej diya woh hamesha ke liye reh sakta hai - isliye '
          'socch kar bhejo. Aur kuchh galat ho to 1930 par cyber helpline ya police me shikayat '
          '- sharm nahi, sahi kadam'),
    ('quiz', 'Cyber bullying kya hai?', 'Internet par gaali-galoch ya dhamki - doosre ko dukhi '
            'karna'),
    ('quiz', 'Phishing se kya hota hai?', 'Nakli link se data/paisa chori'),
    ('try', 'Suraksha ki jaanc', 'Apne taraf se ek majboot password banao (kisi ko na batao) aur '
            'apne phone me 2-step verification chalu karo. Likh: kya-kya badla'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Cyber ethics ke do niyam likho', 'Bina ijazat photo na daalna; fake news na phailana'),
        ('Achha password kitna lamba ho?', 'Kam se kam 8-10 akshar - akshar, ankh, chinh ka mel'),
        ('2-step verification kya hai?', 'Password ke baad ek aur jaanch - OTP/fingerprint'),
        ('OTP maangne wale ke saath kya karo?', 'Kabhi na dein - turant report karo'),
        ('Cyber crime ki shikayat kahan?', 'Cyber helpline 1930 / police'),
        ('Public computer par kya bhoolna nahi?', 'Logout karna'),
    ]),
]
