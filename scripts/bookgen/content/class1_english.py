#!/usr/bin/env python3
"""Class 1 English — 18 chapters (original passages on the Marigold-1 themes)."""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
OUT = os.path.join(ROOT, 'books/class1/english')
IMG = 'books/assets/class1-english-playing.jpg'


def _slug_unused(text):
    out = []
    for word in text.lower().replace('’', '').replace("'", '').split():
        out.append(''.join(c for c in word if c.isalnum()))
    return 'ch%02d-' % _slug.no + '-'.join([w for w in out if w]) if False else None


def ch(no, title, blocks, slug=None):
    if slug is None:
        words = [''.join(c for c in w if c.isalnum()) for w in title.lower().replace('’', '').split()]
        slug = ('ch%02d-' % no) + '-'.join([w for w in words if w])
    return {
        'book': {'series': 'School-Connect Books', 'classLabel': 'Class 1', 'subject': 'English',
                 'chapterNo': no, 'chapterTitle': title, 'level': 'primary'},
        'chapterNo': no, 'chapterTitle': title, 'blocks': blocks, 'slug': slug,
    }


def story(lead, lines, caption=None, image=None, frac=0.6):
    out = [{'type': 'lead', 'text': lead}]
    if image:
        out.append({'type': 'image', 'path': image, 'frac': frac, 'caption': caption})
    for line in lines:
        out.append({'type': 'p', 'text': line})
    return out


