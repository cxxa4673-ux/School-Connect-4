#!/usr/bin/env python3
"""
deep_7_school_extra_1.py - Class 7 School Subjects, units 1-8 (Computer / IT).

Computer generations, number system, word processing, spreadsheet,
networks, internet services, cyber safety, coding basics.
Roman school-Hinglish (deva_books isse Devanagari edition bana deta hai).
"""

DEEP = {}

# --------------------------------------------------------------------------
# Unit 1: Computer Generations and Types
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch01-computer-generations')] = [
    ('h2', '1. Peedhi (generation) kya hoti hai?'),
    ('p', 'Jab computer ki buniyadi (basic) technology badalti hai, to us naye daur ko computer ki "peedhi" '
          'kehte hain. Har peedhi me machine chhoti, sasti, tez aur zyada bharosemand (reliable) hoti '
          'gayi. Ab tak paanch peedhiyan maani jaati hain. Isi tarah computer ko aakar (size) ke hisaab '
          'se bhi baantte hain - micro, mini, mainframe aur super computer.'),
    ('tbl', ['Peedhi', 'Samay', 'Technology', 'Khaas baat'],
     [['Pehli', '1940-56', 'Vacuum tube', 'Bade kamre jitna, bahut garam, ENIAC'],
      ['Doosri', '1956-63', 'Transistor', 'Chhota, kam garam, tez'],
      ['Teesri', '1964-71', 'Integrated Circuit (IC)', 'Keyboard-monitor, sasta'],
      ['Chauthi', '1971 se', 'Microprocessor', 'Personal computer, GUI, internet'],
      ['Paanchvi', 'Aaj', 'AI, cloud, parallel processing', 'Bolne-pehchanne wale, smart']]),
    ('h2', '2. Aakar ke hisaab se computer'),
    ('p', 'Micro computer (laptop, desktop, tablet) ek aadmi ke kaam ka; mini computer (server) office '
          'ke; mainframe bade bank-railway ke lakhon record ke; aur super computer sabse tez - mausam '
          'ki bhavishyavani, space research aur genome study ke liye. Super computer ki speed '
          '"petaflops" me naapi jaati hai.'),
    ('tbl', ['Prakar', 'Kahan use', 'Udaharan'],
     [['Micro', 'Ghar, school, office', 'Laptop, tablet, smartphone'],
      ['Mini', 'Office ka server, college lab', 'Server rack'],
      ['Mainframe', 'Bank, railway, LIC ke bade record', 'IBM Z series'],
      ['Super', 'Mausam, space, dawa-khoj', 'PARAM, AIRAWAT']]),
    ('h2', '3. AI aur aaj ka computer'),
    ('p', 'Aaj ke computer sirf hisaab nahi karte - bol kar sawaal poochho to jawab dete hain, tasveer '
          'me chehra pehchaan lete hain, bhasha ka anuvad karte hain. Isme Artificial Intelligence '
          '(AI) ka haath hai - machine ko itna data de kar sikhaya jaata hai ki woh khud pattern '
          'pehchaane. Par yaad rakho: computer sochta nahi, woh sirf diye gaye nirdeshon par kaam karta '
          'hai.'),
    ('sol', 'Sawaal: Paanch peedhiyon ke naam aur unki technology likho.',
     '(1) Pehli peedhi - vacuum tube; bade aur garam. (2) Doosri - transistor; chhote aur tez. (3) '
     'Teesri - IC; ek chip me hazaron transistor. (4) Chauthi - microprocessor; PC aur internet ka '
     'daur. (5) Paanchvi - AI, cloud aur parallel processing. (6) Aakhir me likho: har peedhi me size '
     'ghata aur speed badhi - yahi computer ka safar hai.'),
    ('warn', 'Galti: "peedhi" ko saal ginaa kar samajhna - hamare samay me bhi purani peedhi ke '
             'computer chal rahe hain (jaise bank ka mainframe). Peedhi technology batati hai, '
             'ginti nahi.'),
    ('note', 'Yaad rakho: ENIAC pehla electronic general-purpose computer tha (1946, USA) - 18,000 '
             'vacuum tube, 30 ton. Bharat ka pehla computer HEC-2 (1956, Kolkata) tha, aur pehla '
             'desi super computer PARAM 8000 (1991, C-DAC) - isliye Bharat ko "super computer '
             'banane wale deshon" me joda jaata hai.'),
    ('quiz', 'Chauthi peedhi ki khaas technology kya thi?', 'Microprocessor - isi se PC ka daur '
            'shuru hua.'),
    ('quiz', 'Super computer kis kaam aata hai?', 'Mausam, space research, bade scientific hisaab - '
            'jaise PARAM.'),
    ('try', 'Timeline banao', 'Ek kagaz par 1940 se aaj tak ki timeline kheencho aur paanch peedhiyon '
            'ke naam-sample likho (ENIAC, IBM PC, smartphone). Neeche likho: agla computer kaisa '
            'hoga - tumhari kalpana.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Pehli peedhi me kya use hota tha?', 'Vacuum tube - bade, garam aur kamzor.'),
        ('Transistor ne kya badla?', 'Machine chhoti, sasti aur kam garam ho gayi.'),
        ('IC ka poora naam kya hai?', 'Integrated Circuit - ek chhote chip me hazaron transistor.'),
        ('Microprocessor ka pehla bada udaharan?', 'Intel 4004 (1971) - isse PC ka daur shuru.'),
        ('Mainframe computer ka udaharan do.', 'Bank-railway ke bade record ka system (IBM Z).'),
        ('AI ka matlab kya hai?', 'Artificial Intelligence - machine ka insaan jaisa seekhna-pehchaan-na.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Paanchvi peedhi me kya-2 nayi cheez?', 'AI, cloud computing, parallel processing, natural '
         'language samajhna.'),
        ('Bharat ka pehla super computer kaun sa tha?', 'PARAM 8000 (1991, C-DAC Pune).'),
        ('Ek shabd me: computer ki speed naapne ki ikai?', 'Hertz (GHz) / FLOPS - super computer me '
         'petaflops.'),
        ('Laptop kis prakar ka computer hai?', 'Micro computer.'),
        ('Tablet aur desktop me kya antar hai?', 'Tablet touch-screen mobile, desktop bade screen-par '
         'kaam.'),
        ('Ek line me likho: computer ka sabse bada faayda kya?', 'Tez hisaab aur bade data ka sahi '
         'record.'),
    ]),
]

