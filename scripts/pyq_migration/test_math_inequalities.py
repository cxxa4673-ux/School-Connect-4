import importlib.util
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from pyq_html import escape_math_less_than

class InequalityConversionTests(unittest.TestCase):
    def test_math_comparisons_are_not_interpreted_as_html(self):
        for name in ('kcet', 'ap-eapcet', 'tg-eapcet', 'comedk', 'viteee'):
            spec = importlib.util.spec_from_file_location('builder', ROOT / f'scripts/build-{name}-community-bank.py')
            module = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(module)
            self.assertEqual(module.text('<p>$B<A<C$</p>'), '$B<A<C$', name)
            self.assertEqual(module.text('<p>Value $0<x<1$</p>'), 'Value $0<x<1$', name)
            self.assertEqual(module.text('<p>$$<br>x<y<br>$$</p>'), '$$\nx<y\n$$', name)

    def test_keeps_real_tags_and_existing_entities(self):
        self.assertEqual(escape_math_less_than('$x&lt;y$'), '$x&lt;y$')
        self.assertEqual(escape_math_less_than('$$<br>x<y<br>$$'), '$$<br>x&lt;y<br>$$')
        self.assertEqual(escape_math_less_than('plain <p>text</p>'), 'plain <p>text</p>')

if __name__ == '__main__': unittest.main()
