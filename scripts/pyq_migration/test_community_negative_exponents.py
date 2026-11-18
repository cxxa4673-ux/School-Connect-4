import importlib.util
import unittest
from pathlib import Path

path = Path(__file__).with_name('repair_community_negative_exponents.py')
spec = importlib.util.spec_from_file_location('negative_exponents', path)
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)

class NegativeExponentsTest(unittest.TestCase):
    def test_restore_repeated_positions_and_keep_subtraction(self):
        source = mod.audit.builder.text(mod.marked('<p>10<sup>$$-$$3</sup> m and 10<sup>$$-$$3</sup> s; then 5 $$-$$3</p>'))
        dest = '10$$-$$3 m and 10$$-$$3 s; then 5 $$-$$3'
        after, count = mod.repair(dest, source)
        self.assertEqual(count, 2)
        self.assertEqual(after, '10$^{-3}$ m and 10$^{-3}$ s; then 5 $$-$$3')
        self.assertEqual(mod.repair(after, source), (after, 0))

    def test_charge(self):
        source = mod.audit.builder.text(mod.marked('[CrF6]<sup>3$$-$$</sup>', True))
        dest = '[CrF6]3$$-$$'
        self.assertEqual(mod.repair(dest, source, True), ('[CrF6]$^{3-}$', 1))
        self.assertEqual(mod.repair('[CrF6]$^{3-}$', source, True), ('[CrF6]$^{3-}$', 0))

    def test_negative_ion_sign_and_subtraction_are_distinct(self):
        source = mod.audit.builder.text(mod.marked('Cl<sup>$$-$$</sup> and x $$-$$ y', signs=True))
        dest = 'Cl$$-$$ and x $$-$$ y'
        after, count = mod.repair(dest, source, signs=True)
        self.assertEqual((after, count), ('Cl$^{-}$ and x $$-$$ y', 1))
        self.assertEqual(mod.repair(after, source, signs=True), (after, 0))

    def test_different_field_does_not_change(self):
        source = mod.audit.builder.text(mod.marked('10<sup>$$-$$3</sup> m'))
        self.assertEqual(mod.repair('11$$-$$3 m', source), ('11$$-$$3 m', 0))

    def test_image_path_does_not_change_mapping(self):
        source = mod.audit.builder.text(mod.marked('<img src="https://example.com/a.png"> 10<sup>$$-$$2</sup>'))
        dest = '![fig](/question-assets/bank/a.png) 10$$-$$2'
        self.assertEqual(mod.repair(dest, source), ('![fig](/question-assets/bank/a.png) 10$^{-2}$', 1))

if __name__ == '__main__': unittest.main()