# --------------------------------------------------------------------------
# Unit 2: Number System - Binary and Decimal
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch02-number-system')] = [
    ('h2', '1. Number system kya hai?'),
    ('p', 'Ginti likhne ke tarike ko "number system" kehte hain. Har system ek "base" par chalta hai - '
          'matlab kitne alag chinh (digits) use hote hain. Hum roz jo 0 se 9 tak likhte hain, woh '
          'decimal system hai - base 10. Computer sirf "ON" aur "OFF" samajhta hai, isliye woh binary '
          'system (base 2) use karta hai - sirf 0 aur 1. Har 0 ya 1 ko "bit" kehte hain aur 8 bit ka '
          'samuh "byte" hota hai.'),
    ('tbl', ['System', 'Base', 'Digits'],
     [['Decimal', '10', '0 1 2 3 4 5 6 7 8 9'],
      ['Binary', '2', '0 1'],
      ['Octal', '8', '0 se 7'],
      ['Hexadecimal', '16', '0-9 aur A-F (A=10 ... F=15)']]),
    ('h2', '2. Binary se decimal'),
    ('p', 'Binary me har jagah ki keemat (place value) 2 ki ghat (power) hoti hai - dayein se baayein: '
          '1, 2, 4, 8, 16, 32... Jaise 1011 = (1×8) + (0×4) + (1×2) + (1×1) = 8 + 0 + 2 + 1 = 11. '
          'Decimal se binary jaane ke liye 2 se baar-baar bhaag (divide) do aur shesh (remainder) '
          'neeche se upar likho.'),
    ('tbl', ['Decimal', 'Binary', 'Kaise'],
     [['5', '101', '4 + 0 + 1'],
      ['9', '1001', '8 + 0 + 0 + 1'],
      ['13', '1101', '8 + 4 + 0 + 1'],
      ['20', '10100', '16 + 0 + 4 + 0 + 0'],
      ['255', '11111111', '8 bit ka sabse bada number']]),
    ('h2', '3. Computer me number kahan kaam aate hain'),
    ('p', 'Computer ke andar har cheez - number, akshar, photo, gaana - binary (0 aur 1) me hi hoti '
          'hai. Akshar ke liye unke code hote hain - ASCII aur Unicode. Jaise "A" ka ASCII code 65 '
          'hai, jo binary me 1000001 banta hai. Isliye jab tum keyboard se "A" dabate ho, computer '
          'ko 1000001 hi milta hai.'),
    ('sol', 'Sawaal: 45 ko binary me badlo aur jaanch (verify) karo.',
     '(1) 45 ÷ 2 = 22, shesh 1 (last bit). (2) 22 ÷ 2 = 11, shesh 0. (3) 11 ÷ 2 = 5, shesh 1. '
     '(4) 5 ÷ 2 = 2, shesh 1. (5) 2 ÷ 2 = 1, shesh 0. (6) 1 ÷ 2 = 0, shesh 1. Shesh ko neeche se upar '
     'likho: 101101. Jaanch: 32 + 0 + 8 + 4 + 0 + 1 = 45 - sahi hai.'),
    ('warn', 'Galti: shesh ko upar se neeche likh dena. Shesh hamesha "neeche se upar" padh kar likho, '
             'warna jawab ulta aa jaayega (jaise 45 ka 101101 hi sahi hai, 110101 galat).'),
    ('note', 'Yaad rakho: 8 bit = 1 byte; 1024 byte = 1 kilobyte (KB); 1024 KB = 1 megabyte (MB); '
             '1024 MB = 1 GB; 1024 GB = 1 TB. Computer me 1024 isliye, kyunki 1024 = 2^10 - '
             'binary ka "round figure".'),
    ('quiz', 'Decimal system ka base kya hai?', '10 - kyunki usme 0 se 9 tak das digits hote hain.'),
    ('quiz', 'Binary me 1011 ka decimal kya banta hai?', '11 (8 + 2 + 1 = 11).'),
    ('try', 'Binary likho', 'Apne janmdin (dd, mm) ke dono number ko binary me badlo, phir 2 se divide '
            'karke khud jaanch karo. Neeche likho: kitne bit lage.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Bit aur byte me antar likho.', 'Bit = ek 0 ya 1; byte = 8 bit ka samuh.'),
        ('Computer binary kyun use karta hai?', 'Kyunki uske circuit sirf ON (1) aur OFF (0) samajhte '
         'hain - simple aur bharosemand.'),
        ('Decimal 7 ko binary me likho.', '111 (4 + 2 + 1).'),
        ('Binary 10000 ka decimal kya hai?', '16.'),
        ('Hexadecimal system ka base kya hai?', '16 - 0-9 aur A-F.'),
        ('ASCII kya hai?', 'Akshar-number ke liye code - "A" = 65, "a" = 97.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('8 bit me kitne alag number ban sakte hain?', '256 (0 se 255).'),
        ('1 GB me kitne MB hote hain?', '1024 MB.'),
        ('Octal system ke digits likho.', '0 se 7 tak - base 8.'),
        ('Decimal 25 ko binary me badlo.', '11001 (16 + 8 + 1).'),
        ('Binary 1 1 1 1 ka decimal kya?', '15.'),
        ('Ek line me likho: computer ke liye "A" kya hai?', 'Ek binary code - ASCII 65 = 1000001.'),
    ]),
]

