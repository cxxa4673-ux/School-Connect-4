#!/usr/bin/env python3
"""
deva_fixups.py — the curated correction table for the Hindi-medium books.

The automatic converter (deva.py) is good, but a school book is judged word by
word: "mendak" must print as मेंढक, not मेंदक, and "feature" as विशेषता, not
फ़ीटुर.  Every entry here was found by auditing the built books with a Hindi
frequency model (see make_readings.py) - the words below were the ones the model
flagged as unlikely printings.

FIX is consulted *first*, so it also works as the place to override an entry
that lives in DICT / EN_HI.

  python3 scripts/bookgen/deva_fixups.py          # self-check + audit help
"""
FIX = {
    # --- computer / IT ------------------------------------------------------
    'school-connect': 'स्कूल-कनेक्ट', 'school': 'स्कूल', 'connect': 'कनेक्ट',
    'notepad': 'नोटपैड', 'ctrl': 'Ctrl', 'vlookup': 'VLOOKUP', 'countif': 'COUNTIF',
    'peopleware': 'पीपलवेयर', 'malware': 'मैलवेयर', 'hyperlink': 'हाइपरलिंक',
    'browser': 'ब्राउज़र', 'blog': 'ब्लॉग', 'poster': 'पोस्टर', 'pointer': 'संकेतक',
    'feature': 'विशेषता', 'features': 'विशेषताएँ', 'footnote': 'फ़ुटनोट',
    'merge': 'मर्ज', 'mail merge': 'मेल मर्ज', 'review': 'समीक्षा', 'track': 'ट्रैक',
    'contents': 'विषय-सूची', 'content': 'विषय-वस्तु', 'edition': 'संस्करण',
    'documents': 'दस्तावेज़', 'document': 'दस्तावेज़', 'documentation': 'प्रलेखन',
    'component': 'घटक', 'components': 'घटक', 'peripherals': 'सहायक उपकरण',
    'microprocessor': 'माइक्रोप्रोसेसर', 'transistor': 'ट्रांज़िस्टर',
    'source': 'स्रोत', 'sort': 'क्रमबद्ध करना', 'storing': 'भंडारण', 'store': 'भंडारण',
    'drive': 'ड्राइव', 'domain': 'डोमेन', 'user': 'उपयोगकर्ता', 'users': 'उपयोगकर्ता',
    'apps': 'ऐप्स', 'app': 'ऐप', 'entry': 'प्रविष्टि', 'journal': 'जर्नल',
    'resume': 'बायोडाटा', 'response': 'उत्तर', 'reports': 'रिपोर्ट', 'report': 'रिपोर्ट',
    'process': 'प्रक्रिया', 'sharing': 'साझा करना', 'scroll': 'स्क्रॉल',
    'ribbon': 'रिबन', 'stencil': 'स्टेंसिल', 'keyboard': 'कीबोर्ड', 'table': 'टेबल',
    'heading': 'शीर्षक', 'headings': 'शीर्षक', 'header': 'शीर्ष-पंक्ति', 'footer': 'पाद-पंक्ति',
    'absolute': 'निरपेक्ष', 'relative': 'सापेक्ष', 'format': 'प्रारूप', 'fill': 'भरना',
    'shift': 'शिफ़्ट', 'caps': 'कैप्स', 'uppercase': 'बड़े अक्षर', 'lowercase': 'छोटे अक्षर',
    'max': 'अधिकतम', 'min': 'न्यूनतम',
    # --- English words used in the school subjects ---------------------------
    'documents.': 'दस्तावेज़।', 'block': 'ब्लॉक', 'blocks': 'ब्लॉक',
    'composition': 'रचना', 'rhymes': 'कविताएँ', 'rhyme': 'कविता', 'rhythm': 'लय',
    'aerobics': 'एरोबिक्स', 'upcycling': 'अपसाइक्लिंग', 'recycling': 'पुनर्चक्रण',
    'warm-up': 'वार्म-अप', 'knockout': 'नॉकआउट', 'officiating': 'निर्णायक भूमिका',
    'accountancy': 'लेखाशास्त्र', 'accounts': 'लेखे', 'account': 'खाता',
    'preparation': 'तैयारी', 'prevent': 'रोकना', 'prevention': 'रोकथाम',
    'preserve': 'सुरक्षित रखना', 'promote': 'बढ़ावा देना', 'reach': 'पहुँचना',
    'notice': 'सूचना', 'organised': 'व्यवस्थित', 'organising': 'आयोजन',
    'overload': 'अति-भार', 'identify': 'पहचानना', 'identity': 'पहचान',
    'instructions': 'निर्देश', 'instruction': 'निर्देश', 'introduction': 'परिचय',
    'inventions': 'आविष्कार', 'industries': 'उद्योग', 'informatics': 'सूचना विज्ञान',
    'generation': 'पीढ़ी', 'generations': 'पीढ़ियाँ', 'environmental': 'पर्यावरणीय',
    'electronic': 'इलेक्ट्रॉनिक', 'everyday': 'रोज़मर्रा', 'healthy': 'स्वस्थ',
    'nutrition': 'पोषण', 'nutrient': 'पोषक तत्व', 'nutrients': 'पोषक तत्व',
    'motivation': 'प्रेरणा', 'emotion': 'भावना', 'emotions': 'भावनाएँ',
    'imagery': 'बिंब', 'invasion': 'आक्रमण', 'hunt': 'शिकार', 'horizon': 'क्षितिज',
    'dynamic': 'गतिशील', 'definition': 'परिभाषा', 'controlling': 'नियंत्रण',
    'condition': 'स्थिति', 'compose': 'रचना करना', 'clouds': 'बादल', 'cloud': 'बादल',
    'breathing': 'श्वास-क्रिया', 'blending': 'मिश्रण', 'attachment': 'संलग्नक',
    'audit': 'लेखा-जाँच', 'abuse': 'दुरुपयोग', 'duties': 'कर्तव्य', 'duty': 'कर्तव्य',
    'discoveries': 'खोजें', 'discovery': 'खोज', 'divisions': 'विभाग', 'division': 'विभाग',
    'decoration': 'सजावट', 'capitals': 'राजधानियाँ', 'capital': 'राजधानी',
    'architecture': 'वास्तुकला', 'substance': 'पदार्थ', 'territories': 'क्षेत्र',
    'territory': 'क्षेत्र', 'thinkers': 'विचारक', 'tournaments': 'प्रतियोगिताएँ',
    'wonders': 'आश्चर्य', 'rivers': 'नदियाँ', 'river': 'नदी', 'satellite': 'उपग्रह',
    'practice': 'अभ्यास', 'practices': 'अभ्यास', 'personalities': 'व्यक्तित्व',
    'personality': 'व्यक्तित्व', 'occupations': 'व्यवसाय', 'occupation': 'व्यवसाय',
    'modelling': 'प्रतिरूपण', 'leaders': 'नेता', 'leader': 'नेता', 'fighters': 'योद्धा',
    'festivals': 'त्योहार', 'festival': 'त्योहार', 'fill': 'भरना', 'focus': 'ध्यान',
    'fold': 'मोड़ना', 'fridge': 'फ़्रिज', 'foreground': 'अग्र-भाग', 'background': 'पृष्ठभूमि',
    'firm': 'फ़र्म', 'gesture': 'हाव-भाव', 'grandmother': 'दादी', 'friends': 'मित्र',
    'friend': 'मित्र', 'fat': 'वसा', 'excess': 'अधिकता', 'driver': 'चालक',
    'draft': 'मसौदा', 'depression': 'अवसाद', 'dedication': 'समर्पण', 'debenture': 'डिबेंचर',
    'counsellor': 'परामर्शदाता', 'cooker': 'कुकर', 'compression': 'संपीड़न',
    'comparison': 'तुलना', 'christmas': 'क्रिसमस', 'chickpeas': 'चने',
    'challenge': 'चुनौती', 'position': 'स्थान', 'posture': 'मुद्रा', 'pledge': 'शपथ',
    'place': 'स्थान', 'negative': 'नकारात्मक', 'positive': 'सकारात्मक',
    'product': 'उत्पाद', 'products': 'उत्पाद', 'quiz': 'प्रश्नोत्तरी', 'referee': 'निर्णायक',
    'silence': 'मौन', 'spirit': 'भावना', 'spirituality': 'आध्यात्मिकता',
    'square': 'वर्ग', 'striking': 'चौंकाने वाला', 'surprised': 'आश्चर्यचकित',
    'staffing': 'कर्मचारी-व्यवस्था', 'tobacco': 'तंबाकू', 'vacuum': 'निर्वात',
    'vessels': 'पात्र', 'volleyball': 'वॉलीबॉल', 'wonderful': 'अद्भुत', 'written': 'लिखित',
    'wheel': 'पहिया', 'verbal': 'मौखिक', 'thank': 'धन्यवाद', 'survey': 'सर्वेक्षण',
    'olympic': 'ओलंपिक', 'nest': 'घोंसला', 'kitchen': 'रसोई', 'junk': 'कचरा',
    'iron': 'लोहा', 'layer': 'परत', 'mixer': 'मिक्सर', 'move': 'चाल', 'mixed': 'मिश्रित',
    'mischief': 'शरारत', 'shoes': 'जूते', 'shoe': 'जूता', 'shot': 'शॉट', 'tug': 'खींचना',
    'tube': 'नली', 'dot': 'बिंदु', 'dry': 'सूखा', 'drip': 'टपकन', 'ash': 'राख',
    'trunk': 'तना', 'trial': 'परीक्षण', 'toy': 'खिलौना', 'therapy': 'चिकित्सा',
    'support': 'सहयोग', 'sprite': 'स्प्राइट', 'sparrows': 'गौरैये', 'sparrow': 'गौरैया',
    'rafting': 'राफ़्टिंग', 'please': 'कृपया', 'piracy': 'चोरी-प्रतिलिपि',
    'manushyata': 'मानवता', 'listen': 'सुनना', 'listening': 'सुनना',
    'ledger': 'बही-खाता', 'management': 'प्रबंधन', 'manage': 'प्रबंधन करना',
    'comedy': 'हास्य', 'hypertension': 'उच्च रक्तचाप', 'hydration': 'जल-संतुलन',
    'fibre': 'रेशा', 'fibres': 'रेशे', 'feedback': 'प्रतिक्रिया', 'enter': 'दर्ज करो',
    'diabetes': 'मधुमेह', 'consumerism': 'उपभोक्तावाद', 'combination': 'संयोजन',
    'civilisation': 'सभ्यता', 'carbohydrate': 'कार्बोहाइड्रेट', 'bondage': 'बंधन',
    'blessing': 'आशीर्वाद', 'basketball': 'बास्केटबॉल', 'active': 'सक्रिय',
    'accompanist': 'संगतकार', 'umpire': 'निर्णायक', 'celebration': 'उत्सव',
    'aadhyatmikta': 'आध्यात्मिकता', 'dhwaj': 'ध्वज', 'chakra': 'चक्र', 'sadhan': 'साधन',
    # --- roman Hindi words the transliterator got wrong ----------------------
    'mendak': 'मेंढक', 'mendhak': 'मेंढक', 'nyay': 'न्याय', 'nyaya': 'न्याय',
    'myna': 'मैना', 'maina': 'मैना', 'mainaa': 'मैना', 'mynah': 'मैना',
    'challam': 'चल्लम', 'challam-challam': 'चल्लम-चल्लम', 'awaaz': 'आवाज़',
    'anupraas': 'अनुप्रास', 'anupras': 'अनुप्रास', 'angrezon': 'अंग्रेज़ों',
    'adhyayan': 'अध्ययन', 'achhe': 'अच्छे', 'achha': 'अच्छा', 'aatmkathya': 'आत्मकथा',
    'aarth': 'अर्थ', 'sajhedari': 'साझेदारी', 'sadhanon': 'साधनों', 'sadhano': 'साधनों',
    'mehngai': 'महँगाई', 'jansankhya': 'जनसंख्या', 'lakshanik': 'लाक्षणिक',
    'rajnitishastra': 'राजनीतिशास्त्र', 'arthashastra': 'अर्थशास्त्र',
    'manaviya': 'मानवीय', 'imaandaari': 'ईमानदारी', 'cheezon': 'चीज़ों',
    'bailon': 'बैलों', 'faslon': 'फ़सलों', 'fankar': 'फ़नकार', 'pilu': 'पीलू',
    'sarangi': 'सारंगी', 'bihu': 'बिहू', 'akkad': 'अक्कड़', 'bakkad': 'बक्कड़',
    'ekkii-dokkii': 'एक्की-दोक्की', 'rassakashi': 'रस्साकशी', 'chamach': 'चमच',
    'chaaron': 'चारों', 'gwalon': 'ग्वालों', 'biraa': 'बिड़ा', 'kaviray': 'कविराय',
    'chhuk-chhuk': 'छुक-छुक', 'chakdum': 'चकदुम', 'bhow-bhow': 'भौं-भौं',
    'myau-myau': 'म्याऊँ-म्याऊँ', 'haw-haw': 'हा-हा', 'thithurta': 'ठिठुरता',
    'timmakka': 'तिम्मक्का', 'bishan': 'बिशन', 'bhandari': 'भंडारी', 'dabral': 'डबराल',
    'benipuri': 'बेनीपुरी', 'rituraj': 'ऋतुराज', 'ritikal': 'रीतिकाल',
    'sumitranandan': 'सुमित्रानंदन', 'phanishwar': 'फणीश्वर', 'sankrityayan': 'संकृत्यायन',
    'raskhan': 'रसखान', 'harappan': 'हड़प्पा', 'sattriya': 'सत्रीय', 'konark': 'कोणार्क',
    'kharif': 'खरीफ़', 'rabi': 'रबी', 'lalleshwari': 'लल्लेश्वरी', 'riyaz': 'रियाज़',
    'kathak': 'कथक', 'bharatanatyam': 'भरतनाट्यम', 'odissi': 'ओडिसी', 'manipuri': 'मणिपुरी',
    'tansen': 'तानसेन', 'baiju': 'बैजू', 'amir': 'अमीर', 'sadarang': 'सदारंग',
    'dwigu': 'द्विगु', 'bahuvrihi': 'बहुव्रीहि', 'tatpurush': 'तत्पुरुष',
    'dvandva': 'द्वंद्व', 'avyayi': 'अव्ययी', 'karmadharaya': 'कर्मधारय',
    'pullng': 'पुल्लिंग', 'striling': 'स्त्रीलिंग', 'napunsak': 'नपुंसक',
    'kanthya': 'कंठ्य', 'talavya': 'तालव्य', 'dantya': 'दंत्य', 'osthya': 'ओष्ठ्य',
    'nasikya': 'नासिक्य', 'murddhanya': 'मूर्धन्य', 'dant': 'दंत', 'kanth': 'कंठ',
    'sanyukta': 'संयुक्त', 'samyukta': 'संयुक्त', 'vyanjan': 'व्यंजन', 'swar': 'स्वर',
    'shabd': 'शब्द', 'shabdon': 'शब्दों', 'vakya': 'वाक्य', 'vakyon': 'वाक्यों',
    'alankar': 'अलंकार', 'ras': 'रस', 'chhand': 'छंद', 'kavita': 'कविता',
    'kahani': 'कहानी', 'nibandh': 'निबंध', 'prashn': 'प्रश्न', 'prashna': 'प्रश्न',
    'uttar': 'उत्तर', 'pathan': 'पठन', 'paath': 'पाठ', 'lekhan': 'लेखन',
    'shravan': 'श्रवण', 'bolna': 'बोलना', 'padhna': 'पढ़ना', 'likhna': 'लिखना',
    # --- proper nouns / places ----------------------------------------------
    'lhasa': 'ल्हासा', 'tibet': 'तिब्बत', 'kedarnath': 'केदारनाथ', 'jaipur': 'जयपुर',
    'paris': 'पेरिस', 'maharashtra': 'महाराष्ट्र', 'punjab': 'पंजाब', 'bengal': 'बंगाल',
    'george': 'जॉर्ज', 'jabir': 'जाबिर', 'tanjore': 'तंजौर', 'bharatamataram': 'भारतमातरम्',
    'bahadur': 'बहादुर', 'singh': 'सिंह', 'gopal': 'गोपाल', 'krishna': 'कृष्ण',
}



