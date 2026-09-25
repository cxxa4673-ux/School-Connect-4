#!/usr/bin/env python3
"""Class 1 Mathematics — chapters 1-7 (emits chapter JSONs with answer keys)."""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
OUT = os.path.join(ROOT, 'books/class1/maths')


def ch(no, title, blocks, slug):
    return {
        'book': {'series': 'School-Connect Books', 'classLabel': 'Class 1', 'subject': 'Mathematics',
                 'chapterNo': no, 'chapterTitle': title, 'level': 'primary'},
        'chapterNo': no, 'chapterTitle': title, 'blocks': blocks, 'slug': slug,
    }


CHAPTERS = [
    ch(1, 'Shapes and Space', [
        {'type': 'lead', 'text': 'Idhar dekho! Sooraj gol hai. Udhar chat teen kone wali. Tumhare aas-paas har jagah shapes hain. Chalo sab shapes ko pehchaanein.'},
        {'type': 'p', 'text': 'Kuch cheezein gol hoti hain, kuch mein kone hote hain. Jis shape ka koi kona nahi hota, wo circle hai. Jis shape ke teen kone hote hain, wo triangle hai.'},
        {'type': 'image', 'path': 'books/assets/class1-maths-shapes-playground.jpg', 'frac': 0.74,
         'caption': 'Is chitra me dekho: sooraj, ghar, ped aur patang. Kya-kya shapes dikh rahe hain?'},
        {'type': 'h2', 'text': '1. Shapes ke naam'},
        {'type': 'diagram', 'name': 'shapes_board', 'caption': 'Circle ka kona nahi, square ke 4 barabar bhuja, triangle ki 3 bhuja, rectangle ki 2 lambi aur 2 chhoti bhuja.'},
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Tumhare tiffin box ka shape kya hai?',
            'Circle jaisi do cheezein ghar me dhoondo.',
            'Square aur rectangle me kya farak hai?']},
        {'type': 'h2', 'text': '2. Ghar me aur school me shapes'},
        {'type': 'diagram', 'name': 'shape_hunt', 'caption': 'Chat = triangle, khidki = square, sooraj = circle, patang = diamond, ped = triangle + rectangle.'},
        {'type': 'box', 'kind': 'activity', 'title': 'Khel - shapes dhoondo', 'text': 'Apne bag me dekho aur bolo: ye circle hai ya square? Dost ke saath race karo - kaun pehle 5 shapes batata hai?'},
        {'type': 'box', 'kind': 'fun', 'title': 'Mazedaar baat', 'text': 'Shapes ke bina kuch bhi nahi ban sakta! Ghadi circle hai, darwaza rectangle, chat triangle. Isi liye humara ghar khada rehta hai.'},
        {'type': 'keywords', 'items': ['circle (gol)', 'square (barabar 4 bhuja)', 'triangle (3 bhuja)', 'rectangle (lamba-chaura)', 'kona (corner)']},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi option chuno', 'type': 'mcq', 'items': [
                {'q': 'Circle me kitne kone hote hain?', 'options': ['0', '3', '4'], 'answer': 0},
                {'q': 'Chat ka shape kya hota hai?', 'options': ['triangle', 'circle', 'square'], 'answer': 0},
                {'q': 'Carrom board ka shape kya hai?', 'options': ['square', 'circle', 'triangle'], 'answer': 0}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': 'Ek square me kitne kone hote hain?', 'a': 'Chaar kone.'},
                {'q': 'Rectangle me kitni lambi bhuja hoti hai?', 'a': 'Do lambi aur do chhoti bhuja hoti hai.'},
                {'q': 'Circle jaisi ek cheez apne ghar se batao.', 'a': 'Thali / ghadi / roti (koi bhi gol cheez).'}]},
            {'name': 'C. Kar ke dekho', 'items': [
                'Apne haath se hawa me ek triangle banao.',
                'Pencil se ek circle aur ek square banake unme rang bharo.']}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Circle - kona nahi. Triangle - 3 kone. Square - 4 barabar kone. Rectangle - 2 lambi, 2 chhoti bhuja.'},
    ], 'ch01-shapes-and-space'),

    ch(2, 'Numbers from One to Nine', [
        {'type': 'lead', 'text': 'Ek, do, teen... saat, aath, nau! Chalo chitron ko ginte hain aur numbers likhna seekhte hain.'},
        {'type': 'p', 'text': 'Jab hum cheezein ginte hain to har cheez ke liye ek number likhte hain. Ginti hamesha 1 se shuru hoti hai. Dhyaan se dekho, phir bolo kitne?'},
        {'type': 'objects', 'shape': 'apple', 'count': 3, 'caption': 'Kitne aam hain? Ungli rakhkar gino - ek, do, teen.'},
        {'type': 'objects', 'shape': 'ball', 'count': 5, 'caption': 'Kitni gend hain? Ginti karke box me likho.'},
        {'type': 'numberline', 'from': 0, 'to': 9, 'step': 1, 'caption': 'Number line par har number apni jagah par khada hai. Saath wale number ko "padosi number" kehte hain.'},
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            '4 ke baad kaun sa number aata hai?',
            '7 se pehle kaun sa number aata hai?',
            'Tumhare ek haath me kitni ungliyan hain?']},
        {'type': 'image', 'path': 'books/assets/class1-maths-counting.jpg', 'frac': 0.66,
         'caption': 'Bachche chitron ko gin rahe hain. Tum bhi apne khilone gino!'},
        {'type': 'box', 'kind': 'activity', 'title': 'Ginti ka khel', 'text': 'Apne khilone ya pencil ke 9 dande lein. Ek-ek karke rakho aur zor se bolo: 1, 2, 3... 9.'},
        {'type': 'keywords', 'items': ['ginti (counting)', 'number', 'aage (after)', 'peeche (before)', 'padosi number']},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi option chuno', 'type': 'mcq', 'items': [
                {'q': '5 ke baad kaun sa number aata hai?', 'options': ['4', '6', '7'], 'answer': 1},
                {'q': 'Sabse chhota number kaun hai?', 'options': ['1', '0', '9'], 'answer': 1},
                {'q': 'Ek haath me kitni ungliyan hoti hain?', 'options': ['3', '4', '5'], 'answer': 2}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': '3 aur 5 ke beech kaun sa number aata hai?', 'a': '4.'},
                {'q': '9 se pehle kaun sa number aata hai?', 'a': '8.'},
                {'q': '6 ke aage ka number likho.', 'a': '7.'}]},
            {'name': 'C. Kar ke dekho', 'items': [
                'Apni kitaab ke 7 chitron par ungli rakh kar ginti karo.',
                'Ghar me 8 choti cheezein dhoondo aur gino.']}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Ginti hamesha 1 se shuru hoti hai. Har number ka ek aage aur ek peeche wala padosi hota hai.'},
    ], 'ch02-numbers-one-to-nine'),

    ch(3, 'Addition', [
        {'type': 'lead', 'text': 'Ramu ke paas 2 aam the, Sita ne 1 aur diya. Ab kitne? Isko jodna kehte hain - addition.'},
        {'type': 'p', 'text': 'Jab hum do cheezon ko milate hain to jod (+) karte hain. Jaise 2 + 1 = 3. Jodne par cheezein badh jaati hain.'},
        {'type': 'objects', 'shape': 'mango', 'count': 2, 'caption': 'Pehle 2 aam the...'},
        {'type': 'objects', 'shape': 'mango', 'count': 1, 'caption': '...ab 1 aur aaya. Kul kitne? 2 + 1 = 3'},
        {'type': 'numberline', 'from': 0, 'to': 10, 'step': 1, 'caption': 'Number line par jodna: 2 se shuru karo, 1 kadam aage badho - 3 par pahunch gaye!'},
        {'type': 'h2', 'text': 'Jod ke kuch aur sawaal'},
        {'type': 'bullets', 'items': [
            '3 + 2 = 5 (teen aur do, kul paanch)',
            '4 + 4 = 8 (chaar aur chaar, kul aath)',
            '5 + 0 = 5 (zero jodne se kuch nahi badalta)']},
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            '2 + 3 kitna hota hai? Number line par dikhao.',
            'Agar 5 me 1 aur jodein to kitna banega?',
            'Zero jodne par number kyun wahi rehta hai?']},
        {'type': 'box', 'kind': 'activity', 'title': 'Dandi se jodna', 'text': 'Apni pencil ke 3 dande lein, phir 2 aur rakhein. Ab sab ko gino. Tumne 3 + 2 kiya!'},
        {'type': 'keywords', 'items': ['jod (addition)', '+ ka chinh', 'kul (total)', 'badhna (more)']},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi option chuno', 'type': 'mcq', 'items': [
                {'q': '2 + 3 = ?', 'options': ['4', '5', '6'], 'answer': 1},
                {'q': '4 + 1 = ?', 'options': ['5', '3', '6'], 'answer': 0},
                {'q': '5 + 0 = ?', 'options': ['0', '5', '6'], 'answer': 1}]},
            {'name': 'B. Jod karo', 'items': [
                {'q': '1 + 2 = ___', 'a': '3'}, {'q': '3 + 3 = ___', 'a': '6'}, {'q': '4 + 2 = ___', 'a': '6'},
                {'q': '2 + 2 = ___', 'a': '4'}, {'q': '6 + 1 = ___', 'a': '7'}]},
            {'name': 'C. Kahani wale sawaal', 'items': [
                {'q': 'Ek ped par 3 chidiyaan thi. 2 aur aayi. Ab kitni chidiyaan hain?', 'a': '3 + 2 = 5 chidiyaan.'},
                {'q': 'Tumhare paas 4 toffee hain. Mummy ne 1 aur di. Ab kitni hain?', 'a': '4 + 1 = 5 toffee.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Jodne par jawaab bada hota hai. Jodne ke liye number line par aage kadam badhao.'},
    ], 'ch03-addition'),

    ch(4, 'Subtraction', [
        {'type': 'lead', 'text': '5 laddoo the, 2 kha liye. Ab kitne bache? Isko ghatana kehte hain - subtraction.'},
        {'type': 'p', 'text': 'Jab kuch cheezein kam ho jaati hain to hum ghatana (-) karte hain. Jaise 5 - 2 = 3. Ghatane par jawaab chhota ho jaata hai.'},
        {'type': 'objects', 'shape': 'ball', 'count': 5, 'caption': '5 gend thi. 2 gend udhar chali gayi. Ab 3 bachi - 5 - 2 = 3'},
        {'type': 'numberline', 'from': 0, 'to': 10, 'step': 1, 'caption': 'Ghatane ke liye number line par peeche kadam badho: 5 se 2 kadam peeche - 3 par pahunch gaye.'},
        {'type': 'bullets', 'items': ['4 - 1 = 3', '6 - 3 = 3', '7 - 7 = 0 (sab nikal gaye to zero bachta hai)']},
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            '3 me se 3 nikaal dein to kitna bachega?',
            '8 - 2 kitna hai? Number line par dikhao.',
            'Ghatane par jawaab chhota hota hai ya bada?']},
        {'type': 'box', 'kind': 'activity', 'title': 'Rangoli wala ghatav', 'text': 'Kagaz par 6 gol banayein. 3 par cross lagayein. Ab gino kitne bache - yahi 6 - 3 = 3 hai.'},
        {'type': 'keywords', 'items': ['ghatana (subtraction)', '- ka chinh', 'bachna (left)', 'kam hona']},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi option chuno', 'type': 'mcq', 'items': [
                {'q': '5 - 2 = ?', 'options': ['2', '3', '4'], 'answer': 1},
                {'q': '4 - 4 = ?', 'options': ['0', '1', '8'], 'answer': 0},
                {'q': '7 - 3 = ?', 'options': ['3', '4', '5'], 'answer': 1}]},
            {'name': 'B. Ghatav karo', 'items': [
                {'q': '6 - 1 = ___', 'a': '5'}, {'q': '8 - 3 = ___', 'a': '5'}, {'q': '9 - 5 = ___', 'a': '4'},
                {'q': '5 - 5 = ___', 'a': '0'}, {'q': '10 - 4 = ___', 'a': '6'}]},
            {'name': 'C. Kahani wale sawaal', 'items': [
                {'q': 'Ek tiffin me 4 roti thi. Bacche ne 1 kha li. Kitni roti bachi?', 'a': '4 - 1 = 3 roti.'},
                {'q': 'Ped par 6 aam the. 2 gir gaye. Ab kitne bache?', 'a': '6 - 2 = 4 aam.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Ghatane par jawaab chhota hota hai. Ghatane ke liye number line par peeche kadam badhao.'},
    ], 'ch04-subtraction'),

    ch(5, 'Numbers from Ten to Twenty', [
        {'type': 'lead', 'text': 'Dono haath ki ungliyan milakar das. Uske baad ginti aage badhti hai - gyarah, barah, terah!'},
        {'type': 'p', 'text': '10 ek "dahai" (tens) hai. 10 ke baad wale numbers me ek dahai aur kuch ikaiyan hoti hain. Jaise 13 = 10 + 3 (ek dahai, teen ikai).'},
        {'type': 'objects', 'shape': 'star', 'count': 10, 'caption': 'Yahan 10 sitare hain. Ek dahai poori ho gayi!'},
        {'type': 'numberline', 'from': 10, 'to': 20, 'step': 1, 'caption': '10 se 20 tak ginti. 15 ke padosi 14 aur 16 hain.'},
        {'type': 'table', 'head': ['Number', 'Tens', 'Ones', 'Kaise likhein'], 'widths': [80, 80, 80, 243], 'rows': [
            ['11', '1', '1', 'gyarah = 10 + 1'], ['13', '1', '3', 'terah = 10 + 3'],
            ['16', '1', '6', 'solah = 10 + 6'], ['20', '2', '0', 'bees = 10 + 10']]},
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            '12 me kitni dahaiyan aur kitni ikaiyan hain?',
            '19 ke baad kaun sa number aata hai?',
            '10 + 7 kitna hota hai?']},
        {'type': 'box', 'kind': 'activity', 'title': 'Bundle banao', 'text': '10 pencil ya 10 bindi ka ek jhund banao, phir 5 aur alag rakho. Bolo: 10 + 5 = 15.'},
        {'type': 'keywords', 'items': ['dahai (tens)', 'ikai (ones)', 'gyarah se bees tak']},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi option chuno', 'type': 'mcq', 'items': [
                {'q': '10 + 4 = ?', 'options': ['13', '14', '15'], 'answer': 1},
                {'q': '18 me kitni ikaiyan hain?', 'options': ['1', '8', '18'], 'answer': 1},
                {'q': '20 me kitni dahaiyan hain?', 'options': ['1', '2', '0'], 'answer': 1}]},
            {'name': 'B. Likho', 'items': [
                {'q': '14 ka naam likho.', 'a': 'Chaudah.'},
                {'q': 'Solah ko anko me likho.', 'a': '16'},
                {'q': '10 + 8 = ___', 'a': '18'}, {'q': '10 + 10 = ___', 'a': '20'}, {'q': '17 - 7 = ___', 'a': '10'}]},
            {'name': 'C. Sochne wala', 'items': [
                {'q': 'Kitne me 1 dahai aur 9 ikaiyan hoti hain?', 'a': '19 me.'},
                {'q': '15 se 3 aage ka number kaun hai?', 'a': '18.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Har number me dahai aur ikai hoti hai. 10 ke baad 11, 12, 13... isi tarah ginti badhti hai.'},
    ], 'ch05-numbers-ten-to-twenty'),

    ch(6, 'Time', [
        {'type': 'lead', 'text': 'Subah sooraj nikalta hai, raat me chaand. Bade ghadi dekhte hain. Chalo time ke baare me seekhein.'},
        {'type': 'p', 'text': 'Din aur raat milkar ek din banate hain. Ghadi par hum dekhte hain ki kitna time hua. Ghadi me do sui hoti hain - chhoti sui ghanta batati hai, lambi sui minute batati hai.'},
        {'type': 'clock', 'time': '7:00', 'caption': 'Subah 7 baje - school jaane ka time.'},
        {'type': 'clock', 'time': '9:30', 'caption': 'Raat 9:30 - sone ka time. Chhoti sui 9 par, lambi sui 6 par.'},
        {'type': 'bullets', 'items': [
            'Ek din me 24 ghante hote hain.',
            'Ek saath me 60 minute hote hain.',
            'Hafte ke 7 din: Somvar, Mangalvar, Budhvar, Guruvar, Shukravar, Shanivar, Ravivar.']},
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Tum kitne baje school jaate ho?',
            'Subah pehle kya karte ho - brush ya nashta?',
            'Ek hafte me kitne din hote hain?']},
        {'type': 'box', 'kind': 'activity', 'title': 'Din ka chart', 'text': 'Kagaz par apna din likho: subah 7 baje uthna, 8 baje nashta, 9 baje school. Bade ki madad se ghadi dekho.'},
        {'type': 'keywords', 'items': ['ghadi (clock)', 'ghanta (hour)', 'minute', 'din-raat', 'hafte ke din']},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi option chuno', 'type': 'mcq', 'items': [
                {'q': 'Ek din me kitne ghante hote hain?', 'options': ['12', '24', '7'], 'answer': 1},
                {'q': 'Hafte me kitne din hote hain?', 'options': ['5', '6', '7'], 'answer': 2},
                {'q': 'Ek saath me kitne minute hote hain?', 'options': ['30', '60', '100'], 'answer': 1}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': 'Raat me aasman me kya dikhta hai?', 'a': 'Chaand aur taare.'},
                {'q': 'Subah ke baad din ka kaun sa hissa aata hai?', 'a': 'Dopahar, phir shaam aur raat.'},
                {'q': 'Ek hafte me kitne chhutti ke din hote hain (school ke hisaab se)?', 'a': 'Aam taur par 1 ya 2 (Ravivar / Shanivar).'}]},
            {'name': 'C. Kar ke dekho', 'items': [
                'Apne din ke 3 kaam samay ke saath likho.',
                'Ghar ki deewar ghadi dekho aur bolo kitne baje hain.']}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': '24 ghante = 1 din. 7 din = 1 hafta. Chhoti sui ghanta, lambi sui minute batati hai.'},
    ], 'ch06-time'),

    ch(7, 'Measurement', [
        {'type': 'lead', 'text': 'Pencil chhoti hai, scale lambi. Haathi bhaari hai, chuha halka. Chalo maapna seekhein!'},
        {'type': 'p', 'text': 'Hum lambai (length) aur bhaar (weight) dono maapte hain. Lambai ke liye haath ka span, kadam ya scale use karte hain. Bhaar ke liye taul (balance) kaam aata hai.'},
        {'type': 'objects', 'shape': 'pencil', 'count': 4, 'caption': 'Yahan 4 pencil hain. Ek pencil ki lambai apne haath se naapo - kitne span?'},
        {'type': 'h2', 'text': 'Lamba-chhota, bhaari-halka'},
        {'type': 'table', 'head': ['Cheez', 'Lambi ya chhoti', 'Bhaari ya halka'], 'widths': [150, 160, 173], 'rows': [
            ['Scale', 'lambi', 'halka'], ['Pencil', 'chhoti', 'halka'],
            ['Bag', 'chhota', 'bhaari'], ['Elephant', 'lamba', 'bahut bhaari']]},
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Tumhari kitaab aur notebook - kaun lambi hai?',
            'Ek kilo chawal aur ek kilo rui - kaun bhaari hai?',
            'Apne kadam se kamre ki lambai kaise naapoge?']},
        {'type': 'box', 'kind': 'activity', 'title': 'Haath se naapo', 'text': 'Apne study table ko haath ke span se naapo. Kitne span hua? Ab dost ke span se naapo - kya jawaab wahi aaya?'},
        {'type': 'keywords', 'items': ['lambai (length)', 'bhaar (weight)', 'span', 'kadam (step)', 'taul (balance)']},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi option chuno', 'type': 'mcq', 'items': [
                {'q': 'Kaun lambi cheez hai?', 'options': ['scale', 'pencil', 'rubber'], 'answer': 0},
                {'q': 'Kaun sabse bhaari hai?', 'options': ['rui', 'haathi', 'kagaz'], 'answer': 1},
                {'q': 'Lambai naapne ka sahi tarika:', 'options': ['haath', 'aankh', 'sirf andaaza'], 'answer': 0}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': 'Ghar ki do cheezein likho jo lambi hain.', 'a': 'Jaise: darwaza, sofa / bed.'},
                {'q': 'Ek cheez likho jo halki hai.', 'a': 'Jaise: rui, kagaz, patti.'},
                {'q': 'Kya kitaab bag se bhaari hoti hai?', 'a': 'Nahi, bag me kitaab hoti hai to bag bhaari hota hai.'}]},
            {'name': 'C. Kar ke dekho', 'items': [
                'Dost ki lambai apne kadam se kahan tak hai, dekho.',
                'Teen khilone bhaar ke hisaab se sajayo.']}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Lambai naapne ke liye scale, span ya kadam use karte hain. Bhaar naapne ke liye taul use karte hain.'},
    ], 'ch07-measurement'),
]

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for chapter in CHAPTERS:
        slug = chapter.pop('slug')
        path = os.path.join(OUT, slug + '.json')
        json.dump(chapter, open(path, 'w'), indent=1, ensure_ascii=False)
        print('wrote', path)