# --------------------------------------------------------------------------
# Unit 3: Word Processing - Advanced Features
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch03-word-advanced')] = [
    ('h2', '1. Word processor ke buniyadi kaam'),
    ('p', 'Word processor (jaise MS Word / LibreOffice Writer) me hum patra, nibandh, project aur '
          'report likhte hain. Type karna, saaf-suthra dikhana (formatting), spelling jaanchna, print '
          'karna - yeh buniyadi kaam hain. Aage ke (advanced) features kaam ko tez aur professional '
          'banate hain - jaise styles, table of contents, mail merge aur track changes.'),
    ('tbl', ['Feature', 'Kaam'],
     [['Font, size, colour', 'Akshar ka roop-swaroop badalna'],
      ['Bold / Italic / Underline', 'Khaas shabd ujagara'],
      ['Alignment', 'Left, centre, right, justify'],
      ['Bullets & numbering', 'List ko saaf dikhana'],
      ['Table', 'Data ko row-column me lagaana'],
      ['Spelling & Grammar', 'Galti pakadna-sudharna']]),
    ('h2', '2. Advanced features'),
    ('p', 'Jaise document lamba hota hai, kuchh kaam zaroori ho jaate hain: (1) Styles - heading ka '
          'fixed roop, taaki poori book ek jaisi lage. (2) Header/Footer - har page par naam aur '
          'page number. (3) Table of Contents - headings se apne aap suchi. (4) Mail Merge - ek hi '
          'patra kai logo ko, naam-apna address badal kar. (5) Track Changes - kisi ne kya badla, '
          'yeh dikhana. (6) Find & Replace - ek shabd ko sab jagah badalna.'),
    ('tbl', ['Feature', 'Kahan kaam aata hai'],
     [['Styles', 'Lambi report/book ek jaisi dikhe'],
      ['Header/Footer', 'Har page par naam, page number, date'],
      ['Table of Contents', 'Report me chapter-page ki suchi'],
      ['Mail Merge', 'Ek hi invitation 100 logo ko'],
      ['Track Changes', 'Teacher/editor ke sudhaar dikhein'],
      ['Find & Replace', 'Galat spelling ya shabd ek saath badalna']]),
    ('h2', '3. Achha document banane ke niyam'),
    ('p', 'Achha document sirf sundar nahi, padhne me aasan hota hai. Heading aur body ke liye alag '
          'size rakho; ek page me 2-3 se zyada font style na ghusaao; paragraph ke beech thoda space '
          'chhodo; page margin theek rakho (1 inch); aur print se pehle "Print Preview" me dekho. '
          'Save karna mat bhoolo - naam chun kar (jaise "project-final.docx") aur Ctrl+S se.'),
    ('sol', 'Sawaal: Mail Merge kaise karte hain? Kadam likho.',
     '(1) Main document banao - jaise patra, jisme naam-address ki jagah khaali chhodo. (2) Data '
     'source banao - Excel/Word me table: naam, address, city. (3) Mailings menu me "Start Mail '
     'Merge" se main document aur data source jodo. (4) Merge fields ko sahi jagah rakho (naam ki '
     'jagah <Name> field). (5) "Finish & Merge" se poori file ek saath print ya save karo. Aakhir me likho: '
     'isliye mail merge se 100 patra 5 minute me taiyaar ho jaate hain.'),
    ('warn', 'Galti: har line ko Enter/space se neeche khiskana. Formatting ke liye Enter ki jagah '
             'paragraph spacing aur styles use karo - warna sirf Word hi nahi, print bhi bigadta hai.'),
    ('note', 'Yaad rakho: Ctrl+B bold, Ctrl+I italic, Ctrl+U underline, Ctrl+S save, Ctrl+Z undo, '
             'Ctrl+Y redo, Ctrl+F find, Ctrl+P print. Ye shortcut kaam tez kar dete hain.'),
    ('quiz', 'Mail Merge kis kaam aata hai?', 'Ek hi patra kai logo ke naam-address ke saath banane '
            'me.'),
    ('quiz', 'Header aur Footer kya hote hain?', 'Page ke upar (header) aur neeche (footer) har page '
            'par dikhne wale hisse - naam, page number.'),
    ('try', 'Apna project file', 'Word me ek page ka "Mera School" project banao - heading, 2 '
            'paragraph, ek table, footer me page number. Phir usi file me Find & Replace se "school" '
            'ko "vidyalaya" karo.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Bold aur italic me antar likho.', 'Bold = mota; Italic = tirchha - dono khaas dikhane ke '
         'liye.'),
        ('Styles kyun use karte hain?', 'Taaki poore document me heading/sabhi hisse ek jaise dikhein '
         'aur easy badle ja sakein.'),
        ('Table of Contents apne aap kaise banta hai?', 'Heading styles laga kar "Table of Contents" '
         'insert karne se.'),
        ('Track Changes kya dikhata hai?', 'Kisne kya joda, hataya ya badla - suggestion ke roop me.'),
        ('Document save karne ka shortcut likho.', 'Ctrl+S.'),
        ('Print se pehle kya dekhna chahiye?', 'Print Preview - page kaise chhapega.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Alignment ke chaar prakar likho.', 'Left, centre, right, justify.'),
        ('Bullets kab use karte hain?', 'Jab points ki suchi ho to - padhne me aasan.'),
        ('Find & Replace ka ek udaharan do.', 'Poore page me "2024" ko "2025" badalna.'),
        ('Header me kya-kya daal sakte hain?', 'Naam, class, date, subject, page number.'),
        ('Ek page me kitne font zyada?', 'Zyada se zyada 2-3 - warna padhne me bhaari.'),
        ('Ek line: mail merge ka faayda?', 'Time bachta hai aur ek hi format me sau patra taiyaar.'),
    ]),
]