# --- batch 2: audit of the first rebuilt books (make_readings.py report) ---
FIX.update({
    'address': 'पता', 'affection': 'स्नेह', 'africa': 'अफ़्रीका', 'agni': 'अग्नि',
    'ajanta': 'अजंता', 'ajanta-ellora': 'अजंता-एलोरा', 'akbar': 'अकबर', 'alasya': 'आलस्य',
    'alcohol': 'शराब', 'alignment': 'संरेखण', 'ambedkar': 'आंबेडकर', 'amlam': 'अम्लम्',
    'andamanah': 'अंदमानः', 'angam': 'अंगम्', 'annam': 'अन्नम्', 'antarctica': 'अंटार्कटिका',
    'antyakshari': 'अंत्याक्षरी', 'anuvadah': 'अनुवादः', 'anxiety': 'चिंता', 'arabian': 'अरब',
    'arctic': 'आर्कटिक', 'argument': 'तर्क', 'arjuna': 'अर्जुन', 'asan': 'आसन',
    'asankramak': 'असंक्रमक', 'ashoka': 'अशोक', 'asia': 'एशिया', 'assam': 'असम',
    'aurangzeb': 'औरंगज़ेब', 'aushadham': 'औषधम्', 'australia': 'ऑस्ट्रेलिया', 'automatic': 'स्वचालित',
    'azad': 'आज़ाद', 'bacche': 'बच्चे', 'bachchan': 'बच्चन', 'backspace': 'बैकस्पेस',
    'backup': 'बैकअप', 'badhapan': 'बढ़ापन', 'bajao': 'बजाओ', 'balakau': 'बालकौ',
    'balidanam': 'बलिदानम्', 'bambe': 'बंबई', 'bay': 'खाड़ी', 'benefit': 'लाभ',
    'bhagat': 'भगत', 'bharatiya': 'भारतीय', 'bhutan': 'भूटान', 'bihar': 'बिहार',
    'bihari': 'बिहारी', 'bimariyan': 'बीमारियाँ', 'bose': 'बोस', 'brahmaputra': 'ब्रह्मपुत्र',
    'brave': 'बहादुर', 'bridge': 'पुल', 'bud': 'कली', 'buddha': 'बुद्ध',
    'bullets': 'बुलेट', 'byte': 'बाइट', 'calcium': 'कैल्शियम', 'captivity': 'बंदी-दशा',
    'chaalaye': 'चलाएँ', 'chandra': 'चंद्र', 'chandrashekhar': 'चंद्रशेखर', 'chandrayaan': 'चंद्रयान',
    'chatvarah': 'चत्वारः', 'chennai': 'चेन्नई', 'chhuo': 'छुओ', 'china': 'चीन',
    'classical': 'शास्त्रीय', 'clever': 'चतुर', 'climbing': 'चढ़ना', 'consonants': 'व्यंजन',
    'contemporary': 'समकालीन', 'copy-paste': 'कॉपी-पेस्ट', 'copyright': 'कॉपीराइट', 'crime': 'अपराध',
    'cruelty': 'क्रूरता', 'cuckoo': 'कोयल', 'custom': 'अनुकूल', 'cyberbullying': 'साइबर-धमकी',
    'dakkhana': 'डाकख़ाना', 'dandi': 'दंडी', 'dantadhavanam': 'दंतधावनम्', 'darkness': 'अंधेरा',
    'darshan': 'दर्शन', 'daswan': 'दशवन्', 'debugging': 'दोष-सुधार', 'decide': 'तय करना',
    'decision': 'निर्णय', 'detox': 'डिटॉक्स', 'devtale': 'देवताले', 'dhaturupa': 'धातुरूप',
    'dhoondho': 'ढूँढो', 'dhyaan': 'ध्यान', 'dijibharatam': 'दिजिभरतम्', 'dinakar': 'दिनकर',
    'directing': 'निर्देशन', 'displacement': 'विस्थापन', 'diversity': 'विविधता', 'docx': 'DOCX',
    'dowry': 'दहेज', 'drag-drop': 'खींचो-छोड़ो', 'drishtikon': 'दृष्टिकोण', 'drop': 'गिराना',
    'drugs': 'नशीली दवाएँ', 'durga': 'दुर्गा', 'durlabham': 'दुर्लभम्', 'dvipah': 'द्वीपः',
    'eating': 'खाना', 'edison': 'एडिसन', 'effect': 'प्रभाव', 'egypt': 'मिस्र',
    'elasticity': 'लोच', 'emphasis': 'बल', 'entrepreneur': 'उद्यमी', 'europe': 'यूरोप',
    'europe1': 'यूरोप', 'event': 'आयोजन', 'expression': 'अभिव्यक्ति', 'facts': 'तथ्य',
    'fayol': 'फ़ेयोल', 'feeder': 'फ़ीडर', 'feminine': 'स्त्रीलिंग', 'fenkne': 'फेंकने',
    'financial': 'वित्तीय', 'firaq': 'फ़िराक़', 'fritter': 'पकौड़ा', 'gaadiyon': 'गाड़ियों',
    'gait': 'चाल', 'gandhi': 'गांधी', 'ganesh': 'गणेश', 'ganga': 'गंगा',
    'gdp': 'GDP', 'gehun': 'गेहूँ', 'ghalib': 'ग़ालिब', 'ghoensle': 'घोंसले',
    'goa': 'गोवा', 'godavari': 'गोदावरी', 'goodwill': 'सद्भावना', 'ground': 'मैदान',
    'guards': 'रक्षक', 'gujarat': 'गुजरात', 'guru': 'गुरु', 'halim': 'हलीम',
    'hanuman': 'हनुमान', 'heart': 'हृदय', 'helpers': 'सहायक', 'helplessness': 'बेबसी',
    'himachal': 'हिमाचल', 'himalaya': 'हिमालय', 'hisso': 'हिस्सों', 'hunger': 'भूख',
    'img': 'IMG', 'income': 'आय', 'indus': 'सिंधु', 'industrial': 'औद्योगिक',
    'infectious': 'संक्रामक', 'inspiration': 'प्रेरणा', 'instrument': 'वाद्य यंत्र', 'introspection': 'आत्मनिरीक्षण',
    'iqbal': 'इक़बाल', 'japan': 'जापान', 'jayasi': 'जायसी', 'jealousi': 'ईर्ष्या',
    'jivanam': 'जीवनम्', 'jpg': 'JPG', 'ka-bhagah': 'क-भागः', 'kabir': 'कबीर',
    'karnataka': 'कर्नाटक', 'kausalyayan': 'कौसल्यायन', 'kaveri': 'कावेरी', 'kedarnath': 'केदारनाथ',
    'kehne': 'कहने', 'kerala': 'केरल', 'kha-bhagah': 'ख-भागः', 'khatta': 'खट्टा',
    'kitten': 'बिल्ली का बच्चा', 'knife': 'चाकू', 'kolkata': 'कोलकाता', 'krishn': 'कृष्ण',
    'krishna': 'कृष्ण', 'kutarkon': 'कुतर्कों', 'lakshmi': 'लक्ष्मी', 'lanka': 'लंका',
    'laziness': 'आलस्य', 'learning': 'सीखना', 'liabilities': 'देनदारियाँ', 'licence': 'लाइसेंस',
    'likhein': 'लिखें', 'little': 'थोड़ा', 'logic': 'तर्क', 'maghava': 'मघवा',
    'magical': 'जादुई', 'mahadevi': 'महादेवी', 'mahanadi': 'महानदी', 'mahaprana': 'महाप्राण',
    'mahavira': 'महावीर', 'mangrove': 'मैंग्रोव', 'manipur': 'मणिपुर', 'manoharam': 'मनोहरम्',
    'maps': 'मानचित्र', 'masculine': 'पुल्लिंग', 'media': 'मीडिया', 'meera': 'मीरा',
    'meghalaya': 'मेघालय', 'micro': 'सूक्ष्म', 'mission': 'मिशन', 'mithileshwar': 'मिथिलेश्वर',
    'mitraya': 'मित्राय', 'mizoram': 'मिज़ोरम', 'mock': 'मॉक', 'moral': 'नैतिक',
    'muktibodh': 'मुक्तिबोध', 'mumbai': 'मुंबई', 'muscle': 'मांसपेशी', 'myanmar': 'म्यांमार',
    'nagaland': 'नागालैंड', 'nagarjun': 'नागार्जुन', 'nanak': 'नानक', 'narmada': 'नर्मदा',
    'natural': 'प्राकृतिक', 'naubatkhane': 'नौबतख़ाने', 'navikarniya': 'नवीकरणीय', 'nehru': 'नेहरू',
    'nepal': 'नेपाल', 'nirala': 'निराला', 'non-verbal': 'अ-मौखिक', 'north-east': 'ईशान्य',
    'noun': 'संज्ञा', 'odisha': 'ओड़िशा', 'opaque': 'अपारदर्शी', 'order': 'क्रम',
    'pakadti': 'पकड़ती', 'pakayen': 'पकाएँ', 'pakayenge': 'पकाएँगे', 'pant': 'पंत',
    'paramah': 'परमः', 'pashyata': 'पश्यत', 'patel': 'पटेल', 'peripheral': 'सहायक उपकरण',
    'personification': 'मानवीकरण', 'pighalta': 'पिघलता', 'pitva': 'पीत्वा', 'plagiarism': 'साहित्य-चोरी',
    'plank': 'तख्ता', 'point': 'बिंदु', 'postman': 'डाकिया', 'pranamya': 'प्रणम्य',
    'prasad': 'प्रसाद', 'prayogah': 'प्रयोगः', 'prejudice': 'पूर्वाग्रह', 'premchand': 'प्रेमचंद',
    'prisoner': 'बंदी', 'priyam': 'प्रियम्', 'pronouns': 'सर्वनाम', 'protection': 'संरक्षण',
    'puzzle': 'प्रहेलिका', 'queue': 'कतार', 'quote': 'उद्धरण', 'raidas': 'रैदास',
    'raider': 'आक्रमणकारी', 'rajasthan': 'राजस्थान', 'ram-lakshman': 'राम-लक्ष्मण', 'ram-lakshman-parshuram': 'राम-लक्ष्मण-परशुराम',
    'rama': 'राम', 'ramcharitmanas': 'रामचरितमानस', 'ramdhari': 'रामधारी', 'ramvriksha': 'रामवृक्ष',
    'ranapratap': 'रणप्रताप', 'ransomware': 'रैनसमवेयर', 'rashtragaan': 'राष्ट्रगान', 'register': 'रजिस्टर',
    'renaissance': 'पुनर्जागरण', 'repeat': 'दोहराओ', 'revolution': 'क्रांति', 'rotation': 'घूर्णन',
    'rubber': 'रबर', 'rush': 'भीड़', 'sahara': 'सहारा', 'samvadadhvam': 'संवदध्वम्',
    'samvedansheelta': 'संवेदनशीलता', 'sanhati': 'संहतिः', 'sanskritisation': 'संस्कृतिकरण', 'saphalm': 'सफलम्',
    'saraswati': 'सरस्वती', 'scientific': 'वैज्ञानिक', 'scorer': 'स्कोरर', 'sekhar': 'शेखर',
    'sensitivity': 'संवेदनशीलता', 'shaivism': 'शैव धर्म', 'shekhar': 'शेखर', 'shiva': 'शिव',
    'shivaji': 'शिवाजी', 'shuttle': 'शटल', 'sikkim': 'सिक्किम', 'simile': 'उपमा',
    'sita': 'सीता', 'size': 'आकार', 'snehah': 'स्नेहः', 'soordas': 'सूरदास',
    'spell': 'वर्तनी', 'sportsmanship': 'खेल-भावना', 'sri': 'श्री', 'stack': 'ढेर',
    'static': 'स्थिर', 'statue': 'प्रतिमा', 'stopper': 'स्टॉपर', 'stranger': 'अजनबी',
    'structure': 'संरचना', 'studies': 'अध्ययन', 'study': 'अध्ययन', 'subhash': 'सुभाष',
    'subhashitarasam': 'सुभाषितरसम्', 'sumif': 'SUMIF', 'sur': 'सूर', 'taaron': 'तारों',
    'tag': 'टैग', 'tagore': 'टैगोर', 'tags': 'टैग', 'tails': 'पूँछ',
    'tapi': 'तापी', 'telangana': 'तेलंगाना', 'telephone': 'टेलीफ़ोन', 'temporary': 'अस्थायी',
    'tertiary': 'तृतीयक', 'tesu': 'तेसू', 'thar': 'थार', 'tilak': 'तिलक',
    'tournament': 'प्रतियोगिता', 'trekking': 'ट्रेकिंग', 'tripura': 'त्रिपुरा', 'tulsidas': 'तुलसीदास',
    'twinkle': 'ट्विंकल', 'union': 'संघ', 'ussr': 'USSR', 'utility': 'उपयोगिता',
    'vanishing': 'लुप्त होता', 'varnochcharana': 'वर्णोच्चारण', 'vayam': 'वयम्', 'verb': 'क्रिया',
    'vishnu': 'विष्णु', 'walk': 'चलना', 'waterhen': 'जलमुर्गी', 'weaver': 'बुनकर',
    'webpage': 'वेबपेज', 'women': 'स्त्रियाँ', 'wpm': 'WPM', 'yama': 'यम',
    'yamuna': 'यमुना', 'yatindra': 'यतींद्र',
})



