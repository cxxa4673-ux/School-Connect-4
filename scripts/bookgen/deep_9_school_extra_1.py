#!/usr/bin/env python3
"""
deep_9_school_extra_1.py - Class 9 school-extra units 1-6 (ch01-ch06).

Information Technology: computer system & peripherals, OS aur file management,
word processing, spreadsheet functions aur charts, database basics, web/HTML.
Hinglish depth style, wahi tarika jo class 6-8 school-extra me chala hai.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Ch 1: IT Basics - Computer System and Peripherals
# --------------------------------------------------------------------------
DEEP[(9, 'school-extra', 'ch01-computer-system')] = [
    ('h2', '1. Computer system ka dhancha - IPO chakra'),
    ('p', 'Computer ek machine hai jo "input - process - output" ke chakkar me kaam karti hai, '
          'aur yeh sab kuch "storage" ke sahare chalta hai. Keyboard ya mouse se data andar '
          'jaata hai (input), CPU usko process karta hai, aur monitor ya printer par result '
          'bahar aata hai (output). Beech me jo bhi data bacha, woh hard disk me storage me '
          'padha rehta hai - taaki bijli jaane par bhi kaam na doobey.'),
    ('p', 'Yaad rakhne ka aasan tarika: Input = khaana, Process = pachna, Output = taakat, '
          'Storage = bhandaar. Inme se koi ek bhi kamzor ho to poora system dheema pad jaata hai.'),
    ('tbl', ['Hisse', 'Kaam', 'Udaharan'],
     [['Input', 'Data aur command andar bhejna', 'Keyboard, mouse, scanner, mic'],
      ['Process', 'Data par kaam karna', 'CPU (ALU + CU + registers)'],
      ['Output', 'Result dikhana ya chhapna', 'Monitor, printer, speaker'],
      ['Storage', 'Data yaad rakhna', 'Hard disk, SSD, pen drive, cloud']]),
    ('h2', '2. CPU, memory aur storage ka sanyojan'),
    ('p', 'CPU computer ka dimaag hai. Uske andar ALU (ganit aur tark karta hai), CU (saare '
          'hisson ko control karta hai) aur registers (sabse tez chhoti memory) hote hain. RAM '
          'aasthayi memory hai - jitni badi RAM, utne zyada program ek saath khul sakte hain. '
          'ROM aur hard disk sthayi hote hain: computer band hone par bhi unka data nahi mitta.'),
    ('tbl', ['Memory', 'Prakar', 'Baat'],
     [['RAM', 'Aasthayi (volatile)', 'Bijli gayi to data gaya; tez, mehngi'],
      ['ROM', 'Sthayi (non-volatile)', 'Start-up ke nirdesh hamesha rehte hain'],
      ['Cache', 'Bahut tez, chhoti', 'CPU ke paas; baar-baar use hone wala data'],
      ['Hard disk / SSD', 'Storage', 'Sab kuch padha rehta hai; SSD HDD se tez']]),
    ('h2', '3. Peripherals - bahari upkaran'),
    ('p', 'Computer se jude bahari device ko peripheral kehte hain. Do prakar hote hain: input '
          'peripheral (scanner, webcam, joystick) aur output peripheral (printer, projector, '
          'speaker). Plug and play device woh hote hain jinhe lagao aur seedha kaam shuru - jaise '
          'pen drive ya naya mouse. Lekin kuch device ko chalane ke liye driver software chahiye '
          'hota hai; driver ke bina printer ya scanner computer ki bhasha nahi samajhta.'),
    ('tbl', ['Device', 'Prakaar', 'Kaam'],
     [['Scanner', 'Input', 'Kaagaz ko digital image me badalna'],
      ['Printer', 'Output', 'Document ko kaagaz par chhapna'],
      ['Projector', 'Output', 'Screen ko badi deewar par dikhana'],
      ['Microphone', 'Input', 'Awaaz ko recording me badalna'],
      ['Pendrive', 'Input + output (storage)', 'Ek computer se doosre me file le jaana']]),
    ('sol', 'Sawaal: Ek school ke naye computer lab me 20 computer, 1 printer aur 1 scanner '
            'aaye. Batao kaunsa hissa input hai, kaunsa output aur kyun ek printer ko driver '
            'chahiye.', '(1) Keyboard aur mouse har computer ke saath input hain. (2) Printer '
            'output hai - woh computer se bheja gaya document kaagaz par chhaptaa hai. (3) '
            'Scanner input hai - kaagaz ka data computer ke andar bhejta hai. (4) Printer ko '
            'computer "print language" me nirdesh bhejta hai, aur driver usko printer ke samajh '
            'me laata hai; isliye naya printer lagane par driver install karna padta hai. (5) '
            'Scanner bhi plug and play nahi hota to uske driver ki zaroorat padti hai.'),
    ('warn', 'Galti: RAM aur storage ko ek hi maan lena. RAM aasthayi hai (bijli gayi to khaali), '
             'storage sthayi (file salamat rehti hai). Isi tarah "peripheral" ko sirf "bahari '
             'dikhne wali cheez" samajhna bhi galat hai - andar laga sound card bhi peripheral '
             'hota hai.'),
    ('note', 'Yaad rakho: 1 bit = 0 ya 1, 8 bit = 1 byte, 1024 byte = 1 KB, 1024 KB = 1 MB, '
             '1024 MB = 1 GB. IPO chakra (input-process-output-storage) poore computer vishay '
             'ki "reedh ki haddi" hai - har chapter me yahi chakra kisi naye roop me dikhega.'),
    ('quiz', 'CPU ke hamare shareer me kaunsa ang jaisa hissa hai?', 'Dimaag - sochna aur '
             'nirdesh dena.'),
    ('quiz', 'Plug and play device ka ek udaharan?', 'Pen drive ya USB mouse - lagao aur seedha '
             'kaam.'),
    ('try', 'Lab ki jaanch', 'Apne school lab me jaakar 5 device chuno aur unka naam, input ya '
            'output, aur zaroori driver likho. Ek chart banao.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Input, process, output aur storage - chaaron ek chaatra ke saath samjhao.', 'Seene '
         'me khaana daalna (input), pachna (process), taakat milna (output) aur shaam ka bhojan '
         'bhandaar (storage).'),
        ('RAM aur ROM me do antar likho.', 'RAM aasthayi aur badalne layak; ROM sthayi aur '
         'sirf padhne layak (start-up nirdesh).'),
        ('Peripheral kya hai? Do udaharan do.', 'Computer se juda bahari upkaran - printer, '
         'scanner.'),
        ('Driver software kyun zaroori hai?', 'Yeh OS aur hardware ke beech anuvaad karta hai; '
         'iske bina device kaam nahi karta.'),
        ('Cache memory kahan rehti hai aur kyun?', 'CPU ke paas; sabse zyada use hone wala data '
         'rakhkar speed badhane ke liye.'),
        ('Storage aur memory me farak batao.', 'Memory (RAM) aasthayi aur tez; storage (disk) '
         'sthayi aur bada.'),
        ('Cloud storage ka ek faayda aur ek nuksaan likho.', 'Faayda: kahin se bhi file mile. '
         'Nuksaan: internet bina access nahi, privacy ka dhyan rakhna padta hai.'),
        ('CPU ke teen hisse likho.', 'ALU, CU aur registers.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 2: Operating System and File Management
# --------------------------------------------------------------------------
DEEP[(9, 'school-extra', 'ch02-os-file-management')] = [
    ('h2', '1. Operating System - user aur hardware ka setu'),
    ('p', 'Operating System (OS) woh software hai jo user aur hardware ke beech setu (bridge) ka '
          'kaam karta hai. Jab tum file kholte ho, OS hi hard disk se data laata hai, RAM me '
          'jagah deta hai aur monitor par dikhaata hai. Windows, Linux, macOS aur Android - yeh '
          'sab OS hain. OS ke bina computer sirf metal ka dher hai: koi bhi program hardware se '
          'seedha baat nahi kar sakta.'),
    ('p', 'OS ke mukhya kaam: process manage karna, memory baantna, file system sambhalna aur '
          'device (printer, mouse) ko chalana. Isi liye ek hi computer par gaana chal raha ho, '
          'browser khula ho aur printer chhap raha ho - OS yeh sab baari-baari sambhalta hai.'),
    ('tbl', ['OS ka kaam', 'Matlab', 'Udaharan'],
     [['Process management', 'Kaun sa program kab chalega', 'Ek saath browser + song + print'],
      ['Memory management', 'Ram kis program ko kitni milegi', 'Bade game ke liye zyada RAM'],
      ['File management', 'File ka naam, jagah aur suraksha', 'Folder banana, rename karna'],
      ['Device management', 'Hardware ko nirdesh pahunchana', 'Driver ki madad se printer']]),
    ('h2', '2. File, extension aur folder tree'),
    ('p', 'File computer me data rakhne ka dabba hai. File ke naam ka aakhri hissa "extension" '
          'uska prakaar batata hai: .docx document, .jpg photo, .mp3 gaana, .mp4 video, .xlsx '
          'spreadsheet, .html web page. Extension badalne se file ka asli prakaar nahi badalta - '
          'sirf usko kholne wala program badal jaata hai, isliye extension ki shart lagana galti '
          'hai.'),
    ('tbl', ['Extension', 'Prakaar', 'Kaun kholta hai'],
     [['.docx', 'Document', 'Word'],
      ['.xlsx', 'Spreadsheet', 'Excel / Calc'],
      ['.jpg / .png', 'Image', 'Photo viewer'],
      ['.mp3', 'Audio', 'Music player'],
      ['.html', 'Web page', 'Browser'],
      ['.pdf', 'Chhapne layak document', 'PDF reader']]),
    ('p', 'Folder tree ek ulta ped hai: root (C:) se shuru hokar branch banti hain. Path do '
          'tarah ka hota hai - absolute (C:/Users/Name/Docs) aur relative (Docs/notes.docx). '
          'School ke kaam ke liye subject-wise folder banao: 9/Science, 9/Maths, aur har file ka '
          'naam saaf rakho jaise 9-science-ch04-notes.docx.'),
    ('sol', 'Sawaal: "Project.docx.bak" naam ki file ka extension kya hai aur kya ise Word me '
            'kholna chahiye?', '(1) Naam me do bindu hain, isliye aakhri hissa extension hai - '
            '.bak. (2) .bak backup file ka sanket hai; yeh Word ki file nahi. (3) Kholne ki '
            'koshish karne par message aayega ki prakaar support nahi. (4) Isliye pehle extension '
            'dekh kar sahi program chuno - yahaan file ka asli prakaar .docx tha, isliye sahi '
            'raasta: Backup folder se original .docx wapas laao. (5) Sabak: file ka naam dete '
            'waqt ek hi sahi extension rakho.'),
    ('warn', 'Galti: file ko "Copy" karke original jagah se "Move" samajh lena. Copy me do '
             'prapatiyan (copies) ban jaati hain, Move me file ek hi jagah rehti hai. Doosri '
             'galti: recycle bin me bheji file ko hamesha ke liye gaya maan lena - bin khaali karne '
             'se pehle jaanch lo.'),
    ('note', 'Yaad rakho: Copy = duplicate banana (Ctrl+C, Ctrl+V), Move = jagah badalna (Ctrl+X, '
             'Ctrl+V), Rename = naam badalna (F2). Backup ek alag jagah rakho - usi computer ki '
             'doosri drive me nahi, warna dono ek saath doob sakti hain.'),
    ('quiz', 'OS ka user aur hardware ke beech kya kaam hai?', 'Setu (bridge) - dono ki baat '
             'samjhata hai.'),
    ('quiz', 'Relative path aur absolute path me kya farak hai?', 'Absolute poora pata root se '
             'deta hai; relative apni current jagah se.'),
    ('try', 'File tree banao', 'Apne pen drive me 9/ ke andar 4 subject folder banao, har folder '
            'me 2 file padho, phir ek file ki copy, ek ka move aur ek ka rename karke farak likho.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('OS ke chaar mukhya kaam likho.', 'Process, memory, file aur device management.'),
        ('File extension ka kya kaam hai? Do udaharan do.', 'File ka prakaar batata hai - .docx '
         'document, .mp3 audio.'),
        ('Copy aur move me farak batao.', 'Copy se do copies; move se file sirf nayi jagah '
         'chali jaati hai.'),
        ('Backup kyun zaroori hai?', 'File kho jaane ya virus ke hamle me data wapas mil jaata '
         'hai - information dobara nahi banti.'),
        ('Absolute path ka udaharan likho.', 'C:/Users/Name/Documents/9-maths.docx'),
        ('Folder tree kya dikhaata hai?', 'Root se branch tak file ki jagah ka naksha.'),
        ('Ek achhe file naam ke do gun likho.', 'Saaf naam, tithi/version ho, aur ek hi sahi '
         'extension.'),
        ('Ctrl+X, Ctrl+V, F2 - kin kaamon ke liye?', 'Cut, paste, rename.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 3: Word Processing - Professional Documents
# --------------------------------------------------------------------------
DEEP[(9, 'school-extra', 'ch03-word-professional')] = [
    ('h2', '1. Document ke prakar - professional likhai'),
    ('p', 'Word processor sirf sundar typing ka naam nahi hai. Usse aap aise document banate ho '
          'jinhe duniya padhe aur samjhe: application letter, report, resume, notice aur '
          'certificate. Professional document ki pehchaan saaf sabse upar hoti hai - sahi heading, '
          'sahi anuched, sahi sapati, aur ek jaisa format har page par.'),
    ('tbl', ['Document', 'Kab likha jaata hai', 'Zaroori hisse'],
     [['Letter', 'Sikayat ya anumati maangne ke liye', 'Pata, vishay, mukhya text, signature'],
      ['Report', 'Kaam ya trip ka vivaran', 'Title, tithi, tathya, nishkarsh'],
      ['Resume', 'Naukri ya internship ke liye', 'Contact, padhai, kaushal, experience'],
      ['Notice', 'Sabhi ko ek jaankari dena', 'Tithi, samay, sthaan, khaas nirdesh']]),
    ('h2', '2. Styles, theme aur table of contents'),
    ('p', 'Styles sirf "mota ya tirchha" karne ka naam nahi - yeh heading ka darja batate hain. '
          'Heading 1 level ka shirshak, Heading 2 up-shirshak, aur Body Text aam anuched. Jab '
          'styles sahi lagte hain to Table of Contents (TOC) ek click me ban jaata hai, aur page '
          'number khud badalne lagte hain. Theme document ke rang aur font ka poora set ek saath '
          'badal deta hai, isliye poora document ek jaisa dikhta hai.'),
    ('p', 'Kam ki report me aksar aage "Track Changes" aur "Comments" chahiye: track changes se '
          'har badlaav dikhta hai ki kisi ne kya hataya aur kya joda; comments se padhne wala '
          'sawaal likh sakta hai. Aakhir me "Save as PDF" karke bhejo - PDF har computer par waisa '
          'hi khulta hai, font ya layout nahi bigadta.'),
    ('tbl', ['Feature', 'Kaam', 'Kahan kaam aata hai'],
     [['Styles', 'Heading/body ka darja', 'TOC aur ek jaisa format'],
      ['Theme', 'Rang + font ka set', 'Poori report ka look'],
      ['TOC', 'Page number sahit suchi', 'Report aur project'],
      ['Track changes', 'Badlaav dikhana', 'Teacher ke sudhaar'],
      ['Comments', 'Sawaal/note chhodna', 'Group project'],
      ['Save as PDF', 'Layout fix karna', 'Bhejne aur print ke liye']]),
    ('sol', 'Sawaal: Class 9 ka project (20 page) do students mil kar likh rahe hain. batao '
            'kaise format ek jaisa rahega aur TOC automatic kaise baneqa.', '(1) Pehle ek '
            'template file banao: Heading 1 project ka naam, Heading 2 har chapter, Body Text '
            'anuched. (2) Ek theme chuno taaki rang aur font dono students ke computer par ek '
            'jaise rahein. (3) Har chapter ke shirshak par Heading 2 style lagao - usi se TOC '
            'automatic ban jaata hai. (4) Ek student draft likhe, doosra Track Changes on karke '
            'sudhaar kare aur Comments me sawaal chhode. (5) Aakhir me Save as PDF karo taaki '
            'school ke computer par layout na bigde.'),
    ('warn', 'Galti: shirshak ko space dabaakar ya sirf "bold" karke bada kar dena. Aisa karne '
             'par TOC khali dikhega aur navigation nahi chalega. Doosri galti: page number '
             'haath se likhna - page jodte hi poora hisaab bigad jaata hai, isliye footer me '
             'automatic page number lagao.'),
    ('note', 'Yaad rakho: Ctrl+B mota, Ctrl+I tirchha, Ctrl+U rekha, Ctrl+S save, Ctrl+P print. '
             'Aur ek achhi aadat: file ka naam 9-report-science-final.docx - prakar, vishay aur '
             'version saaf dikhe.'),
    ('quiz', 'Heading style ka ek bada faayda?', 'TOC aur navigation apne aap ban jaati hai.'),
    ('quiz', 'PDF bhejna kyun better hai?', 'Har computer par layout aur font ek jaisa dikhta '
             'hai.'),
    ('try', 'Ek page ka resume', 'Apna ek page ka resume banao - Headings me Education, Skills, '
            'Hobbies; 3-3 mudde likho; aakhir me Save as PDF karke file ka naam rakho '
            '9-resume-apna-naam.pdf.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Professional document ke teen gun likho.', 'Saaf shirshak, sahi anuched-vibhaajan, ek '
         'jaisa format.'),
        ('Styles aur theme me farak batao.', 'Style ek anuched ka darja tay karta hai; theme '
         'poore document ke rang aur font badalta hai.'),
        ('TOC kaise automatic banti hai?', 'Headings par style lagane se - Word/TOC unhe padhkar '
         'suchi aur page number khud banata hai.'),
        ('Track changes kyun kaam aata hai?', 'Sudhaar dikhata hai ki kya joda/hataya gaya - '
         'teacher review ke liye.'),
        ('Save as PDF kab karna chahiye?', 'Bhejne ya print karne se pehle - layout fix karne ke '
         'liye.'),
        ('Notice me kya-kya likhna zaroori hai?', 'Tithi, samay, sthaan aur khaas nirdesh.'),
        ('Resume me kaun-kaun se sections hote hain?', 'Contact, Education, Skills, Hobbies/'
         'Experience.'),
        ('Page number haath se likhna galat kyun hai?', 'Page jodne ya hatane par hisaab bigad '
         'jaata hai - automatic footer better hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 4: Spreadsheet - Formulas, Functions and Charts
# --------------------------------------------------------------------------
DEEP[(9, 'school-extra', 'ch04-spreadsheet-functions')] = [
    ('h2', '1. Cell reference - formula ki buniyaad'),
    ('p', 'Spreadsheet ka jaadu cell reference se chalta hai. Relative reference (A1) copy karne '
          'par khisakta hai - ek row neeche le jao to A1 khud A2 ban jaata hai. Absolute '
          'reference ($A$1) chipta nahi - uske aage ka dollar usko baandh deta hai. Aadha dollar '
          'bhi chalta hai: A$1 me row band, column khula. Isliye ek hi formula neeche kheench kar '
          'poori list ka total nikal jaata hai.'),
    ('p', 'Formulas hamesha "=" se shuru hote hain: =A1+B1, =A1*0.18, =(A1-A2)/A2. Cell me '
          'sanket (#DIV/0!, #VALUE!) dikhe to iska matlab formula me kuch galat ho gaya - zero '
          'se bhaag ya text par ganit.'),
    ('tbl', ['Reference', 'Likhne ka tarika', 'Copy karne par'],
     [['Relative', 'A1', 'Badalta hai (A1 -> A2)'],
      ['Absolute', '$A$1', 'Nahi badalta'],
      ['Mixed (row band)', 'A$1', 'Column badalta, row nahi'],
      ['Mixed (column band)', '$A1', 'Row badalta, column nahi']]),
    ('h2', '2. Zaroori functions - SUM se COUNTIF tak'),
    ('p', 'Function ek ready-made formula hai jisme naam aur bracket ke andar range likhni hoti '
          'hai. Range "B2:B21" ka matlab B2 se B21 tak ke saare cell. SUM jodta hai, AVERAGE '
          'ausat nikalta hai, COUNTIF ginti karta hai jab koi shart ho, IF chunav karta hai - '
          '"agar pass hai to Pass warna Fail". Yeh chaar functions school ke result sheet ka '
          'poora hisaab kar dete hain.'),
    ('tbl', ['Function', 'Kaam', 'Udaharan', 'Nateeja'],
     [['SUM', 'Jodna', '=SUM(B2:B21)', 'poore class ke marks'],
      ['AVERAGE', 'Ausat', '=AVERAGE(B2:B21)', 'class average'],
      ['MAX / MIN', 'Sabse zyada / kam', '=MAX(B2:B21)', 'topper ke marks'],
      ['COUNTIF', 'Shart ke saath ginti', '=COUNTIF(B2:B21,">=60")', 'kitne pass'],
      ['IF', 'Chunav', '=IF(B2>=33,"Pass","Fail")', 'har student ka result'],
      ['ROUND', 'Gol karna', '=ROUND(C2,1)', 'ek dashamlav tak']]),
    ('sol', 'Sawaal: B2:B21 me 20 students ke marks hain. Pass 33 se zyada, aur pass waalon ka '
            'average nikalna hai. Steps likho.', '(1) C2 me likho =IF(B2>=33,"Pass","Fail") aur '
            'ko neeche C21 tak kheench do - har student ka result. (2) Pass ki ginti: '
            '=COUNTIF(B2:B21,">=33"). (3) Pass waalon ka total: =SUMIF(B2:B21,">=33",B2:B21). '
            '(4) Average: pass ki ginti se total ko bhaag do, ya seedha (5) =AVERAGEIF(B2:B21,'
            '">=33"). (6) Aakhir me data ko select karke Insert > Bar chart se result ka chart '
            'banao.'),
    ('warn', 'Galti: total ke liye ek-ek cell jodte jaana (=B2+B3+B4...) - 100 students par 100 '
             'cell likhne padenge, aur list badalne par formula toot jayega. Badi range ke liye '
             'hamesha SUM(range) use karo. Doosri galti: percentage me absolute reference na '
             'lagana - neeche kheenchte hi sab total cell par se khisak jaata hai, isliye total '
             'cell ko $B$22 banao.'),
    ('note', 'Yaad rakho: chart chunne ka niyam - hisse dikhane hain to pie, badlav dikhana hai '
             'to line, tulna karni hai to bar/column. Ek hi chart me zyada cheezein na thuso; '
             'title, axis aur legend zaroor lagao.'),
    ('quiz', '=$A$1 aur =A1 me kya farak hai?', '$A$1 copy par nahi badalta; A1 khisakta hai.'),
    ('quiz', 'Kitne students 60 se zyada laaye - kaunsa function?', 'COUNTIF(range,">=60").'),
    ('try', 'Result sheet', 'Apni class ke 10 dosti ya apne 10 test marks ki sheet banao: total, '
            'average, sabse zyada, pass ginti, aur ek bar chart. Formula bhi copy karke likho.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Relative aur absolute reference me farak batao.', 'Relative copy par badalta hai; '
         'absolute ($) chipta rehta hai.'),
        ('Formula hamesha kis chinh se shuru hota hai?', '= (barabar) se.'),
        ('=SUM(B2:B10) kya karta hai?', 'B2 se B10 tak ke saare marks jodta hai.'),
        ('COUNTIF aur IF me farak likho.', 'COUNTIF shart par ginti karta hai; IF shart ke hisaab '
         'se ek value chunta hai.'),
        ('#DIV/0! error kab aata hai?', 'Jab kisi cell ko zero se bhaag diya jaaye.'),
        ('Pie chart kab use karte hain?', 'Jab poore ke hisse dikhane hote hain (jaise 100 me '
         'kitne percent).'),
        ('Budget sheet me percentage ka formula likho.', '=(kharach/total)*100, total cell '
         'absolute ($B$22).'),
        ('Ek chart me title aur legend kyun lagate hain?', 'Taaki padhne wale ko pata chale '
         'chart kya dikha raha hai aur kaun sa rang kis cheez ka hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 5: Database Basics and DBMS
# --------------------------------------------------------------------------
DEEP[(9, 'school-extra', 'ch05-database-basics')] = [
    ('h2', '1. Database - sangathit data ka bhandaar'),
    ('p', 'Database ek aisa bhandaar hai jahan data is tarah rakha jaata hai ki usko dhondhna, '
          'badalna aur surakshit rakhna aasan ho. Library ka udaharan lo: agar kitaabein is '
          'tarah rakhi jaayein ki naam, lekhak aur vishay se turant mil jaayein - wahi database '
          'hai. Kagaz ke register se database ka farak yahi hai ki computer record ko seconds me '
          'dhoondh leta hai.'),
    ('p', 'Database me data table ke roop me rehta hai. Table ke column ko field kehte hain aur '
          'row ko record. Har record kisi ek vyakti ya cheez ke bare me hota hoon - jaise ek '
          'student ka roll number, naam, class aur marks. DBMS woh software hai jo yeh tables '
          'banata, unme data daalta aur query chalata hai: MySQL, MS Access, PostgreSQL.'),
    ('tbl', ['Shabd', 'Matlab', 'Udaharan'],
     [['Database', 'Sangathit data ka sangrah', 'School ka poora record'],
      ['Table', 'Ek hi vishay ka data', 'students table'],
      ['Field (column)', 'Ek khoobi/gun', 'naam, class, marks'],
      ['Record (row)', 'Ek vyakti ka poora vivaran', 'Roll 12, Aisha, 9-A, 78'],
      ['Primary key', 'Har record ki alag pehchaan', 'roll_no'],
      ['Query', 'Database se sawaal', 'SELECT * FROM students WHERE marks>60'],
      ['DBMS', 'Database chalane wala software', 'MySQL, MS Access']]),
    ('h2', '2. Primary key, query aur DBMS ke faayde'),
    ('p', 'Primary key woh field hai jiski value table me kabhi dohraai nahi jaati - jaise roll '
          'number ya aadhaar number. Isi se pata chalta hai ki kaun sa record kiska hai. Query '
          'puchne ki bhasha SQL hai: SELECT (kya dikhana hai), FROM (kis table se), WHERE (kis '
          'shart par). SQL ek hi line me saikdon record chhaant deti hai, jo register se namumkin '
          'tha.'),
    ('tbl', ['Faayda', 'Matlab'],
     [['Speed', 'Seconds me record mil jaata hai'],
      ['Sharing', 'Ek hi data par kai log kaam kar sakte hain'],
      ['Suraksha', 'Password aur permission se data safe'],
      ['Kam duplicate', 'Ek jagah badlao, sab jagah dikhta hai'],
      ['Backup', 'Ek command me poora data surakshit']]),
    ('sol', 'Sawaal: School ko aisa table chahiye jisme students ka record, aur ek aur table '
            'jisme unke marks ho. Fields socho aur primary key chuno.', '(1) Pehla table '
            'students: roll_no (primary key), naam, class, section, phone. (2) Doosra table '
            'marks: roll_no, subject, term, marks. (3) Yahan roll_no students ka primary key '
            'hai; marks table me woh "foreign key" ban jaata hai - isi se dono table jude rehte '
            'hain. (4) Naam ko primary key na banao, kyunki do bachchon ka naam same ho sakta '
            'hai - lekin roll number kabhi nahi dohraata. (5) Query se ek hi line me answer: '
            'SELECT naam, marks FROM students, marks WHERE students.roll_no = marks.roll_no '
            'AND marks.marks > 60.'),
    ('warn', 'Galti: ek hi bade table me sab kuch thoos dena - naam, subject, teacher, marks - '
             'jisse data baar-baar dohrata hai. Doosri galti: bina primary key ke table banana; '
             'phir do sau records me pata nahi chalega ki kaun kiska hai. Teesri galti: query me '
             'WHERE bhool jaana - bina shart ki SELECT poori table dikha degi.'),
    ('note', 'Yaad rakho: table = vishay, row = record (ek vyakti), column = field (ek gun), '
             'primary key = alag pehchaan. SQL ke teen shabd yaad rakho: SELECT ... FROM ... '
             'WHERE.'),
    ('quiz', 'Record aur field me farak bataao.', 'Record ek row (ek vyakti ka poora vivaran); '
             'field ek column (ek khoobi).'),
    ('quiz', 'Primary key kaisi value honi chahiye?', 'Alag-alag (unique) aur khaali nahi.'),
    ('try', 'Apna table banao', 'Kagaz par "mera school bag" ka table banao: item, prakaar, '
            'kitne hain, kahan rakha hai - 8 record likho aur ek field ko primary key chuno.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Database kya hai? Ek udaharan do.', 'Sangathit data ka bhandaar jahan dhondhna-badalna '
         'aasan ho - school ka student record.'),
        ('Table, record aur field ko ek-ek line me samjhao.', 'Table ek vishay ka data; record '
         'Ek vyakti ka vivaran (row); field ek khoobi (column).'),
        ('Primary key kab kaam nahi aayegi?', 'Jab uski value dohraane lage - jaise naam.'),
        ('DBMS ke teen faayde likho.', 'Speed, sharing, suraksha.'),
        ('SQL me SELECT, FROM, WHERE ka kya kaam hai?', 'Kya dikhana hai, kis table se, kis '
         'shart par.'),
        ('Query se kya hota hai?', 'Data se sawaal puchhne par turant sahi record milta hai.'),
        ('Foreign key kya batati hai?', 'Do table ke record ka rishta - jaise marks wala '
         'roll_no students table se juda hai.'),
        ('Kagaz ke register se database kahan behtar hai?', 'Dhoondhna, badalna, backup aur '
         'duplicate rokna - sab aasan aur surakshit.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 6: Web Basics - HTML and Web Design
# --------------------------------------------------------------------------
DEEP[(9, 'school-extra', 'ch06-web-html-basics')] = [
    ('h2', '1. Web page kaise banta hai - HTML ki bhasha'),
    ('p', 'Website ek aisi jagah hai jahan pages internet par padhe jaate hain, aur har page ki '
          'bhasha HTML (HyperText Markup Language) hai. HTML ek "markup" bhasha hai - isme '
          'calculation nahi hoti, sirf yeh batate hain ki kaunsa hissa heading hai, kaunsa '
          'anuched, kahan image, kahan link. Browser HTML ko padhkar sundar page bana deta hai.'),
    ('p', 'HTML me likhai "tag" ke andar hoti hai: <h1>Mera School</h1>. Tag aksar jode me '
          'hote hain - khulne wala <h1> aur band karne wala </h1>. Jo text in dono ke beech '
          'likha hai, usi par asar padta hai.'),
    ('tbl', ['Tag', 'Kaam', 'Udaharan'],
     [['<h1>', 'Sabse bada shirshak', '<h1>Mera School</h1>'],
      ['<h2>', 'Chhota up-shirshak', '<h2>Meri Class</h2>'],
      ['<p>', 'Anuched', '<p>Main class 9 me padhta hoon.</p>'],
      ['<img>', 'Photo lagana', '<img src="school.jpg">'],
      ['<a>', 'Link banana', '<a href="page2.html">Aage</a>'],
      ['<ul><li>', 'Bullet list', '<ul><li>Padhai</li></ul>'],
      ['<br>', 'Nayi line', 'Padhai<br>Khel']]),
    ('h2', '2. Page ka dhancha aur pehla page'),
    ('p', 'Har page ka ek tay dhancha hota hai: <html> ke andar <head> aur <body>. <head> me '
          'page ka title aur jaankari rehti hai - woh hissa screen par nahi dikhta. <body> me '
          'woh sab likha jaata hai jo dikhna chahiye: heading, anuched, image aur link. Website '
          'ka pehla page hamesha index.html hota hai - browser sabse pehle yahi file kholta '
          'hai.'),
    ('p', 'Link do prakar ke hote hain: bhitari link (usi website ke doosre page par, jaise '
          'page2.html) aur bahari link (doosri website par, poora pata likhna padta hai - '
          'https://...). Image ke saath alt likhna zaroori hai: agar photo na khule to uski '
          'jagah woh likhaai dikhti hai, aur screen-reader se padhne wale ko bhi kaam aata hai.'),
    ('sol', 'Sawaal: Apne bare me ek page banao jisme shirshak, ek anuched, ek list aur ek link '
            'ho - poora code likho.', '(1) Pehli line: <html> - page shuru. (2) Uske andar '
            '<head><title>Mera Parichay</title></head> - tab par naam dikhega. (3) Phir <body> '
            'kholo. (4) <h1>Mera Parichay</h1> - bada shirshak. (5) <p>Main class 9 ka '
            'student hoon...</p> - anuched. (6) <ul><li>Khel</li><li>Sangeet</li></ul> - list. '
            '(7) <a href="https://ncert.nic.in">NCERT ki site</a> - link. (8) Aakhir me </body> '
            'aur </html> band karo. (9) File ko index.html naam se save karke browser me kholo.'),
    ('warn', 'Galti: band karne wala tag bhool jaana (<h1> likhna par </h1> nahi) - phir poora '
             'page bada dikhta hai. Doosri galti: file ka naam Index.HTML ya index.txt rakhna; '
             'naam index.html hi chahiye. Teesri galti: link me sirf "www.site.com" likhna - '
             'bahari link me https:// lagana zaroori hai, warna browser usko apni file samajh '
             'sakta hai.'),
    ('note', 'Yaad rakho: HTML me teen cheezein hamesha yaad rakho - tag jode me, head me '
             'jaankari, body me dikhne wala saaman. Aur pehli file ka naam index.html.'),
    ('quiz', 'HTML ka poora naam kya hai?', 'HyperText Markup Language.'),
    ('quiz', 'Page ka title kaunse tag me likha jaata hai?', '<title> - aur woh <head> ke andar '
             'rehta hai.'),
    ('try', 'Apna page banao', 'Notepad me apne school ka ek page likho - heading, anuched, 3 '
            'bullet, ek image aur ek link; index.html naam se save karke browser me kholo aur '
            'doston ko dikhao.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('HTML kya hai?', 'Web page likhne ki markup bhasha - jaankari ko tag me dhaalti hai.'),
        ('Tag ke khulne aur band hone ka udaharan likho.', '<p>namaste</p> - beech ka text '
         'anuched banta hai.'),
        ('head aur body me farak batao.', 'head me title/jaankari (dikhta nahi); body me '
         'dikhne wala saaman.'),
        ('Link ka tag likho.', '<a href="page2.html">Aage chalo</a>'),
        ('Image ka tag aur usme zaroori gun likho.', '<img src="photo.jpg" alt="school">'),
        ('index.html naam kyun khaas hai?', 'Browser website ka pehla page isi naam se kholta '
         'hai.'),
        ('alt text kyun lagate hain?', 'Image na khule to likhaai dikhti hai; screen-reader '
         'bhi padh leta hai.'),
        ('List ke do tag likho.', '<ul> bullet list aur <li> list ka item.'),
    ]),
]