# --------------------------------------------------------------------------
# Unit 4: Spreadsheet - Formulas and Charts
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch04-spreadsheet-formulas')] = [
    ('h2', '1. Spreadsheet kya hai?'),
    ('p', 'Spreadsheet (jaise MS Excel / LibreOffice Calc) ek electronic register hai jisme rows aur '
          'columns ke box (cell) hote hain. Row ke naam 1, 2, 3... aur column ke naam A, B, C... Hote '
          'hain, isliye har cell ka naam banta hai - A1, B3, C7. Numbers aate hi hum unka jod, '
          'ausat (average), sabse bada-chhota - sab nikal sakte hain, aur unhe chart me dikha sakte '
          'hain.'),
    ('tbl', ['Cheez', 'Matlab'],
     [['Cell', 'Ek box - jaise A1'],
      ['Row / Column', 'Lines (1,2,3) aur khadi lines (A,B,C)'],
      ['Range', 'Cells ka samuh - jaise A1:A10'],
      ['Formula', '"=" se shuru - jaise =A1+B1'],
      ['Function', 'Ready-made formula - SUM, AVERAGE'],
      ['Chart', 'Numbers ka chitra - bar, line, pie']]),
    ('h2', '2. Formula aur function'),
    ('p', 'Formula hamesha "=" se shuru hota hai. =A1+A2+A3 se teen cell ka jod aata hai. Lambi '
          'hisab ke liye function ready hote hain: =SUM(A1:A10) jodta hai; =AVERAGE(B1:B10) ausat '
          'nikalta hai; =MAX / =MIN sabse bada-chhota dikhata hai; =IF(C2>=40,"Pass","Fail") shart '
          'ke hisaab se Pass/Fail likhta hai. Formula likhne ke baad Enter dabane par cell me natija '
          'aata hai aur upar "formula bar" me asli formula dikhta hai.'),
    ('h2', '3. Chart aur uske prakar'),
    ('p', 'Chart numbers ko jaldi samajhne me madad karta hai. Bar chart comparison ke liye (kitni '
          'barish kis mahine), line chart badlav ke liye (saal-bhar ka tapan), pie chart hisse ke liye '
          '(kharch ka baant). Chart me title, axis ke naam aur labels rakho. Numbers badalte hi chart '
          'apne aap badal jaata hai - yahi spreadsheet ka jaadu hai.'),
    ('sol', 'Sawaal: 5 students ke marks (45, 60, 38, 72, 55) ka total, average aur highest nikaalo.',
     '(1) Marks A2:A6 me likho. (2) Total ke liye =SUM(A2:A6) → 270. (3) Average ke liye '
     '=AVERAGE(A2:A6) → 54. (4) Highest ke liye =MAX(A2:A6) → 72; lowest =MIN(A2:A6) → 38. (5) '
     'Pass/Fail ke liye =IF(A2>=40,"Pass","Fail") - B2 me likho aur neeche tak kheencho. Aakhir me '
     'likho: isliye formula lagane ke baad numbers badlo, natija turant badlega.'),
    ('warn', 'Galti: cell me number ke aage "=" nahi lagana. Agar aise hi likh diya "5+3", to '
             'spreadsheet us sadme ko shabd samajhega - natija nahi aayega. Yaad rakho: formula '
             'hamesha "=" se shuru.'),
    ('note', 'Yaad rakho: $A$1 likhne ka matlab hai - cell fix! Isse formula neeche kheencho to bhi A1 '
             'nahi badlega. Absolute reference ($) tab kaam aata hai jab ek hi number (jaise tax rate) '
             'har jod me use karna ho.'),
    ('quiz', 'Formula kya likhkar shuru hota hai?', '"=" chinh se - jaise =A1+B1.'),
    ('quiz', 'Pie chart kab use karte hain?', 'Jab kisi cheez ke hisse (percentage) dikhane ho - '
            'jaise ghar ka kharch.'),
    ('try', 'Apna marksheet', 'Ek notebook me 5 subject ke numbers ka table banao aur spreadsheet me '
            'bharke total, average, maximum nikaalo. Phir usi data ka bar chart banao aur title likho '
            '"Mere Marks".'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Cell A1 aur B2 me kya antar hai?', 'Dono alag cell hain - A pehla column, 1 pehli row; B '
         'doosra column, 2 doosri row.'),
        ('SUM aur AVERAGE me antar likho.', 'SUM jodta hai; AVERAGE ausat (total ÷ count) nikalti hai.'),
        ('=IF ka kaam batao.', 'Shart lagata hai - sahi to ek baat, galat to doosri likhta hai.'),
        ('Chart ke kitne prakar likho.', 'Bar, line, pie - aur area/scatter.'),
        ('Range A1:A5 ka matlab kya?', 'A1 se A5 tak paanch cells.'),
        ('Spreadsheet ka ek real use likho.', 'Marksheet, kharcha, moniter, shop ka hisaab.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Kya spreadsheet me shabd likh sakte hain?', 'Haan - heading/labels ke liye.'),
        ('Total 270 aur average 54 hain - kitne student the?', '5 (270 ÷ 5 = 54).'),
        ('=MAX(A1:A9) kya deta hai?', 'A1 se A9 tak ka sabse bada number.'),
        ('$A$1 kyun likhte hain?', 'Cell ko fix rakhne ke liye - copy karne par na badle.'),
        ('Row aur column me kya antar hai?', 'Row khadi, column khadi - row 1,2,3 aur column A,B,C.'),
        ('Ek line: chart ka faayda?', 'Numbers ka silsila aankhon se turant samajh aata hai.'),
    ]),
]