# --- batch 3: the long tail (occ 1-3) ------------------------------------
FIX.update({
    'bhojanam': 'भोजनम्', 'chipkao': 'चिपकाओ', 'cybercrime.gov.in': 'cybercrime.gov.in', 'deshbhakton': 'देशभक्तों',
    'devah': 'देवः', 'dhairyam': 'धैर्यम्', 'dhairyavan': 'धैर्यवान्', 'ginta': 'गिनती',
    'karmah': 'कर्म', 'khelein': 'खेलें', 'kridasi': 'क्रीडसि', 'layering': 'परत चढ़ाना',
    'maghavan': 'मघवन्', 'maghavasya': 'मघवस्य', 'milkaskar': 'मिल्कस्कर', 'parjanyat': 'पर्जन्यात्',
    'pronunciation': 'उच्चारण', 'puye': 'पूए', 'sadhika': 'साधिका', 'sahasam': 'साहसम्',
    'sahityam': 'साहित्यम्', 'samasyaon': 'समस्याओं', 'sanganakam': 'संगणकम्', 'sanghvad': 'संघवाद',
    'sankardeva': 'शंकरदेव', 'sarvartha': 'सर्वार्थ', 'satkarah': 'सत्कारः', 'schizophrenia': 'सिज़ोफ्रेनिया',
    'scissors': 'कैंची', 'scoring': 'अंकन', 'secret': 'रहस्य', 'seller': 'विक्रेता',
    'sensation': 'अनुभूति', 'sensitive': 'संवेदनशील', 'sgraffito': 'स्ग्राफ़िटो', 'shaakhayein': 'शाखाएँ',
    'sherpa': 'शेरपा', 'shuddhih': 'शुद्धिः', 'site': 'साइट', 'sketchbook': 'रेखा-पुस्तिका',
    'sleeping': 'सोना', 'smooth': 'चिकना', 'sources': 'स्रोत', 'squat': 'उकड़ूँ बैठना',
    'srishan': 'सृजन', 'sudharti': 'सुधरती', 'sunrise': 'सूर्योदय', 'sweater': 'स्वेटर',
    't-shirt': 'टी-शर्ट', 'tadasana': 'ताड़ासन', 'talav': 'तालव्य', 'taskbar': 'टास्कबार',
    'theft': 'चोरी', 'theme': 'थीम', 'themes': 'थीम', 'tirchi': 'तिरछी',
    'touch': 'स्पर्श', 'touchscreen': 'टचस्क्रीन', 'transition': 'संक्रमण', 'translate': 'अनुवाद',
    'travel': 'यात्रा', 'tribal': 'जनजातीय', 'tricks': 'तरकीबें', 'tukkant': 'तुकांत',
    'tuple': 'टपल', 'udyamah': 'उद्यमः', 'ungliyan': 'उँगलियाँ', 'unique': 'अद्वितीय',
    'upjaau': 'उपजाऊ', 'validation': 'सत्यापन', 'vanani': 'वनानि', 'varnah': 'वर्णः',
    'veem': 'वीम', 'vibhaktih': 'विभक्तिः', 'vichchhed': 'विच्छेद', 'view': 'दृश्य',
    'vimarsh': 'विमर्ष', 'vinamrah': 'विनम्रः', 'viplavi': 'विप्लवी', 'vishvikaran': 'वैश्वीकरण',
    'visit': 'भ्रमण', 'voices': 'आवाज़ें', 'vriksharopanam': 'वृक्षारोपणम्', 'warm': 'गर्म',
    'webcam': 'वेबकैम', 'welcome': 'स्वागत', 'westernisation': 'पश्चिमीकरण', 'wheelchair': 'व्हीलचेयर',
    'wireless': 'वायरलेस', 'worship': 'पूजा', 'woven': 'बुना', 'zeal': 'उत्साह',
    'zumba': 'ज़ुंबा',
})


