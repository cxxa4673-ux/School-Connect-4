#!/usr/bin/env python3
"""
mapwork_add.py — map-skill (naksha) questions for the Social Science books.

CBSE ka Social Science (087) paper naksha ke prashn ke bina poora nahi hota.  Official
Sample Question Paper 2025-26 me:

  * Khand A (Itihaas) me Q9 - **naksha prashn, 2 ank** (do sthaan pehchaano)
  * Khand B (Bhoogol) me Q19 - **naksha prashn, 3 ank** (locate + label, internal choice)

Bhoogol me syllabus-based naksha kaam ke liye alag se prashn aate hain (dams, ports,
industries, crops, soil), aur itihaas me ghatnayein aur adhiveshan.

Ye tool har us paath me ek "Naksha kaam" section jodta hai jahan naksha ka prashn
matlab rakhta hai.  Prashn haath se likhe gaye hain (NCERT / CBSE ke naksha kaam list
ke hisaab se) - isliye answer bhi pakka hota hai aur jaanch karne layak.

    python3 scripts/bookgen/mapwork_add.py --report
    python3 scripts/bookgen/mapwork_add.py --apply [--only class10]
"""
import glob
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

TAG = 'mapwork'
SECTION = 'H. Naksha kaam'


def _m(q, a, marks):
    return {'q': q, 'a': a, 'marks': marks, 'kind': 'mapwork'}