# --------------------------------------------------------------------------
# Unit 5: Computer Networks
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch05-computer-networks')] = [
    ('h2', '1. Network kya hai?'),
    ('p', 'Jab do ya do se zyada computer aapas me jod diye jaate hain - taaki woh file, printer aur '
          'internet shaamil kar sakein - to use "network" kehte hain. Network se faayda: file ek '
          'jagah rakho, sab use kar sakte hain; ek printer sabke kaam aata hai; aur baat-cheet '
          '(communication) turant hoti hai. Jaise ek class ke laptop ek hi Wi-Fi se jude ho, woh bhi '
          'network hai.'),
    ('tbl', ['Network ka prakar', 'Kshetra', 'Udaharan'],
     [['PAN', 'Ek aadmi ke paas', 'Phone + earbuds + smartwatch'],
      ['LAN', 'Ek building/school', 'School ka computer lab'],
      ['MAN', 'Ek shahar', 'Cable/internet ek shahar me'],
      ['WAN', 'Bade ilaake/desh', 'Internet, bank ke ATM network']]),
    ('h2', '2. Network ke saadhan (devices)'),
    ('p', 'Network me kaam aane wale saadhan - (1) NIC (Network Interface Card): computer me laga '
          'card jo network se jodta hai. (2) Switch: ek building ke andar computer jodta hai. (3) '
          'Router: do alag network jodta hai aur internet pahunchata hai. (4) Modem: line ka signal '
          'ko internet signal me badalta hai. (5) Wi-Fi (wireless): bina taar ke network. Har saadhan '
          'ka apna kaam hai.'),
    ('tbl', ['Device', 'Kaam'],
     [['NIC', 'Computer ko network se jodna'],
      ['Switch / Hub', 'Ek hi network me computer jodna'],
      ['Router', 'Network ko network se jodna - internet dena'],
      ['Modem', 'Signal ko internet me badalna'],
      ['Access point', 'Wi-Fi ka signal dena']]),
    ('h2', '3. Topology aur Wi-Fi'),
    ('p', 'Topology matlab computer jodne ka tarika. Star topology me sab ek central switch se jude '
          'hote hain - kharab ek computer se poora network nahi rukta, isliye aaj yahi sabse zyada '
          'chalta hai. Bus me ek hi tar (cable) sabke beech, ring me gol daayra - dono purane hain. '
          'Wi-Fi me taar ki jagah radio tarangen hoti hain; signal ki pahunch ke hisaab se password '
          'rakhna zaroori hai - khula Wi-Fi se data chori ho sakta hai.'),
    ('sol', 'Sawaal: School ke computer lab ka network banane ke kadam likho.',
     '(1) Har computer me NIC hona chahiye (aaj kaal LAN card sab me built-in hota hai). (2) Sab '
     'computer ko ek switch se cable se jodo - yeh star topology ban gayi. (3) Switch ko router se '
     'jodo, router ko modem/internet line se. (4) Har computer ko file-printer sharing ke liye '
     'settings me on karo. (5) Server par teachers ka material rakho - sab padh sakein. Aakhir me '
     'likho: isse ek printer se poora lab chalta hai aur internet bhi sab ko milta hai.'),
    ('warn', 'Galti: switch aur router ko ek samajhna. Switch ek hi network ke andar computer jodta '
             'hai; router do network ke beech pul (bridge) ka kaam karta hai aur internet pahunchata '
             'hai.'),
    ('note', 'Yaad rakho: internet khud "network of networks" hai. IP address computer ka pata hota '
             'hai (jaise 192.168.1.5), aur Wi-Fi ke liye password me bade-chhote akshar, number aur '
             'chinh rakho - "123456" jaise password 1 second me tut jaate hain.'),
    ('quiz', 'LAN aur WAN me antar likho.', 'LAN chhote ilaake ka (ek building), WAN bade ilaake ya '
            'desh-bhar ka network.'),
    ('quiz', 'Router ka kaam kya hai?', 'Network ko doosre network se jodta hai - internet pahunchata '
            'hai.'),
    ('try', 'Network ka naksha', 'Apne school lab ka naksha banao - computer, switch, router, modem, '
            'printer. Neeche likho: kaunsa saadhan kis se juda hai.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Network ke do faayde likho.', 'File-printer sharing aur turant baat-cheet; internet sab ko.'),
        ('NIC ka poora naam kya hai?', 'Network Interface Card.'),
        ('Modem ka kaam batao.', 'Signal ko internet signal me badalna.'),
        ('Star topology ka faayda kya hai?', 'Ek computer kharab ho to poora network nahi rukta.'),
        ('Wi-Fi me taar kyun nahi lagti?', 'Radio tarangon se data jaata hai - wireless.'),
        ('Khula Wi-Fi khatarnak kyun hai?', 'Bina password wale network se data chori/dekhna aasan ho '
         'jata hai.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('PAN aur LAN me antar likho.', 'PAN ek aadmi ke paas ke gadgets; LAN ek building ka network.'),
        ('Ek network ka ek udaharan apne ghar se do.', 'Ghar ka Wi-Fi par phone + laptop + TV.'),
        ('Switch aur hub me antar?', 'Switch sahi computer ko data bhejta hai; hub sabko - isliye hub '
         'dheema.'),
        ('IP address kya hai?', 'Network me computer ka pata - jaise 192.168.1.5.'),
        ('Internet kise kehte hain?', 'Duniya-bhar ke networks ka jod - "network of networks".'),
        ('Ek line: network bina kya hota?', 'Alag-alag computer - ek doosre se baat nahi kar sakte.'),
    ]),
]