FIX.update({
    'bacchi': 'बच्ची', 'bachchi': 'बच्ची', 'bacche': 'बच्चे', 'bachche': 'बच्चे',
    'jhoolti': 'झूलती', 'jhoolta': 'झूलता', 'jhule': 'झूले', 'jhula': 'झूला',
    'dadi': 'दादी', 'aangan': 'आँगन', 'mithaas': 'मिठास', 'mazedaar': 'मज़ेदार',
    'gilhari': 'गिलहरी', 'paudhe': 'पौधे', 'paudha': 'पौधा', 'sinchna': 'सींचना',
    'bagwani': 'बागवानी', 'bagiya': 'बगिया', 'chanda': 'चंदा', 'taaron': 'तारों',
    'jaagta': 'जागता', 'maidan': 'मैदान', 'khelte': 'खेलते', 'se' : 'से',
})



# --- batch 5: final audit pass -------------------------------------------
FIX.update({
    'algae': 'शैवाल', 'anaemia': 'खून की कमी', 'bacteria': 'जीवाणु', 'bamboo': 'बाँस',
    'biodegradable': 'जैव-अपघट्य', 'calorie': 'कैलोरी', 'chromosome': 'गुणसूत्र', 'circulation': 'परिसंचरण',
    'condensation': 'संघनन', 'cytoplasm': 'कोशिकाद्रव्य', 'digestion': 'पाचन', 'elevator': 'लिफ़्ट',
    'endnote': 'अंत-टिप्पणी', 'envelope': 'लिफ़ाफ़ा', 'enzyme': 'एंज़ाइम', 'equality': 'समानता',
    'equilibrium': 'संतुलन', 'evaporation': 'वाष्पीकरण', 'evil': 'बुराई', 'exact': 'सटीक',
    'excretion': 'उत्सर्जन', 'exhibition': 'प्रदर्शनी', 'expiry': 'समाप्ति', 'faith': 'आस्था',
    'fake': 'नक़ली', 'faslein': 'फ़स्लें', 'fenko': 'फेंको', 'fertile': 'उपजाऊ',
    'fifo': 'FIFO', 'fixture': 'खेल-सामग्री', 'fulka': 'फुल्का', 'fungus': 'कवक',
    'furniture': 'फ़र्नीचर', 'gaap': 'GAAP', 'gehraai': 'गहराई', 'germination': 'अंकुरण',
    'ghatayein': 'घटाएँ', 'giving': 'देना', 'gnp': 'GNP', 'govt': 'सरकार',
    'hafta': 'हफ़्ता', 'hawayein': 'हवाएँ', 'heavy': 'भारी', 'hegemony': 'प्रभुत्व',
    'helper': 'सहायक', 'hilaao': 'हिलाओ', 'hlookup': 'HLOOKUP', 'huf': 'HUF',
    'idiom': 'मुहावरा', 'idols': 'मूर्तियाँ', 'immunity': 'प्रतिरक्षा', 'intention': 'इरादा',
    'investing': 'निवेश', 'irony': 'व्यंग्य', 'item': 'मद', 'january': 'जनवरी',
    'janvadi': 'जनवादी', 'jeevandayini': 'जीवनदायिनी', 'jodiyan': 'जोड़ियाँ', 'journaling': 'डायरी लेखन',
    'journey': 'यात्रा', 'judaai': 'जुदाई', 'kalamkari': 'कलमकारी', 'kamzoriyan': 'कमज़ोरियाँ',
    'karyakari': 'कार्यकारी', 'kheladi': 'खिलाड़ी', 'kuan': 'कुआँ', 'kuriti': 'कुरीति',
    'ladkiyon': 'लड़कियों', 'layers': 'परतें', 'liquidity': 'तरलता', 'lokjiivan': 'लोकजीवन',
    'madhya': 'मध्य', 'madhyakaal': 'मध्यकाल', 'malnutrition': 'कुपोषण', 'manavikaran': 'मानवीकरण',
    'manspeshi': 'मांसपेशी', 'mauryan': 'मौर्य', 'memoir': 'संस्मरण', 'mesopotamia': 'मेसोपोटामिया',
    'mic': 'MIC', 'microbe': 'सूक्ष्मजीव', 'mind': 'मन', 'mineral': 'खनिज',
    'motif': 'आकृति', 'mrp': 'MRP', 'mukur': 'मुकुर', 'nabbe': 'नब्बे',
    'nakseer': 'नकसीर', 'navras': 'नवरस', 'nectar': 'अमृत', 'news': 'समाचार',
    'nibandhkar': 'निबंधकार', 'nnp': 'NNP', 'nominal': 'नाममात्र', 'nucleus': 'केंद्रक',
    'numbering': 'क्रमांकन', 'numerical': 'संख्यात्मक', 'nyaypalika': 'न्यायपालिका', 'obstacle': 'बाधा',
    'off': 'बंद', 'opportunity': 'अवसर', 'orchestra': 'वाद्यवृंद', 'organ': 'अंग',
    'organism': 'जीव', 'ors': 'ORS', 'ors1': 'ORS', 'padti': 'पड़ती',
    'pakayi': 'पकाई', 'palette': 'रंग-पट्टिका', 'parental': 'अभिभावकीय', 'pehchano': 'पहचानो',
    'pehente': 'पहनते', 'perception': 'समझ', 'permanent': 'स्थायी', 'philosophical': 'दार्शनिक',
    'photosynthesis': 'प्रकाश-संश्लेषण', 'pilgrimage': 'तीर्थयात्रा', 'pivot': 'धुरी', 'pocket': 'जेब',
    'pollination': 'परागण', 'poochh': 'पूँछ', 'practical': 'प्रायोगिक', 'prakriti': 'प्रकृति',
    'prayogshala': 'प्रयोगशाला', 'principal': 'प्रधान', 'progression': 'क्रमिक विकास', 'projector': 'प्रोजेक्टर',
    'protein': 'प्रोटीन', 'pseudo': 'छद्म', 'puppetry': 'कठपुतली-कला', 'rajbhasha': 'राजभाषा',
    'ramp': 'ढाल', 'rashtrabhasha': 'राष्ट्रभाषा', 'rashtrapati': 'राष्ट्रपति', 'recite': 'सुनाओ',
    'reform': 'सुधार', 'reinforcement': 'पुनर्बलन', 'repetition': 'पुनरावृत्ति', 'research': 'शोध',
    'resolve': 'हल करो', 'respiration': 'श्वसन', 'ritiyan': 'रीतियाँ', 'romanticism': 'रोमांटिकता',
    'routine': 'दिनचर्या', 'row': 'पंक्ति', 'rows': 'पंक्तियाँ', 'sabhyataayein': 'सभ्यताएँ',
    'sahityakar': 'साहित्यकार', 'sajao': 'सजाओ', 'sakht': 'सख़्त', 'samasyaayein': 'समस्याएँ',
    'sambhavna': 'संभावना', 'sangeetkar': 'संगीतकार', 'shikshak': 'शिक्षक', 'sublimation': 'उर्ध्वपातन',
    'swabhavik': 'स्वाभाविक', 'taai': 'ताई', 'talab': 'तालाब', 'thermometer': 'तापमान-यंत्र',
    'tissue': 'ऊतक', 'transpiration': 'वाष्पोत्सर्जन', 'ubharta': 'उभरता', 'unfccc': 'UNFCCC',
    'upjau': 'उपजाऊ', 'vaccine': 'टीका', 'vidhwans': 'विध्वंस', 'virus': 'विषाणु',
    'vistrit': 'विस्तृत', 'vitamin': 'विटामिन', 'vyaktitva': 'व्यक्तित्व', 'yatraen': 'यात्राएँ',
    'yogdan': 'योगदान',
})