CHAPTERS = [
    ch(1, 'A Happy Child', story(
        'Suno, suno! Ek chhota bachcha hai. Wo har subah muskuraata hai. Aao uske baare me padho.',
        ['I am a happy child.',
         'I wake up with a smile.',
         'I wash my face and brush my teeth.',
         'I eat my bread and drink my milk.',
         'Then I run to school with my little bag.',
         'After school I play in the park.',
         'At night I say, "Good night, moon!"'],
        'Bachcha subah muskuraata hai aur school jaata hai.', IMG) + [
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Bachcha subah kya karta hai?',
            'Wo school kisse jaata hai?',
            'Raat me wo kisse "good night" kehta hai?']},
        {'type': 'keywords', 'items': ['happy', 'smile', 'wake up', 'park', 'moon']},
        {'type': 'h2', 'text': 'Sound time - "h" ki awaaz'},
        {'type': 'bullets', 'items': ['happy, hat, hand, house', 'Ye sab "h" se shuru hote hain - "hhh" bolo.']},
        {'type': 'box', 'kind': 'activity', 'title': 'Bolo aur karo', 'text': 'Apne dost ke saamne bolo: "I am a happy child!" Phir muskurakar dikhao. Sabse achhi smile ko taali bajao.'},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi jawab chuno', 'type': 'mcq', 'items': [
                {'q': 'The child wakes up with a ___', 'options': ['smile', 'book', 'ball'], 'answer': 0},
                {'q': 'The child goes to ___', 'options': ['market', 'school', 'moon'], 'answer': 1},
                {'q': 'At night the child says good night to the ___', 'options': ['sun', 'moon', 'dog'], 'answer': 1}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': 'What does the child eat?', 'a': 'Bread.'},
                {'q': 'What does the child drink?', 'a': 'Milk.'},
                {'q': 'Where does the child play?', 'a': 'In the park.'}]},
            {'name': 'C. Likho', 'items': [
                {'q': 'Write one line about yourself: I am a ___ child.', 'a': 'I am a happy child.'},
                {'q': 'Write two things you do in the morning.', 'a': 'I brush my teeth. I eat my food.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Har subah muskurao - "happy" shabd ka matlab hai khush.'}]),

    ch(2, 'Three Little Pigs', story(
        'Purani kahani, naye shabdon me! Teen chhote suar apna ghar banate hain.',
        ['Once there were three little pigs. They lived with their mother.',
         'The first pig made a house of straw. It was quick and easy.',
         'The second pig made a house of sticks. It was strong.',
         'The third pig made a house of bricks. It took many days.',
         'One day a big wolf came. He huffed and he puffed.',
         'The straw house fell down. The stick house fell down.',
         'But the brick house did not fall!',
         'The three pigs stayed safe inside and laughed at the wolf.'],
        'Teen suar - ek ne bhusa, ek ne lakdi, ek ne eent se ghar banaya.', None) + [
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Pehle suar ne ghar kis cheez se banaya?',
            'Kaun sa ghar nahi gira?',
            'Sabse mazboot ghar kaun sa tha?']},
        {'type': 'keywords', 'items': ['pig', 'house', 'straw (bhusa)', 'brick (eent)', 'strong', 'safe']},
        {'type': 'h2', 'text': 'Grammar time - is / are'},
        {'type': 'bullets', 'items': [
            'One pig IS in the house. (ek ke liye "is")',
            'Three pigs ARE in the house. (zyada ke liye "are")']},
        {'type': 'box', 'kind': 'fun', 'title': 'Mazedaar baat', 'text': 'Eent se ghar banane me time lagta hai, par wo saal bhar surakshit rehta hai. Isi liye mehnat karna acchi baat hai.'},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi jawab chuno', 'type': 'mcq', 'items': [
                {'q': 'How many pigs were there?', 'options': ['two', 'three', 'four'], 'answer': 1},
                {'q': 'The third pig made a house of ___', 'options': ['straw', 'sticks', 'bricks'], 'answer': 2},
                {'q': 'Who came one day?', 'options': ['a wolf', 'a cow', 'a fox'], 'answer': 0}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': 'Which house fell down first?', 'a': 'The straw house.'},
                {'q': 'Why did the brick house not fall?', 'a': 'Because bricks are strong.'},
                {'q': 'How did the pigs feel in the end?', 'a': 'Happy and safe.'}]},
            {'name': 'C. Likho', 'items': [
                {'q': 'Write two words that rhyme with "pig".', 'a': 'big, dig.'},
                {'q': 'Write one line: The pigs lived with their ___.', 'a': 'The pigs lived with their mother.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Strong ka matlab mazboot. Safety ke liye thoda extra kaam karna theek hai.'}]),

    ch(3, 'After a Bath', story(
        'Nahane ke baad hum kaise lagte hain? Ye kavita padho.',
        ['After a bath I try and try',
         'to wipe my body dry.',
         'My head is wet, my toes are wet,',
         'my hands are wet as wet can get.',
         'I shake my hands, I shake my toes!',
         'And then I say, "Look, now I am dry!"'],
        'Nahane ke baad shareer ponchhna - "wipe" karna.', None) + [
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Nahane ke baad kaun kaun se ang geela rehta hai?',
            '"Dry" ka matlab kya hai?',
            'Bachcha apne haath kaise sukhaata hai?']},
        {'type': 'keywords', 'items': ['bath', 'wipe (ponchhna)', 'wet (geela)', 'dry (sookha)', 'toes']},
        {'type': 'h2', 'text': 'Grammar time - my'},
        {'type': 'bullets', 'items': ['my head, my hands, my toes - "my" apni cheez ke liye hota hai.',
                                      'Your turn: my ____ (apne ang ka naam bolo).']},
        {'type': 'box', 'kind': 'activity', 'title': 'Geela-sookha khel', 'text': 'Ek tauliya paani me geela karo, phir hawa me lehrao. Dekho: geela se sookha kaise banta hai.'},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi jawab chuno', 'type': 'mcq', 'items': [
                {'q': 'The child is ___ after a bath.', 'options': ['wet', 'dry', 'sleepy'], 'answer': 0},
                {'q': 'The child shakes his ___', 'options': ['bag', 'hands and toes', 'book'], 'answer': 1},
                {'q': 'The opposite of wet is ___', 'options': ['dry', 'cold', 'clean'], 'answer': 0}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': 'What do we use to wipe our body?', 'a': 'A towel.'},
                {'q': 'Which two parts are named in the poem?', 'a': 'Head and toes (also hands).'}]},
            {'name': 'C. Likho', 'items': [
                {'q': 'Write three things you use at bath time.', 'a': 'Soap, water, towel.'},
                {'q': 'Complete: After a bath I am ___', 'a': 'After a bath I am clean.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Roj nahana aur shareer sookha karna acchi aadat hai.'}]),

    ch(4, 'The Bubble, the Straw and the Shoe', story(
        'Ek bulbul, ek tinka aur ek joota - teen dost! Ye unki mazedaar kahani hai.',
        ['One day a bubble, a straw and a shoe met by the river.',
         '"We are friends," said the bubble.',
         '"Let us cross the river," said the shoe.',
         'The straw lay down like a bridge. The shoe sat on it.',
         'Then the straw bent. The shoe fell in the water.',
         'The bubble laughed and laughed - and pop! It was gone!',
         'Only the shoe was left, wet and sad.'],
        'Bulbul, tinka aur joota - teen dost nadi paar karte hain.', None) + [
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Teen dost kaun the?',
            'Tinke ka pul kya hua?',
            'Bulbul phoot kyun gayi?']},
        {'type': 'keywords', 'items': ['bubble (bulbul)', 'straw (tinka)', 'shoe (joota)', 'friend', 'laugh']},
        {'type': 'h2', 'text': 'Grammar time - said'},
        {'type': 'bullets', 'items': ['The bubble SAID, "We are friends."', 'Aise shabdon ko "saying words" kehte hain - said, asked, called.']},
        {'type': 'box', 'kind': 'activity', 'title': 'Kahani ka natak', 'text': 'Teen dost banao. Ek bulbul, ek tinka, ek joota. Kahani ko class me act karke dikhao.'},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi jawab chuno', 'type': 'mcq', 'items': [
                {'q': 'The three friends met near a ___', 'options': ['tree', 'river', 'school'], 'answer': 1},
                {'q': 'The straw lay down like a ___', 'options': ['bridge', 'boat', 'bed'], 'answer': 0},
                {'q': 'The bubble ___ at last.', 'options': ['sang', 'popped', 'flew'], 'answer': 1}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': 'Why was the shoe feeling sad?', 'a': 'Because it fell in the water and was alone and wet.'},
                {'q': 'Is it good to laugh at a friend?', 'a': 'No, it makes the friend sad.'}]},
            {'name': 'C. Likho', 'items': [
                {'q': 'Write the names of the three friends.', 'a': 'Bubble, straw and shoe.'},
                {'q': 'Write one line: The shoe fell in the ___.', 'a': 'The shoe fell in the water.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Dost ki madad karo, mat haso. Chhoti cheezein bhi kaam aati hain.'}]),

    ch(5, 'One Little Kitten', story(
        'Ek chhoti billi ke bachche ke paas saari cheezein ek-ek hain. Ginti karo!',
        ['One little kitten, one little ball.',
         'Two little kittens, two little cots.',
         'Three little kittens, three little caps.',
         'Four little kittens, four little mats.',
         'Five little kittens, five little mice!',
         'Run, little mouse, run very fast!'],
        'Paancch billi ke bachche aur unki cheezein - ginti karte chalo.', None) + [
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Paancch kittens ke paas kitne caps hain?',
            'Kittens kaun si cheez chaahte hain?',
            'Chuha kyun bhaaga?']},
        {'type': 'keywords', 'items': ['kitten', 'one, two, three, four, five', 'mat (chatai)', 'cup', 'mouse']},
        {'type': 'h2', 'text': 'Counting time'},
        {'type': 'numberline', 'from': 1, 'to': 5, 'step': 1, 'caption': 'Ek se paanch tak ginti - poem me har baar ek zyada ho raha hai.'},
        {'type': 'box', 'kind': 'activity', 'title': 'Ginti ka khel', 'text': 'Apne khilone gino aur bolo: one ball, two balls, three balls. Phir apne dost ke khilone gino.'},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi jawab chuno', 'type': 'mcq', 'items': [
                {'q': 'How many little cots are there?', 'options': ['one', 'two', 'five'], 'answer': 1},
                {'q': 'The kittens want to catch the ___', 'options': ['mouse', 'bird', 'fish'], 'answer': 0},
                {'q': 'How many kittens are there in the last line?', 'options': ['four', 'five', 'three'], 'answer': 1}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': 'Where does a kitten sit?', 'a': 'On a mat.'},
                {'q': 'What sound does a kitten make?', 'a': 'Meow.'}]},
            {'name': 'C. Likho', 'items': [
                {'q': 'Write numbers from 1 to 5 in words.', 'a': 'one, two, three, four, five'},
                {'q': 'Write: The mouse ran ___', 'a': 'The mouse ran fast.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': '1 to 5 ginti shabdon me: one, two, three, four, five.'}]),

    ch(6, 'Lalu and Peelu', story(
        'Lalu hai laal rang ka, Peelu hai peela. Dono bhai hamesha saath khelte hain.',
        ['Lalu and Peelu were two little parrots.',
         'Lalu was red. Peelu was yellow.',
         'They lived in a big green tree.',
         'Every morning they flew to the mango tree.',
         'Lalu liked sweet mangoes. Peelu liked ripe bananas.',
         'One day it rained. The two parrots sat close and sang.',
         'The rain stopped and the sun came out.',
         'A rainbow smiled in the sky - red and yellow!'],
        'Lalu aur Peelu - do tota, ek laal ek peela.', IMG, 0.56) + [
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Lalu ka rang kya tha?',
            'Dono tota kahan rehte the?',
            'Baarish ke baad aasman me kya dikha?']},
        {'type': 'keywords', 'items': ['parrot (tota)', 'red', 'yellow', 'rain', 'rainbow']},
        {'type': 'h2', 'text': 'Colours time'},
        {'type': 'bullets', 'items': ['Red - laal', 'Yellow - peela', 'Name three red things: apple, tomato, rose.',
                                      'Name three yellow things: banana, mango, sun.']},
        {'type': 'box', 'kind': 'activity', 'title': 'Rang dhoondo', 'text': 'Class me 5 laal aur 5 peeli cheezein dhoondo. Phir unke naam bolo: red box, yellow pencil.'},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi jawab chuno', 'type': 'mcq', 'items': [
                {'q': 'Lalu was ___ is colour.', 'options': ['red', 'green', 'blue'], 'answer': 0},
                {'q': 'The parrots lived in a ___ tree.', 'options': ['green', 'dry', 'small'], 'answer': 0},
                {'q': 'After the rain, they saw a ___', 'options': ['robot', 'rainbow', 'rocket'], 'answer': 1}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': 'What did Lalu like to eat?', 'a': 'Sweet mangoes.'},
                {'q': 'What did Peelu like to eat?', 'a': 'Ripe bananas.'},
                {'q': 'How did the parrots feel in the rain?', 'a': 'They sat close together and sang - they felt cosy.'}]},
            {'name': 'C. Likho', 'items': [
                {'q': 'Write two red things and two yellow things.', 'a': 'Red: apple, rose. Yellow: banana, mango.'},
                {'q': 'Write one line: The two parrots were ___.', 'a': 'The two parrots were friends.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Red = laal, Yellow = peela. Dost ke saath sab mausam achhe lagte hain.'}]),

    ch(7, 'Once I Saw a Little Bird', story(
        'Ek din ek chhoti chidiya dikhi. Uske saath kya hua? Padho.',
        ['Once I saw a little bird',
         'come hop, hop, hop.',
         'So I called out, "Little bird,',
         'will you stop, stop, stop?"',
         'I was going to the window',
         'to say, "How do you do?"',
         'But the little bird shook his tail',
         'and away he flew!'],
        'Chhoti chidiya phudak-phudak kar aayi aur udh gayi.', None) + [
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Chidiya kaise aayi - chal kar ya phudak kar?',
            'Bachcha chidiya se kya kehna chaahta tha?',
            'Chidiya kyun udh gayi?']},
        {'type': 'keywords', 'items': ['bird', 'hop', 'stop', 'window', 'flew (udh gayi)']},
        {'type': 'h2', 'text': 'Grammar time - action words'},
        {'type': 'bullets', 'items': ['hop, stop, fly, sing - ye sab "kya kiya" wale shabd hain.',
                                      'Bolo: A bird FLIES. A dog RUNS. A baby CRIES.']},
        {'type': 'box', 'kind': 'activity', 'title': 'Phudak-phudak', 'text': 'Class me 5 phudak lagao aur bolo "hop, hop, hop". Phir ruk kar bolo "stop!"'},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi jawab chuno', 'type': 'mcq', 'items': [
                {'q': 'The bird came ___', 'options': ['hop, hop, hop', 'swim, swim', 'run, run'], 'answer': 0},
                {'q': 'The child was going to the ___', 'options': ['door', 'window', 'well'], 'answer': 1},
                {'q': 'The bird shook his ___', 'options': ['tail', 'book', 'hand'], 'answer': 0}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': 'Who is "I" in this poem - a child or a bird?', 'a': 'A child.'},
                {'q': 'What did the bird do in the end?', 'a': 'It flew away.'}]},
            {'name': 'C. Likho', 'items': [
                {'q': 'Write three action words.', 'a': 'hop, stop, fly'},
                {'q': 'Write one line: The little bird ___ away.', 'a': 'The little bird flew away.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Chidiya ko pinjre me na rakho - udhne do, kyunki udna hi uska kaam hai.'}]),

    ch(8, 'Mittu and the Yellow Mango', story(
        'Mittu tota aur ek peela aam - ye kahani suno.',
        ['Mittu was a green parrot. He loved mangoes.',
         'One day he saw a big yellow mango on a tree.',
         '"I want that mango!" said Mittu.',
         'He flew up, but a monkey was sitting near it.',
         '"That mango is mine," said the monkey.',
         'Mittu was sad. Then he had an idea.',
         '"Dear monkey, look at that big red banana!"',
         'The monkey ran to look. Mittu took the mango and flew away.'],
        'Mittu ne chalaaki se peela aam paya.', None) + [
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Mittu ko kya khaana pasand tha?',
            'Bandar ne kya kaha?',
            'Mittu ne aam kaise paya - ladai se ya akal se?']},
        {'type': 'keywords', 'items': ['mango (aam)', 'yellow', 'monkey (bandar)', 'idea', 'clever']},
        {'type': 'h2', 'text': 'Grammar time - "I want"'},
        {'type': 'bullets', 'items': ['I want a mango. I want a book. I want water.',
                                      'Ab bolo: I want ___ (apni pasand ki cheez).']},
        {'type': 'box', 'kind': 'activity', 'title': 'Mango day', 'text': 'Kagaz par ek peela aam banao aur usme laal dots lagao. Neeche likho: "This is a mango." Sabki drawing class me lagao.'},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi jawab chuno', 'type': 'mcq', 'items': [
                {'q': 'Mittu was a ___ parrot.', 'options': ['red', 'green', 'blue'], 'answer': 1},
                {'q': 'The mango was ___', 'options': ['yellow', 'black', 'blue'], 'answer': 0},
                {'q': 'Who was near the mango?', 'options': ['a monkey', 'a cat', 'a cow'], 'answer': 0}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': 'What did Mittu say to the monkey?', 'a': 'He said, "Look at that big red banana!"'},
                {'q': 'Was Mittu clever? How do you know?', 'a': 'Yes, he used an idea to get the mango.'}]},
            {'name': 'C. Likho', 'items': [
                {'q': 'Write: I want a ___.', 'a': 'I want a mango.'},
                {'q': 'Draw and colour a mango. Write its colour.', 'a': 'The mango is yellow.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Akal bade kaam aati hai; ladai se kuch nahi milta.'}]),

    ch(9, 'Merry-Go-Round', story(
        'Jhoola ghoomta hai, hum hasste hain! Ye kavita padho.',
        ['Round and round the merry-go-round,',
         'up and down we go.',
         'I see a horse, I see a train,',
         'I see a funny crow.',
         'Fisherman and elephant,',
         'a boat and a big red bus.',
         'Round and round the merry-go-round,',
         'it is such fun for us!'],
        'Jhoola, ghoda, train - merry-go-round ka maza.', None) + [
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Merry-go-round kaise ghoomta hai?',
            'Kavita me kaun kaun dikha?',
            'Tumhe kaun sa jhoola pasand hai?']},
        {'type': 'keywords', 'items': ['merry-go-round', 'round', 'up', 'down', 'horse', 'train', 'bus']},
        {'type': 'h2', 'text': 'Grammar time - I see'},
        {'type': 'bullets', 'items': ['I see a horse. I see a crow.', 'Class me dekho aur bolo: I see a ___.']},
        {'type': 'box', 'kind': 'activity', 'title': 'Mela day', 'text': 'Kagaz ka ek gol kaat kar merry-go-round banao. Us par ghoda, train aur bus ke chitra chipkao. Ghoomakar dikhao.'},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi jawab chuno', 'type': 'mcq', 'items': [
                {'q': 'The merry-go-round goes ___', 'options': ['round and round', 'left and right', 'fast and slow'], 'answer': 0},
                {'q': 'Which animal is in the poem?', 'options': ['horse', 'lion', 'tiger'], 'answer': 0},
                {'q': 'The child sees a funny ___', 'options': ['crow', 'cow', 'cat'], 'answer': 0}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': 'Write two things you see in a fair.', 'a': 'Swing, balloon (any two).'},
                {'q': 'Is a merry-go-round fun? What do you do on it?', 'a': 'Yes. We sit on it and it goes round and round.'}]},
            {'name': 'C. Likho', 'items': [
                {'q': 'Write two "I see" lines.', 'a': 'I see a bus. I see a tree.'},
                {'q': 'Draw a merry-go-round and colour it.', 'a': 'Any colourful drawing.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Mela me kisi bade ke saath raho aur dhyaan se jhoola jhoolo.'}]),

    ch(10, 'Circle', story(
        'Duniya me gol cheezein kahin bhi dhoondo. Ye kavita padho aur gino.',
        ['A circle, a circle,',
         'a big round sun.',
         'A circle, a circle,',
         'a ball for fun.',
         'A circle, a circle,',
         'a wheel of a car.',
         'A circle, a circle,',
         'a moon so far.'],
        'Gol cheezein - sooraj, gend, pahiya, chaand.', None) + [
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Kavita me kaun kaun si gol cheez hai?',
            'Car ka pahiya kis shape ka hota hai?',
            'Aur ek gol cheez batao jo kavita me nahi hai.']},
        {'type': 'keywords', 'items': ['circle (gol)', 'round', 'sun', 'ball', 'wheel (pahiya)', 'moon']},
        {'type': 'h2', 'text': 'Shape time'},
        {'type': 'diagram', 'name': 'shapes_board', 'caption': 'Circle ka koi kona nahi hota - ise gol shape kehte hain.'},
        {'type': 'box', 'kind': 'activity', 'title': 'Gol dhoondo', 'text': 'Ghar ya class me 6 gol cheezein dhoondo aur bolo: plate is a circle, clock is a circle.'},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi jawab chuno', 'type': 'mcq', 'items': [
                {'q': 'The sun is a big round ___', 'options': ['circle', 'square', 'triangle'], 'answer': 0},
                {'q': 'A circle has ___ corners.', 'options': ['no', 'three', 'four'], 'answer': 0},
                {'q': 'The wheel of a car is a ___', 'options': ['circle', 'star', 'square'], 'answer': 0}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': 'Name three round things at home.', 'a': 'Plate, clock, chapati (any three).'},
                {'q': 'Is a book a circle?', 'a': 'No, a book is a rectangle.'}]},
            {'name': 'C. Likho', 'items': [
                {'q': 'Draw a circle and write its name.', 'a': 'This is a circle.'},
                {'q': 'Write: The moon looks like a ___.', 'a': 'The moon looks like a circle.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Circle = gol, kona nahi. Sun, moon, ball, wheel - sab circle jaisa.'}]),

    ch(11, 'If I Were an Apple', story(
        'Socho agar tum seb hote to kahan latakte? Ye kavita padho.',
        ['If I were an apple',
         'and grew on a tree,',
         'I would not fall down',
         'for a boy to eat me.',
         'I would like to stay',
         'in the tall green tree',
         'and play with the birds',
         'so happy and free.'],
        'Seb ban kar ped par latakne ka soch - kaisa lagega?', None) + [
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Bachcha seb ban kar kya nahi karna chaahta?',
            'Wo kis ke saath khelna chaahta hai?',
            'Agar tum ped hote to kya karte?']},
        {'type': 'keywords', 'items': ['apple (seb)', 'tree', 'fall down', 'stay', 'free']},
        {'type': 'h2', 'text': 'Grammar time - "If I were..."'},
        {'type': 'bullets', 'items': ['If I were a bird, I would fly.',
                                      'If I were a fish, I would swim.',
                                      'Ab bolo: If I were a ___, I would ___.']},
        {'type': 'box', 'kind': 'activity', 'title': 'Soch ki udaan', 'text': 'Kagaz par likho aur sajayo: "If I were a ___, I would ___." Class me sab bolo.'},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi jawab chuno', 'type': 'mcq', 'items': [
                {'q': 'The apple grows on a ___', 'options': ['tree', 'pot', 'roof'], 'answer': 0},
                {'q': 'The apple wants to play with the ___', 'options': ['birds', 'cats', 'boys'], 'answer': 0},
                {'q': 'The apple does not want to fall down for a ___.', 'options': ['boy', 'bird', 'tree'], 'answer': 0}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': 'What is the colour of an apple?', 'a': 'Red or green.'},
                {'q': 'Why do you think the apple wants to stay on the tree?', 'a': 'It likes the tree and its bird friends.'}]},
            {'name': 'C. Likho', 'items': [
                {'q': 'Write: If I were a bird, I would ___.', 'a': 'If I were a bird, I would fly.'},
                {'q': 'Write three fruits you like.', 'a': 'Apple, banana, mango (any three).'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Fruit roz khao - sehata ke liye zaroori hai.'}]),

    ch(12, 'Our Tree', story(
        'Ped hamare dost hain. Ye kavita ped ki baat karti hai.',
        ['A tree gives us shade,',
         'a tree gives us fruit.',
         'A tree gives us wood',
         'and a lovely cool seat.',
         'Birds live in it,',
         'squirrels too.',
         'Let us plant a tree',
         'for me and you.'],
        'Ped - chhaya, fal, lakdi aur pakshiyon ka ghar.', None) + [
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Ped humein kya-kya deta hai?',
            'Ped me kaun rehta hai?',
            'Ek ped lagane se kya faayda hai?']},
        {'type': 'keywords', 'items': ['tree (ped)', 'shade (chhaya)', 'fruit', 'wood', 'squirrel (gilahri)', 'plant (lagana)']},
        {'type': 'h2', 'text': 'Grammar time - singular aur plural'},
        {'type': 'bullets', 'items': ['one tree, two trees', 'one bird, three birds', 'aiyse aage: one flower, many flowers']},
        {'type': 'box', 'kind': 'activity', 'title': 'Ek paudha lagao', 'text': 'Ghar ya school me ek chhota paudha lagao. Roz paani do aur bolo: "Grow, little plant, grow!"'},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi jawab chuno', 'type': 'mcq', 'items': [
                {'q': 'A tree gives us ___', 'options': ['shade', 'sugar', 'milk'], 'answer': 0},
                {'q': 'Which animal lives in a tree?', 'options': ['squirrel', 'cow', 'fish'], 'answer': 0},
                {'q': 'We get ___ from trees.', 'options': ['wood', 'iron', 'plastic'], 'answer': 0}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': 'Why is a tree called our friend?', 'a': 'It gives us shade, fruit, wood and clean air.'},
                {'q': 'What should we do if we cut a tree?', 'a': 'We should plant two new trees.'}]},
            {'name': 'C. Likho', 'items': [
                {'q': 'Write two things we get from trees.', 'a': 'Fruit and wood (also shade, paper).'},
                {'q': 'Complete: Birds live in the ___.', 'a': 'Birds live in the tree.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Ped mat kaato - lagao. Har saal ek ped lagane ka vaada karo.'}]),

    ch(13, 'A Little Turtle', story(
        'Ek chhoti kachhua hai. Dheere chalti hai par haar nahi maanti.',
        ['A little turtle, slow and small,',
         'carries his house along.',
         'He goes for a walk',
         'and sings a little song.',
         'Then he climbs a rock,',
         'and slides down with a bump!',
         'He is not fast, but he is happy',
         'as he takes a little jump.'],
        'Kachhua apna ghar apne saath le kar chalta hai.', None) + [
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Kachhua kya apne saath le kar chalta hai?',
            'Kachhua tez chalta hai ya dheere?',
            'Wo kya gaa raha hai?']},
        {'type': 'keywords', 'items': ['turtle (kachhua)', 'slow', 'carry', 'rock', 'bump', 'jump']},
        {'type': 'h2', 'text': 'Turtle talk'},
        {'type': 'bullets', 'items': ['Turtle is slow. Rabbit is fast.',
                                      'Fast ka ulta slow. Bolo: A car is fast. A snail is slow.']},
        {'type': 'box', 'kind': 'fun', 'title': 'Mazedaar baat', 'text': 'Kachhua ke ghar ko "shell" kehte hain. Kuch kachhue 100 saal se zyada jeete hain!'},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi jawab chuno', 'type': 'mcq', 'items': [
                {'q': 'The turtle carries his ___ along.', 'options': ['house', 'bag', 'ball'], 'answer': 0},
                {'q': 'The turtle is very ___', 'options': ['slow', 'fast', 'big'], 'answer': 0},
                {'q': 'The turtle slides down from a ___', 'options': ['rock', 'tree', 'cloud'], 'answer': 0}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': 'What is the opposite of slow?', 'a': 'Fast.'},
                {'q': 'Why is the turtle happy?', 'a': 'Because it sings and plays - being slow does not make it sad.'}]},
            {'name': 'C. Likho', 'items': [
                {'q': 'Write two slow animals and two fast animals.', 'a': 'Slow: turtle, snail. Fast: rabbit, horse.'},
                {'q': 'Draw a turtle and colour its shell.', 'a': 'Any colourful drawing.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Dheere chalna koi kamzori nahi - apni raftaar se aage badho.'}]),

    ch(14, 'The Tiger and the Mosquito', story(
        'Bada sher, chhota machhar. Machhar ne kya kiya? Padho.',
        ['A big tiger was sleeping under a tree.',
         'A little mosquito came buzzing near his ear.',
         '"Go away!" said the tiger.',
         '"No," said the mosquito. "The forest is for me too."',
         'The tiger opened his mouth wide. Snap!',
         'The mosquito flew up and sat on his nose.',
         'The tiger hit his own nose with his paw.',
         'The mosquito laughed and flew away. The tiger learned a lesson.'],
        'Chhota machhar bade sher ko pareshan kar deta hai.', None) + [
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Sher kahan so raha tha?',
            'Machhar ne sher ki kya baat nahi maani?',
            'Sher ne apni naak par kya kiya?']},
        {'type': 'keywords', 'items': ['tiger (sher)', 'mosquito (machhar)', 'buzz', 'paw', 'lesson (sabak)']},
        {'type': 'h2', 'text': 'Grammar time - big aur small'},
        {'type': 'bullets', 'items': ['big tiger, small mosquito', 'big elephant, small ant',
                                      'Bolo: A tree is big. A bee is small.']},
        {'type': 'box', 'kind': 'activity', 'title': 'Big-small hunt', 'text': 'Class me dekho: big cheezein aur small cheezein alag-alag likho. Phir dost ko batao.'},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi jawab chuno', 'type': 'mcq', 'items': [
                {'q': 'The tiger was ___ under a tree.', 'options': ['sleeping', 'running', 'eating'], 'answer': 0},
                {'q': 'The mosquito sat on the tiger’s ___', 'options': ['nose', 'tail', 'back'], 'answer': 0},
                {'q': 'Who laughed in the end?', 'options': ['the mosquito', 'the tiger', 'the tree'], 'answer': 0}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': 'Why did the tiger get angry?', 'a': 'Because the mosquito buzzed near his ear and did not go away.'},
                {'q': 'What lesson did the tiger learn?', 'a': 'That even a small creature can trouble a big one, so we should not be rude.'}]},
            {'name': 'C. Likho', 'items': [
                {'q': 'Write: The mosquito is ___. The tiger is ___.', 'a': 'The mosquito is small. The tiger is big.'},
                {'q': 'Write one good habit in class.', 'a': 'To be gentle with everyone (any good habit).'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Kabhi kisi ko chhota mat samjho. Sabka apna mahatva hai.'}]),

    ch(15, 'Clouds', story(
        'Badal aate hain, jaate hain, baarish laate hain. Ye kavita padho.',
        ['White clouds in the sky',
         'sailing soft and slow.',
         'Grey clouds with a big loud drum',
         'tell us rain will flow.',
         'Down comes the happy rain',
         'on the roofs and trees.',
         'Birds hide, flowers drink,',
         'and cool blows the breeze.'],
        'Badal safed bhi hote hain, bhoori dhoop bhi laate hain.', None) + [
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Safed badal aasman me kaise chalte hain?',
            'Kaale badal kiski khabar dete hain?',
            'Baarish kis-kis par girti hai?']},
        {'type': 'keywords', 'items': ['cloud (badal)', 'sky', 'grey', 'rain', 'breeze (hawa)', 'drink']},
        {'type': 'h2', 'text': 'Weather words'},
        {'type': 'bullets', 'items': ['sunny - dhoop wala din', 'cloudy - badal wala din', 'rainy - baarish wala din',
                                      'Bolo: Today it is a ___ day.']},
        {'type': 'box', 'kind': 'activity', 'title': 'Mausam chart', 'text': 'Ek hafta tak roz raat ko likho: sunny, cloudy ya rainy. Hafta poora hone par dekho kis mausam ke din sabse zyada the.'},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi jawab chuno', 'type': 'mcq', 'items': [
                {'q': 'White clouds sail in the ___', 'options': ['sea', 'sky', 'room'], 'answer': 1},
                {'q': 'Grey clouds tell us that ___ will come.', 'options': ['rain', 'milk', 'sand'], 'answer': 0},
                {'q': 'Who hide when it rains?', 'options': ['birds', 'clouds', 'trees'], 'answer': 0}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': 'What do flowers do with the rain?', 'a': 'They drink it.'},
                {'q': 'How does the breeze blow during rain?', 'a': 'Cool.'}]},
            {'name': 'C. Likho', 'items': [
                {'q': 'Write two things you use in rain.', 'a': 'Umbrella and raincoat.'},
                {'q': 'Write: The clouds are in the ___.', 'a': 'The clouds are in the sky.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Baarish me bheegne se bacha karo - thandi lag jaati hai.'}]),

    ch(16, 'Anandi’s Rainbow', story(
        'Anandi ne baadal ke baad indradhanush dekha. Tumne kabhi dekha hai?',
        ['Anandi lived in a small green village.',
         'One day the rain stopped and the sun came out.',
         'Anandi ran out and looked up.',
         'She saw seven colours in the sky!',
         '"It is a bow of colours," said her grandmother.',
         'Anandi counted: red, orange, yellow, green, blue, indigo, violet.',
         'She painted a rainbow on her paper.',
         '"You can find these colours everywhere," said her grandmother.',
         'Anandi smiled. Now she sees a rainbow in her garden too.'],
        'Anandi ne saat rango ka indradhanush dekha.', None) + [
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Anandi kahan rehti thi?',
            'Indradhanush me kitne rang hote hain?',
            'Anandi ne kya banaya?']},
        {'type': 'keywords', 'items': ['rainbow (indradhanush)', 'colour', 'village', 'grandmother', 'paint']},
        {'type': 'h2', 'text': 'The seven colours'},
        {'type': 'table', 'head': ['Colour', 'Where you can see it'], 'widths': [150, 333], 'rows': [
            ['Red', 'tomato, rose'], ['Orange', 'orange fruit'], ['Yellow', 'sun, banana'],
            ['Green', 'leaves, grass'], ['Blue', 'sky, water'], ['Indigo', 'dark blue flowers'],
            ['Violet', 'brinjal flower']]},
        {'type': 'box', 'kind': 'activity', 'title': 'Indradhanush banao', 'text': 'Kagaz par saat rangeen pattiyan chipkao aur indradhanush banao. Neeche likho: "My rainbow has seven colours."'},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi jawab chuno', 'type': 'mcq', 'items': [
                {'q': 'A rainbow has ___ colours.', 'options': ['three', 'five', 'seven'], 'answer': 2},
                {'q': 'A rainbow comes after the ___', 'options': ['rain', 'night', 'snow'], 'answer': 0},
                {'q': 'Anandi saw the rainbow in the ___', 'options': ['sky', 'river', 'box'], 'answer': 0}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': 'Who told Anandi about the rainbow?', 'a': 'Her grandmother.'},
                {'q': 'Write any three colours of the rainbow.', 'a': 'Red, yellow, blue (any three).'}]},
            {'name': 'C. Likho', 'items': [
                {'q': 'Name two things that are green.', 'a': 'Leaves and grass.'},
                {'q': 'Write: The sky is ___.', 'a': 'The sky is blue.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Baarish aur dhoop saath aayein to indradhanush banta hai - saat rangon ka.'}]),

    ch(17, 'Flying Man', story(
        'Ek aadmi udna chaahta tha. Uski kavita padho.',
        ['Flying man, flying man,',
         'up in the sky,',
         'where are you going',
         'to, and why?',
         '"Over the mountains,',
         'over the sea,',
         'I am going to see',
         'how the world looks to me."',
         'Flying man, flying man,',
         'please come down.',
         'The children are waiting',
         'in your little town.'],
        'Udhne wala aadmi aasman se duniya dekhta hai.', None) + [
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Flying man kahan ja raha hai?',
            'Wo duniya kaisi dekhna chaahta hai?',
            'Bachche usse kya keh rahe hain?']},
        {'type': 'keywords', 'items': ['flying', 'sky', 'mountain (pahad)', 'sea (samundar)', 'world', 'town']},
        {'type': 'h2', 'text': 'Grammar time - where'},
        {'type': 'bullets', 'items': ['Where are you going? Where do you live? Where is my bag?',
                                      'Ab dost se poocho: Where is your home?']},
        {'type': 'box', 'kind': 'fun', 'title': 'Mazedaar baat', 'text': 'Aaj hum hawaai jahaaz aur helicopter me udte hain. Sabse pehle udne wale ne pankh wala plan banaya tha.'},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi jawab chuno', 'type': 'mcq', 'items': [
                {'q': 'The flying man flies over the ___', 'options': ['mountains', 'school', 'market'], 'answer': 0},
                {'q': 'The children are waiting in the ___', 'options': ['town', 'sea', 'cloud'], 'answer': 0},
                {'q': 'The flying man wants to see the ___', 'options': ['world', 'moon', 'sun'], 'answer': 0}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': 'What can fly in the sky? Write two things.', 'a': 'Aeroplane and bird.'},
                {'q': 'Would you like to fly? Why?', 'a': 'Yes, to see the world from above (accept any sensible reason).'}]},
            {'name': 'C. Likho', 'items': [
                {'q': 'Write: Where do you live?', 'a': 'I live in ___ (apne sheher ka naam).'},
                {'q': 'Write two things you see from a high building.', 'a': 'Roads and trees (any two).'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Bade sapne dekho aur unhe paane ke liye mehnat karo.'}]),

    ch(18, 'The Tailor and His Friend', story(
        'Ek darzi aur uske dost hatti ki kahani - dosti aur imaandaari ki seekh.',
        ['A tailor lived in a small town. He had a big elephant friend.',
         'The tailor sewed clothes all day. The elephant helped him carry the bundles.',
         'One day a rich man gave the tailor a golden button to sew on his coat.',
         'The tailor put the button in his pocket and forgot about it.',
         'At night the elephant found the button on the floor and put it on the coat.',
         'In the morning, the tailor saw his mistake.',
         '"Thank you, my friend," he said. "You saved my name."',
         'The rich man was happy. So were the tailor and the elephant.'],
        'Darzi aur hatti ki dosti - imaandaari aur madad ki kahani.', None) + [
        {'type': 'qbox', 'title': 'Socho aur batao', 'items': [
            'Darzi ka bada dost kaun tha?',
            'Darzi ki galti kya thi?',
            'Hatti ne kya kar ke madad ki?']},
        {'type': 'keywords', 'items': ['tailor (darzi)', 'elephant (hathi)', 'button', 'coat', 'friend', 'help']},
        {'type': 'h2', 'text': 'Grammar time - doing words (past)'},
        {'type': 'bullets', 'items': ['Today I sew. Yesterday I sewed.',
                                      'Today I help. Yesterday I helped.',
                                      'Bolo apne kal ke do kaam: Yesterday I played. Yesterday I read.']},
        {'type': 'box', 'kind': 'activity', 'title': 'Dost ki madad', 'text': 'Aaj kisi ek dost ki bina bole madad karo - bag uthana, pencil dena, ya kitab lana. Kal class me batao kya kiya.'},
        {'type': 'exercise', 'title': 'Abhyas', 'sections': [
            {'name': 'A. Sahi jawab chuno', 'type': 'mcq', 'items': [
                {'q': 'The tailor’s friend was a ___', 'options': ['crow', 'monkey', 'elephant'], 'answer': 2},
                {'q': 'The rich man gave the tailor a golden ___', 'options': ['button', 'ring', 'coin'], 'answer': 0},
                {'q': 'Who put the button on the coat?', 'options': ['the elephant', 'the tailor', 'the rich man'], 'answer': 0}]},
            {'name': 'B. Chhote jawab', 'items': [
                {'q': 'What work did the tailor do?', 'a': 'He sewed clothes.'},
                {'q': 'How did the tailor feel in the morning?', 'a': 'He was thankful to his friend.'},
                {'q': 'What did you learn from this story?', 'a': 'Good friends help us and we should do our work carefully.'}]},
            {'name': 'C. Likho', 'items': [
                {'q': 'Write: My best friend is ___.', 'a': 'My best friend is ___ (naam likho).'},
                {'q': 'Write two ways to help a friend.', 'a': 'Share my things; help with homework.'}]}]},
        {'type': 'box', 'kind': 'remember', 'title': 'Yaad rakho', 'text': 'Apna kaam dhyaan se karo aur dost ki madad karo.'}]),
]

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for chapter in CHAPTERS:
        slug = chapter.pop('slug')
        path = os.path.join(OUT, slug + '.json')
        json.dump(chapter, open(path, 'w'), indent=1, ensure_ascii=False)
        print('wrote', path)