# --------------------------------------------------------------------------
# Unit 6: Internet Services
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch06-internet-services')] = [
    ('h2', '1. Internet aur WWW'),
    ('p', 'Internet duniya-bhar ke networks ka bada jod hai; usme chalne wali sevaon me se ek hai '
          'WWW (World Wide Web) - websites ka jaal. Internet ke bina WWW nahi chalta, par internet '
          'sirf web hi nahi - usme email, chat, video call, cloud sab aata hai. Website dekhne ke liye '
          'browser (Chrome, Firefox, Edge) chahiye, aur har website ka pata URL hota hai - jaise '
          'https://www.example.com.'),
    ('tbl', ['Internet service', 'Kaam'],
     [['WWW / Browser', 'Websites dekhna - search, padhai, khabar'],
      ['Email', 'Patra bhejna - file ke saath, kuchh second me'],
      ['Chat / Video call', 'Turant baat - WhatsApp, Meet, Zoom'],
      ['Cloud storage', 'File internet par rakhna - Drive, OneDrive'],
      ['E-commerce', 'Online kharid-farokht - Amazon, Flipkart'],
      ['E-governance', 'Sarkari seva online - DigiLocker, UPI, ticket']]),
    ('h2', '2. Email aur search engine'),
    ('p', 'Email address ka dhaancha hota hai: naam@domain.com - jaise rahul@example.com. Isme "To" '
          '(kisko), "Cc" (sabhi ko dikhta hua copy), "Bcc" (chhupi copy) aur "Subject" (vishay) hote '
          'hain. File jodne ke liye "Attachment" ka button. Search engine (Google, Bing) keywords se '
          'jaankari dhoondta hai - sahi keyword se sahi jawab milta hai. Jaankari lene ke baad yeh '
          'jaanchna bhi zaroori hai ki woh kitab/website bharosemand hai ya nahi.'),
    ('h2', '3. Internet ke faayde aur savdhaniyan'),
    ('p', 'Internet se padhai (online class, e-book), kaam (freelancing), dawa (telemedicine), paisa '
          '(UPI, net banking) aur manoranjan - sab hota hai. Par savdhani bhi zaroori hai: kisi se '
          'apna password/OTP na share karo; ajnabi link par click na karo; personal jaankari (address, '
          'school ka naam, photo) public na karo; aur har jankari ko 2-3 jagah se jaanch lo.'),
    ('sol', 'Sawaal: Online padhai ke liye internet services ka istemal kaise karte hain? Likho.',
     '(1) Video class ke liye Google Meet/Zoom - teacher se live baat. (2) Study material ke liye '
     'cloud (Google Drive) - notes-ebook sab jagah. (3) Shanka (doubt) ke liye email/chat - teacher '
     'ko sawaal. (4) Search engine se extra jaankari aur video. (5) Assignment jama karne ke liye '
     'email/portal. Aakhir me likho: isliye internet padhai ka bada sahayak hai - bas sahi-aur-'
     'surakshit tarike se.'),
    ('warn', 'Galti: internet par mili har baat ko sach maan lena. Har khabar ki do jagah jaanch karo '
             '- aur "kya ishara kisi prabhavshali (influence) ka hai?" bhi socho.'),
    ('note', 'Yaad rakho: HTTPS me "S" ka matlab secure - wahan data lock (encryption) ke saath jaata '
             'hai. Sirf "http" wali site par apni jaankari kabhi na daalo, khaas kar paisa-lena-dena '
             'ki jagah.'),
    ('quiz', 'URL kya hota hai?', 'Website ka pata - jaise https://www.example.com.'),
    ('quiz', 'Cc aur Bcc me antar likho.', 'Cc me sabko email dikhta hai ki kis-kisko bheja; Bcc me '
            'chhupi copy - doosre nahi dekhte.'),
    ('try', 'Email likho', 'Apne teacher ko email likho - subject me "Homework doubt", body me 3 line, '
            'aur ek file attach karo. Cc me apne classmate ko rakho aur Bcc ke baare me yaad rakho ki '
            'kab use karna chahiye.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Internet aur WWW me antar likho.', 'Internet network ka jod hai; WWW usme chalne wali '
         'websites ki seva.'),
        ('Email address ka dhaancha likho.', 'naam@domain.com - jaise rahul@example.com.'),
        ('Search engine se sahi jawab kaise mile?', 'Sahi keyword daalo aur bharosemand site chuno.'),
        ('Cloud storage ka ek udaharan do.', 'Google Drive / OneDrive.'),
        ('E-governance ke do udaharan likho.', 'DigiLocker, railway ticket booking, UPI.'),
        ('Internet par do savdhaniyan likho.', 'Password/OTP share na karna; ajnabi link par click na '
         'karna.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Browser aur search engine me antar?', 'Browser site kholta hai; search engine jaankari '
         'dhoondta hai.'),
        ('Ek email ke zaroori hisse likho.', 'To, Subject, Body, Attachment, Cc/Bcc.'),
        ('Video call ke liye kya chahiye?', 'Internet, camera-mic, app (Meet/Zoom/WhatsApp) aur akount.'),
        ('Online kharidari me kya dhyan rakhen?', 'Sahi site, COD/secure payment, bill, review padhna.'),
        ('Telemedicine kya hai?', 'Internet par doctor se salah - video call se.'),
        ('Ek line: internet ka sabse bada faayda?', 'Door ki jaankari-log ek second me paas - padhai '
         'aur kaam aasan.'),
    ]),
]

