#!/usr/bin/env python3
"""
deep_10_school_extra_1.py - Class 10 school-extra units 1-6 (ch01-ch06).

IT 402: Digital Documentation (advanced), Electronic Spreadsheet (advanced),
Database Management, Web Applications, Cyber Ethics - aur Employability Skills ka
Communication. Hinglish depth style (roman), jo school-extra ki riwayat hai.
"""

DEEP = {}

# --------------------------------------------------------------------------
# Ch 1: IT 402 - Digital Documentation (Advanced)
# --------------------------------------------------------------------------
DEEP[(10, 'school-extra', 'ch01-digital-documentation')] = [
    ('h2', '1. Professional document - template aur style'),
    ('p', 'Class 9 me humne styles seekhe the; ab unko professional darje tak le jaate hain. '
          'Template ek tayyar dhaancha hai (letterhead, resume, invoice, marksheet) jisme '
          'sirf khaali jagah bharne ki zaroorat hoti hai. Style ek naam ke andar sadhe hue '
          'format ka poora set hai - font, size, rang, spacing aur alignment ek saath. Dono '
          'milkar waqt bachate hain aur galti kam karte hain: ek jagah badlao karo, poore '
          'document me lag jaata hai.'),
    ('tbl', ['Feature', 'Kaam', 'Faayda'],
     [['Template', 'Tayyar dhaancha', 'Naya document minute me tayyar'],
      ['Style', 'Format ka set (font, size, rang)', 'Poora document ek jaisa'],
      ['Table of contents', 'Headings se automatic suchi', 'Page number khud badalte hain'],
      ['Index / footnote', 'Zaroori shabd aur sandarbh', 'Report research jaisi lagti hai'],
      ['Mail merge', 'Ek patra, kai log', '50 letters 2 minute me'],
      ['Export to PDF', 'Layout fix karna', 'Har computer par waisa hi khulta hai']]),
    ('h2', '2. Mail merge aur review ke tools'),
    ('p', 'Mail merge ka kaam yahi hai: ek hi patra likho, aur data source (Excel ya Access '
          'ki table) se naam-pata badalte raho. Iske teen hisse hote hain - main document '
          '(patra ka dhaancha), data source (naam, pata, marks ki table) aur merged document '
          '(final letters). School me admit card, mark sheet ya parents ko suchna bhejne me '
          'yahi tarika kaam aata hai.'),
    ('p', 'Aage review ke teen hathiyaar yaad rakho: Track changes (har badlao dikhta hai - '
          'kisne kya joda ya hataya), Comments (padhne wala apna sawaal chhodta hai) aur '
          'Compare/Combine (do logon ki file ek me milaao). Aakhir me document ko PDF me '
          'export karo, aur agar print karna hai to print preview me layout ek baar dekh lo - '
          'aadha kaam wahi ruk jaata hai.'),
    ('sol', 'Sawaal: School ko 40 students ke admit card banane hain jinme naam, roll number, '
            'class aur exam centre print ho. Sabse tez tarika batao.', '(1) Excel me ek data '
            'table banao: Roll_no, Naam, Class, Exam_centre - 40 rows. (2) Word me admit card '
            'ka template banao (school ka naam, photo ka dabba, roll/naam/class/centre ki '
            'khaali jagah). (3) "Mailings > Start Mail Merge" me Letters chuno aur data '
            'source Excel file ko jodo. (4) "Insert Merge Field" se roll, naam, class aur '
            'centre ke dabbe table se jodo - yeh merge field ban gaye. (5) "Preview Results" '
            'me 40 records check karo ki koi khaali ya galat nahi. (6) "Finish and Merge" se '
            '40 cards ek hi file me ban jaate hain; phir PDF me export kar do. (7) Yahi kaam '
            'haath se karna ho to 3 din lagte; mail merge me 10 minute.'),
    ('warn', 'Galti: mail merge me data source ke column ke naam aur merge field ka naam alag '
             'rakhna - phir khaali dabbe chhapte hain. Doosri galti: Track changes on chhod '
             'dena - teacher ko review karte waqt sab badlao ek saath dikhte hain aur original '
             'pata nahi chalta. Teesri galti: PDF ke bajaye seedha.docx bhejna, jisse doosre '
             'computer par font badal kar layout bigad jaata hai.'),
    ('note', 'Yaad rakho: mail merge ke teen hisse - main document, data source, merged output. '
             'Aur ek aadat: file ka naam do - 10-admitcard-2026-final.docx, taaki 10 saal '
             'baad bhi samajh aaye.'),
    ('quiz', 'Mail merge me data source kya hota hai?', 'Woh table jisse naam-pata badalte '
             'hain - jaise Excel ki students sheet.'),
    ('quiz', 'Track changes ka ek faayda likho.', 'Har badlao (joda/hataya) dikhta hai - review '
             'aur sudhaar aasan.'),
    ('try', 'Ek mail merge banao', 'Apne 5 doston ke naam ki table Excel me banao, Word me ek '
            'chhota nimantran patra likho, mail merge se 5 patra banao aur PDF me export karo.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Template aur style me farak batao.', 'Template poora tayyar dhaancha hai; style ek '
         'naam me font-spacing ka set.'),
        ('Mail merge ke teen hisse likho.', 'Main document, data source, merged document.'),
        ('TOC automatic kaise banegi?', 'Headings par style lagane se - TOC khud suchi aur page '
         'number bana deta hai.'),
        ('Footnote kahan kaam aata hai?', 'Sandarbh/sandarbh ke liye - report aur project me.'),
        ('Index aur TOC me farak batao.', 'TOC chapter kram se, index zaroori shabd ke aage '
         'peeche se.'),
        ('PDF export kyun karte hain?', 'Layout aur font har jagah ek jaise dikhte hain.'),
        ('Comments ka kya kaam hai?', 'Padhne wala apna sawaal/note chhodta hai - review me '
         'kaam aata hai.'),
        ('Print preview dekhna kyun zaroori hai?', 'Chhapne se pehle pata chal jaata hai ki '
         'page break ya layout sahi hai ya nahi.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 2: IT 402 - Electronic Spreadsheet (Advanced)
# --------------------------------------------------------------------------
DEEP[(10, 'school-extra', 'ch02-advanced-spreadsheet')] = [
    ('h2', '1. Reference ka poora khel, aur lookup functions'),
    ('p', 'Class 9 me SUM-AVERAGE-IF seekhe; ab VLOOKUP aur HLOOKUP ki baari hai. VLOOKUP '
          'ka matlab hai: ek value ko table ke pehle column me dhoondho aur usi row ke kisi '
          'doosre column se jawab laao. Likhne ka tarika: =VLOOKUP(lookup_value, table_range, '
          'col_index, FALSE). Aakhri FALSE ka matlab "bilkul wahi value chahiye" - agar '
          'chhod diya to galat jawab mil sakta hai.'),
    ('p', 'VLOOKUP poore marksheet bhar deta hai: roll number daalo, aur naam, class, marks '
          'khud aa jaate hain. HLOOKUP wahi kaam rows me karta hai (jab table ulTi ho). IF '
          'ko andar jodkar grade bhi lagaya jaa sakta hai - jaise =IF(C2>=90,"A1",IF(C2>=80,'
          '"A2","B1")).'),
    ('tbl', ['Function', 'Kaam', 'Udaharan'],
     [['VLOOKUP', 'Column me dhoondhkar value laao', '=VLOOKUP(A2,marks,3,FALSE)'],
      ['HLOOKUP', 'Row me dhoondhkar value laao', '=HLOOKUP(A2,marks_h,2,FALSE)'],
      ['IF (nested)', 'Shart par grade/result', '=IF(C2>=90,"A1",IF(C2>=80,"A2","B1"))'],
      ['SUMIF', 'Shart ke saath jod', '=SUMIF(class,"9A",marks)'],
      ['COUNTIF', 'Shart ke saath ginti', '=COUNTIF(marks,">=75")'],
      ['Conditional formatting', 'Rang se data dikhana', 'Pass hara, fail laal']]),
    ('h2', '2. Sheets jodna, sort-filter aur macro'),
    ('p', 'Bade kaam ke liye ek se zyada sheet hoti hai: alag-alag term ki sheet, aur ek '
          'summary sheet. "Consolidate" (ya seedha =\'Term1\'!B2 jaisa reference) se sheets ko '
          'jodte hain; link karne se Term 1 ka number badla, summary khud badal jaati hai. '
          'Sort se data kram me aata hai (naam ya marks se), filter se sirf wohi row dikhti '
          'hai jo condition poori kare, aur conditional formatting se numbers ke hisaab se '
          'rang lag jaate hain - ek nazar me kamzor bachche pakde jaate hain.'),
    ('p', 'Aur macro woh jaadu hai jo dohraya jaane wala kaam ek baar me kar deta hai: '
          'recording shuru karo, kaam karo, recording band karo - aur agli baar sirf ek '
          'button. Macro banane se pehle sochkar banao aur file ko.xlsm (macro-enabled) me '
          'save karo; bina jaanch-e-macro kholna bhi theek nahi, kyunki macro virus ka rasta '
          'ban sakta hai.'),
    ('sol', 'Sawaal: Ek sheet me 200 students ka data (roll, naam, class, marks) hai. MuhnDe '
            'nikalne ke liye topper ke naam, class-wise average aur fail list chahiye - steps '
            'likho.', '(1) Topper: =MAX(marks) se sabse zyada marks lo, phir '
            '=VLOOKUP(MAX(B2:B201),B2:D201,2,FALSE) se naam nikalo. (2) Class-wise average: '
            'ek chhota table banao jisme class ke naam likho (9A, 9B, 9C) aur samne '
            '=AVERAGEIF(B2:B201,class_name,D2:D201). (3) Fail list: filter lagao (marks < 33) '
            'ya =COUNTIF(D2:D201,"<33") se ginti. (4) Conditional formatting se 75 se zyada '
            'hara aur 33 se kam laal kar do. (5) Summary sheet me sab figures link kar do - '
            'data badla to summary khud badlegi. (6) Aakhir me poori sheet ko sort karke '
            'print karo.'),
    ('warn', 'Galti: VLOOKUP me aakhri FALSE na likhna - galat (approximate) match mil '
             'sakta hai. Doosri galti: lookup value table ke pehle column me na hona - lookup '
             'hamesha pehle column me dhoondhta hai. Teesri galti: sheet jodte waqt cell '
             'reference hard-coded likh dena; sheet ka naam badla to formula toot jaata hai.'),
    ('note', 'Yaad rakho: VLOOKUP = (kya dhoondhna hai, table, kaun sa column, FALSE). Macro '
             '= record, chalao, band - aur file.xlsm me save karo.'),
    ('quiz', 'VLOOKUP ka table_range me pehla column kya hona chahiye?', 'Wahi jisme lookup '
             'value ho - warna jawab nahi milega.'),
    ('quiz', 'Macro file kis extension me save hoti hai?', '.xlsm - macro-enabled workbook.'),
    ('try', 'Lookup practice', '20 students ki sheet banao (roll, naam, marks), phir roll '
            'number daalne par naam aur marks khud aane ka VLOOKUP formula lagao.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('VLOOKUP ka poora formula likho.', '=VLOOKUP(value, table_range, col_index, FALSE).'),
        ('VLOOKUP aur HLOOKUP me farak batao.', 'VLOOKUP column me dhoondhta hai; HLOOKUP row '
         'me.'),
        ('Nested IF ka ek udaharan likho.', '=IF(C2>=90,"A1",IF(C2>=80,"A2","B1")).'),
        ('Consolidate karne ka faayda kya hai?', 'Kai sheets ka data ek summary sheet me '
         'milaana - alag-alag term ka total.'),
        ('Sort aur filter me farak batao.', 'Sort kram lagata hai; filter sirf chuni hui rows '
         'dikhata hai.'),
        ('Conditional formatting ka udaharan do.', '75 se kam marks laal, 90 se zyada hara.'),
        ('Macro kaise banate hain?', 'Recording shuru - kaam karo - recording band; phir '
         'button se chalega.'),
        ('Bina jaanch-e-macro kholna galat kyun?', 'Macro me virus ho sakta hai - sirf '
         'bharose wali file kholo.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 3: IT 402 - Database Management
# --------------------------------------------------------------------------
DEEP[(10, 'school-extra', 'ch03-database-management')] = [
    ('h2', '1. Table se aage - data types aur validation'),
    ('p', 'Pichhle saal humne table, record, field aur primary key seekha. Ab database ko mazboot '
          'banane ki baari hai. Har field ka ek data type hota hai - Text (naam), Number '
          '(marks), Date/Time (janm tithi), Yes/No ya boolean (pass hua ya nahi), aur Currency '
          '(fees). Data type galat chuna to aage na ganit hoga, na sorting sahi - aur report me '
          'galti dikhegi.'),
    ('tbl', ['Field', 'Data type', 'Kyun'],
     [['Roll_no', 'Number (short)', 'Ganit aur sorting sahi chale'],
      ['Naam', 'Text (50)', 'Akshar aur space dono'],
      ['Janm_tithi', 'Date/Time', 'Umar nikalna, tithi se report'],
      ['Marks', 'Number (decimal)', 'Average aur total'],
      ['Pass', 'Yes/No', 'Sirf do jawab - hamesha tay']]),
    ('h2', '2. Query, validation aur report'),
    ('p', 'Query database se sawaal karne ka tarika hai - design view me table chuno, field '
          'chuno aur condition likho (jaise Marks > 75 aur Class = "9B"), ya SQL me seedha '
          'SELECT likho. Query me sirf dekha nahi jaata - update, delete aur append bhi ho '
          'sakta hai. Report query ka sundar print-ready roop hai: heading, grouping aur '
          'total ke saath.'),
    ('p', 'Data validation galat entry ka darwaza band karta hai. Validation Rule (jaise '
          'Marks >= 0 AND <= 100), Required field (khaali na chhodo), aur Input mask (pincode '
          '6 ank) - teenon milkar data ko saaf rakhte hain. Yaad rakho: database ka asli '
          'moolya uske data ki shudhta me hai; ek bhi galat entry poori report ka bharosa '
          'tod deti hai.'),
    ('sol', 'Sawaal: School ke liye students ka database banao jisme 5 field ho, aur query se '
            'sirf 9-A ke woh bachche dikhein jinke 75 se zyada marks hain.', '(1) Table '
            'design karo: Roll_no (Number, primary key), Naam (Text 50), Class (Text 5), '
            'Marks (Number decimal), Janm_tithi (Date/Time). (2) Validation: Marks par rule '
            'Marks >= 0 AND <= 100, Required = Yes. (3) 20 record daalo - data type yahi '
            'Marks >= 0 AND <= 100, Required = Yes. (3) 20 record daalo - data type yahi '
            'jaanchta rahega. (4) Query design me fields chuno (Roll_no, Naam, Marks) aur '
            'condition likho: Class = "9A" AND Marks > 75. (5) Query chalao - sirf wohi '
            'records aayenge. (6) Isi query se Report banao: heading "9-A ke 75+ bachche", '
            'aur neeche total/average. (7) Aage data badla to query dobara chalakar report '
            'turant tayyar.'),
    ('warn', 'Galti: number wale field ko Text banana - phir "100" "9" se chhota lagega '
             '(akshar ke kram me). Doosri galti: validation bina data daalna - galat entry '
             'ghus jaati hai aur baad me sudhaarna mushkil hota hai. Teesri galti: primary key '
             'me aisi field chunna jiski value badal sakti hai - jaise naam.'),
    ('note', 'Yaad rakho: field ka data type uske kaam se tay karo; validation se galat entry '
             'roko; query se sawaal pucho; report se jawab chhapo. Yahi chaar kadam database '
             'ke hain.'),
    ('quiz', 'Marks ke liye kaun sa data type sahi hai?', 'Number - tabhi ganit aur sorting '
             'sahi hoti hai.'),
    ('quiz', 'Validation rule ka kya kaam hai?', 'Galat data ghusne se rokna - jaise marks 0 '
             'se 100 ke beech.'),
    ('try', 'Design karo', 'Apni class ke liye 6 field ka table design karo, 10 record likho '
            'aur ek query banao jo 80+ marks wale students dikhaye.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Data type ke paanch prakar likho.', 'Text, Number, Date/Time, Yes/No (boolean), '
         'Currency.'),
        ('Primary key kaisi field chunni chahiye?', 'Unique aur na badalne wali - jaise '
         'Roll_no.'),
        ('Query ka ek udaharan likho.', 'Class = "9A" AND Marks > 75 wali criteria.'),
        ('Validation ke do prakar likho.', 'Validation rule (Marks 0-100) aur required field '
         '(khaali na chhodo).'),
        ('Report query se kaise alag hai?', 'Query screen par jawab deti hai; report usi '
         'jawab ka chhapne layak roop.'),
        ('Input mask kis kaam aata hai?', 'Ek tay roop me entry karane - jaise 6 ank ka '
         'pincode.'),
        ('Data shudhta kyun zaroori hai?', 'Ek galat entry poori report aur faisle ko galat '
         'kar deti hai.'),
        ('SQL me SELECT-FROM-WHERE ka kaam?', 'Kya dikhana hai, kis table se, kis shart '
         'par.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 4: IT 402 - Web Applications and HTML
# --------------------------------------------------------------------------
DEEP[(10, 'school-extra', 'ch04-web-applications')] = [
    ('h2', '1. Static aur dynamic web page'),
    ('p', 'Static page woh hota hai jiska saaman file me pehle se likha rehta hai - jo bhi '
          'browser me dikhta hai, wahi file me rakha tha. Dynamic page server par banta hai: '
          'jaise school ka result page, jisme tum roll number daalte ho aur server database se '
          'tumhara result laakar page me daal deta hai. Static page HTML-CSS se banta hai, '
          'dynamic page ke liye PHP, Python (Django) ya JavaScript + server chahiye.'),
    ('tbl', ['Bindu', 'Static page', 'Dynamic page'],
     [['Content', 'Pehle se file me likha', 'Server par banta hai'],
      ['Data', 'Har visitor ko ek jaisa', 'Har user ke hisaab se alag'],
      ['Banane ki bhasha', 'HTML + CSS', 'HTML + CSS + server script'],
      ['Udaharan', 'School ka "About us" page', 'Result check karna, online form']]),
    ('h2', '2. HTML structure, CSS aur publish karna'),
    ('p', 'HTML page ka dhancha wahi hai: <html> ke andar <head> (title, CSS link) aur <body> '
          '(dikhne wala saaman). Tags yaad rakho - <h1> se <h6> heading, <p> anuched, '
          '<ul><li> list, <img src="..." alt="..."> photo, <a href="..."> link, <table> '
          'table, aur <form> input ke liye. CSS se rang, font, margin aur layout tay hota '
          'hai; CSS ko <style> me likh sakte ho ya alag.css file me.'),
    ('p', 'Website ko sabke liye kholne ke liye do cheezein chahiye: hosting (server ki jagah) '
          'aur domain (naam - jaise mera-school.in). School ke static pages pehle local '
          'computer par bane; phir host par upload hote hain, aur domain us jagha ko naam '
          'deta hai. Publish karne se pehle teen cheezein dekho: saare link chal rahe hain, '
          'mobile par layout theek hai, aur photo ke naam chhote (compress) hain.'),
    ('sol', 'Sawaal: Apne school ka "hamara vidyalaya" page banao aur publish karne ka plan '
            'likho.', '(1) Notepad me index.html banao: <head> me <title>Hamara Vidyalaya'
            '</title>. (2) <body> me <h1>School ka naam</h1>, ek <p> anuched, <ul> me 3-4 '
            'khasiyat, <img src="school.jpg" alt="school ka photo"> aur <a href="about.html">'
            'About</a>. (3) <style> me rang aur font set karo (heading gehra neela, text '
            'kaala, margin 20px). (4) 3 page banao: index.html, about.html, contact.html - '
            'teenon me ek doosre ka link. (5) Sab link browser me kholkar jaancho. (6) Photo '
            'compress karke daalo taaki page jaldi khule. (7) Publish: hosting par file '
            'upload karo, domain ko us se jodo, aur school ke naam par hi rakho.'),
    ('warn', 'Galti: band karne wala tag bhoolna - poora page bigad jaata hai. Doosri galti: '
             'bahari link me https:// na likhna, ya photo ka path galat dena (file doosre '
             'folder me ho) - image ki jagah toota nishaan dikhta hai. Teesri galti: bina '
             'jaanch ke publish kar dena; toota link ya purani tithi website ki izzat girata '
             'hai.'),
    ('note', 'Yaad rakho: pehla page hamesha index.html; head me jaankari aur body me dikhne '
             'wala saaman; aur publish ke do saathi - hosting + domain.'),
    ('quiz', 'Static aur dynamic page ka ek-ek udaharan do.', 'Static: about page; dynamic: '
             'result page jo roll number se banta hai.'),
    ('quiz', 'CSS ka kaam kya hai?', 'Rang, font, margin aur layout tay karna.'),
    ('try', 'Apna web page', 'Ek page banao jisme heading, anuched, list, photo aur 2 link '
            'ho; CSS se rang do; aur browser me kholkar mobile view bhi dekho.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('HTML ka poora naam likho.', 'HyperText Markup Language.'),
        ('Static aur dynamic me do antar likho.', 'Static file me pehle se; dynamic server par '
         'banti hai aur user ke hisaab se badalti hai.'),
        ('Heading aur paragraph ke tag likho.', '<h1>...</h1> aur <p>...</p>.'),
        ('Image ka tag alt ke saath likho.', '<img src="school.jpg" alt="school ka photo">'),
        ('Form tag kis kaam aata hai?', 'User se jaankari lena - naam, email, message.'),
        ('Hosting aur domain me farak batao.', 'Hosting jagah deti hai (files rehti hain); '
         'domain naam deta hai.'),
        ('Publish se pehle kya-kaun jaanchte hain?', 'Link chal rahe hain, mobile view sahi '
         'hai, photos compress hain.'),
        ('CSS kin-do jagah likhi ja sakti hai?', '<style> me page ke andar, ya alag.css file '
         'me.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 5: IT 402 - Cyber Ethics and Safety
# --------------------------------------------------------------------------
DEEP[(10, 'school-extra', 'ch05-cyber-ethics')] = [
    ('h2', '1. Cyber ethics - online aachar'),
    ('p', 'Cyber ethics ka matlab hai internet par wahi aachar jo asli duniya me rakhte hain - '
          'dusre ki izzat, unki cheez ki izzat, aur imaandaari. Netiquette (online shishtachar) '
          'ke aasan niyam: sabha me puraani baat dohrao mat, CAPITAL LETTERS me mat likho '
          '(chillane jaisa lagta hai), kisi ki photo bina poochhe mat daalo, aur kisi ke bare '
          'me aisi baat mat likho jo saamne kaha nahi ja sake.'),
    ('p', 'Copyright aur licence ka palan bhi isi ka hissa hai. Kisi ke likhe gaane, photo, '
          'video ya code ko bina anumati use karna ya apne naam se pesh karna chori hai. Free '
          'cheezon me bhi licence hota hai: open source ka matlab "credit do aur niyam maano". '
          'Plagiarism - kisi ki likhi baat apne naam se likhna - school me marks aur aage '
          'career par bhari padta hai. Sahi tarika: source likho, link do, aur jitna copy '
          'kiya ho usko quote me rakho.'),
    ('tbl', ['Galat (unethical)', 'Sahi (ethical)'],
     [['Kisi ka password ya OTP maangna/use karna', 'Apna password raaz rakhna, OTP share na '
       'karna'],
      ['Pirated software ya movie download', 'Open-source ya licence wala software use karna'],
      ['Photo/video bina poochhe daalna', 'Anumati lena, credit dena'],
      ['Kisi ko online gaali-dhamki dena', 'Report karna aur block karna'],
      ['Jhoothi khabar failana', 'Soch samajh kar bhejna, source jaanchna']]),
    ('h2', '2. Identity theft, phishing aur bachav'),
    ('p', 'Identity theft ka matlab hai koi tumhari jaankari (naam, janm tithi, aadhaar, OTP) '
          'churakar tumhari tarah pesh aana - bank se paisa nikalna, ya tumhare naam par kuch '
          'kharidna. Iska sabse aam raasta phishing hai: nakli email/website jo asli jaisi '
          'dikhti hai aur "password/OTP daalo" kehti hai. Yahan ek sutra yaad rakho: koi bhi '
          'sarkari ya bank website message ke link se OTP nahi maangti.'),
    ('p', 'Bachav ke chaar hathiyaar: (1) strong password - 10+ akshar, bade-chhote, ank, '
          'chinh, aur har account ka alag; (2) 2FA (two-factor authentication) - password ke '
          'saath OTP ya app; (3) regular update aur antivirus; (4) public Wi-Fi par bank kaam '
          'nahi. Kuch ho jaaye to turant report karo: cybercrime.gov.in ya helpline 1930, aur '
          'bank/school ko batao. Der karne se paisa wapas milne ke mauke kam ho jaate hain.'),
    ('sol', 'Sawaal: Ek dost ne online game me "free 500 rupees" ka link khola aur apna UPI '
            'PIN daal diya; thodi der me account se paisa gaya. Ab kya karna chahiye?', '(1) '
            'Sabse pehle ghabrakar baar-baar try na kare - UPI app se account block kare ya '
            'bank ka helpline 1900-... wali number par call kare. (2) Bank ko turant phone '
            'karke transaction batalo aur likhit sikayat do - paisa wapas milne ka mauka ' 
            'wahi rehti hai. (3) cybercrime.gov.in par complaint darj karo, ya helpline 1930 par '
            'call karo - screenshot, transaction ID aur samay saath rakho. (4) UPI PIN aur '
            'password aaj hi badlo, 2FA on karo. (5) Ghar ke badon aur dost ko batao taaki woh '
            'bhi us link se bache. (6) Aage se: sirf app ke andar pay karo, bahari link se '
            'nahi.'),
    ('warn', 'Galti: OTP kisi ko batana - bank karmchari, "delivery wala" ya "police" - koi bhi '
             'nahi maangta. Doosri galti: har site par ek hi password rakhna. Teesri galti: '
             'gusse me online dhamki ya gaali dena - iska screenshot ban jaata hai aur ye '
             'cyber crime hai.'),
    ('note', 'Yaad rakho: teen niyam - password raaz, OTP sabse raaz, link par click se pehle '
             'soch. Report: cybercrime.gov.in ya 1930. Aur upar wala sutra: samman pehla, '
             'suvidha baad me.'),
    ('quiz', 'Netiquette ke do niyam likho.', 'CAPS me na likhna; bina poochhe photo na '
             'daalna.'),
    ('quiz', 'Plagiarism se bachne ka tarika?', 'Source likhna, quote karna aur credit dena.'),
    ('try', 'Safety audit', 'Apni 5 digital aadatein likho (password, 2FA, screen lock, app '
            'permission, update) aur har ek ke aage "sahi/galat" likhkar sudhaar ka plan '
            'banao.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Cyber ethics ka matlab batao.', 'Online duniya me sahi aachar - samman, imaandaari '
         'aur kanoon ka palan.'),
        ('Copyright aur plagiarism me farak likho.', 'Copyright = kisi ki cheez ka adhikaar; '
         'plagiarism = usko apne naam se pesh karna.'),
        ('Identity theft kya hai?', 'Kisi aur ki jaankari lekar uski tarah kaam karna - jaise '
         'uske naam par paisa nikalna.'),
        ('Phishing se bachne ka ek niyam likho.', 'Message ke link se password/OTP kabhi '
         'nahi.'),
        ('2FA ka poora naam aur faayda?', 'Two-Factor Authentication - password chori ho to '
         'bhi account safe.'),
        ('Cyber crime ki report kahan karte hain?', 'cybercrime.gov.in ya helpline 1930.'),
        ('Public Wi-Fi par kya nahi karna?', 'Bank ya password wala kaam nahi - data chori ho '
         'sakta hai.'),
        ('Sahi netiquette ke do udaharan do.', 'Reply me shishtachar, aur doosron ki '
         'jaankari/photos ka samman.'),
    ]),
]

# --------------------------------------------------------------------------
# Ch 6: Employability Skills - Communication
# --------------------------------------------------------------------------
DEEP[(10, 'school-extra', 'ch06-employability-communication')] = [
    ('h2', '1. Sambhashan ke teen prakar aur listening'),
    ('p', 'Communication ke teen prakar hote hain: bhaashik (verbal - bolna), abhaashik '
          '(non-verbal - chehra, aankh, haath, khade hone ka tarika) aur likhit (written - '
          'email, notice, report). Interview aur meeting me teenon ek saath kaam karte hain; '
          'isi liye saaf bolna, sahi baithe rehna aur likhkar bhejna - teenon seekhna padta '
          'hai.'),
    ('p', 'Active listening poori communication ka aadha kaam hai: sunte waqt dhyan do, '
          'sir hilao, note banao, aur aakhir me dohraakar confirm karo. Telephone par '
          'etiquette: phone uthate hi "Namaste, <naam> bol raha hoon", dheere aur saaf '
          'bolna, zaroori baat note karna aur cut karne se pehle "aur kuch?" poochhna. Email '
          'me: vishay (subject) saaf, salutation, chhota anuched, aur aakhir me dhanyavaad + '
          'naam - professional duniya me yahi pehchaan banata hai.'),
    ('tbl', ['Kshetra', 'Zaroori kaushal', 'Udaharan'],
     [['Interview', 'Parichay, body language, saaf bol', '"Main class 10, computer pasand"'],
      ['Telephone', 'Etiquette aur note', 'Call ke baad likhkar dohraana'],
      ['Email', 'Vishay + saaf likhai', 'Chhutti ke liye formal mail'],
      ['Team work', 'Sunna, baat karna, bhaag baantna', 'Group project me kaam batna'],
      ['Feedback', 'Sakaratmak aur sudhaar wala', '"Achha kaam; speed sudhaaro"']]),
    ('h2', '2. Interview aur team work ki tayari'),
    ('p', 'Interview ki tayari ka aasan raasta: apna parichay 6 line me tayyar karo (naam, '
          'padhai, kaushal, koi kaam, shauk, lakshya), company/kaam ke bare me 2 baat jaan lo, '
          'aur 5 aam sawaal ke jawab pehle se likho (apne bare me, kyun ye kaam, kya kaushal, '
          'kamzori, 5 saal baad ki yojana). Interview me body language saaf rakho: seedha '
          'baitho, aankh mila kar baat karo, haath neeche rakho, aur jawab se pehle thoda '
          'socho - jaldi-jaldbaazi se galti hoti hai.'),
    ('p', 'Team work me char cheezein kaam aati hain: kaam bantna, apna hissa samay par '
          'khatam karna, sunna aur apni baat rakhna (vivek se). Aur feedback do tarike ka '
          'hota hai - sakaratmak (kya achha laga) aur sudhaar wala (kya behtar ho sakta hai); '
          'dono dena zaroori hai, kyunki sirf taareef wala kaam aage nahi badhata.'),
    ('sol', 'Sawaal: Interview me sawaal aaya - "Apni sabse badi kamzori batao." Iska sahi '
            'jawab kaise tayyar karega?', '(1) Pehle sochkar ek asli kamzori chuno (jaise '
            '"main baat karne me thoda jhijhakta hoon" ya "main ek kaam par lamba laga rehta '
            'hoon"). (2) Jhooth mat likho ki "meri koi kamzori nahi" - ye sabse kharab jawab '
            'hai. (3) Kamzori ke saath sudhaar bhi batao: "ab class me presentation deta hoon '
            'aur doston se baat karke abhyas karta hoon". (4) Udaharan do: pichhli baar kya '
            'hua, ab kya kiya, ab kaisa farak dikha. (5) Jawab 30 second me poora karo - '
            'lamba bolna theek nahi. (6) Aakhir me muskurakar kaho ki aap sudhaar par kaam '
            'kar rahe ho. Yahi jawab sachha, saaf aur bharosemand lagta hai.'),
    ('warn', 'Galti: interview me rati hui line ghode jaisi bolna - interviewer ek hi shabd '
             'badal kar poochhta hai aur jawab chhuT jaata hai. Doosri galti: telephone par '
             'bina naam batakar baat shuru karna. Teesri galti: team me apna kaam samay par '
             'na dena aur bahana banana - ek ka kaam sabka kaam rokta hai.'),
    ('note', 'Yaad rakho: communication = bhejna + samajhna + feedback. Interview ka teen '
          'sutra: saaf parichay, seedhi body language, sachha jawab. Email ke liye: vishay '
          'pehle, anuched chhote, dhanyavaad aakhir me.'),
    ('quiz', 'Communication ke teen prakar likho.', 'Verbal, non-verbal (abhaashik), written.'),
    ('quiz', 'Active listening ka ek tarika?', 'Sunne ke baad dohraakar confirm karna.'),
    ('try', 'Mock interview', 'Dost ke saath mock interview karo - 5 sawaal poocho aur likho '
            'ki kaun sa jawab kamzor raha. Achhe jawab dobara likho.'),
    ('ex', 'Abhyas (uttar sahit)', [
        ('Verbal aur non-verbal me farak batao.', 'Verbal shabdon se (bolna); non-verbal '
         'chehre, aankh aur haath se.'),
        ('Telephone etiquette ke do niyam likho.', 'Naam batakar baat shuru karo; zaroori baat '
         'note karo.'),
        ('Professional email ke hisse likho.', 'Vishay, salutation, chhota anuched, dhanyavaad '
         'aur naam.'),
        ('Interview ke liye parichay kitne line ka ho?', 'Chhe line - naam se lakshya tak.'),
        ('Body language ke do niyam likho.', 'Seedha baitho, aankh mila kar baat karo.'),
        ('Feedback ke do prakar likho.', 'Sakaratmak (achhi baat) aur sudhaar wala.'),
        ('Team work me bhaag baantna kyun zaroori hai?', 'Kaam samay par poora hota hai aur '
         'kisi par bojh nahi padta.'),
        ('Interview me "koi kamzori nahi" kyun galat jawab hai?', 'Yeh sach nahi lagta - '
         'sudhaar ke saath sachhi kamzori batana behtar hai.'),
    ]),
]