FIX.update({'saath': 'साथ', 'key': 'कुंजी', 'keys': 'कुंजियाँ', 'door': 'दरवाज़ा',
            'baitho': 'बैठो', 'rakho': 'रखो', 'karo': 'करो'})


FIX.update({'pariksha': 'परीक्षा', 'phooldei': 'फूलदेई', 'nirala': 'निराला', 'utsah': 'उत्साह',
            'parv': 'पर्व', 'chaand': 'चाँद', 'chala': 'चला', 'kahani': 'कहानी', 'kavita': 'कविता'})


FIX.update({'rimjhim': 'रिमझिम', 'inspired': 'प्रेरित', 'elective': 'ऐच्छिक', 'electives': 'ऐच्छिक विषय',
            'compilation': 'संकलन', 'deepakam': 'दीपकम', 'malhar': 'मल्हार', 'kshitij': 'क्षितिज',
            'kritika': 'कृतिका', 'veena': 'वीणा', 'paath': 'पाठ', 'pathan': 'पठन',
            'vishayon': 'विषयों', 'shabdon': 'शब्दों', 'sujhav': 'सुझाव', 'kada': 'कदम'})


FIX.update({'pe': 'शारीरिक शिक्षा', 'ikaiyan': 'इकाइयाँ', 'ikaiya': 'इकाई', 'kada': 'कदम',
            'information technology': 'सूचना तकनीक', 'art education': 'कला शिक्षा'})


