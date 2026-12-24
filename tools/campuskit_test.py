"""campuskit.py · campus_out.py 의 시험과, 두 빌드 소스에서 소리 없이 지나가는 잘못(사전의 겹친 열쇠) 찾기.

    .venv/bin/python tools/campuskit_test.py        (저장소 파일을 읽기만 한다)
"""
import ast
import copy
import json
import math
import os
import tempfile
import unittest

import numpy as np
from shapely.geometry import Polygon, box

import campus_out
from campuskit import Frame, find_at, in_zone, outside, ring_of, unit

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


class FrameTest(unittest.TestCase):
    def test_there_and_back(self):
        f = Frame.turned((10.0, -5.0), math.radians(30))
        u, v = f.uv(*f.xy(3.0, 4.0))
        self.assertAlmostEqual(u, 3.0)
        self.assertAlmostEqual(v, 4.0)

    def test_grid(self):
        u, v = Frame((1.0, 2.0), (0.0, 1.0), (1.0, 0.0)).uv(np.array([1.0, 4.0]), np.array([2.0, 7.0]))
        self.assertEqual((u.tolist(), v.tolist()), ([0.0, 5.0], [0.0, 3.0]))

    def test_rect(self):
        self.assertAlmostEqual(Frame.turned((0, 0), 0.7).rect(-1, 2, 0, 4).area, 12.0)

    def test_bad_axes(self):
        with self.assertRaises(ValueError):
            Frame((0, 0), (2.0, 0.0), (0.0, 1.0))
        with self.assertRaises(ValueError):
            Frame((0, 0), (1.0, 0.0), (1.0, 0.0))


class ListTest(unittest.TestCase):
    items = [['pine', 0.5, 0.5, 1.0, 0.0], ['oak', 5.0, 5.0, 1.0, 0.0], ['pine', 5.05, 5.0, 1.0, 0.0]]

    def test_zone(self):
        self.assertTrue(in_zone(box(0, 0, 1, 1), self.items[0]))
        self.assertEqual(outside(box(0, 0, 1, 1), self.items), self.items[1:])

    def test_find_at(self):
        self.assertIs(find_at(self.items, 5.0, 5.0), self.items[1])
        self.assertIs(find_at(self.items, 5.0, 5.0, 'pine'), self.items[2])
        for args in ((9.0, 9.0), (5.0, 5.0, 'maple')):
            with self.assertRaises(LookupError):
                find_at(self.items, *args)

    def test_ring_and_unit(self):
        self.assertEqual(ring_of(Polygon([(0, 0), (1.006, 0), (1, 1)])), [[0.0, 0.0], [1.01, 0.0], [1.0, 1.0]])
        self.assertEqual(unit(np.array([3.0, 4.0])).tolist(), [0.6, 0.8])


class OutputsTest(unittest.TestCase):
    def test_nothing_before_publish(self):
        with tempfile.TemporaryDirectory() as root:
            o = campus_out.Outputs(root)
            o.json('data/a.json', {'a': 1})
            self.assertFalse(os.path.exists(os.path.join(root, 'data/a.json')))
            o.publish()
            with open(os.path.join(root, 'data/a.json')) as f:
                self.assertEqual(f.read(), '{"a":1}')

    def test_asked_for_but_not_written(self):
        with tempfile.TemporaryDirectory() as root:
            o = campus_out.Outputs(root)
            o.json('a.json', 1)
            o.path('b.bin')
            with self.assertRaises(RuntimeError):
                o.publish()
            self.assertFalse(os.path.exists(os.path.join(root, 'a.json')))

    def test_nan(self):
        with tempfile.TemporaryDirectory() as root, self.assertRaises(ValueError):
            campus_out.Outputs(root).json('a.json', [float('nan')])


class CheckTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with open(os.path.join(ROOT, 'data/campus.json'), encoding='utf-8') as f:
            cls.campus = json.load(f)
        # (the mistakes are made in a short copy: a few of each list)
        cls.short = {k: v[:5] if isinstance(v, list) else v for k, v in cls.campus.items()}

    def check(self, change=lambda c: None, only=frozenset({'datum'})):
        c = copy.deepcopy(self.short)
        change(c)
        return campus_out.check(c, ROOT, set(only), {'paint'})

    def test_the_campus_as_it_is(self):
        self.assertEqual(campus_out.check(self.campus, ROOT, {'datum'}, {'paint'}), [])

    def test_each_mistake_is_told(self):
        def same_id(c): c['buildings'][1]['id'] = c['buildings'][0]['id']
        def style(c): c['buildings'][0]['style'] = 'lm:libary'
        def species(c): c['trees'][0][0] = 'gingko'
        def nan(c): c['shrubs'][0][1] = float('nan')
        def short(c): c['cars'][0].pop()
        def first_place(c): c['trees'][0].append([1.0, 2.0])
        for change, word in ((same_id, 'twice'), (style, 'libary'), (species, 'gingko'), (nan, 'finite'), (short, 'cars[0]'),
                             (first_place, 'rxy')):
            bad = self.check(change)
            self.assertEqual(len(bad), 1, (change.__name__, bad))
            self.assertIn(word, bad[0])
        self.assertIn('datumm', self.check(only={'datumm'})[0])


class SourceTest(unittest.TestCase):
    def test_no_key_twice(self):
        """{id: …} 표에 같은 열쇠를 두 번 적으면 파이썬은 뒤의 것만 남긴다"""
        for name in ('tools/build_campus.py', 'blender/build.py'):
            with open(os.path.join(ROOT, name), encoding='utf-8') as f:
                tree = ast.parse(f.read())
            for node in ast.walk(tree):
                if isinstance(node, ast.Dict):
                    keys = [k.value for k in node.keys if isinstance(k, ast.Constant)]
                    self.assertEqual(sorted({str(k) for k in keys if keys.count(k) > 1}), [], '%s:%d' % (name, node.lineno))


if __name__ == '__main__':
    unittest.main()
