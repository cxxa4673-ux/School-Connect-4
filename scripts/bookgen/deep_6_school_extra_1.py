#!/usr/bin/env python3
"""
deep_6_school_extra_1.py - Class 6 School Extra (Computer/IT), chapter 1-8.

Computer system, input-output, memory, MS Word, MS Excel, internet-email,
cyber safety aur Scratch - sab ka full explanation tables, solved udaharan,
galatfehmi ki warning, FAQ aur abhyas ke saath.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Chapter 1: Computer System
# --------------------------------------------------------------------------
DEEP[(6, 'school-extra', 'ch01-computer-system')] = [
    ('h2', '1. Computer system ke teen hisse'),
    ('p', 'Computer ek machine hai jo humari baat (data) leti hai, us par kaam karti hai aur natija (output) '
          'dikhati hai. Par computer akela kaam nahi karta - uske liye teen cheezein milni chahiye: '
          'hardware, software aur peopleware. Isi teen ke jode ko computer system kehte hain.'),
    ('tbl', ['Hissa', 'Kya hai', 'Udaharan'],
     [['Hardware', 'dikhne-chhoone wale hisse', 'monitor, CPU, keyboard, mouse, printer'],
      ['Software', 'program/instructions jo kaam karate hain', 'Windows, MS Word, Paint, browser'],
      ['Peopleware', 'log jo computer chalate hain', 'student, teacher, programmer, operator']]),
    ('p', 'In teeno ka apna-apna kaam hai. Hardware bin software ke bas ek dhaanche (box) jaisa hai; software '
          'bin hardware ke chal hi nahi sakta (jahan chalega hi nahi); aur dono ko chalane ke liye insaan '
          'chahiye. Isi liye teeno ek team ki tarah kaam karte hain.'),
    ('h2', '2. Hardware ke do bade hisse'),
    ('p', 'Hardware ko do hisson me baant sakte hain: andar ke hisse (internal) aur bahar ke hisse '
          '(external). Monitor, keyboard, mouse, speaker aam taur par bahar lagte hain; CPU, RAM, hard disk, '
          'motherboard computer ke andar rehte hain.'),
    ('p', 'Dhyan do: CPU koi "box" ka naam nahi, wo processor (dimag) ka naam hai. Par aam bol-chaal me log '
          'CPU ke dabbe ko hi CPU keh dete hain - jisme processor, RAM aur storage sab andar hote hain.'),
    ('tbl', ['Hissa', 'Kaam', 'Kahan'],
     [['Processor (CPU)', 'sochne-hisaab karne wala dimag', 'andar'],
      ['RAM', 'chalte time ka aarzi yaad-aash', 'andar'],
      ['Hard disk', 'saari files ka pakka store', 'andar'],
      ['Monitor', 'natija dikhata hai', 'bahar'],
      ['Keyboard/mouse', 'humara data leta hai', 'bahar']]),
    ('h2', '3. Software ke prakar'),
    ('p', 'Software do prakar ka hota hai: system software (jo computer ko chalata hai - jaise Windows, '
          'Linux) aur application software (jo humara kaam karta hai - jaise MS Word, Paint, game). System '
          'software bina application nahi chalti; aur application software bina system ke install nahi hoti.'),
    ('tbl', ['Prakar', 'Kaam', 'Udaharan'],
     [['System software', 'computer ko chalana aur sambhalna', 'Windows, Linux, Android'],
      ['Application software', 'user ka kaam karna', 'MS Word, MS Excel, Paint, game, browser'],
      ['Utility software', 'computer ki dekhbhal', 'antivirus, disk cleanup, backup']]),
    ('sol', 'Sawaal: Hardware, software aur peopleware ko ek udaharan se samjhao.',
     '(1) Maan lo tum computer par ek drawing banao. (2) Hardware: monitor par drawing dikh rahi hai, mouse '
     'se line khich raha ho. (3) Software: Paint program jo mouse ki line ko screen par laata hai. '
     '(4) Peopleware: tum - jo soch kar line khich rahe ho. (5) Ant me likho: teeno ke bina drawing poori '
     'nahi hoti.'),
    ('warn', 'Galti: ye kehna ki "computer khud kaam karta hai". Computer sirf batayi hui baat bahut tez '
             'karta hai - asli soch aur faisla insaan ka hota hai. Isi liye peopleware bhi ek hissa hai.'),
    ('note', 'Yaad rakho: RAM "volatile" hoti hai - bijli jate hi uska data chala jata hai. Isliye kaam '
             'karte waqt file save karte rehna chahiye, warna mehnat barbaad ho sakti hai.'),
    ('quiz', 'CPU ka asli kaam kya hai?', 'Sochna, hisaab karna aur saare kaam ko control karna.'),
    ('quiz', 'Windows kaunsa software hai?', 'System software (operating system).'),
    ('try', 'Computer ke hisse gino', 'Computer lab me jaakar 8 hisse likho jo tum dekh sakte ho (bahar ke) '
            'aur 3 hisse jo andar hote hain. Ant me likho: inme se kaun-kaun hardware hai aur kaun-kaun '
            'software.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Computer system ke teen hisse kya hain?', 'Hardware, software aur peopleware.'),
        ('Hardware kise kehte hain?', 'Computer ke dikhne-chhoone wale hisse - monitor, CPU, keyboard.'),
        ('Software ke do prakar likho.', 'System software aur application software.'),
        ('RAM aur hard disk me farak likho.', 'RAM aarzi yaad hai (bijli jane par khatam), hard disk pakka '
         'store hai - files save rehti hain.'),
        ('Peopleware ka ek udaharan do.', 'Student, teacher ya programmer jo computer chalata hai.'),
        ('Bina software computer kaisa hai?', 'Sirf ek dhaancha - kuch kaam nahi kar sakta.'),
    ]),
    ('ex', 'Aur abhyas: aur bhi sawaal', [
        ('Operating system ka kaam kya hai?', 'Computer ko chalana aur baaki software ko chalaane dena.'),
        ('Ek system software aur ek application software likho.', 'Windows - system; MS Word - application.'),
        ('Computer ka "dimag" kise kehte hain?', 'Processor (CPU).'),
        ('Antivirus kaunsa software hai?', 'Utility software.'),
        ('Ek line likho: computer system ka fayda kya hai?', 'Tez kaam, sahi hisaab aur files sambhal kar '
         'rakhna.'),
        ('Computer ke do bahar ke hisse likho jo input dete hain.', 'Keyboard aur mouse.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 2: Input and Output Devices
# --------------------------------------------------------------------------
DEEP[(6, 'school-extra', 'ch02-input-output-devices')] = [
    ('h2', '1. Input aur output ka matlab'),
    ('p', 'Input ka matlab hai "andar dena" - jo cheez hum computer ko dete hain (aawaz, akshar, photo, '
          'click). Output ka matlab hai "bahar aana" - jo computer humein dikhata ya sunata hai (screen par '
          'text, print, awaaz).'),
    ('p', 'Jo device input deta hai use input device kehte hain, aur jo natija dikhata hai use output device. '
          'Jaise keyboard par type karna input hai, aur monitor par wo akshar chhapna output hai.'),
    ('tbl', ['Device', 'Kaam', 'Input ya Output'],
     [['Keyboard', 'akshar aur number type karna', 'Input'],
      ['Mouse', 'pointer ghumana aur click karna', 'Input'],
      ['Scanner', 'kaagaz ki photo computer me daalna', 'Input'],
      ['Microphone', 'aawaz computer me daalna', 'Input'],
      ['Monitor', 'screen par dikhana', 'Output'],
      ['Printer', 'kaagaz par chhapna', 'Output'],
      ['Speaker', 'awaaz sunana', 'Output'],
      ['Headphone', 'khaas kar sunana', 'Output']]),
    ('h2', '2. Kuch device dono kaam ke hain'),
    ('p', 'Kuch device input aur output dono ka kaam karte hain. Touch screen par tum ungli se click bhi '
          'karte ho (input) aur us par likha dekhte bhi ho (output). Modem internet se data bhejta aur leta '
          'dono hai. Isi liye inhe "input-output device" ya "I/O device" kehte hain.'),
    ('tbl', ['Device', 'Input kaam', 'Output kaam'],
     [['Touch screen', 'ungli se click/draw', 'screen par dikhana'],
      ['Modem/router', 'internet se data lena', 'data bhejna'],
      ['Printer-cum-scanner', 'scan karna', 'print karna'],
      ['Headset', 'mic se bolna', 'speaker se sunna']]),
    ('h2', '3. Sahi device chunna'),
    ('p', 'Kaam ke hisaab se device chunte hain. Baljeet ko awaaz record karni hai to microphone; Anita ko '
          'purana certificate computer me daalna hai to scanner; ghar par film dekhni hai to speaker/monitor '
          'chahiye. Password ya typing ke liye keyboard, aur design/cursor ke liye mouse.'),
    ('sol', 'Sawaal: Ek kaam batao jisme ek input aur do output devices lagein.',
     '(1) Kaam: teacher ne class ke project ki report likhi. (2) Input: keyboard se report type ki. (3) '
     'Output 1: monitor par report dikhi. (4) Output 2: printer se report chhapi. (5) Ant me likho: isi '
     'tarah input-output milkar kaam pura karte hain.'),
    ('warn', 'Galti: printer ko input samajhna. Printer ka kaam sirf chhaapna hai - wo computer se natija '
             'leta hai, isliye output hai. Input wahi hota hai jo hum computer ko dete hain.'),
    ('note', 'Yaad rakho: "GIGO" - Garbage In, Garbage Out. Agar input hi galat hoga to output bhi galat '
             'aayega. Isliye type karne se pehle check karo.'),
    ('quiz', 'Scanner input hai ya output?', 'Input - wo kaagaz ki tasveer computer me daalta hai.'),
    ('quiz', 'Do output device ke naam likho.', 'Monitor aur printer (ya speaker, headphone).'),
    ('try', 'Input-output ki jodi', 'Apne computer lab me 10 device dhoondho aur unki table banao: naam | '
            'input/output/dono | ek line kyun. Ant me likho: sabse zyada kya mila - input ya output?'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Input device kise kehte hain?', 'Wo device jo computer ko data ya instruction deta hai.'),
        ('Output device kise kehte hain?', 'Wo device jo computer ke kaam ka natija dikhata/sunata hai.'),
        ('Keyboard input kyun hai?', 'Kyunki usse hum akshar aur number computer ko dete hain.'),
        ('Microphone ka kaam kya hai?', 'Aawaz ko computer me daalna (record karna).'),
        ('Touch screen ko I/O device kyun kehte hain?', 'Kyunki wo input (touch/click) aur output (dikhana) '
         'dono karta hai.'),
        ('Ek input aur ek output device ki jodi likho.', 'Keyboard (input) aur monitor (output).'),
    ]),
    ('ex', 'Aur abhyas: practical soch', [
        ('Photo computer me daalne ke liye kaunsa device chahiye?', 'Scanner (ya camera).'),
        ('Gaana sunne ke liye kaunsa device chahiye?', 'Speaker ya headphone.'),
        ('Bina monitor computer chal sakta hai?', 'Chal to sakta hai par natija dekhna mushkil hai - output '
         'device zaroori hai.'),
        ('Projector kaunsi device hai?', 'Output - badi screen par dikhata hai.'),
        ('Joystick kaunsa device hai aur kahan use hota hai?', 'Input - gaming me.'),
        ('Ek line likho: GIGO ka matlab?', 'Agar input galat hai to output bhi galat hoga.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 3: Memory and Storage
# --------------------------------------------------------------------------
DEEP[(6, 'school-extra', 'ch03-memory-storage')] = [
    ('h2', '1. Memory aur storage me farak'),
    ('p', 'Memory aur storage dono "yaad rakhne" ke liye hote hain, par kaam alag hai. Memory (RAM) '
          'computer ke kaam karte waqt ki aarzi jagah hai - tez hai, par bijli jate hi khali ho jaati hai. '
          'Storage (hard disk, pen drive) pakki jagah hai - bijli jane par bhi file wahin rehti hai.'),
    ('p', 'Socho: RAM tumhari desk hai jahan tum abhi padh rahe ho; storage almari hai jahan books chiran '
          'rehti hain. Kaam ke liye kitaab desk par laani padti hai (RAM me aani), kaam khatam hone par '
          'wapis almari me rakhni padti hai (save karna).'),
    ('tbl', ['Adhaar', 'Memory (RAM)', 'Storage (hard disk/pen drive)'],
     [['Rafta (speed)', 'bahut tez', 'tez par RAM se dheemi'],
      ['Bijli jane par', 'data mit jaata hai', 'data bacha rehta hai'],
      ['Kaam', 'chal rahe programs ko rakhti hai', 'files aur software ko rakhta hai'],
      ['Udaharan', 'RAM chip', 'hard disk, SSD, pen drive, CD, memory card']]),
    ('h2', '2. Storage ke prakar'),
    ('p', 'Storage ke andar wale (internal) aur bahar wale (external) prakar hote hain. Internal hard disk '
          'computer ke andar hi hoti hai; pen drive, memory card aur external hard disk bahar se lagte hain '
          'aur ek computer se doosre me data le jaate hain.'),
    ('tbl', ['Store', 'Kitna data', 'Khaas baat'],
     [['Hard disk', 'bahut zyada (GB/TB)', 'computer ke andar - pakka store'],
      ['SSD', 'bahut zyada', 'hard disk se tez, sasti nahi'],
      ['Pen drive', 'kaafi (GB)', 'jeb me - data ek jagah se doosri'],
      ['Memory card', 'kaafi', 'mobile/camera me'],
      ['CD/DVD', 'kam', 'purana tarika - aaj bahut kam use']]),
    ('h2', '3. Memory ki naap'),
    ('p', 'Data ki jagah naapne ke liye units hote hain: bit (sabse chhoti - 0 ya 1), byte (8 bit), '
          'kilobyte (KB), megabyte (MB), gigabyte (GB) aur terabyte (TB). Aaj ki files badi hoti hain - ek '
          'film GB me, ek photo MB me, ek text file KB me.'),
    ('tbl', ['Unit', 'Kitna'],
     [['1 byte', '8 bits'],
      ['1 KB', '1024 bytes'],
      ['1 MB', '1024 KB'],
      ['1 GB', '1024 MB'],
      ['1 TB', '1024 GB']]),
    ('sol', 'Sawaal: Isliye kehte hain ki RAM "volatile" hai - ek udaharan se samjhao.',
     '(1) Tumne 1 ghanta ka assignment likha. (2) Save nahi kiya. (3) Achanak bijli chali gayi ya computer '
     'band ho gaya. (4) Kyunki kaam RAM me hi tha, sab mit gaya - isi ko volatile kehte hain. (5) Sabak: har '
     'thodi der me Ctrl+S (save) karte raho.'),
    ('warn', 'Galti: "memory" aur "storage" ko ek hi samajhna. RAM ki jagah file save nahi rehti - storage '
             'me rehti hai. Isliye computer ki speed RAM se badhti hai aur "jagah" storage se.'),
    ('note', 'Yaad rakho: 1 byte = 8 bits. "Bit" sabse chhota data hai aur sirf 0 ya 1 hota hai. Computer ki '
             'saari doodh - gaana, film, photo - inhi 0-1 me likhi hoti hai.'),
    ('quiz', 'RAM volatile kyun kehte hain?', 'Kyunki bijli jate hi uska data mit jaata hai.'),
    ('quiz', '1 GB me kitne MB hote hain?', '1024 MB.'),
    ('try', 'Mera storage plan', 'Apne ghar ki 5 files likho (project, photo, gaana, film, notes) aur unke '
            'saamne likho: kitni jagah lagegi - KB, MB ya GB? Ant me likho: isse kam jagah wala pen drive '
            'kaunsa chahiye.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Memory aur storage me farak likho.', 'Memory aarzi aur tez hai (RAM), storage pakka aur bada hai '
         '(hard disk/pen drive).'),
        ('RAM ka kaam kya hai?', 'Chalte waqt programs aur data ko rakhna - tez kaam ke liye.'),
        ('Storage ke do prakar likho.', 'Internal (hard disk, SSD) aur external (pen drive, memory card).'),
        ('Pen drive ka fayda kya hai?', 'Jeb me data ek computer se doosre le jaana.'),
        ('1 byte me kitne bits hote hain?', '8 bits.'),
        ('Data ko save karne ke liye kaunsa button/key use karte hain?', 'Control+S (Ctrl+S) ya Save icon.'),
    ]),
    ('ex', 'Aur abhyas: choose karo sahi store', [
        ('Film computer se mobile me le jaani hai - kaunsa store?', 'Memory card ya pen drive (adapter ke '
         'saath).'),
        ('Computer chalane ke liye kaunsi memory zaroori hai?', 'RAM.'),
        ('Photo camera se computer me laane ke liye?', 'Memory card reader / USB cable.'),
        ('8 GB ka 5MB wali kitni photos rakhega (approx)?', 'Lgbhag 1600 - jo 8*1024/5 hota hai.'),
        ('Ek line likho: backup ka matlab?', 'Zaroori files ki doosri copy doosri jagah rakhna.'),
        ('Bijli jane par kya bachta hai - RAM ya hard disk?', 'Hard disk (storage) ka data bacha rehta hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 4: MS Word
# --------------------------------------------------------------------------
DEEP[(6, 'school-extra', 'ch04-ms-word')] = [
    ('h2', '1. Word processing kya hai?'),
    ('p', 'Word processing ka matlab hai computer par likhna, sudharna aur sundar banana. MS Word ek '
          'application software hai jisme hum letter, story, notice, project report aur poster banaa sakte '
          'hain. Ye typewriter ka aadhunik roop hai - galti ho to mita do, line aage-peeche kar do, rang aur '
          'size badal do.'),
    ('p', 'MS Word kholne par ek khali page (document) dikhta hai. Us par cursor (chamakti lakeer) hoti '
          'hai; wahin se likhna shuru karte hain. File ka naam dena "Save" karna kehlata hai.'),
    ('tbl', ['Kaam', 'Shortcut', 'Kaam kaise hota hai'],
     [['Naya document', 'Ctrl+N', 'khali page kholna'],
      ['Save', 'Ctrl+S', 'file ka naam dekar bachana'],
      ['Cut', 'Ctrl+X', 'text hata kar kahin aur chipkana'],
      ['Copy', 'Ctrl+C', 'mater ki copy banana'],
      ['Paste', 'Ctrl+V', 'copy ki hui cheez chipkana'],
      ['Undo', 'Ctrl+Z', 'galti wapas - undo'],
      ['Bold/Italic', 'Ctrl+B / Ctrl+I', 'moti / tirchhi likhna']]),
    ('h2', '2. Formatting - text ko sundar banana'),
    ('p', 'Font aur size badalna, bold-italic-underline lagana, rang dena, alignment (left, center, right, '
          'justify) karna - in sab ko formatting kehte hain. Word me "Home" tab par ye saare option milte '
          'hain. Heading bade akshron me, paragraph chhote akshron me - isse document padhne me aasan lagta '
          'hai.'),
    ('tbl', ['Formatting', 'Kaam', 'Kahan'],
     [['Font aur Size', 'akshar ka roop aur bada-chhota', 'Home tab'],
      ['Bold/Italic/Underline', 'zaroori baat ujagar karna', 'Home tab'],
      ['Alignment', 'line ko left/center/right set karna', 'Home tab'],
      ['Bullets/Numbering', 'list banana', 'Home tab'],
      ['Insert Picture/Table', 'photo aur table jodna', 'Insert tab'],
      ['Print/Preview', 'kaagaz par chhapna - pehle dekho', 'File > Print']]),
    ('h2', '3. Document sambhalna'),
    ('p', 'Kaam khatam hone par file ko naam dekar save karo (jaise "mera-project.docx" / .docx word file '
          'ka aam type hai). Ctrl+P se print kar sakte ho. Galat kuch ho jaye to Ctrl+Z se undo, aur '
          'Ctrl+Y se redo kar sakte ho.'),
    ('p', 'Bade document ke liye spelling check (Review tab > Spelling) chalana chahiye. Word galat shabd ke '
          'neeche laal lakeer dikhata hai. Isse report theek aur saaf dikhti hai.'),
    ('sol', 'Sawaal: Notice banana hai jo center me heading aur neeche left-aligned points ke saath ho - '
            'steps likho.',
     '(1) Ctrl+N se naya document kholo. (2) Heading likho, select karo, Ctrl+B (bold) aur center alignment '
     'lagao. (3) Agli line me date aur neeche heading likho. (4) Points type karo aur unhe select kar '
     'kar bullet lagao. (5) Sabko check kar kar Ctrl+S se save karo. (6) Ctrl+P se print preview dekho.'),
    ('warn', 'Galti: kaam khatam hone par sirf band kar dena - save na karna. Aur ek galti: poora text '
             'select karke formatting lagana, jisse sirf ek line moti karni thi. Isliye pehle text select '
             'karo, phir formatting.'),
    ('note', 'Yaad rakho: MS Word ki file ka extension .docx hota hai. Bahut purani file .doc me hoti thi. '
             'Extension se pata chalta hai file kaunse program ki hai.'),
    ('quiz', 'MS Word kya hai?', 'Ek word processing (application) software - likhne aur document banane '
            'ke liye.'),
    ('quiz', 'Undo ka shortcut kya hai?', 'Ctrl+Z.'),
    ('try', 'Mera pehla document', 'MS Word kholo aur ek "Safai Abhiyan" notice banao: heading bold aur '
            'center me, 3-4 points bullet me, neeche apna naam aur class. Save karke print preview dekho.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Word processing ka matlab kya hai?', 'Computer par likhna, sudharna aur document ko sundar banana.'),
        ('Save aur Save As me farak likho.', 'Save usi jagah bachata hai; Save As naye naam/jagah se copy '
         'banata hai.'),
        ('Bold, Italic aur Underline ka kaam likho.', 'Bold moti, italic tirchhi, underline ke neeche line - '
         'zaroori baat ujagar karne ke liye.'),
        ('Alignment ke chaar prakar likho.', 'Left, center, right aur justify.'),
        ('Word me photo kaise daalte hain?', 'Insert tab > Pictures se.'),
        ('Document ka extension kya hota hai?', '.docx (naya Word format).'),
    ]),
    ('ex', 'Aur abhyas: shortcut yaad karo', [
        ('Copy ka shortcut?', 'Ctrl+C.'),
        ('Paste ka shortcut?', 'Ctrl+V.'),
        ('Naya document kholne ka shortcut?', 'Ctrl+N.'),
        ('Print ka shortcut?', 'Ctrl+P.'),
        ('Cut aur Copy me farak likho.', 'Cut me text hata jaata hai, Copy me original wahin rehta hai.'),
        ('Ek line likho: spelling check ka fayda?', 'Galat spelling pakad kar document saaf aur theek banata '
         'hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 5: MS Excel
# --------------------------------------------------------------------------
DEEP[(6, 'school-extra', 'ch05-ms-excel')] = [
    ('h2', '1. Spreadsheet kya hai?'),
    ('p', 'MS Excel ek spreadsheet software hai - isme kaam hota hai rows (line, 1 se neeche) aur columns '
          '(khada, A se aage) ki jali (grid) par. Is jali ke chhote box ko cell kehte hain - jaise A1, B3, '
          'D7. Har cell me number, shabd ya formula likha ja sakta hai.'),
    ('p', 'Spreadsheet ka fayda: aankdon (numbers) ka hisaab, chart aur list banana. Expense, marks, '
          'inventory - sab isi me sundar table me likh sakte ho.'),
    ('tbl', ['Shabd', 'Matlab', 'Udaharan'],
     [['Row', 'khadi safline - number wali', '1, 2, 3...'],
      ['Column', 'khada hissa - letter wala', 'A, B, C...'],
      ['Cell', 'row aur column ka milne ka box', 'A1, C5'],
      ['Range', 'cells ka jhund', 'A1:A10'],
      ['Formula', 'khud hisaab karne ka niyam', '=SUM(A1:A5)']]),
    ('h2', '2. Formula - Excel ki jaan'),
    ('p', 'Formula hamesha "=" se shuru hota hai. Jaise =A1+B1 aa jayega. Sabse aam formulas: SUM (jod), '
          'AVERAGE (ausat), MAX (sabse bada), MIN (sabse chhota) aur COUNT (kitne number hai). Formula '
          'daalne par cell ke andar hisaab aur result dikhata hai.'),
    ('tbl', ['Formula', 'Kaam', 'Udaharan'],
     [['=SUM()', 'jod karna', '=SUM(A1:A5)'],
      ['=AVERAGE()', 'ausat nikalna', '=AVERAGE(B1:B10)'],
      ['=MAX() / =MIN()', 'sabse bada / chhota', '=MAX(C1:C5)'],
      ['=COUNT()', 'kitne number hain gino', '=COUNT(D1:D9)'],
      ['=A1+B1', 'seedha jod', 'cell ke number jodna']]),
    ('h2', '3. Chart aur sundar banana'),
    ('p', 'Numbers ko samajhne ke liye chart banate hain - bar chart, pie chart, line chart. Insert tab > '
          'Chart se chart banta hai. Percentage dikhane ke liye cell ko percentage format de sakte ho, aur '
          'border-colour se table sundar bana sakte ho.'),
    ('sol', 'Sawaal: 5 students ke marks A1:A5 me hain. Inka kul, ausat aur sabse zyada marks nikaalne ke '
            'formulas likho.',
     '(1) Kul (total): =SUM(A1:A5) likho - sab marks ka jod aayega. (2) Ausat: =AVERAGE(A1:A5) - average '
     'aayega. (3) Sabse zyada: =MAX(A1:A5). (4) Sabse kam: =MIN(A1:A5). (5) Ant me likho: formula ke bina '
     'hum numbers gin sakte hain, formula ke saath result turant aata hai.'),
    ('warn', 'Galti: formula me "=" na lagana. Bina "=" ke Excel use shabd samajhta hai, hisaab nahi karta. '
             'Aur ek galti: cell dhundhne ke liye galti se range ulta likh dena (A5:A1).'),
    ('note', 'Yaad rakho: formula yaad nahi ho to Insert Function (fx) button se choose kar sakte ho. '
             'Function ka naam aur range mere () ke andar likhe jaate hain.'),
    ('quiz', 'Cell kya hota hai?', 'Row aur column ka milne ka box - jaise A1, B2.'),
    ('quiz', 'Jod karne ka function kaunsa hai?', 'SUM.'),
    ('try', 'Ghar ka kharch', 'Excel me ek table banao: pehle 5 kharch likho aur unhi ke saamne rok (paisa) '
            'likho. Neeche =SUM() se kul kharch nikaalo. Phir ek pie chart banado. Save karo.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Excel kis kaam ka software hai?', 'Spreadsheet - aankdon ka hisaab aur table banane ke liye.'),
        ('Row aur column me farak likho.', 'Row khadi safline (1,2,3), column khada hissa (A,B,C).'),
        ('Range ka matlab kya hai?', 'Cells ka jhund - jaise A1:A10.'),
        ('Formula hamesha kis se shuru hota hai?', '"=" se.'),
        ('Average nikalne ka formula likho.', '=AVERAGE(A1:A10).'),
        ('Excel me chart kis liye banate hain?', 'Numbers ko tasveer me samajhne ke liye - bar, pie, line.'),
    ]),
    ('ex', 'Aur abhyas: khud karo', [
        ('10 numbers ka jod kaise nikaaloge?', '=SUM(A1:A10) - agar numbers A1 se A10 tak hain.'),
        ('Sabse bada number nikalne ka formula?', '=MAX(A1:A10).'),
        ('=COUNT(A1:A10) kya batayega?', 'Kitni cells me number hai.'),
        ('Percentage format kahan se lagate hain?', 'Home tab ke Number group me "%" button se.'),
        ('Ek line likho: spreadsheet ka fayda?', 'Hisaab tez, sahi aur sudharne me aasan hota hai.'),
        ('Galti hone par formula kaise theek karoge?', 'Cell par double click karke formula sudharo aur '
         'Enter dabao.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 6: Internet and Email
# --------------------------------------------------------------------------
DEEP[(6, 'school-extra', 'ch06-internet-email')] = [
    ('h2', '1. Internet kya hai?'),
    ('p', 'Internet duniya bhar ke computers ka bada jaal hai - sab ek doosre se judte hain aur jaankari '
          'baantte hain. Iske liye har computer ka ek pata (IP address) hota hai. Hum internet par '
          'website dhoondhne ke liye browser (Chrome, Firefox) ka use karte hain.'),
    ('p', 'Internet ke bade kaam: khoj (search), email, video, online class, paisa (UPI), map aur games. '
          'Jo cheez internet par milti hai uske liye ek address hota hai - URL, jaise www.example.com.'),
    ('tbl', ['Shabd', 'Trip', 'Matlab'],
     [['Browser', 'software', 'website kholne ka program - Chrome'],
      ['Website', 'pages ka jhund', 'ek jagah ka saara page'],
      ['URL', 'address', 'website ka pata - www.ncert.nic.in'],
      ['Search engine', 'khoj', 'Google, Bing - sawaal likho, jawab dhoondho'],
      ['Download/Upload', 'file aana/jaana', 'internet se file lena / bhejna']]),
    ('h2', '2. Email - patra ka naya roop'),
    ('p', 'Email ka matlab electronic mail hai. Isse hum kisi ko turant likha hua sandesh, file ya photo '
          'bhej sakte hain. Email address me do hisse hote hain: naam aur server, jaise '
          'ravi@example.com - "@" ke pehle naam aur baad me server ka pata.'),
    ('p', 'Email ke khaas hisse: To (kisko), Cc (copy wale log), Subject (kis baare me), Message (sandesh) '
          'aur Attach (file jodna). Email kabhi bhi bhej sakte ho aur paane wale ko wo apne inbox me milta '
          'hai.'),
    ('tbl', ['Hissa', 'Kaam'],
     [['To', 'jinhe sandesh bhejna hai'],
      ['Cc', 'jinko sirf jaankari deni hai (sabko dikhta hai)'],
      ['Subject', 'sandesh kis baare me hai - chhota'],
      ['Body', 'asli sandesh - namaste se dhanyavad tak'],
      ['Attachment', 'photo/file jodna (paperclip icon)']]),
    ('h2', '3. Achhe email ka dhaancha'),
    ('p', 'Tumhe email likhne ke liye ye dhaancha yaad rakho: greeting (Namaste/Hello), thanks with reason '
          '(main theek hoon, aasha hai aap bhi), kaam ki baat saaf-saaf, aur ant me thanks aur naam. '
          'Title me saaf likho - "Homework submission - Ravi Class 6 B" - isse saamne wale ko turant '
          'pata chalta hai.'),
    ('sol', 'Sawaal: Teacher ko homework bhejne wali email ka dhaancha likho.',
     '(1) To: teacher ka email. (2) Subject: Homework - Class 6B - naam. (3) Greeting: "Respected Sir/Madam". '
     '(4) Body: kaam ki baat - "Maine chapter 4 ka homework attach kiya hai." (5) Attachment: file jodo. '
     '(6) Ant: "Thank you" aur apna naam. (7) Send dabao - bhejte waqt address check karo.'),
    ('warn', 'Galti: bina subject ke email bhejna, ya Cc me anjaan logon ko daalna. Aur ek galti - '
             'attachment jodne se pehle send dabana. Isliye pehle file jodo, phir ek baar dekh kar bhejo.'),
    ('note', 'Yaad rakho: internet par sab kuch sahi nahi hota. Jaankari check karo - do jagah se mila '
             'jawab sahi hone ke zyada aasar hote hain. Aur apni nijji baat internet par kabhi nahi.'),
    ('quiz', 'Browser ka ek naam likho.', 'Google Chrome (ya Firefox, Edge, Safari).'),
    ('quiz', 'Email address me "@" ka kya kaam hai?', 'Naam aur server ke pata ko alag karta hai.'),
    ('try', 'Sabse achha email', 'Ek email likho (dost ko picnic ki jaankari deni hai) - subject, '
            'greeting, body aur name ke saath. Print karke class me sunao. Ant me likho: kya kya check '
            'kiya bhejne se pehle.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Internet kya hai?', 'Duniya bhar ke computers ka jaal - jaankari aur sandesh baantne ke liye.'),
        ('Website ka pata kya kehlata hai?', 'URL.'),
        ('Search engine kya karta hai?', 'Sawaal likhne par jaankari ke link dhoondh kar dikhata hai.'),
        ('Email ka kya fayda hai?', 'Turant sandesh, file aur photo bhejna - bina kaagaz.'),
        ('Cc aur To me farak likho.', 'To me wo log jinhe sandesh bhejna hai; Cc me wo jinhe sirf '
         'jaankari deni hai.'),
        ('Attachment ka matlab kya hai?', 'Email ke saath file/photo jodna.'),
    ]),
    ('ex', 'Aur abhyas: safe internet user', [
        ('Online class ke liye kaunsa tool kaam aata hai?', 'Zoom, Google Meet jaise video meeting apps.'),
        ('Download karna aur upload karna me farak likho.', 'Download = file internet se lena; upload = file '
         'internet par bhejna.'),
        ('Email bhejne se pehle kya check karoge?', 'Address, subject, attachment aur likha sahi hai ya nahi.'),
        ('Ek line likho: internet ka ek fayda aur ek savdhani?', 'Fayda - turant jaankari; savdhani - galat '
         'aur khatarnak jaankari se bachna.'),
        ('Netiquette kya hai?', 'Internet par achhe vyavhaar ke niyam - auron ka aadar.'),
        ('Kabhi bhi kisi ajnabi ko kya nahi dena chahiye?', 'Apna password, address ya phone number.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 7: Cyber Safety and Ethics
# --------------------------------------------------------------------------
DEEP[(6, 'school-extra', 'ch07-cyber-safety')] = [
    ('h2', '1. Cyber safety kya hai?'),
    ('p', 'Cyber safety ka matlab hai internet aur mobile ko safe tarike se use karna - apni nijji jaankari '
          'bachana, galat cheezon se door rehna aur doosron ka nuksaan na karna. Internet ka fayda tabhi '
          'hai jab hum samajhdari se chalte hain.'),
    ('p', 'Sabse zaroori rule: apni nijji jaankari (password, address, phone, school ka naam, photo) kisi '
          'ajnabi ke saath share nahi karni. Online dost (jo tumne kabhi dekha nahi) asli dost nahi hota.'),
    ('tbl', ['Khatra', 'Kaisa hota hai', 'Bachav'],
     [['Password chori', 'koi tumhara password dekh/kal karuse', 'mushkil password, kisi ke saath share nahi'],
      ['Cyber bullying', 'gandi baatein/photo bhej kar pareshan karna', 'block karo, teacher/parents ko batao'],
      ['Phishing', 'nakli message/link se paisa ya password lena', 'link par click na karo, check karo'],
      ['Virus', 'ganda software jo file ka nuksaan kare', 'antivirus, unknown file na kholo'],
      ['Nakli khabar', 'jhooti jaankari failana', 'check karo, aage na bhejo']]),
    ('h2', '2. Achhe password ke niyam'),
    ('p', 'Password aisa hona chahiye: 8 akshar se lamba, badde-chhote akshar, number aur symbol ka mel. '
          'Apna naam, janmdin, ya phone number password nahi hona chahiye. Ek hi password sab jagah nahi '
          'rakhna - kyunki ek jagah chori hua to sab khatre me.'),
    ('h2', '3. Internet ethics (achhe vyavhaar)'),
    ('p', 'Cyber ethics ka matlab hai online bhi wahi achhe vyavhaar jo asli zindagi me rakhte hain: kisi ko '
          'ganda nahi likhna, kisi ki photo bina poochhe nahi lagana, kisi ka kaam chura kar apna nahi '
          'batana (plagiarism) aur galat jaankari aage nahi bhejna.'),
    ('tbl', ['Karo', 'Mat karo'],
     [['Sirf apni ya permission wali files use karo', 'Doosron ki photo/kaam chura kar na lagao'],
      ['Kisi buri baat par block/report karo', 'Gusse me ganda message na bhejo'],
      ['Parents/teacher ko batao', 'Kisi ajnabi se private milne na jao'],
      ['Password kisi ke saath share na karo', 'Apni location/photos sabke liye na kholo']]),
    ('sol', 'Sawaal: Koi ajnabi online game me tumhara naam, school aur photo maangta hai - kya karoge?',
     '(1) Unheen kuch nahi deta - nijji jaankari kabhi share nahi. (2) Game me usse block ya report karta '
     'hoon. (3) Parents ya teacher ko bata deta hoon. (4) Aur aage se dhyan rakhta hoon ki online dost '
     'asli dost nahi hota. (5) Ant me likho: safe rehna sabse zaroori hai.'),
    ('warn', 'Galti: kisi bhi link par click kar dena - chahe wo "free prize" ya "free game" keh raha ho. '
             'Aise link phishing ka jaal hote hain. Pehle pata karo kon bhej raha hai, phir soch kar click '
             'karo.'),
    ('note', 'Yaad rakho: internet par jo bhi lagta hai, hamesha rehta hai. Bura message ya photo kabhi '
             'mite nahi, isliye bhejne se pehle socho: "Kya main isse kisi ke saamne bol bhi sakta hoon?"'),
    ('quiz', 'Password kitna lamba hona chahiye?', 'Kam se kam 8 akshar, jinme number aur symbol bhi ho.'),
    ('quiz', 'Cyber bullying par kya karna chahiye?', 'Block/report karna aur teacher/parents ko batana.'),
    ('try', 'Cyber safety poster', 'Ek poster banao - "Internet Safe Rehne ke 5 Niyam". Usme password, '
            'ajnabi, link, bullying aur screen time ke point likho. Class me lagao.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Cyber safety kise kehte hain?', 'Internet aur device ko safe tarike se use karna - apni jaankari '
         'bachana aur khatron se door rehna.'),
        ('Phishing kya hai?', 'Nakli message/link se tumhara password ya paisa lena.'),
        ('Ek achhe password ke do niyam likho.', '8+ akshar, badde-chhote akshar-number-symbol ka mel; '
         'apna naam/janmdin nahi.'),
        ('Cyber bullying se bachav kaise karein?', 'Block/report karo aur bade ko batao.'),
        ('Plagiarism kya hai?', 'Kisi ka kaam chura kar apna batana - online bhi galat hai.'),
        ('Antivirus ka kya kaam hai?', 'Virus ko pakad kar computer ko bachana.'),
    ]),
    ('ex', 'Aur abhyas: sahi ya galat', [
        ('Password kisi ke saath share karna chahiye - sahi ya galat?', 'Galat.'),
        ('Ajnabi se mulaqat ke liye jaana chahiye - sahi ya galat?', 'Galat - parents ko batao aur na jao.'),
        ('Galti se bheja gaya message turant delete kar dena chahiye - kya yeh sahi hai?', 'Nahi - internet '
         'par bheji cheez aksar rehti hai, isliye bhejne se pehle sochna chahiye.'),
        ('Ek line likho: netiquette ka matlab?', 'Internet par achhe vyavhaar ke niyam.'),
        ('Kisi ki photo lagane se pehle kya karna chahiye?', 'Usse permission lena.'),
        ('Do cheezein likho jo kabhi online share nahi karni.', 'Password aur nijji address/phone number.'),
    ]),
]

# --------------------------------------------------------------------------
# Chapter 8: Scratch Programming
# --------------------------------------------------------------------------
DEEP[(6, 'school-extra', 'ch08-scratch-programming')] = [
    ('h2', '1. Scratch kya hai?'),
    ('p', 'Scratch ek block-based programming software hai - yahan code likhne ke liye akshar nahi, rang-birange '
          'blocks jodne padte hain. Ye bachchon ke liye bana hai. Scratch me hum apni kahani, game aur '
          'animation bana sakte hain.'),
    ('p', 'Scratch ki screen me teen bade hisse hote hain: block palette (left me saare block), scripts area '
          '(beech me - yahan blocks jodte hain) aur stage (right me - natija dikhta hai). Stage par ek '
          'Sprite (jaise cat) hota hai jo humare code se chalta, bolta, naachta hai.'),
    ('tbl', ['Hissa', 'Kaam'],
     [['Block palette', 'rang ke hissaab se blocks - Motion, Looks, Sound, Events'],
      ['Scripts area', 'blocks ko jod kar program banana'],
      ['Stage', 'program ka natija - sprite aur background'],
      ['Sprite', 'screen ka character/cheez - cat, robot, ball'],
      ['Backdrop', 'stage ka background - shaher, jungle, samundar']]),
    ('h2', '2. Block ke ghar (categories)'),
    ('p', 'Scratch ke blocks rang ke hisaab se alag-alag category me hote hain. Motion se sprite chalana, '
          'Looks se bolna/dikhna, Sound se gaana, Events se program shuru karna, Control se repeat aur wait '
          'lagana, aur Sensing se "touching?" jaisa check karna.'),
    ('tbl', ['Category', 'Rang', 'Kaam'],
     [['Motion', 'neela', 'sprite ko chalaana, ghumana'],
      ['Looks', 'purple', 'bolna, avatar/pose badalna'],
      ['Sound', 'gulabi', 'awaaz bajana'],
      ['Events', 'peela', '"jab green flag daba" - shuruaat'],
      ['Control', 'sunehri', 'repeat 10, forever, wait'],
      ['Sensing', 'halka neela', 'kya sprite chhoo rahi hai?']]),
    ('h2', '3. Pehla program - step by step'),
    ('p', 'Aao ek chhota program banayein jisme cat 4 baar bola "Hello!" aur hila. (1) Events se "when '
          'green flag clicked" block lagao. (2) Looks se "say Hello!" jodo. (3) Control se "repeat 10" lo '
          'aur uske andar Motion ka "move 10 steps" daalo. (4) Green flag dabao - cat chalega.'),
    ('sol', 'Sawaal: Aisa program banao jisme sprite 5 baar "Namaste" bole aur phir 2 second ruke.',
     '(1) Events: "when green flag clicked". (2) Control: "repeat 5". (3) Uske andar Looks ka "say Namaste '
     'for 1 seconds" lagao. (4) Repeat ke bahar Control ka "wait 2 seconds" lagao. (5) Green flag dabao - '
     'sprite 5 baar Namaste bolega phir rukega. (6) Zaroorat par save karo.'),
    ('warn', 'Galti: bina event block lagaye code likhna - program kabhi nahi chalega. Aur "repeat" block ke '
             'bahar wale block sirf ek baar chalte hain, andar wale har baar. Isliye blocks ki jagah par '
             'dhyan do.'),
    ('note', 'Yaad rakho: programming ka mool mantra hai - "sochein, likhein, chalao, sudharo". Scratch me '
             'turant natija dikhta hai, isliye galti dhoondhna aasan hai.'),
    ('quiz', 'Scratch me code likhne ki jagah kya kehlati hai?', 'Scripts area (blocks jod kar).'),
    ('quiz', 'Program shuru karne wala block kaunsa hai?', 'Events ka "when green flag clicked".'),
    ('try', 'Mera pehla game', 'Scratch me cat ko 10 kadam aage-peeche chalane wala program banao. Phir '
            'usme "when space key pressed" lagao - space dabane par cat jump kare. Save karke dost ko '
            'dikhao.'),
    ('ex', 'Aage ke prashn (jawab ke saath)', [
        ('Scratch kya hai?', 'Block-based programming software - blocks jod kar program banate hain.'),
        ('Sprite kya hota hai?', 'Stage ka character/cheez jo program se chalta-bolta hai.'),
        ('Events block ka kaam kya hai?', 'Program ko shuru karna - green flag ya key dabane par.'),
        ('Repeat block kis kaam aata hai?', 'Ek hi kaam baar-baar karne ke liye.'),
        ('Motion category ke block kya karte hain?', 'Sprite ko chalate aur ghumate hain.'),
        ('Program chalane ke liye kaunsa button dabate hain?', 'Green flag.'),
    ]),
    ('ex', 'Aur abhyas: socho aur banao', [
        ('Spright bole aur phir chale - kaunse blocks chahiye?', 'Looks ka "say" aur Motion ka "move" block.'),
        ('Wait block ka fayda kya hai?', 'Do kaam ke beech rukna - timing theek karne ke liye.'),
        ('Forever block kab use karoge?', 'Jab kaam hamesha hota rahe - jaise sprite ghumta rahe.'),
        ('Scratch me background ka naam kya hai?', 'Backdrop.'),
        ('Program me galti ho to kya karoge?', 'Blocks ki jagah check karo, badal kar dobara chalao.'),
        ('Ek line likho: coding seekhne ka fayda?', 'Sochne-samajhne ki kaabiliyat badhti hai aur naye '
         'vichaar banane ki aadat.'),
    ]),
]