# ---------------------------------------------------------------------------
# Class 10 Social Science (087) — History (2 ank) aur Geography (3 ank)
# ---------------------------------------------------------------------------
MAP_ITEMS = {
    ('class10', 'sst', 'ch01-nationalism-europe'): [
        _m('Naksha kaam (Europe ka outline naksha): (i) wo desh jahan 1821 me rashtravad ka '
           'pehla vidroh hua; (ii) wo desh jo 1871 me ek rashtra bana.',
           '(i) Greece (Yunani) (ii) Germany', 2),
        _m('Naksha kaam (Europe): (i) 1789 ki kraanti ka desh; (ii) 1815 ki Vienna Congress ka shahar; '
           '(iii) 1830 me swatantrata paane wala desh.',
           '(i) France (ii) Vienna, Austria (iii) Belgium', 3),
        _m('Naksha kaam (Europe): (i) woh raajya jisne Italy ke ekikaran ka netritva kiya '
           '(Sardinia-Piedmont); (ii) 1871 me Italy ki rajdhani bana shahar.',
           '(i) Sardinia-Piedmont (ii) Rome', 2),
    ],
    ('class10', 'sst', 'ch02-nationalism-india'): [
        _m('Naksha kaam (Bharat ka outline naksha): (i) 1917 ka Champaran satyagrah ka raajya; '
           '(ii) 1930 me Namak Satyagrah ki shuruat ka sthaan.',
           '(i) Bihar - Champaran (ii) Gujarat - Dandi', 2),
        _m('Naksha kaam (Bharat): (i) 1919 ka Jallianwala Bagh hatyakand; '
           '(ii) 1920 ka Congress adhiveshan ka shahar; (iii) 1929 ka Congress adhiveshan jahan '
           'Purna Swaraj ki maang rakhhi gayi.',
           '(i) Amritsar, Punjab (ii) Nagpur, Maharashtra (iii) Lahore, Punjab (ab Pakistan)', 3),
        _m('Naksha kaam (Bharat): (i) 1918 ka Ahmedabad mill mazdoor satyagrah; '
           '(ii) 1917 ka Kheda satyagrah; (iii) 1922 ka Chauri Chaura kand.',
           '(i) Ahmedabad, Gujarat (ii) Kheda, Gujarat (iii) Chauri Chaura, Uttar Pradesh', 3),
    ],
    ('class10', 'sst', 'ch03-global-world'): [
        _m('Naksha kaam (vishva ka outline naksha): (i) 1840 ke dashak me aalu (potato) ki akal se '
           'sabse zyada peedit desh; (ii) 1929 ki Mahan Mandi (Great Depression) ka desh.',
           '(i) Ireland (ii) United States of America', 2),
        _m('Naksha kaam: (i) Bharat ka wo ilaaka jahan se Europe ko indigo aur masale bheje jaate the '
           '(Bengal); (ii) wo desh jahan se 19vi sadi me Corn Laws hatae gaye.',
           '(i) Bengal (ii) Britain (United Kingdom)', 2),
    ],
    ('class10', 'sst', 'ch04-age-of-industrialisation'): [
        _m('Naksha kaam (vishva): (i) Britain ka wo shahar jise cotton mill ka ghar kaha gaya; '
           '(ii) 1851 ki Great Exhibition ka shahar.',
           '(i) Manchester (ii) London', 2),
        _m('Naksha kaam (Bharat): (i) 1854 ki pehli cotton mill wala shahar; '
           '(ii) jute udyog ka mukhya kendra.',
           '(i) Bombay (Mumbai), Maharashtra (ii) Bengal (Kolkata), West Bengal', 2),
    ],
    ('class10', 'sst', 'ch05-print-culture'): [
        _m('Naksha kaam (Europe): (i) Gutenberg ki printing press ka desh; '
           '(ii) 16vi sadi ka printing ka pehla bada kendra.',
           '(i) Germany (ii) Venice, Italy', 2),
        _m('Naksha kaam (vishva): (i) woodblock printing ki shuruat ka desh; '
           '(ii) Ukiyo printing ka desh.',
           '(i) China (ii) Japan', 2),
    ],
    ('class10', 'sst', 'ch06-resources-development'): [
        _m('Naksha kaam (Bharat): mitti ke naam likho - (i) sabse zyada ilaake me paayi jaane wali mitti; '
           '(ii) kapas (cotton) ke liye sabse acchi mitti; (iii) Kerala aur Karnataka ki mitti.',
           '(i) Jalu (alluvial) mitti (ii) Kaali (black/regur) mitti (iii) Laterite mitti', 3),
        _m('Naksha kaam (Bharat): (i) Rajasthan ki mitti; (ii) Odisha aur Chhattisgarh ki mitti; '
           '(iii) Himalaya ke dhalano wali mitti.',
           '(i) Marusthali (arid) mitti (ii) Laal aur peeli (red & yellow) mitti (iii) Parvatiya (mountain) mitti', 3),
    ],
    ('class10', 'sst', 'ch07-forest-wildlife'): [
        _m('Naksha kaam (Bharat): (i) shen (lion) ke liye prasiddh rashtriya udyan; '
           '(ii) gainda (rhino) ke liye prasiddh rashtriya udyan; (iii) 1973 me Project Tiger ka '
           'pehla paryaavaran.',
           '(i) Gir, Gujarat (ii) Kaziranga, Assam (iii) Jim Corbett, Uttarakhand', 3),
        _m('Naksha kaam (Bharat): (i) Sunderbans biosphere reserve ka raajya; '
           '(ii) Nilgiri biosphere reserve ke raajya (koi ek); (iii) Nanda Devi biosphere reserve ka raajya.',
           '(i) West Bengal (ii) Tamil Nadu / Karnataka / Kerala (iii) Uttarakhand', 3),
    ],
    ('class10', 'sst', 'ch08-water-resources'): [
        _m('Naksha kaam (Bharat ke pramukh bandh): (i) Sutlej-Beas basin ka multipurpose bandh; '
           '(ii) Mahanadi basin ka bandh; (iii) Narmada par Sardar Sarovar bandh ka raajya.',
           '(i) Bhakra Nangal (ii) Hirakud, Odisha (iii) Gujarat', 3),
        _m('Naksha kaam (Bharat): (i) Damodar nadi par bana bandh (DVC); '
           '(ii) Krishna nadi par bana bandh; (iii) Bhagirathi par bana bandh.',
           '(i) Damodar Valley Corporation (Jharkhand / West Bengal) (ii) Nagarjuna Sagar '
           '(Telangana / Andhra Pradesh) (iii) Tehri, Uttarakhand', 3),
    ],
    ('class10', 'sst', 'ch09-agriculture'): [
        _m('Naksha kaam (Bharat): (i) chawal (rice) ka sabse bada utpadak raajya; '
           '(ii) gehu (wheat) ka sabse bada utpadak raajya; (iii) kapas (cotton) ka bada utpadak raajya.',
           '(i) West Bengal (ii) Uttar Pradesh (iii) Gujarat', 3),
        _m('Naksha kaam (Bharat): (i) ganne (sugarcane) ka bada utpadak raajya; '
           '(ii) chai (tea) ka bada utpadak raajya; (iii) coffee ka bada utpadak raajya.',
           '(i) Uttar Pradesh (ii) Assam (iii) Karnataka', 3),
        _m('Naksha kaam (Bharat): (i) rabber (rubber) ka bada utpadak raajya; '
           '(ii) jute ka bada utpadak raajya; (iii) bajra ka bada utpadak raajya.',
           '(i) Kerala (ii) West Bengal (iii) Rajasthan', 3),
    ],
    ('class10', 'sst', 'ch10-minerals-energy'): [
        _m('Naksha kaam (Bharat): (i) loha (iron ore) ka sabse bada utpadak raajya; '
           '(ii) bauxite ka sabse bada utpadak raajya; (iii) abhrak (mica) ka bada utpadak raajya.',
           '(i) Odisha (ii) Odisha (iii) Jharkhand (aur Andhra Pradesh)', 3),
        _m('Naksha kaam (Bharat): (i) Jharia aur Raniganj coal field ke raajya; '
           '(ii) Digboi tel kshetra ka raajya; (iii) Mumbai High tel kshetra.',
           '(i) Jharia - Jharkhand, Raniganj - West Bengal (ii) Assam (iii) Maharashtra ke '
           'samudra me (Mumbai se door)', 3),
    ],
    ('class10', 'sst', 'ch11-manufacturing'): [
        _m('Naksha kaam (Bharat): (i) cotton textile ka sabse purana kendra; '
           '(ii) Jamshedpur steel plant ka raajya; (iii) Bhilai steel plant ka raajya.',
           '(i) Mumbai, Maharashtra (ii) Jharkhand (iii) Chhattisgarh', 3),
        _m('Naksha kaam (Bharat): (i) Rourkela steel plant ka raajya; '
           '(ii) Durgapur steel plant ka raajya; (iii) Salem steel plant ka raajya.',
           '(i) Odisha (ii) West Bengal (iii) Tamil Nadu', 3),
        _m('Naksha kaam (Bharat): (i) software / IT ka sabse bada kendra; '
           '(ii) automobile ka bada kendra (koi ek); (iii) sugar industry ka bada raajya.',
           '(i) Bengaluru, Karnataka (ii) Chennai (Tamil Nadu) ya Pune (Maharashtra) '
           '(iii) Uttar Pradesh (ya Maharashtra)', 3),
    ],
    ('class10', 'sst', 'ch12-lifelines'): [
        _m('Naksha kaam (Bharat ke bandargah): (i) Gujarat ka bada samudri bandargah; '
           '(ii) Odisha ka bada bandargah; (iii) Tamil Nadu ka bada bandargah.',
           '(i) Kandla (Deendayal), Gujarat (ii) Paradip, Odisha (iii) Chennai, Tamil Nadu', 3),
        _m('Naksha kaam (Bharat): (i) Marmagao bandargah ka raajya; (ii) Kochi bandargah ka raajya; '
           '(iii) Visakhapatnam bandargah ka raajya.',
           '(i) Goa (ii) Kerala (iii) Andhra Pradesh', 3),
        _m('Naksha kaam (Bharat): (i) Jawaharlal Nehru Port ka sthaan; '
           '(ii) Indira Gandhi International Airport; (iii) Golden Quadrilateral ke chaar metro '
           'shahron me se do ke naam likho.',
           '(i) Navi Mumbai, Maharashtra (ii) Delhi (iii) Delhi, Mumbai, Chennai, Kolkata '
           '(inme se do)', 3),
    ],
    # ------------------------------------------------------------------
    # Class 9 Social Science (integrated NCERT book, annual exam)
    # ------------------------------------------------------------------
    ('class9', 'sst', 'ch02-earth-surface'): [
        _m('Naksha kaam (vishva): (i) plate takraav se bane sabse naye parvat ka naam aur mahadeep; '
           '(ii) Himalaya kis-do plate ke takraav se bane; (iii) ek jwalamukhi (volcano) ka naam.',
           '(i) Himalaya, Asia (ii) Bharatiya plate aur Eurasian plate (iii) Barren Island (Bharat), '
           'ya Mount Etna / Fujiyama', 3),
        _m('Naksha kaam: (i) sabse bada mahadeep; (ii) sabse bada mahasagar; '
           '(iii) Suez nahar kin-do samudron ko jodti hai.',
           '(i) Asia (ii) Prashant (Pacific) Mahasagar (iii) Bhoomadhya Sagar (Mediterranean) aur '
           'Laal Sagar', 3),
    ],
    ('class9', 'sst', 'ch03-atmosphere-climate'): [
        _m('Naksha kaam (Bharat): (i) duniya ka sabse zyada baarish wala sthaan (Bharat me); '
           '(ii) Rajasthan ka mausam (kis prakar ka); (iii) Kark rekha (Tropic of Cancer) Bharat ke '
           'kin-pin raajyon se guzarti hai - naam likho.',
           '(i) Mawsynram / Cherrapunji, Meghalaya (ii) Marusthali (arid) (iii) Gujarat, Rajasthan, '
           'Madhya Pradesh, Chhattisgarh, Jharkhand, West Bengal, Tripura, Mizoram (aath raajya)', 3),
        _m('Naksha kaam (Bharat): (i) paschimi vayu (south-west monsoon) sabse pehle kis raajya me '
           'pahunchti hai; (ii) Tamil Nadu me sardiyon me barish ka kaaran kshetra (Coromandel coast); '
           '(iii) wo raajya jahan sabse kam barish hoti hai.',
           '(i) Kerala (ii) Tamil Nadu ka Coromandel tat (north-east monsoon) (iii) Rajasthan '
           '(Thar kshetra) / Ladakh', 3),
    ],
    ('class9', 'sst', 'ch04-early-humans'): [
        _m('Naksha kaam (vishva): (i) Mesopotamia sabhyata ki nadi; (ii) Egypt sabhyata ki nadi; '
           '(iii) Sindhu (Harappan) sabhyata ki nadi.',
           '(i) Tigris aur Euphrates (ii) Nile (iii) Sindhu (aur Raavi, Sutlej, Ghaggar)', 3),
        _m('Naksha kaam: (i) sabse purani nagar-sabhyata (Mesopotamia) ka aaj ka desh; '
           '(ii) Harappa aaj kis desh me hai; (iii) Mohenjodaro aaj kis desh me hai.',
           '(i) Iraq (ii) Pakistan (Punjab) (iii) Pakistan (Sindh)', 3),
    ],
    ('class9', 'sst', 'ch10-oceans-and-life'): [
        _m('Naksha kaam (vishva ke mahasagar): (i) sabse gehra samudri khadda (trench); '
           '(ii) saragasso sagar (Sargasso Sea) kis mahasagar me hai; '
           '(iii) Gulf Stream garam jaldhara kis mahasagar me hai.',
           '(i) Mariana Trench (Prashant Mahasagar) (ii) Atlantic Mahasagar (iii) Atlantic Mahasagar', 3),
        _m('Naksha kaam (Bharat): (i) Bharat ke pashchim tatiya kshetra ka naam; '
           '(ii) Lakshadweep kis samudra me hai; (iii) Andaman-Nicobar dwarip samuh kis samudra me hai.',
           '(i) Konkan, Malabar (pashchimi tatiya maidan) (ii) Arab Sagar (iii) Bengal ki Khaadi '
           '(Bay of Bengal)', 3),
    ],
    ('class9', 'sst', 'ch11-life-on-earth'): [
        _m('Naksha kaam (Bharat): (i) do biodiversity hotspot ke naam aur unke raajya; '
           '(ii) Sundarbans ke mangrove jungle ka raajya; (iii) Bharat ka ek rashtriya udyan '
           'jahan ek-sing wala gainda (one-horned rhino) rehta hai.',
           '(i) Western Ghats (Kerala, Karnataka, Tamil Nadu, Maharashtra, Goa) aur Eastern Himalaya '
           '(Sikkim, West Bengal, Arunachal Pradesh) (ii) West Bengal (iii) Kaziranga, Assam', 3),
    ],
    ('class9', 'sst', 'ch12-resistance-resilience'): [
        _m('Naksha kaam (Bharat): (i) Vijayanagara samrajya ka mukhya shahar; '
           '(ii) Delhi Sultanate ka kendra shahar; (iii) Mughal samrajya ki ek rajdhani.',
           '(i) Hampi (Karnataka) (ii) Delhi (iii) Agra ya Delhi', 3),
    ],
    ('class9', 'sst', 'ch13-india-and-world'): [
        _m('Naksha kaam (Bharat): (i) Harappan sabhyata ka pramukh bandargah; '
           '(ii) Maurya samrajya ki rajdhani; (iii) wo samudri raasta jahan se Bharat ka masala '
           'Rome pahunchta tha (bhoomi-marg ke do pramukh sthaan likho).',
           '(i) Lothal, Gujarat (ii) Pataliputra (Patna), Bihar (iii) Bharuch (Gujarat) se Arab '
           'Sagar hote hue Rome', 3),
    ],
    # ------------------------------------------------------------------
    # Class 11-12 Geography (single-chapter books, CBSE me naksha prashn hota hai)
    # ------------------------------------------------------------------
    ('class11', 'school-extra', 'ch04-geography'): [
        _m('Naksha kaam (Bharat): (i) sabse uncha Himalaya shikhar (Bharat me); '
           '(ii) sabse lambi nadi; (iii) paschimi tatiya maidan ka naam.',
           '(i) Kangchenjunga (Sikkim) (ii) Ganga (iii) Konkan, Kanara aur Malabar tat', 3),
    ],
    ('class12', 'school-extra', 'ch04-geography'): [
        _m('Naksha kaam (Bharat): (i) chawal ka sabse bada utpadak raajya; '
           '(ii) loha-iska (iron & steel) ka sabse bada kendra; (iii) sabse vyast samudri bandargah '
           '(koi ek).',
           '(i) West Bengal (ii) Jamshedpur / Bhilai / Rourkela (koi ek) (iii) Mumbai / Jawaharlal '
           'Nehru Port / Chennai', 3),
    ],
}