# --------------------------------------------------------------------------
# Unit 7: Cyber Safety and Digital Footprint
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch07-cyber-safety-footprint')] = [
    ('h2', '1. Digital footprint kya hai?'),
    ('p', 'Internet par hum jo bhi karte hain - post, like, comment, search, photo - uska ek nishaan '
          'reh jaata hai. Isi nishaan ko "digital footprint" kehte hain. Yeh do tarah ka hota hai: '
          'active footprint (jo hum khud daalte hain - photo-post) aur passive footprint (jo apne aap '
          'record hota hai - kaunsi site kitni der dekhi, kya search kiya). Ye nishaan saal-bhar ya '
          'hamesha reh sakta hai - isliye sochne ke baad hi daalo.'),
    ('tbl', ['Safe tarika', 'Khatarnak tarika'],
     [['Mazboot password (12+ akshar)', '123456 ya apna janmdin'],
      ['2-step (OTP) on rakhna', 'Har jagah wahi password'],
      ['Privacy setting check karna', 'Sab kuchh public rakhna'],
      ['Ajnabi friend request ignore', 'Bina jaane milne jana'],
      ['Screen time seemit', 'Raat-bhar phone chalana']]),
    ('h2', '2. Cyber chori aur dhokha'),
    ('p', 'Aam cyber-khatre: (1) Phishing - nakli email/SMS "account band ho jayega" keh kar password '
          'maangna. (2) Malware/Virus - nakli app ya link se computer me ghusna. (3) Cyberbullying - '
          'kisi ko online tang karna, gande comment ya photo bhejna. (4) Identity theft - tumhari '
          'jaankari se galat kaam. (5) Online fraud - "inaam jeeta hai", "paisa bhejo" wale jaal. '
          'In sab me sabse bada hathiyar hai - raukiye, sochiye, jaanch kar.'),
    ('tbl', ['Khatra', 'Pehchaan', 'Kya karein'],
     [['Phishing', 'Nakli link, galti wali language', 'Link na kholna - site khud kholna'],
      ['Malware', 'Nakli app/file', 'Antivirus aur sirf official store'],
      ['Cyberbullying', 'Gande message/photo', 'Block karo, screenshot rakho, bado ko batao'],
      ['Fraud call', '"OTP batao, inaam jeeta"', 'Kabhi OTP na batana - call kat do'],
      ['Stalking', 'Baar-baar ajnabi message', 'Report karo - privacy kadi rakho']]),
    ('h2', '3. Jaanchne-aur-batane ke niyam'),
    ('p', 'Agar kuchh galat lage to (1) rukiye - ghabra kar koi button na dabao; (2) screenshot lo - '
          'yeh sabse bada saakshya hai; (3) block aur report karo; (4) ghar me bado ko batao - '
          'maata-pita/teacher; (5) zaroorat ho to cyber crime helpline 1930 (Bharat) ya '
          'cybercrime.gov.in par shikayat karo. Sharmana nahi - galat unka hai, tumhara nahi.'),
    ('sol', 'Sawaal: Tumhare saath koi online dhamka raha hai - kya-kya karoge? Kadam likho.',
     '(1) Turant jawab dena band karo - ladna nahi, chup nahi, sirf rukna. (2) screenshot ya record '
     'le lo - yeh saakshya banega. (3) Us account ko block aur report karo. (4) Ghar me bado aur '
     'teacher ko batao - akela mat raho. (5) Zaroorat pade to 1930 par phone ya cybercrime.gov.in '
     'par shikayat likho. Aakhir me likho: galat unka hai - bata dena hi sabse bada step hai.'),
    ('warn', 'Galti: dhamki wale se khud baat karte rehna ya uski baat maan lena. Aur sabse badi '
             'galti - bataa na dena. Chup rehne se badhta hi hai; bataa dene se yeh rukta hai.'),
    ('note', 'Yaad rakho: mazboot password me kam se kam 12 akshar, ek badi-small letter, ek number '
             'aur ek chinh ho. "2-step verification" on karo - kyunki password chori ho jaaye to bhi '
             'OTP ke bina koi andar nahi aa sakta. Har site ka alag password, warna ek toota, sab '
             'toote.'),
    ('quiz', 'Digital footprint kya hai?', 'Internet par humare kaam ka nishaan - photo, post, search '
            'sab.'),
    ('quiz', 'Phishing se kaise bachein?', 'Nakli link/email par click na karo; password-OTP kisi ko '
            'na batao.'),
    ('try', 'Password audit', 'Apne teen password ke "score" karo - kitne akshar, number, chinh. Phir '
            'ek naya mazboot password banao (kisi movie ki line se) aur likho: 5 saal me kaunsi site '
            'ka password badalna hai.'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Active aur passive footprint me antar likho.', 'Active hum khud daalte hain; passive apne '
         'aap record hota hai.'),
        ('Cyberbullying kya hai?', 'Internet par kisi ko tang karna, darana ya badnaam karna.'),
        ('Cyber crime helpline number kya hai?', '1930 (Bharat) - cybercrime.gov.in par bhi shikayat.'),
        ('Screenshot kyun lete hain?', 'Sabse bada saakshya - baad me report/police me kaam aata hai.'),
        ('2-step verification kya hai?', 'Password ke saath OTP/doosri jaanch - extra suraksha.'),
        ('Public Wi-Fi par kya na karein?', 'Bank/paisa wala kaam aur password daalna - net chori ka '
         'khatra.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('Kya footprint hamesha rehta hai?', 'Zyadatar han - kuchh saal, kuchh hamesha.'),
        ('Antivirus kyun?', 'Virus/malware pakadne aur hatane ke liye.'),
        ('Passwords har jagah alag kyun?', 'Ek chori hone par sirf ek akount khatre me - nahi sab.'),
        ('Privacy setting me kya dekhna hai?', 'Kaun photo-post dekh sakta hai - sirf friends ya public.'),
        ('Screen time seemit kyun?', 'Aankh, neend, padhai aur health ke liye.'),
        ('Ek line: internet ka sabse bada khatra?', 'Apni jaankari ajnabiyon ko de dena.'),
    ]),
]

