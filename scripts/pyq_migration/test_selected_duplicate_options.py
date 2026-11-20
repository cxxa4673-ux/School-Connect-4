import json
import unittest
from repair_selected_duplicate_options import FILES, ADV_NEW, INTEGRAL_NEW, RAD_NEW, RAD_OPTIONS_NEW, update


class SelectedDuplicateOptionRepairs(unittest.TestCase):
    def test_changed_or_rekeyed_records_fail_closed(self):
        q = {'id': 'sample', 'correctOptionIndex': 0, 'options': ['unexpected']}
        with self.assertRaises(ValueError):
            update(q, ({'options': ['old']}, {'options': ['new']}), 0)
        q['correctOptionIndex'] = 1
        with self.assertRaises(ValueError):
            update(q, ({'options': ['unexpected']}, {'options': ['new']}), 0)

    def test_bitsat_papers_disclose_practice_status(self):
        bank = json.loads(FILES['bitsat'].read_text())
        for paper in bank['tests']:
            self.assertIn('practice', paper['instructions'][0].lower())
            self.assertNotIn('official bitsat', paper['instructions'][0].lower())
        for year in ('2015', '2017'):
            paper = next(p for p in bank['tests'] if p['id'] == f'bitsat-{year}')
            self.assertIn('unreliable', ' '.join(paper['instructions']))

    def test_actual_records(self):
        questions = {q['id']: q for path in FILES.values() for q in json.loads(path.read_text())['questions']}
        hyperbola = questions['jee-adv-iit-jee-2007-014']
        self.assertEqual(hyperbola['options'], ADV_NEW)
        self.assertEqual(hyperbola['correctOptionIndex'], 0)
        self.assertEqual(len(set(hyperbola['options'])), 4)
        integral = questions['jee-adv-iit-jee-2007-paper-2-offline-051']
        self.assertEqual(integral['options'], INTEGRAL_NEW)
        self.assertEqual(integral['correctOptionIndex'], 0)
        self.assertEqual(len(set(integral['options'])), 4)
        decay = questions['bitsat-2017-027']
        self.assertEqual(decay['questionText'], RAD_NEW)
        self.assertEqual(decay['options'], RAD_OPTIONS_NEW)
        self.assertEqual(decay['correctOptionIndex'], 3)
        self.assertEqual(len(set(decay['options'])), 4)
        fringe = questions['bitsat-2012-036']
        self.assertEqual(fringe['correctOptionIndex'], 1)
        self.assertIn('optical path difference', fringe['explanation'])
        self.assertNotIn('Galvanometer', fringe['explanation'])


if __name__ == '__main__':
    unittest.main()
