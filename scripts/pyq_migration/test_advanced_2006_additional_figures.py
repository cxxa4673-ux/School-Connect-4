import copy
import unittest
from restore_advanced_2006_additional_figures import ASSET, FIGURES, repair


def fixture():
    return {'questions': [{'id': 'jee-adv-iit-jee-2006-' + suffix, 'testId': 'jee-adv-iit-jee-2006',
                           'questionText': fragment + ' ![fig](/question-assets/jee-advanced-pyq/' + old + ')'}
                          for suffix, fragment, old, _, _, _ in FIGURES]}


class AdditionalFiguresTest(unittest.TestCase):
    def test_repairs_only_expected_references_idempotently(self):
        data = fixture()
        self.assertEqual(repair(data), 3)
        for q, (_, _, _, name, _, _) in zip(data['questions'], FIGURES):
            self.assertIn(ASSET + name, q['questionText'])
        self.assertEqual(repair(data), 0)

    def test_refuses_changed_or_duplicate_record(self):
        for field, value in [('testId', 'another-paper'), ('questionText', 'changed')]:
            data = fixture()
            data['questions'][0][field] = value
            with self.assertRaises(ValueError):
                repair(data)
        data = fixture()
        data['questions'].append(copy.deepcopy(data['questions'][0]))
        with self.assertRaises(ValueError):
            repair(data)


if __name__ == '__main__':
    unittest.main()