def _chapter_key(path):
    rel = os.path.relpath(path, os.path.join(ROOT, 'books')).replace(os.sep, '/')
    parts = rel.split('/')
    if len(parts) < 3:
        return None
    cls, subject, fname = parts[0], parts[1], parts[2]
    slug = os.path.splitext(fname)[0]
    return (cls, subject, slug)


def attach(chapter, items):
    """Add (or refresh) the naksha section of one chapter's exercise."""
    ex = None
    for b in chapter.get('blocks', []):
        if b.get('type') == 'exercise':
            ex = b
            break
    if ex is None:
        return 0
    secs = [s for s in ex.get('sections', []) if s.get('name') != SECTION]
    secs.append({'name': SECTION, 'type': 'mapwork', 'items': items, 'marks_each': 3,
                 'tag': TAG, 'total': sum(int(i.get('marks', 2)) for i in items)})
    ex['sections'] = secs
    return len(items)


def main(argv):
    only = None
    if '--only' in argv:
        only = argv[argv.index('--only') + 1]
    chapters = questions = 0
    for path in sorted(glob.glob(os.path.join(ROOT, 'books', 'class*', '*', 'ch*.json'))):
        key = _chapter_key(path)
        if not key:
            continue
        items = MAP_ITEMS.get(key)
        if not items:
            continue
        if only and only not in path:
            continue
        chapter = json.load(open(path, encoding='utf-8'))
        if chapter.get('chapterNo', 0) >= 90:
            continue
        if '--apply' in argv:
            n = attach(chapter, items)
            json.dump(chapter, open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
        else:
            n = len(items)
        chapters += 1
        questions += n
        print('%-52s %d naksha prashn' % ('/'.join(key), n))
    print('mapwork.py: chapters %d | naksha prashn %d' % (chapters, questions))


if __name__ == '__main__':
    main(sys.argv[1:])