FIX.update({'sections': 'खंड', 'section': 'खंड', 'sectionss': 'खंडों', 'nishaniyan': 'निशानियाँ',
            'nazara': 'नज़ारा', 'bindu': 'बिंदु', 'mudde': 'मुख्य बिंदु', 'doohrao': 'दोहराओ', 'doohraao': 'दोहराओ', 'dohrao': 'दोहराओ', 'dohraao': 'दोहराओ', 'dohra': 'दोहरा', 'doohrdo': 'दोहराओ', 'vise': 'वार', 'jitne': 'जितने', 'jitna': 'जितना', 'jitni': 'जितनी', 'unhi': 'उन्हीं', 'inhi': 'इन्हीं', 'yahan': 'यहाँ', 'yahaan': 'यहाँ', 'blueprint': 'ब्लूप्रिंट',
            'scheme': 'योजना', 'marking': 'अंकन', 'banaawat': 'बनावट', 'banao': 'बनाओ', 'wise': 'वार', 'paath-wise': 'पाठ-वार',
            'doohraao': 'दोहराओ', 'dohrao': 'दोहराओ', 'dohraao': 'दोहराओ', 'dohra': 'दोहरा', 'jaanch': 'जाँच'})


def apply_fix(word, lang='hi'):
    """-> the curated Devanagari spelling, or None if we have no opinion."""
    key = str(word).lower().strip('’\'"“”')
    if key in FIX:
        out = FIX[key]
        return out if str(word)[:1].islower() or out[:1] in 'अआइईउऊऋएऐओऔकखगघचछजझटठडढणतथदधनपफबभमयरलवशषसह' else out
    return None


if __name__ == '__main__':
    import sys
    print('curated fixups: %d' % len(FIX))
    for w in sys.argv[1:]:
        print('%-16s -> %s' % (w, apply_fix(w)))