# --------------------------------------------------------------------------
# Unit 8: Python / Block Coding Basics
# --------------------------------------------------------------------------
DEEP[(7, 'school-extra', 'ch08-coding-basics')] = [
    ('h2', '1. Coding kya hai?'),
    ('p', 'Computer ko kaam karne ke liye jo step-by-step aadesh (instructions) diye jaate hain, unhe '
          '"code" ya "program" kehte hain. Code likhne se pehle kaam ki soch likhi jaati hai - ise '
          '"algorithm" kehte hain: pehle kya, phir kya, kab tak. Algorithm ko chitra me dikhane wala '
          'tarika "flowchart" hai (oval = shuru, rectangle = kaam, rhombus = shart, arrow = kadam). '
          'Block coding (Scratch) me blocks jod kar program banate hain - jaise puzzle.'),
    ('tbl', ['Shabd', 'Matlab'],
     [['Algorithm', 'Kaam ke steps ki suchi'],
      ['Flowchart', 'Steps ka chitra'],
      ['Program / Code', 'Computer ki bhasha me likhe aadesh'],
      ['Block coding', 'Scratch - blocks jod kar program'],
      ['Python', 'Asaan text wali programming bhasha'],
      ['Bug / Debug', 'Galti / galti hatana']]),
    ('h2', '2. Python ke buniyadi shabd'),
    ('p', 'Python me sabse pehle: print("Namaste") - screen par Namaste likhna. input() se sawaal '
          'poochna: naam = input("Tumhara naam? "). Variable me value rakhna: age = 13. Shart: if age '
          '>= 13: print("Teen!"). Loop se baar-baar kaam: for i in range(5): print(i). List me '
          'kai cheezein: fruits = ["aam", "seb", "kela"]. Dhyan do: Python me indentation (shuru me '
          'chhoda hua space) bahut zaroori hai.'),
    ('tbl', ['Code', 'Kya karta hai'],
     [['print("Namaste")', 'Screen par Namaste likhta hai'],
      ['name = "Rita"', 'Variable me naam rakhta hai'],
      ['input("Naam? ")', 'User se jaankari leta hai'],
      ['if marks >= 40:', 'Shart jaanchta hai'],
      ['for i in range(3):', 'Teen baar dohraata hai'],
      ['# comment', 'Code me note - computer nahi padhta']]),
    ('h2', '3. Program banane ka tarika'),
    ('p', 'Bade program ek saath nahi likhe jaate. Kadam: (1) kaam samjho - "kya banana hai?"; (2) '
          'algorithm likho; (3) chhota program banao; (4) chalao aur galti dhoondho; (5) sudharo '
          '(debug); (6) dobara chalakar jaanch karo. Galti se darna nahi - duniya ke acche '
          'programmers ka pehla program bhi galtiyon se bhara hota tha.'),
    ('sol', 'Sawaal: Do number ka jod karne wala Python program likho.',
     '(1) a = int(input("Pehla number: ")) - input string hota hai, isliye int() se number banaya. '
     '(2) b = int(input("Doosra number: ")) - doosra number liya. (3) total = a + b - jod kiya. '
     '(4) print("Total =", total) - natija dikhaya. (5) Chalane par: 5 aur 7 daalo to Total = 12. '
     'Aakhir me likho: pehle algorithm - input, jod, output - phir code.'),
    ('warn', 'Galti: input() se aaya jawab hamesha "string" hota hai. Usse seedha jod do to "5" aur '
             '"7" ka jod "57" aayega, 12 nahi! Isliye int(input(...)) likhna zaroori hai.'),
    ('note', 'Yaad rakho: Python ka naam "Monty Python" ke naatak-mandal se aaya, saap se nahi. Aur '
             'Python me indent (shuru ki khaali jagah) hi batata hai ki kaunsa line "if" ke andar '
             'hai - 4 space ka niyam yaad rakho.'),
    ('quiz', 'Algorithm aur program me antar likho.', 'Algorithm soch ke steps; program woh steps '
            'computer ki bhasha me.'),
    ('quiz', 'Python me screen par likhne ka aadesh kya hai?', 'print("...")'),
    ('try', 'Scratch/Python se ek program', 'Ek program banao jo apna naam poochhe aur "Namaste '
            '<naam>, aaj ka mausam kaisa hai?" likhe. (Block coding me "ask" aur "say" blocks se bhi '
            'kar sakte hain.)'),
    ('ex', 'Exercise (uttar sahit)', [
        ('Flowchart me rhombus kya dikhata hai?', 'Shart (condition) - haan/nahi ka faisla.'),
        ('Variable kya hai?', 'Naam wala dabba jisme value rakhi jaati hai - jaise age = 13.'),
        ('Comment kyun likhte hain?', 'Taaki code samajhne me aasan ho - computer use nahi padhta.'),
        ('Loop ka kaam batao.', 'Ek hi kaam baar-baar karana - bina code dohraaye.'),
        ('Bug aur debug ka matlab likho.', 'Bug = galti; debug = galti dhoondh kar hatana.'),
        ('Python ka code chalane se pehle kya likhna chahiye?', 'Algorithm - kaam ke steps.'),
    ]),
    ('ex', 'Aur abhyas', [
        ('int() kyun lagate hain?', 'String ko number banane ke liye - warna jod nahi hoga.'),
        ('range(5) kitni baar chalega?', '5 baar - 0,1,2,3,4.'),
        ('List ka ek udaharan likho.', 'fruits = ["aam", "seb", "kela"]'),
        ('if ke baad kya dhyan rakhen?', 'Colon (:) aur agli line me indent (4 space).'),
        ('Ek program: 1 se 5 tak ginti likhna?', 'for i in range(1,6): print(i)'),
        ('Ek line: coding ka sabse aasan tarika?', 'Chhote program se shuru - chalate raho, galti '
         'sudhaaro.'),
    ]),
]
