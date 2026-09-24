#!/usr/bin/env python3
"""
gen_units.py — the board-paper skeleton for classes 9-12.

For every class/subject this records what the board paper looks like (unit
names, marks, question types, common traps) so the board layer can put an
accurate "Board ki nazar me" box at the top of every chapter - even in the
subjects whose chapters are not hand-written yet.

Sources: CBSE curriculum / sample-paper design for the current session
(Class 10 & 12: 5 sections A-E; Class 9: annual exam, school-based).
"""

SUBJECT_MAP = {
    # ---------------- Class 9 (annual exam, school based) ----------------
    'class9/science': {
        'paper': '80 marks theory (annual exam) + 20 internal',
        'sections': ['A - objective (MCQ + assertion-reason)', 'B - very short (2)',
                     'C - short (3)', 'D - long (5)', 'E - case based (4)'],
        'units': ['Matter - Its Nature and Behaviour', 'Organisation in the Living World',
                  'Motion, Force and Work', 'Our Environment', 'Food; Health'],
        'asked': 'Is adhyay se prashn objective (MCQ), 2-3 ank ke chhote prashn aur 5 ank ke deergh uttar me aate hain - definition ke saath udaharan bhi likhna.',
        'tip': 'Case-based aur assertion-reason prashn aaj kal 30-40% hote hain - '
               'sirf definition yaad karne se kaam nahi chalega.',
    },
    'class9/maths': {
        'paper': '80 marks theory (annual exam) + 20 internal',
        'sections': ['A - MCQ (1)', 'B - very short (2)', 'C - short (3)', 'D - long (5)'],
        'units': ['Number Systems', 'Algebra', 'Coordinate Geometry', 'Geometry',
                  'Trigonometry', 'Mensuration', 'Statistics and Probability'],
        'asked': 'Is adhyay se prashn objective (MCQ), 2-3 ank ke chhote prashn aur 5 ank ke deergh uttar me aate hain - definition ke saath udaharan bhi likhna.',
        'tip': 'Har numerical me "Diya hai / Nikalna hai / Hal" likhna - step marking milti hai.',
    },
    'class9/sst': {
        'paper': '80 marks theory (annual exam) + 20 internal',
        'sections': ['A - objective (1)', 'B - short (2-3)', 'C - long (5)', 'D - map/source based'],
        'units': ['India and the Contemporary World - I (History)', 'Contemporary India - I (Geography)',
                  'Democratic Politics - I', 'Economics'],
        'asked': 'Is adhyay se prashn objective (MCQ), 2-3 ank ke chhote prashn aur 5 ank ke deergh uttar me aate hain - definition ke saath udaharan bhi likhna.',
        'tip': 'History me dates/timeline, Geography me map, Civics me article, Economics me '
               'definition-udaharan - sab ka apna tarika hai.',
    },
    'class9/english': {
        'paper': '80 marks theory + 20 internal',
        'sections': ['Reading (20)', 'Writing & Grammar (20)', 'Literature (40)'],
        'units': ['Beehive - prose', 'Beehive - poetry', 'Moments - supplementary'],
        'asked': 'Is adhyay se prashn objective (MCQ), 2-3 ank ke chhote prashn aur 5 ank ke deergh uttar me aate hain - definition ke saath udaharan bhi likhna.',
        'tip': 'Literature ke uttar me text ka quote/reference likho - isse examiner turant '
               'santusht hota hai.',
    },
    'class9/hindi': {
        'paper': '80 marks theory + 20 internal',
        'sections': ['Apathit gadyansh (10)', 'Vyakaran (16)', 'Pathya-pustak (34)', 'Lekhan (20)'],
        'units': ['Kshitij - 1', 'Kritika - 1'],
        'asked': 'Is adhyay se prashn objective (MCQ), 2-3 ank ke chhote prashn aur 5 ank ke deergh uttar me aate hain - definition ke saath udaharan bhi likhna.',
        'tip': 'Kavita ke uttar me kavi ka naam, ras aur alankar ka zikr zaroori hai.',
    },
    # ---------------- Class 10 (board) ----------------
    'class10/science': {
        'paper': '80 marks board paper (39 questions) + 20 internal',
        'sections': ['A - 20 x 1 (MCQ + assertion-reason)', 'B - 6 x 2', 'C - 7 x 3',
                     'D - 3 x 5', 'E - 3 x 4 (case/source based)'],
        'units': ['Chemical Substances (25)', 'World of Living (25)',
                  'Natural Phenomena (12)', 'Effects of Current (13)', 'Natural Resources (5)'],
        'asked': 'Is adhyay se prashn A khand (MCQ/assertion-reason), B-C khand (2-3 ank) aur E khand (case study 4 ank) me aate hain - case study alag se taiyar rakho.',
        'tip': 'Aadha paper competency based hai - case study aur assertion-reason ka '
               'rivaj har adhyay me hai.',
    },
    'class10/maths': {
        'paper': '80 marks board paper (38 questions) + 20 internal',
        'sections': ['A - 20 x 1', 'B - 5 x 2', 'C - 6 x 3', 'D - 4 x 5', 'E - 3 x 4 (case based)'],
        'units': ['Number Systems (6)', 'Algebra (20)', 'Coordinate Geometry (6)',
                  'Geometry (15)', 'Trigonometry (12)', 'Mensuration (10)',
                  'Statistics & Probability (11)'],
        'asked': 'Is adhyay se prashn A khand (MCQ/assertion-reason), B-C khand (2-3 ank) aur E khand (case study 4 ank) me aate hain - case study alag se taiyar rakho.',
        'tip': 'Case-based prashn me pehle diye hue maan likho, phir formula - isse aadhe ank '
               'turant mil jaate hain.',
    },
    'class10/sst': {
        'paper': '80 marks board paper + 20 internal',
        'sections': ['A - 20 x 1 (MCQ)', 'B - short (2-3)', 'C - long (5)',
                     'D - case/source based (4)', 'E - map based'],
        'units': ['India and the Contemporary World - II (History, 20)',
                  'Contemporary India - II (Geography, 20)',
                  'Democratic Politics - II (Civics, 20)', 'Understanding Economic Development (20)'],
        'asked': 'Is adhyay se prashn A khand (MCQ/assertion-reason), B-C khand (2-3 ank) aur E khand (case study 4 ank) me aate hain - case study alag se taiyar rakho.',
        'tip': 'Map work ke 5 ank pakke hote hain - adhyay ke saath map ka abhyas bhi karo.',
    },
    'class10/english': {
        'paper': '80 marks board paper + 20 internal',
        'sections': ['Reading (20)', 'Writing & Grammar (20)', 'Literature (40)'],
        'units': ['First Flight - prose', 'First Flight - poetry', 'Footprints without Feet'],
        'asked': 'Is adhyay se prashn A khand (MCQ/assertion-reason), B-C khand (2-3 ank) aur E khand (case study 4 ank) me aate hain - case study alag se taiyar rakho.',
        'tip': 'Answer me character ke naam aur text ke shabd likho - sirf saar likhne se '
               'marks kam milte hain.',
    },
    'class10/hindi': {
        'paper': '80 marks board paper + 20 internal',
        'sections': ['Apathit gadyansh (14)', 'Vyakaran (16)', 'Pathya-pustak (30)', 'Lekhan (20)'],
        'units': ['Kshitij - 2', 'Kritika - 2'],
        'asked': 'Is adhyay se prashn A khand (MCQ/assertion-reason), B-C khand (2-3 ank) aur E khand (case study 4 ank) me aate hain - case study alag se taiyar rakho.',
        'tip': 'Rachna (lekhan) me sanket binduon ko kram me jodo - anuchhed ki ek hi disha rakhna.',
    },
    # ---------------- Class 11 (annual) ----------------
    'class11/physics': {
        'paper': '70 marks theory + 30 practical',
        'sections': ['A - MCQ + assertion-reason (1)', 'B - very short (2)', 'C - short (3)',
                     'D - case based (4)', 'E - long (5)'],
        'units': ['Kinematics', 'Laws of Motion', 'Work, Energy and Power',
                  'Rotational Motion', 'Gravitation', 'Thermodynamics', 'Oscillations and Waves'],
        'asked': 'Is adhyay se MCQ, 2-3 ank ke short prashn, case study aur 5 ank ke deergh uttar - chaaron aate hain; derivation aur numerical dono ki aadat banao.',
        'tip': 'Derivation ke steps poore likho - final formula sahi hone par bhi steps '
               'chhootne se ank kat jaate hain.',
    },
    'class11/chemistry': {
        'paper': '70 marks theory + 30 practical',
        'sections': ['A - MCQ + assertion-reason (1)', 'B - very short (2)', 'C - short (3)',
                     'D - case based (4)', 'E - long (5)'],
        'units': ['Some Basic Concepts of Chemistry', 'Structure of Atom',
                  'Chemical Bonding', 'Thermodynamics', 'Equilibrium', 'Organic Chemistry'],
        'asked': 'Is adhyay se MCQ, 2-3 ank ke short prashn, case study aur 5 ank ke deergh uttar - chaaron aate hain; derivation aur numerical dono ki aadat banao.',
        'tip': 'Numerical me ikai (unit) aur significant figures likhna mat bhoolo.',
    },
    'class11/biology': {
        'paper': '70 marks theory + 30 practical',
        'sections': ['A - MCQ + assertion-reason (1)', 'B - very short (2)', 'C - short (3)',
                     'D - case based (4)', 'E - long (5)'],
        'units': ['Diversity in the Living World', 'Structural Organisation',
                  'Cell: Structure and Function', 'Plant Physiology', 'Human Physiology'],
        'asked': 'Is adhyay se MCQ, 2-3 ank ke short prashn, case study aur 5 ank ke deergh uttar - chaaron aate hain; derivation aur numerical dono ki aadat banao.',
        'tip': 'Diagram ke saath labelling hamesha likho - biology me ye pakke ank hote hain.',
    },
    'class11/maths': {
        'paper': '80 marks theory + 20 internal',
        'sections': ['A - MCQ + assertion-reason (1)', 'B - very short (2)', 'C - short (3)',
                     'D - long (5)', 'E - case based (4)'],
        'units': ['Sets and Functions', 'Algebra', 'Coordinate Geometry', 'Calculus',
                  'Statistics and Probability'],
        'asked': 'Is adhyay se MCQ, 2-3 ank ke short prashn, case study aur 5 ank ke deergh uttar - chaaron aate hain; derivation aur numerical dono ki aadat banao.',
        'tip': 'Ncert ke examples aur exercises ke prashn board me lagbhag waise hi aate hain.',
    },
    'class11/english': {
        'paper': '80 marks theory + 20 internal',
        'sections': ['Reading', 'Writing & Grammar', 'Literature'],
        'units': ['Hornbill', 'Snapshots'],
        'asked': 'Is adhyay se MCQ, 2-3 ank ke short prashn, case study aur 5 ank ke deergh uttar - chaaron aate hain; derivation aur numerical dono ki aadat banao.',
        'tip': 'Notice/letter/report ki format fix karo - format ke ank sabse pehle milte hain.',
    },
    # ---------------- Class 12 (board) ----------------
    'class12/physics': {
        'paper': '70 marks board paper (33 questions) + 30 practical',
        'sections': ['A - 16 x 1 (12 MCQ + 4 assertion-reason)', 'B - 5 x 2', 'C - 7 x 3',
                     'D - 2 x 4 (case based)', 'E - 3 x 5'],
        'units': ['Electrostatics', 'Current Electricity', 'Magnetism', 'EMI and AC',
                  'Optics', 'Dual Nature', 'Atoms and Nuclei', 'Semiconductors'],
        'asked': 'Is adhyay se prashn A khand (MCQ/assertion-reason), B-C khand (2-3 ank), D khand (case based 4 ank) aur E khand (5 ank) me aate hain - case study ka data dhyan se padho.',
        'tip': 'Derivation + numerical ka combination har saal aata hai - formula ke saath '
               'raashi (dimensions) likhna achi aadat hai.',
    },
    'class12/chemistry': {
        'paper': '70 marks board paper (33 questions) + 30 practical',
        'sections': ['A - 16 x 1 (12 MCQ + 4 assertion-reason)', 'B - 5 x 2', 'C - 7 x 3',
                     'D - 2 x 4 (case based)', 'E - 3 x 5'],
        'units': ['Solutions', 'Electrochemistry', 'Chemical Kinetics', 'd- and f-Block',
                  'Coordination Compounds', 'Haloalkanes', 'Alcohols/Phenols/Ethers',
                  'Aldehydes/Ketones/Acids', 'Amines', 'Biomolecules'],
        'asked': 'Is adhyay se prashn A khand (MCQ/assertion-reason), B-C khand (2-3 ank), D khand (case based 4 ank) aur E khand (5 ank) me aate hain - case study ka data dhyan se padho.',
        'tip': 'Organic me mechanism (arrow) banana aur naam-abhikriya yaad karna zaroori hai.',
    },
    'class12/biology': {
        'paper': '70 marks board paper (33 questions) + 30 practical',
        'sections': ['A - 16 x 1 (12 MCQ + 4 assertion-reason)', 'B - 5 x 2', 'C - 7 x 3',
                     'D - 2 x 4 (case based)', 'E - 3 x 5'],
        'units': ['Reproduction', 'Genetics and Evolution', 'Biology and Human Welfare',
                  'Biotechnology', 'Ecology'],
        'asked': 'Is adhyay se prashn A khand (MCQ/assertion-reason), B-C khand (2-3 ank), D khand (case based 4 ank) aur E khand (5 ank) me aate hain - case study ka data dhyan se padho.',
        'tip': 'Genetics ke cross table bana kar likho; Ecology me data/table ka analysis poochhta hai.',
    },
    'class12/maths': {
        'paper': '80 marks board paper (38 questions) + 20 internal',
        'sections': ['A - 20 x 1 (18 MCQ + 2 assertion-reason)', 'B - 5 x 2', 'C - 6 x 3',
                     'D - 4 x 5', 'E - 3 x 4 (case based)'],
        'units': ['Relations and Functions', 'Algebra', 'Calculus (35)', 'Vectors and 3D',
                  'Linear Programming', 'Probability'],
        'asked': 'Is adhyay se prashn A khand (MCQ/assertion-reason), B-C khand (2-3 ank), D khand (case based 4 ank) aur E khand (5 ank) me aate hain - case study ka data dhyan se padho.',
        'tip': 'Calculus ka weight sabse zyada hai; LPP aur Probability sabse aasan scoring - '
               'inhe kabhi chhodo nahi.',
    },
    'class12/english': {
        'paper': '80 marks board paper + 20 internal',
        'sections': ['Reading', 'Writing', 'Literature'],
        'units': ['Flamingo - prose & poetry', 'Vistas'],
        'asked': 'Is adhyay se prashn A khand (MCQ/assertion-reason), B-C khand (2-3 ank), D khand (case based 4 ank) aur E khand (5 ank) me aate hain - case study ka data dhyan se padho.',
        'tip': 'Long answer me point-wise likho - examiner ko 4-5 value points saaf dikhne chahiye.',
    },
}
