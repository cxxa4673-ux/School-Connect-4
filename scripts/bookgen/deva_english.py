#!/usr/bin/env python3
"""
deva_english.py — English -> Hindi for the Hindi-medium books.

A Hindi-medium school book is written in Hindi, but its source material is
roman: chapter titles like "Computer Fundamentals: Data and Information", table
meanings like "moon", bracketed glosses like "(labour)".  So those English bits
have to become Hindi too.

Two mechanisms, like a real Hindi-medium book:

  * EN_HI   — a *translation* glossary for concepts (safety -> सुरक्षा,
              information -> सूचना, moon -> चंद्रमा).  This is the good answer
              for meaning words and for general vocabulary.
  * en_to_deva() — a transliteration engine for the loan words a Hindi book
              keeps as loan words (keyboard -> कीबोर्ड, spreadsheet -> स्प्रेडशीट,
              password -> पासवर्ड).  Hindi-medium computer books spell these in
              Devanagari, they do not print them in Latin.

EN_KEEP lists what stays in Latin on purpose: acronyms and brand-ish tokens
(CPU, PDF, HTML, Wi-Fi, GK) — that is exactly what printed Hindi books do.

    python3 scripts/bookgen/deva_english.py "spreadsheet password CPU"
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# ---------------------------------------------------------------------------
# 1. concepts: English -> Hindi word (translation)
# ---------------------------------------------------------------------------
EN_HI_GROUPS = {
    # people, family, school
    'people, family, school': {
        'person': 'व्यक्ति', 'people': 'लोग', 'human': 'मानव', 'man': 'पुरुष',
        'woman': 'स्त्री', 'child': 'बच्चा', 'children': 'बच्चे', 'boy': 'लड़का',
        'girl': 'लड़की', 'family': 'परिवार', 'mother': 'माता', 'father': 'पिता',
        'brother': 'भाई', 'sister': 'बहन', 'friend': 'मित्र', 'teacher': 'शिक्षक',
        'student': 'विद्यार्थी', 'neighbour': 'पड़ोसी', 'school': 'विद्यालय',
        'class': 'कक्षा', 'subject': 'विषय', 'chapter': 'पाठ', 'lesson': 'पाठ',
        'book': 'पुस्तक', 'story': 'कहानी', 'poem': 'कविता', 'song': 'गीत',
        'rhyme': 'कविता', 'verse': 'पद', 'picture': 'चित्र', 'image': 'चित्र',
        'drawing': 'चित्रकारी', 'sketch': 'रेखाचित्र', 'painting': 'चित्रकला',
        'colour': 'रंग', 'color': 'रंग', 'shade': 'रंगत', 'art': 'कला',
        'craft': 'हस्तकला', 'music': 'संगीत', 'dance': 'नृत्य', 'game': 'खेल',
        'play': 'खेल', 'sport': 'खेल', 'sports': 'खेल', 'team': 'टीम',
        'match': 'मैच', 'player': 'खिलाड़ी', 'prize': 'इनाम', 'medal': 'पदक',
        'exam': 'परीक्षा', 'test': 'परीक्षा', 'result': 'परिणाम',
        'holiday': 'अवकाश', 'library': 'पुस्तकालय', 'museum': 'संग्रहालय',
        'uniform': 'वर्दी', 'homework': 'गृहकार्य', 'note': 'टिप्पणी',
        'note book': 'कॉपी', 'notebook': 'कॉपी', 'pencil': 'पेंसिल',
        'paper': 'कागज़', 'page': 'पृष्ठ', 'title': 'शीर्षक', 'paragraph': 'अनुच्छेद',
        'line': 'पंक्ति', 'word': 'शब्द', 'letter': 'अक्षर', 'alphabet': 'वर्णमाला',
        'sentence': 'वाक्य', 'question': 'प्रश्न', 'answer': 'उत्तर',
        'meaning': 'अर्थ', 'example': 'उदाहरण', 'exercise': 'अभ्यास',
        'activity': 'गतिविधि', 'project': 'परियोजना', 'report': 'रिपोर्ट',
        'competition': 'प्रतियोगिता', 'assembly': 'प्रार्थना सभा',
    },
    # nature, animals, plants
    'nature, animals, plants': {
        'nature': 'प्रकृति', 'tree': 'पेड़', 'plant': 'पौधा', 'flower': 'फूल',
        'fruit': 'फल', 'leaf': 'पत्ता', 'root': 'जड़', 'seed': 'बीज',
        'garden': 'बगीचा', 'forest': 'वन', 'field': 'खेत', 'farm': 'खेत',
        'farmer': 'किसान', 'crop': 'फसल', 'harvest': 'फसल', 'grain': 'अनाज',
        'animal': 'जानवर', 'bird': 'पक्षी', 'fish': 'मछली', 'cat': 'बिल्ली',
        'dog': 'कुत्ता', 'cow': 'गाय', 'goat': 'बकरी', 'horse': 'घोड़ा',
        'elephant': 'हाथी', 'monkey': 'बंदर', 'lion': 'शेर', 'tiger': 'बाघ',
        'mouse': 'माउस', 'rat': 'चूहा', 'crow': 'कौआ', 'parrot': 'तोता',
        'peacock': 'मोर', 'squirrel': 'गिलहरी', 'butterfly': 'तितली',
        'bee': 'मधुमक्खी', 'ant': 'चींटी', 'insect': 'कीट', 'snake': 'साँप',
        'frog': 'मेंढक', 'fox': 'लोमड़ी', 'wolf': 'भेड़िया', 'deer': 'हिरण',
        'camel': 'ऊँट', 'water': 'जल', 'air': 'हवा', 'fire': 'आग',
        'earth': 'पृथ्वी', 'soil': 'मिट्टी', 'mountain': 'पहाड़', 'hill': 'पहाड़ी',
        'river': 'नदी', 'sea': 'समुद्र', 'ocean': 'महासागर', 'pond': 'तालाब',
        'lake': 'झील', 'rain': 'वर्षा', 'cloud': 'बादल', 'wind': 'हवा',
        'storm': 'तूफ़ान', 'flood': 'बाढ़', 'drought': 'सूखा', 'season': 'मौसम',
        'summer': 'ग्रीष्म', 'winter': 'शीत', 'monsoon': 'वर्षा ऋतु',
        'weather': 'मौसम', 'climate': 'जलवायु', 'sun': 'सूर्य', 'moon': 'चंद्रमा',
        'star': 'तारा', 'sky': 'आकाश', 'planet': 'ग्रह', 'pollution': 'प्रदूषण',
        'environment': 'पर्यावरण', 'conservation': 'संरक्षण', 'wildlife': 'वन्य जीवन',
        'forests': 'वन', 'water cycle': 'जल-चक्र', 'rainwater': 'वर्षा जल',
    },
    # body, health
    'body, health': {
        'body': 'शरीर', 'health': 'स्वास्थ्य', 'hygiene': 'स्वच्छता',
        'cleanliness': 'सफ़ाई', 'clean': 'साफ़', 'disease': 'रोग',
        'illness': 'बीमारी', 'medicine': 'दवा', 'doctor': 'चिकित्सक',
        'nurse': 'नर्स', 'hospital': 'अस्पताल', 'injury': 'चोट',
        'exercise': 'व्यायाम', 'fitness': 'स्वास्थ्य', 'yoga': 'योग',
        'meditation': 'ध्यान', 'rest': 'आराम', 'sleep': 'नींद', 'food': 'भोजन',
        'nutrition': 'पोषण', 'diet': 'आहार', 'protein': 'प्रोटीन',
        'vitamin': 'विटामिन', 'mineral': 'खनिज', 'energy': 'ऊर्जा',
        'stress': 'तनाव', 'mental': 'मानसिक', 'physical': 'शारीरिक',
        'balanced': 'संतुलित', 'growth': 'विकास', 'immunity': 'प्रतिरोधक क्षमता',
        'vaccine': 'टीका', 'first aid': 'प्राथमिक उपचार', 'emergency': 'आपातकाल',
        'safety': 'सुरक्षा', 'safe': 'सुरक्षित', 'danger': 'खतरा',
        'awareness': 'जागरूकता', 'prevention': 'रोकथाम',
    },
    # computer / IT
    'computer / IT': {
        'data': 'डेटा', 'information': 'सूचना', 'computer': 'कंप्यूटर',
        'fundamental': 'मूल', 'fundamentals': 'मूल बातें', 'basics': 'मूल बातें',
        'memory': 'स्मृति', 'storage': 'भंडारण', 'device': 'उपकरण',
        'system': 'प्रणाली', 'software': 'सॉफ़्टवेयर', 'hardware': 'हार्डवेयर',
        'input': 'इनपुट', 'output': 'आउटपुट', 'processing': 'प्रक्रिया',
        'file': 'फ़ाइल', 'folder': 'फ़ोल्डर', 'document': 'दस्तावेज़',
        'internet': 'इंटरनेट', 'website': 'वेबसाइट', 'web': 'वेब',
        'browser': 'ब्राउज़र', 'search': 'खोज', 'link': 'लिंक',
        'email': 'ई-मेल', 'message': 'संदेश', 'network': 'नेटवर्क',
        'database': 'डेटाबेस', 'program': 'प्रोग्राम', 'programming': 'प्रोग्रामिंग',
        'application': 'अनुप्रयोग', 'technology': 'तकनीक', 'digital': 'डिजिटल',
        'online': 'ऑनलाइन', 'offline': 'ऑफ़लाइन', 'cyber': 'साइबर',
        'password': 'पासवर्ड', 'privacy': 'निजता', 'security': 'सुरक्षा',
        'virus': 'वायरस', 'antivirus': 'एंटीवायरस', 'hacking': 'हैकिंग',
        'phishing': 'फ़िशिंग', 'account': 'खाता', 'typing': 'टाइपिंग',
        'keyboard': 'कीबोर्ड', 'monitor': 'मॉनिटर', 'screen': 'स्क्रीन',
        'printer': 'प्रिंटर', 'scanner': 'स्कैनर', 'speaker': 'स्पीकर',
        'button': 'बटन', 'mouse': 'माउस', 'font': 'फ़ॉन्ट', 'table': 'तालिका',
        'chart': 'चार्ट', 'spreadsheet': 'स्प्रेडशीट', 'formula': 'सूत्र',
        'function': 'फ़ंक्शन', 'cell': 'सेल', 'row': 'पंक्ति', 'column': 'स्तंभ',
        'presentation': 'प्रस्तुतीकरण', 'slide': 'स्लाइड', 'design': 'डिज़ाइन',
        'pattern': 'पैटर्न', 'shape': 'आकृति', 'curve': 'वक्र',
        'rectangle': 'आयत', 'triangle': 'त्रिभुज', 'circle': 'वृत्त',
        'symbol': 'प्रतीक', 'icon': 'आइकन', 'menu': 'मेन्यू', 'logical': 'तार्किक',
        'algorithm': 'कलन-विधि', 'code': 'कूट', 'coding': 'कूटलेखन',
        'processor': 'प्रोसेसर', 'binary': 'द्विआधारी', 'decimal': 'दशमलव',
        'macro': 'मैक्रो', 'template': 'टेम्पलेट', 'printer': 'प्रिंटर',
        'print': 'छापना', 'save': 'सहेजना', 'delete': 'मिटाना', 'copy': 'प्रतिलिपि',
        'paste': 'चिपकाना', 'click': 'क्लिक', 'drag': 'खींचना', 'type': 'प्रकार',
        'typing': 'टाइपिंग', 'format': 'प्रारूप', 'font size': 'अक्षर आकार',
        'bold': 'मोटा', 'italic': 'तिरछा', 'underline': 'रेखांकन',
        'social media': 'सोशल मीडिया', 'smartphone': 'स्मार्टफ़ोन',
        'mobile': 'मोबाइल', 'camera': 'कैमरा', 'photo': 'फ़ोटो', 'video': 'वीडियो',
        'audio': 'ऑडियो', 'machine': 'यंत्र', 'robot': 'रोबोट',
        'artificial intelligence': 'कृत्रिम बुद्धि', 'cloud': 'क्लाउड',
    },
    # maths
    'maths': {
        'number': 'संख्या', 'numbers': 'संख्याएँ', 'counting': 'गणना',
        'sum': 'योग', 'addition': 'जोड़', 'subtraction': 'घटाव',
        'multiplication': 'गुणा', 'division': 'भाग', 'fraction': 'भिन्न',
        'decimal': 'दशमलव', 'percentage': 'प्रतिशत', 'average': 'औसत',
        'ratio': 'अनुपात', 'proportion': 'समानुपात', 'geometry': 'ज्यामिति',
        'area': 'क्षेत्रफल', 'perimeter': 'परिमाप', 'volume': 'आयतन',
        'length': 'लंबाई', 'weight': 'भार', 'money': 'धन', 'profit': 'लाभ',
        'loss': 'हानि', 'interest': 'ब्याज', 'price': 'मूल्य', 'cost': 'लागत',
        'total': 'कुल', 'equal': 'बराबर', 'greater': 'बड़ा', 'smaller': 'छोटा',
        'half': 'आधा', 'quarter': 'चौथाई', 'double': 'दुगना', 'graph': 'आलेख',
        'data handling': 'आँकड़ों का प्रबंधन', 'statistics': 'सांख्यिकी',
        'probability': 'प्रायिकता', 'algebra': 'बीजगणित', 'equation': 'समीकरण',
        'variable': 'चर', 'constant': 'अचर', 'factor': 'गुणनखंड',
        'multiple': 'गुणज', 'prime': 'अभाज्य', 'integer': 'पूर्णांक',
        'symmetry': 'सममिति', 'angle': 'कोण', 'measurement': 'मापन',
    },
    # science
    'science': {
        'science': 'विज्ञान', 'physics': 'भौतिक विज्ञान', 'chemistry': 'रसायन विज्ञान',
        'biology': 'जीव विज्ञान', 'matter': 'पदार्थ', 'solid': 'ठोस',
        'liquid': 'द्रव', 'gas': 'गैस', 'atom': 'परमाणु', 'molecule': 'अणु',
        'element': 'तत्व', 'compound': 'यौगिक', 'mixture': 'मिश्रण',
        'reaction': 'अभिक्रिया', 'acid': 'अम्ल', 'base': 'क्षार',
        'metal': 'धातु', 'force': 'बल', 'motion': 'गति', 'speed': 'चाल',
        'gravity': 'गुरुत्वाकर्षण', 'friction': 'घर्षण', 'energy': 'ऊर्जा',
        'heat': 'ऊष्मा', 'light': 'प्रकाश', 'sound': 'ध्वनि', 'electricity': 'विद्युत',
        'magnet': 'चुंबक', 'current': 'धारा', 'circuit': 'परिपथ',
        'cell': 'सेल', 'battery': 'बैटरी', 'plant': 'पौधा', 'photosynthesis': 'प्रकाश संश्लेषण',
        'respiration': 'श्वसन', 'digestion': 'पाचन', 'nutrition': 'पोषण',
        'reproduction': 'जनन', 'habitat': 'आवास', 'ecosystem': 'पारितंत्र',
        'experiment': 'प्रयोग', 'observation': 'निरीक्षण', 'theory': 'सिद्धांत',
        'discovery': 'खोज', 'invention': 'आविष्कार', 'scientist': 'वैज्ञानिक',
        'laboratory': 'प्रयोगशाला', 'microscope': 'सूक्ष्मदर्शी',
        'telescope': 'दूरबीन', 'temperature': 'तापमान', 'solution': 'विलयन',
        'pressure': 'दाब', 'density': 'घनत्व', 'chemical': 'रासायनिक',
    },
    # social studies / citizenship
    'social studies': {
        'history': 'इतिहास', 'geography': 'भूगोल', 'civics': 'नागरिक शास्त्र',
        'economics': 'अर्थशास्त्र', 'sociology': 'समाजशास्त्र',
        'psychology': 'मनोविज्ञान', 'government': 'सरकार', 'democracy': 'लोकतंत्र',
        'constitution': 'संविधान', 'parliament': 'संसद', 'election': 'चुनाव',
        'vote': 'मत', 'minister': 'मंत्री', 'court': 'न्यायालय', 'law': 'कानून',
        'rights': 'अधिकार', 'duty': 'कर्तव्य', 'citizen': 'नागरिक',
        'country': 'देश', 'nation': 'राष्ट्र', 'state': 'राज्य', 'village': 'गाँव',
        'city': 'नगर', 'town': 'कस्बा', 'district': 'ज़िला', 'map': 'नक्शा',
        'culture': 'संस्कृति', 'festival': 'त्योहार', 'tradition': 'परंपरा',
        'heritage': 'विरासत', 'monument': 'स्मारक', 'freedom': 'स्वतंत्रता',
        'independence': 'स्वतंत्रता', 'struggle': 'संघर्ष', 'movement': 'आंदोलन',
        'leader': 'नेता', 'society': 'समाज', 'community': 'समुदाय',
        'population': 'जनसंख्या', 'literacy': 'साक्षरता', 'poverty': 'गरीबी',
        'trade': 'व्यापार', 'industry': 'उद्योग', 'agriculture': 'कृषि',
        'transport': 'परिवहन', 'communication': 'संचार', 'market': 'बाज़ार',
        'bank': 'बैंक', 'tax': 'कर', 'budget': 'बजट', 'business': 'व्यवसाय',
        'entrepreneurship': 'उद्यमशीलता', 'management': 'प्रबंधन',
        'employability': 'रोज़गार-योग्यता', 'skill': 'कौशल', 'skills': 'कौशल',
        'career': 'आजीविका', 'profession': 'व्यवसाय', 'human resource': 'मानव संसाधन',
    },
    # qualities, values, actions
    'values, actions': {
        'wisdom': 'बुद्धि', 'knowledge': 'ज्ञान', 'cleverness': 'चातुर्य',
        'intelligence': 'बुद्धिमत्ता', 'courage': 'साहस', 'bravery': 'वीरता',
        'honesty': 'ईमानदारी', 'truth': 'सत्य', 'truthfulness': 'सच्चाई',
        'kindness': 'दया', 'compassion': 'करुणा', 'mercy': 'दया',
        'patience': 'धैर्य', 'discipline': 'अनुशासन', 'duty': 'कर्तव्य',
        'respect': 'सम्मान', 'dignity': 'गरिमा', 'humility': 'विनम्रता',
        'simplicity': 'सादगी', 'selfishness': 'स्वार्थ', 'greed': 'लालच',
        'jealousy': 'ईर्ष्या', 'anger': 'क्रोध', 'fear': 'डर', 'hope': 'आशा',
        'joy': 'हर्ष', 'happiness': 'खुशी', 'sorrow': 'दुख', 'love': 'प्रेम',
        'friendship': 'मित्रता', 'cooperation': 'सहयोग', 'teamwork': 'टीम-भावना',
        'unity': 'एकता', 'peace': 'शांति', 'harmony': 'सद्भाव', 'help': 'सहायता',
        'service': 'सेवा', 'sacrifice': 'बलिदान', 'courage': 'साहस',
        'responsibility': 'ज़िम्मेदारी', 'hard work': 'परिश्रम', 'labour': 'श्रम',
        'effort': 'प्रयास', 'success': 'सफलता', 'failure': 'असफलता',
        'practice': 'अभ्यास', 'mistake': 'गलती', 'suggestion': 'सुझाव',
        'advice': 'सलाह', 'habit': 'आदत', 'behaviour': 'व्यवहार',
        'attitude': 'दृष्टिकोण', 'imagination': 'कल्पना', 'creativity': 'रचनात्मकता',
        'curiosity': 'जिज्ञासा', 'confidence': 'आत्मविश्वास',
        'determination': 'दृढ़ता', 'courage': 'साहस', 'wisdom': 'बुद्धि',
        'detached': 'अनासक्त', 'devoted': 'निष्ठावान', 'action': 'कर्म',
        'self': 'स्वयं', 'self-confidence': 'आत्मविश्वास', 'string': 'रस्सी',
        'ball': 'गेंद', 'swing': 'झूला', 'basket': 'टोकरी', 'kennel': 'कुत्ताघर',
        'care': 'देखभाल', 'rest': 'आराम', 'speed': 'गति', 'style': 'शैली',
        'satire': 'व्यंग्य', 'dialogue': 'संवाद', 'monologue': 'स्वगत',
        'wisdom.': 'बुद्धि', 'advertisement': 'विज्ञापन', 'poem': 'कविता',
        'etiquette': 'शिष्टाचार', 'manners': 'शिष्टाचार', 'greeting': 'अभिवादन',
        'gratitude': 'कृतज्ञता', 'wonder': 'आश्चर्य', 'adventure': 'साहसिक यात्रा',
    },
    # placement / misc
    'misc': {
        'yes': 'हाँ', 'no': 'नहीं', 'and': 'और', 'or': 'या', 'the': 'यह',
        'of': 'का', 'for': 'के लिए', 'with': 'के साथ', 'from': 'से',
        'into': 'में', 'around': 'आस-पास', 'inside': 'भीतर', 'outside': 'बाहर',
        'again': 'फिर', 'always': 'हमेशा', 'never': 'कभी नहीं', 'sometimes': 'कभी-कभी',
        'today': 'आज', 'tomorrow': 'कल', 'yesterday': 'बीता कल', 'morning': 'सुबह',
        'evening': 'शाम', 'night': 'रात', 'day': 'दिन', 'week': 'सप्ताह',
        'month': 'महीना', 'year': 'वर्ष', 'time': 'समय', 'hour': 'घंटा',
        'minute': 'मिनट', 'first': 'पहला', 'second': 'दूसरा', 'third': 'तीसरा',
        'last': 'अंतिम', 'next': 'अगला', 'new': 'नया', 'old': 'पुराना',
        'good': 'अच्छा', 'bad': 'बुरा', 'big': 'बड़ा', 'small': 'छोटा',
        'many': 'अनेक', 'few': 'कुछ', 'all': 'सभी', 'some': 'कुछ',
        'more': 'अधिक', 'less': 'कम', 'very': 'बहुत', 'also': 'भी',
        'because': 'क्योंकि', 'but': 'लेकिन', 'so': 'इसलिए', 'then': 'तब',
        'primary': 'प्राथमिक', 'middle': 'माध्यमिक', 'senior': 'वरिष्ठ',
        'secondary': 'माध्यमिक', 'higher': 'उच्चतर', 'level': 'स्तर',
        'lead': 'भूमिका', 'line': 'पंक्ति', 'side': 'ओर', 'part': 'भाग',
        'kind': 'प्रकार', 'type': 'प्रकार', 'list': 'सूची', 'index': 'अनुक्रमणिका',
        'idea': 'विचार', 'plan': 'योजना', 'goal': 'लक्ष्य', 'aim': 'उद्देश्य',
        'need': 'आवश्यकता', 'use': 'उपयोग', 'help': 'सहायता', 'work': 'कार्य',
        'life': 'जीवन', 'world': 'संसार', 'india': 'भारत', 'indian': 'भारतीय',
        'state': 'राज्य', 'national': 'राष्ट्रीय', 'local': 'स्थानीय',
        'global': 'वैश्विक', 'social': 'सामाजिक', 'personal': 'व्यक्तिगत',
        'professional': 'व्यावसायिक', 'public': 'सार्वजनिक', 'private': 'निजी',
    },
}

EN_HI = {}
for _group in EN_HI_GROUPS.values():
    EN_HI.update(_group)

# plurals that differ from the singular in Hindi
EN_HI.update({
    'our': 'हमारा', 'we': 'हम', 'us': 'हमें', 'you': 'आप', 'they': 'वे',
    'he': 'वह', 'she': 'वह', 'it': 'यह', 'this': 'यह', 'that': 'वह',
    'these': 'ये', 'those': 'वे', 'who': 'कौन', 'whose': 'किसका',
    'verification': 'सत्यापन', 'verify': 'सत्यापित करना', 'verified': 'सत्यापित',
    'books': 'पुस्तकें', 'booklet': 'पुस्तिका', 'checklist': 'जाँच-सूची',
    'step-by-step': 'चरण-दर-चरण', 'two-step': 'दो-चरणीय', 'landmark': 'मील का पत्थर',
    'students': 'विद्यार्थी', 'teachers': 'शिक्षक', 'children': 'बच्चे',
    'parents': 'माता-पिता', 'numbers': 'संख्याएँ', 'plants': 'पौधे',
    'animals': 'जानवर', 'birds': 'पक्षी', 'fruits': 'फल', 'flowers': 'फूल',
    'leaves': 'पत्ते', 'roots': 'जड़ें', 'seeds': 'बीज', 'rules': 'नियम',
    'rights': 'अधिकार', 'skills': 'कौशल', 'games': 'खेल', 'parts': 'भाग',
    'shapes': 'आकृतियाँ', 'colours': 'रंग', 'colors': 'रंग', 'rules': 'नियम',
    'examples': 'उदाहरण', 'questions': 'प्रश्न', 'answers': 'उत्तर',
    'exercises': 'अभ्यास', 'sentences': 'वाक्य', 'words': 'शब्द',
    'unit': 'इकाई', 'units': 'इकाइयाँ', 'subjects': 'विषय', 'topics': 'विषय',
    'activities': 'गतिविधियाँ', 'notes': 'टिप्पणी', 'tips': 'सुझाव',
    'life skills': 'जीवन कौशल', 'wellbeing': 'स्वस्थ जीवन', 'lifestyle': 'जीवन-शैली',
    'letters': 'अक्षर', 'charts': 'चार्ट', 'files': 'फ़ाइलें', 'folders': 'फ़ोल्डर',
    'devices': 'उपकरण', 'sports': 'खेल', 'types': 'प्रकार', 'symbols': 'प्रतीक',
    'functions': 'फ़ंक्शन', 'formulas': 'सूत्र', 'shortcuts': 'शॉर्टकट',
    'keys': 'कुंजियाँ', 'steps': 'चरण', 'ways': 'तरीके', 'habits': 'आदतें',
    'manners': 'शिष्टाचार', 'vegetables': 'सब्ज़ियाँ', 'months': 'महीने',
    'days': 'दिन', 'hours': 'घंटे', 'minutes': 'मिनट', 'rules': 'नियम',
})

# ---------------------------------------------------------------------------
# 2. tokens that stay in Latin even in a Hindi book (acronyms, brands)
# ---------------------------------------------------------------------------
EN_KEEP = {
    'cbse', 'ncert', 'icse', 'sqp', 'hots', 'mcq', 'a-r',
    'cpu', 'gpu', 'ram', 'rom', 'usb', 'pdf', 'html', 'css', 'url', 'http', 'https',
    'www', 'os', 'pc', 'tv', 'ac', 'dc', 'cctv', 'atm', 'sms', 'gps', 'otp', 'qr',
    'wifi', 'wi-fi', 'lan', 'wan', 'sql', 'dbms', 'ms', 'ai', 'it', 'ict', 'gk',
    'cpr', 'hiv', 'tb', 'bmi', 'led', 'lcd', 'ip', 'hdmi', 'mp3', 'mp4',
    'word', 'excel', 'powerpoint', 'windows', 'google', 'chatgpt',
}

# ---------------------------------------------------------------------------
# 3. English -> Devanagari transliteration for loan words
# ---------------------------------------------------------------------------
# (pattern, devanagari) — longest first
_EN_RULES = [
    # consonant clusters a Hindi book keeps as clusters ("spelling" -> स्पेलिंग)
    ('spr', 'स्प्र'), ('str', 'स्ट्र'), ('scr', 'स्क्र'), ('shr', 'श्र'),
    ('thr', 'थ्र'), ('spl', 'स्प्ल'), ('squ', 'स्क्व'), ('sch', 'स्क'),
    ('sp', 'स्प'), ('st', 'स्ट'), ('sk', 'स्क'), ('sl', 'स्ल'), ('sm', 'स्म'),
    ('sn', 'स्न'), ('sw', 'स्व'), ('tr', 'ट्र'), ('dr', 'ड्र'), ('pr', 'प्र'),
    ('br', 'ब्र'), ('kr', 'क्र'), ('cr', 'क्र'), ('gr', 'ग्र'), ('fr', 'फ़्र'),
    ('pl', 'प्ल'), ('bl', 'ब्ल'), ('kl', 'क्ल'), ('cl', 'क्ल'), ('gl', 'ग्ल'),
    ('fl', 'फ़्ल'), ('nd', 'न्ड'), ('nt', 'न्ट'), ('nk', 'न्क'), ('nc', 'न्स'),
    ('mp', 'म्प'), ('mb', 'म्ब'), ('ld', 'ल्ड'), ('lt', 'ल्ट'), ('lk', 'ल्क'),
    ('rd', 'र्ड'), ('rk', 'र्क'), ('rt', 'र्ट'), ('rm', 'र्म'), ('rn', 'र्न'),
    ('rs', 'र्स'), ('ct', 'क्ट'), ('pt', 'प्ट'), ('xt', 'क्स्ट'), ('ll', 'ल'),
    ('ss', 'स'), ('tt', 'ट'), ('pp', 'प'), ('mm', 'म'), ('nn', 'न'), ('ff', 'फ़'),
    ('dd', 'ड'), ('gg', 'ग'), ('bb', 'ब'), ('rr', 'र'), ('zz', 'ज़'),
    ('tion', 'शन'), ('sion', 'शन'), ('tious', 'शस'), ('cious', 'शस'),
    ('ture', 'चर'), ('sure', 'ज़र'), ('cial', 'शल'), ('tial', 'शल'),
    ('ness', 'नेस'), ('ment', 'मेंट'), ('able', 'ेबल'), ('ible', 'िबल'),
    ('ance', 'ेंस'), ('ence', 'ेंस'), ('ough', 'ॉ'), ('augh', 'ॉ'),
    ('ight', 'ाइट'), ('eigh', 'े'), ('ing', 'िंग'), ('each', 'ीच'),
    ('chair', 'चेयर'), ('ck', 'क'), ('ph', 'फ़'), ('gh', 'ग'), ('th', 'थ'),
    ('sh', 'श'), ('ch', 'च'), ('wh', 'व'), ('qu', 'क्व'), ('ee', 'ी'),
    ('ea', 'ी'), ('ie', 'ी'), ('oo', 'ू'), ('ou', 'ाउ'), ('ow', 'ो'),
    ('oa', 'ो'), ('ai', 'े'), ('ay', 'े'), ('ei', 'े'), ('ey', 'े'),
    ('oi', 'ॉय'), ('oy', 'ॉय'), ('au', 'ॉ'), ('aw', 'ॉ'), ('ue', 'ू'),
    ('ce', 'स'), ('ci', 'सि'), ('cy', 'सी'), ('ge', 'ज'), ('gi', 'जि'),
    ('gy', 'जी'), ('x', 'क्स'), ('j', 'ज'), ('z', 'ज़'), ('v', 'व'),
    ('w', 'व'), ('q', 'क'), ('c', 'क'), ('y', 'ी'), ('a', 'ा'), ('e', 'े'),
    ('i', 'ि'), ('o', 'ो'), ('u', 'ु'), ('b', 'ब'), ('d', 'द'), ('f', 'फ़'),
    ('g', 'ग'), ('h', 'ह'), ('k', 'क'), ('l', 'ल'), ('m', 'म'), ('n', 'न'),
    ('p', 'प'), ('r', 'र'), ('s', 'स'), ('t', 'ट'),
]
_VOWELS = {'a', 'e', 'i', 'o', 'u'}
_FINALS = {'ie', 'ee', 'ay', 'ey', 'oy', 'oo'}


_SUFFIX = (('er', 'र'), ('or', 'र'), ('ar', 'र'), ('ur', 'र'), ('le', 'ल'))


def en_to_deva(word):
    """Transliterate an English loan word the way a Hindi book spells it."""
    w = word.lower().strip("'’")
    if not w:
        return word
    if w in EN_HI:
        return EN_HI[w]
    if w in EN_KEEP:
        return word
    if len(w) > 3:
        for tail, deva in _SUFFIX:
            if w.endswith(tail) and w[-3] not in _VOWELS:
                stem = en_to_deva(w[:-len(tail)])
                return stem + deva
        if (w.endswith('s') and not w.endswith('ss') and w[-2] not in _VOWELS
                and w[:-1] not in EN_HI and w[:-1] not in EN_KEEP):
            return en_to_deva(w[:-1]) + '्स'
    # trailing silent e ("paste" -> पेस्ट, "code" -> कोड)
    if len(w) > 3 and w.endswith('e') and w[-2] not in _VOWELS and w[-2] not in 'lsz':
        w = w[:-1]
    INDEP = {'a': 'अ', 'aa': 'आ', 'e': 'ए', 'i': 'इ', 'ee': 'ई', 'o': 'ओ', 'oo': 'ऊ',
             'u': 'उ', 'ai': 'ऐ', 'au': 'औ'}
    out, i, n = [], 0, len(w)
    while i < n:
        if i == 0 and w[0] in _VOWELS:
            for pat, deva in (('ee', 'ई'), ('oo', 'ऊ'), ('ai', 'ऐ'), ('au', 'औ'),
                              ('a', 'अ'), ('e', 'ए'), ('i', 'इ'), ('o', 'ओ'), ('u', 'उ')):
                if w.startswith(pat, 0):
                    out.append(deva)
                    i += len(pat)
                    break
            else:
                out.append(w[0])
                i += 1
            continue
        if i == 0 and w[0] == 'y':                    # "your", "year": य
            out.append('य')
            i += 1
            continue
        for pat, deva in _EN_RULES:
            if w.startswith(pat, i):
                out.append(deva)
                i += len(pat)
                break
        else:
            out.append(w[i])
            i += 1
    return ''.join(out)


def _selftest():
    cases = [
        ('keyboard', 'कीबोर्ड'), ('spreadsheet', 'स्प्रेडशीट'), ('monitor', 'मॉनिटर'),
        ('safety', 'सुरक्षा'), ('information', 'सूचना'), ('spelling', 'स्पेलिंग'),
        ('paste', 'चिपकाना'), ('code', 'कूट'), ('training', 'ट्रेनिंग'),
        ('computer', 'कंप्यूटर'), ('chart', 'चार्ट'), ('poster', 'पोस्टर'),
        ('students', 'स्टुडेंट्स'), ('project', 'परियोजना'), ('database', 'डेटाबेस'),
    ]
    ok = 0
    for src, want in cases:
        got = en_to_deva(src)
        good = got == want
        ok += good
        print('%s %-14s -> %-16s %s' % ('OK ' if good else 'CHK', src, got, '' if good else '(want %s)' % want))
    print('%d/%d' % (ok, len(cases)))


if __name__ == '__main__':
    if len(sys.argv) > 1:
        for w in sys.argv[1:]:
            print('%-18s %s' % (w, en_to_deva(w)))
    else:
        _selftest()

# --- English words the Hindi books translate (school subjects) ---------------
EN_HI.update({
    'our': 'हमारा', 'we': 'हम', 'us': 'हमें', 'you': 'आप', 'they': 'वे',
    'he': 'वह', 'she': 'वह', 'it': 'यह', 'this': 'यह', 'that': 'वह',
    'these': 'ये', 'those': 'वे', 'who': 'कौन', 'whose': 'किसका',
    'verification': 'सत्यापन', 'verify': 'सत्यापित करना', 'verified': 'सत्यापित',
    'books': 'पुस्तकें', 'booklet': 'पुस्तिका', 'checklist': 'जाँच-सूची',
    'step-by-step': 'चरण-दर-चरण', 'two-step': 'दो-चरणीय', 'landmark': 'मील का पत्थर',
    'accounting': 'लेखाशास्त्र', 'administration': 'प्रशासन', 'advanced': 'उच्च', 'advertising': 'विज्ञापन',
    'aerobic': 'एरोबिक', 'agriculture': 'कृषि', 'aid': 'सहायता', 'amendment': 'संशोधन',
    'analysis': 'विश्लेषण', 'application': 'अनुप्रयोग', 'applications': 'अनुप्रयोग', 'appreciation': 'सराहना',
    'assets': 'संपत्ति', 'athlete': 'खिलाड़ी', 'athletics': 'खेलकूद', 'atmosphere': 'वायुमंडल',
    'authentication': 'प्रमाणीकरण', 'balance': 'संतुलन', 'banking': 'बैंकिंग', 'biodiversity': 'जैव विविधता',
    'biosphere': 'जीवमंडल', 'browser': 'ब्राउज़र', 'calories': 'कैलोरी', 'camera': 'कैमरा',
    'campaign': 'अभियान', 'census': 'जनगणना', 'check': 'जाँच', 'checks': 'जाँच',
    'citizenship': 'नागरिकता', 'clay': 'मिट्टी', 'clock': 'घड़ी', 'coastal': 'तटीय',
    'coding': 'कूटलेखन', 'collage': 'कोलाज', 'coloring': 'रंग भरना', 'colouring': 'रंग भरना',
    'company': 'कंपनी', 'competition': 'प्रतिस्पर्धा', 'composting': 'खाद बनाना', 'computers': 'कंप्यूटर',
    'conservation': 'संरक्षण', 'constituency': 'निर्वाचन क्षेत्र', 'consumer': 'उपभोक्ता', 'continent': 'महाद्वीप',
    'continents': 'महाद्वीप', 'contrast': 'विरोधाभास', 'cooperative': 'सहकारी', 'count': 'गिनना',
    'cyclone': 'चक्रवात', 'daily': 'प्रतिदिन', 'database': 'डेटाबेस', 'deficiency': 'कमी',
    'deficit': 'घाटा', 'delta': 'डेल्टा', 'demand': 'माँग', 'depth': 'गहराई',
    'desert': 'मरुस्थल', 'design': 'डिज़ाइन', 'designing': 'डिज़ाइन', 'desktop': 'डेस्कटॉप',
    'development': 'विकास', 'diary': 'डायरी', 'directive': 'निदेशक', 'disaster': 'आपदा',
    'diseases': 'रोग', 'distribution': 'वितरण', 'download': 'डाउनलोड', 'drill': 'अभ्यास',
    'drought': 'सूखा', 'earthquake': 'भूकंप', 'ecosystem': 'पारितंत्र', 'education': 'शिक्षा',
    'election': 'चुनाव', 'elements': 'तत्व', 'email': 'ई-मेल', 'embroidery': 'कढ़ाई',
    'emergency': 'आपातकाल', 'endurance': 'सहनशक्ति', 'engine': 'इंजन', 'enterprise': 'उद्यम',
    'entrepreneurship': 'उद्यमशीलता', 'equator': 'भूमध्य रेखा', 'ethics': 'नैतिकता', 'evacuation': 'निकासी',
    'executive': 'कार्यपालिका', 'extension': 'एक्सटेंशन', 'extensions': 'एक्सटेंशन', 'extinction': 'विलुप्ति',
    'fabric': 'वस्त्र', 'factor': 'कारक', 'fair': 'निष्पक्ष', 'federalism': 'संघवाद',
    'fertiliser': 'खाद', 'fertilizer': 'खाद', 'figure': 'आकृति', 'file': 'फ़ाइल',
    'files': 'फ़ाइलें', 'first': 'पहला', 'fishery': 'मत्स्यपालन', 'flexibility': 'लचीलापन',
    'flood': 'बाढ़', 'folder': 'फ़ोल्डर', 'folders': 'फ़ोल्डर', 'footprint': 'पदचिह्न',
    'forecast': 'पूर्वानुमान', 'format': 'प्रारूप', 'formatting': 'स्वरूपण', 'fun': 'मज़ा',
    'fundamental': 'मूल', 'generator': 'जनित्र', 'glacier': 'हिमनद', 'globalisation': 'वैश्वीकरण',
    'grapes': 'अंगूर', 'habitat': 'आवास', 'hardware': 'हार्डवेयर', 'harmony': 'सद्भाव',
    'harvesting': 'कटाई', 'hatching': 'रेखाछाया', 'headphone': 'हेडफ़ोन', 'hemisphere': 'गोलार्ध',
    'home': 'घर', 'horticulture': 'बागवानी', 'humidity': 'आर्द्रता', 'hydrosphere': 'जलमंडल',
    'hygiene': 'स्वच्छता', 'icon': 'आइकन', 'icons': 'आइकन', 'immunisation': 'टीकाकरण',
    'inflation': 'महँगाई', 'install': 'स्थापित करना', 'insurance': 'बीमा', 'internet': 'इंटरनेट',
    'interview': 'साक्षात्कार', 'investment': 'निवेश', 'irrigation': 'सिंचाई', 'javascript': 'जावास्क्रिप्ट',
    'judiciary': 'न्यायपालिका', 'keyboard': 'कीबोर्ड', 'landscape': 'भूदृश्य', 'landslide': 'भूस्खलन',
    'language': 'भाषा', 'languages': 'भाषाएँ', 'laptop': 'लैपटॉप', 'latitude': 'अक्षांश',
    'layout': 'अभिन्यास', 'legislature': 'विधायिका', 'liberalisation': 'उदारीकरण', 'lines': 'पंक्तियाँ',
    'lithosphere': 'स्थलमंडल', 'livestock': 'पशुधन', 'longitude': 'देशांतर', 'machine': 'यंत्र',
    'make': 'बनाओ', 'making': 'बनाना', 'marketing': 'विपणन', 'menu': 'मेन्यू',
    'message': 'संदेश', 'messages': 'संदेश', 'microphone': 'माइक्रोफ़ोन', 'migration': 'प्रवासन',
    'minerals': 'खनिज', 'miniature': 'लघु', 'monitor': 'मॉनिटर', 'monopoly': 'एकाधिकार',
    'monsoon': 'मानसून', 'mouse': 'माउस', 'multimedia': 'मल्टीमीडिया', 'municipality': 'नगरपालिका',
    'mural': 'भित्तिचित्र', 'network': 'नेटवर्क', 'networks': 'नेटवर्क', 'nutrients': 'पोषक तत्व',
    'nutrition': 'पोषण', 'obesity': 'मोटापा', 'operating': 'चालन', 'origami': 'कागज़-कला',
    'out': 'बाहर', 'outline': 'रूपरेखा', 'panchayat': 'पंचायत', 'partnership': 'साझेदारी',
    'password': 'पासवर्ड', 'pattachitra': 'पट्टचित्र', 'pattern': 'पैटर्न', 'patterns': 'पैटर्न',
    'peninsula': 'प्रायद्वीप', 'perspective': 'दृष्टिकोण', 'pesticide': 'कीटनाशक', 'pictures': 'चित्र',
    'plain': 'मैदान', 'planning': 'योजना', 'plateau': 'पठार', 'ploughing': 'जुताई',
    'pollution': 'प्रदूषण', 'portfolio': 'पोर्टफ़ोलियो', 'portrait': 'व्यक्तिचित्र', 'pottery': 'मिट्टी-कला',
    'poultry': 'मुर्गीपालन', 'preparedness': 'तैयारी', 'presentation': 'प्रस्तुतीकरण', 'prevention': 'रोकथाम',
    'principle': 'सिद्धांत', 'principles': 'सिद्धांत', 'printer': 'प्रिंटर', 'privatisation': 'निजीकरण',
    'problem': 'समस्या', 'producer': 'उत्पादक', 'production': 'उत्पादन', 'productivity': 'उत्पादकता',
    'program': 'प्रोग्राम', 'programming': 'प्रोग्रामिंग', 'programs': 'प्रोग्राम', 'protocol': 'प्रोटोकॉल',
    'puppet': 'कठपुतली', 'puppetry': 'कठपुतली-कला', 'python': 'पाइथन', 'rainfall': 'वर्षा',
    'rangoli': 'रंगोली', 'recession': 'मंदी', 'record': 'अभिलेख', 'recovery': 'वसूली',
    'recreation': 'मनोरंजन', 'recycling': 'पुनर्चक्रण', 'reference': 'संदर्भ', 'rehabilitation': 'पुनर्वास',
    'relief': 'राहत', 'rendering': 'चित्रण', 'renewable': 'नवीकरणीय', 'rescue': 'बचाव',
    'resource': 'संसाधन', 'resources': 'संसाधन', 'rice': 'चावल', 'robot': 'रोबोट',
    'rule': 'नियम', 'run': 'दौड़', 'sanitation': 'स्वच्छता', 'savings': 'बचत',
    'scanner': 'स्कैनर', 'scratch': 'स्क्रैच', 'search': 'खोज', 'seasons': 'ऋतुएँ',
    'secularism': 'धर्मनिरपेक्षता', 'services': 'सेवाएँ', 'shading': 'छायांकन', 'share': 'साझा करना',
    'shortcut': 'शॉर्टकट', 'sketch': 'रेखाचित्र', 'sketching': 'रेखांकन', 'slide': 'स्लाइड',
    'smartphone': 'स्मार्टफ़ोन', 'society': 'समाज', 'software': 'सॉफ़्टवेयर', 'solar': 'सौर',
    'sovereignty': 'संप्रभुता', 'sowing': 'बुवाई', 'space': 'अंतरिक्ष', 'speaker': 'स्पीकर',
    'spelling': 'वर्तनी', 'spreadsheet': 'स्प्रेडशीट', 'statement': 'कथन', 'states': 'राज्य',
    'step': 'चरण', 'steps': 'चरण', 'still': 'अभी भी', 'stippling': 'बिंदुकला',
    'strength': 'शक्ति', 'strong': 'मज़बूत', 'styles': 'शैलियाँ', 'subsidy': 'सब्सिडी',
    'supply': 'आपूर्ति', 'surplus': 'अधिशेष', 'sustainable': 'टिकाऊ', 'symptoms': 'लक्षण',
    'systems': 'प्रणालियाँ', 'tablet': 'टैबलेट', 'tariff': 'शुल्क', 'technique': 'तकनीक',
    'techniques': 'तकनीकें', 'temperature': 'तापमान', 'text': 'पाठ्य', 'texture': 'बनावट',
    'textures': 'बनावट', 'their': 'उनका', 'thirsty': 'प्यासा', 'toolbar': 'टूलबार',
    'topology': 'टोपोलॉजी', 'track': 'पथ', 'training': 'प्रशिक्षण', 'treatment': 'उपचार',
    'tsunami': 'सुनामी', 'turbine': 'टर्बाइन', 'unemployment': 'बेरोज़गारी', 'uninstall': 'हटाना',
    'update': 'अपडेट', 'updates': 'अपडेट', 'upload': 'अपलोड', 'urbanisation': 'शहरीकरण',
    'using': 'का उपयोग करते हुए', 'vaccination': 'टीकाकरण', 'valley': 'घाटी', 'vegetation': 'वनस्पति',
    'vehicle': 'वाहन', 'vitamins': 'विटामिन', 'viva': 'मौखिक परीक्षा', 'volcano': 'ज्वालामुखी',
    'vowel': 'स्वर', 'vowels': 'स्वर', 'warli': 'वारली', 'watercolor': 'जलरंग',
    'watercolour': 'जलरंग', 'weather': 'मौसम', 'weaving': 'बुनाई', 'website': 'वेबसाइट',
    'welfare': 'कल्याण', 'windmill': 'पवनचक्की', 'workbook': 'कार्यपुस्तिका', 'worksheet': 'कार्यपत्रक',
    'writing': 'लेखन', 'your': 'तुम्हारा',
})

EN_HI.update({'word': 'शब्द', 'words': 'शब्द', 'letter': 'अक्षर', 'letters': 'अक्षर',
              'alphabet': 'वर्णमाला', 'sentence': 'वाक्य', 'grammar': 'व्याकरण'})

EN_HI.update({
    'is': 'है', 'are': 'हैं', 'was': 'था', 'were': 'थे', 'be': 'होना', 'been': 'हुआ',
    'and': 'और', 'of': 'का', 'in': 'में', 'for': 'के लिए', 'with': 'के साथ', 'to': 'को',
    'has': 'है', 'have': 'है', 'do': 'करो', 'does': 'करता है', 'not': 'नहीं', 'no': 'नहीं',
    'yes': 'हाँ', 'all': 'सभी', 'any': 'कोई', 'some': 'कुछ', 'more': 'अधिक', 'most': 'सबसे',
    'many': 'कई', 'much': 'बहुत', 'each': 'प्रत्येक', 'every': 'हर', 'other': 'अन्य',
    'such': 'ऐसा', 'only': 'केवल', 'also': 'भी', 'then': 'तब', 'than': 'से', 'so': 'इसलिए',
    'if': 'अगर', 'but': 'पर', 'or': 'या', 'because': 'क्योंकि', 'about': 'के बारे में',
    'after': 'के बाद', 'before': 'से पहले', 'during': 'के दौरान', 'while': 'जबकि',
    'between': 'के बीच', 'into': 'में', 'from': 'से', 'by': 'से', 'on': 'पर', 'at': 'पर',
    'up': 'ऊपर', 'down': 'नीचे', 'over': 'ऊपर', 'under': 'नीचे', 'again': 'फिर',
    'here': 'यहाँ', 'there': 'वहाँ', 'now': 'अब', 'today': 'आज', 'tomorrow': 'कल',
    'good': 'अच्छा', 'bad': 'बुरा', 'big': 'बड़ा', 'small': 'छोटा', 'new': 'नया',
    'old': 'पुराना', 'same': 'वही', 'different': 'अलग', 'right': 'सही', 'left': 'बायाँ',
    'first': 'पहला', 'second': 'दूसरा', 'third': 'तीसरा', 'last': 'अंतिम', 'next': 'अगला',
    'two': 'दो', 'three': 'तीन', 'four': 'चार', 'five': 'पाँच', 'six': 'छह', 'seven': 'सात',
    'eight': 'आठ', 'nine': 'नौ', 'ten': 'दस', 'half': 'आधा', 'full': 'पूरा', 'part': 'भाग',
    'start': 'शुरू', 'stop': 'रुको', 'open': 'खोलो', 'close': 'बंद करो', 'save': 'सहेजो',
    'read': 'पढ़ो', 'write': 'लिखो', 'draw': 'बनाओ', 'colour': 'रंग', 'color': 'रंग',
    'art': 'कला', 'health': 'स्वास्थ्य', 'physical': 'शारीरिक', 'sports': 'खेल',
    'value': 'मूल्य', 'values': 'मूल्य', 'life': 'जीवन', 'skills': 'कौशल', 'skill': 'कौशल',
    'reduce': 'कम करना', 'reuse': 'पुनः उपयोग', 'recycle': 'पुनर्चक्रण', 'table': 'टेबल',
    'linux': 'लिनक्स', 'macos': 'मैकओएस', 'insert': 'डालना', 'select': 'चुनना',
    'where': 'कहाँ', 'command': 'कमांड', 'commands': 'कमांड', 'basic': 'मूल', 'basics': 'मूल बातें',
    'simple': 'सरल', 'easy': 'आसान', 'hard': 'कठिन', 'fast': 'तेज़', 'slow': 'धीमा',
    'first aid': 'प्राथमिक उपचार', 'heart rate': 'हृदय गति', 'poster': 'पोस्टर',
    'posters': 'पोस्टर', 'chart': 'चार्ट', 'charts': 'चार्ट', 'diagram': 'आरेख',
    'diagrams': 'आरेख', 'labels': 'लेबल', 'label': 'लेबल', 'blank': 'खाली', 'spot': 'स्थान',
    'test': 'जाँच', 'tests': 'जाँच', 'score': 'अंक', 'marks': 'अंक', 'grade': 'कक्षा',
    'practice': 'अभ्यास', 'revise': 'दोहराओ', 'revision': 'पुनरावृत्ति', 'chapter': 'पाठ',
    'chapters': 'पाठ', 'lesson': 'पाठ', 'exercise': 'अभ्यास', 'project': 'परियोजना',
    'projects': 'परियोजनाएँ', 'activity': 'गतिविधि', 'activities': 'गतिविधियाँ',
    'topic': 'विषय', 'topics': 'विषय', 'subject': 'विषय', 'idea': 'विचार', 'ideas': 'विचार',
    'example': 'उदाहरण', 'examples': 'उदाहरण', 'answer': 'उत्तर', 'answers': 'उत्तर',
    'question': 'प्रश्न', 'questions': 'प्रश्न', 'checklist': 'जाँच-सूची', 'goal': 'लक्ष्य',
    'goals': 'लक्ष्य', 'timeline': 'समयरेखा', 'sample': 'नमूना', 'samples': 'नमूने',
    'model': 'प्रतिरूप', 'models': 'प्रतिरूप', 'material': 'सामग्री', 'materials': 'सामग्री',
    'equipment': 'उपकरण', 'tools': 'औज़ार', 'tool': 'औज़ार', 'safe': 'सुरक्षित',
    'safety': 'सुरक्षा', 'danger': 'खतरा', 'warning': 'चेतावनी', 'careful': 'सावधान',
    'measure': 'मापना', 'measurement': 'माप', 'unit': 'इकाई', 'growth': 'वृद्धि',
    'change': 'परिवर्तन', 'changes': 'परिवर्तन', 'energy': 'ऊर्जा', 'matter': 'पदार्थ',
    'living': 'जीवित', 'non-living': 'निर्जीव', 'plant': 'पौधा', 'plants': 'पौधे',
    'animal': 'जानवर', 'animals': 'जानवर', 'food': 'भोजन', 'water': 'जल', 'air': 'हवा',
    'light': 'प्रकाश', 'sound': 'ध्वनि', 'force': 'बल', 'motion': 'गति', 'heat': 'ऊष्मा',
    'magnet': 'चुंबक', 'electricity': 'बिजली', 'circuit': 'परिपथ', 'current': 'धारा',
})

EN_HI.update({'experience': 'अनुभव', 'experiences': 'अनुभव', 'meaning': 'अर्थ',
              'opposite': 'विलोम', 'synonym': 'समानार्थी', 'hard word': 'कठिन शब्द'})

EN_HI.update({'mark': 'अंक', 'marks': 'अंक', 'objective': 'वस्तुनिष्ठ', 'case': 'प्रकरण',
              'source': 'स्रोत', 'based': 'आधारित', 'competency': 'दक्षता', 'revision': 'पुनरावृत्ति'})
