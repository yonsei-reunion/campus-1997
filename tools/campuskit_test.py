"""campuskit.py · campus_out.py 의 시험과, 두 빌드 소스에서 소리 없이 지나가는 잘못(사전의 겹친 열쇠, 덮어쓴 이름) 찾기.

    .venv/bin/python tools/campuskit_test.py        (저장소 파일을 읽기만 한다)
"""
import ast
import copy
import json
import math
import os
import re
import tempfile
import unittest
from collections import Counter

import numpy as np
from shapely.geometry import Polygon, box

import campus_out
import datum
from campuskit import Frame, Grid, bilinear, find_at, in_zone, outside, ring_of, smoothstep, unit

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


class GroundTest(unittest.TestCase):
    H = np.array([[0.0, 1.0, 2.0], [10.0, 11.0, 12.0], [20.0, 21.0, 22.0]])        # (x 마다 1, y 마다 10)

    def test_smoothstep(self):
        self.assertEqual([float(smoothstep(t)) for t in (-1, 0, 0.5, 1, 7)], [0.0, 0.0, 0.5, 1.0, 1.0])
        self.assertEqual(smoothstep(np.array([-1.0, 0.25, 2.0])).tolist(), [0.0, 0.15625, 1.0])
        # 파이썬 수는 파이썬 수로: np.float64 가 되면 round() 가 달라져 campus.json 의 끝자리가 바뀐다
        self.assertEqual([type(smoothstep(t)) for t in (-1, 0.3, 7)], [float] * 3)

    def test_reads_between_and_past_the_ends(self):
        g = Grid(self.H, 100.0, 50.0, 5.0, holds='sea')
        self.assertAlmostEqual(g.sea(102.5, 55.0), 10.5)
        self.assertEqual((g.sea(0.0, 0.0), g.sea(900.0, 900.0)), (0.0, 22.0))
        self.assertIsInstance(g.sea(102.5, 55.0), float)
        np.testing.assert_allclose(g.sea(np.array([[100.0, 110.0]]), 60.0), [[20.0, 22.0]])

    def test_sea_and_work_are_the_tilt_apart(self):
        x, y = np.array([101.0, 109.0]), np.array([51.0, 58.0])
        sea, work = (Grid(self.H, 100.0, 50.0, 5.0, holds=h) for h in ('sea', 'work'))
        np.testing.assert_array_equal(sea.sea(x, y), work.work(x, y))
        np.testing.assert_allclose(sea.work(x, y) - sea.sea(x, y), datum.tilt(x, y))
        np.testing.assert_allclose(work.sea(x, y) - work.work(x, y), -datum.tilt(x, y))
        with self.assertRaises(ValueError):
            Grid(self.H, 0, 0, 5, holds='asl')

    def test_bilinear_is_the_same_reading(self):
        x, y = np.array([101.3, 107.7]), np.array([52.1, 58.4])
        np.testing.assert_allclose(bilinear(self.H, 100.0, 50.0, 5.0)(x, y), Grid(self.H, 100.0, 50.0, 5.0, holds='sea').sea(x, y))

    def test_no_copy_of_them(self):
        """장소 모듈이 같은 셈을 다시 적지 않는가 (north97 의 두 표를 잇는 것처럼 다른 것은 다른 이름으로)"""
        bad = []
        for name in sorted(os.listdir(os.path.dirname(os.path.abspath(__file__)))):
            if name.endswith('.py') and name not in ('campuskit.py', 'scooter_route.py'):       # (scooter_route.smooth: 점들을 고르는 다른 것)
                with open(os.path.join(ROOT, 'tools', name), encoding='utf-8') as f:
                    bad += ['%s:%d' % (name, i) for i, l in enumerate(f, 1) if re.match(r'def (grid_z|_?smooth|smoothstep|_sm|_s|_bilinear)\(', l)]
        self.assertEqual(bad, [])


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


    def test_names_of_the_landmarks(self):
        """blender/ 의 다른 파일이 읽는 landmarks.<이름>(LM.<이름>)과 build.py SITE_WORKS 의 이름이 landmarks/__init__.py 에 있는지.
        ruff 는 모듈의 속성을 보지 않으므로, 빠뜨린 이름은 몇 분 뒤 그 건물을 지을 때에야 걸린다"""
        blender = os.path.join(ROOT, 'blender')

        def tree(*path):
            with open(os.path.join(blender, *path), encoding='utf-8') as f:
                return ast.parse(f.read())

        has = {'BUILDERS'} | {a.asname or a.name for n in tree('landmarks', '__init__.py').body if isinstance(n, ast.ImportFrom)
                              for a in n.names}
        reads = {('build.py', k) for k in campus_out.literal_names(os.path.join(blender, 'build.py'), 'SITE_WORKS')}
        for name in sorted(os.listdir(blender)):
            if name.endswith('.py'):
                for n in ast.walk(tree(name)):
                    if isinstance(n, ast.Attribute) and isinstance(n.value, ast.Name) and n.value.id in ('landmarks', 'LM'):
                        reads.add((name, n.attr))
                    elif isinstance(n, ast.ImportFrom) and n.module == 'landmarks':
                        reads |= {(name, a.name) for a in n.names}
        self.assertGreater(len(reads), 40)
        self.assertEqual(sorted(r for r in reads if r[1] not in has), [])

    REBOUND = 332        # (2027-01-02) 줄였으면 이 수도 낮춘다. 올리지 않는다

    def test_no_more_names_bound_again(self):
        """build_campus.py 의 최상위에서 둘 넘는 문장이 대입하는 이름: 앞에서 쓴 이름을 뒤에서 덮어도 아무 데서도 걸리지 않으므로
        더 늘리지 않는다. 늘었으면 새로 쓴 부분을 함수로 감싸 임시 이름을 그 안에 둔다(.claude/rules/build.md)"""
        inner = (ast.ListComp, ast.SetComp, ast.DictComp, ast.GeneratorExp, ast.Lambda)

        def bound(node, names):
            if isinstance(node, (ast.FunctionDef, ast.ClassDef)):
                names.add(node.name)
            elif not isinstance(node, inner):
                if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Store):
                    names.add(node.id)
                for child in ast.iter_child_nodes(node):
                    bound(child, names)
            return names

        with open(os.path.join(ROOT, 'tools/build_campus.py'), encoding='utf-8') as f:
            count = Counter(name for node in ast.parse(f.read()).body for name in bound(node, set()))
        again = sorted(name for name, k in count.items() if k > 1)
        self.assertLessEqual(len(again), self.REBOUND, '다시 대입되는 이름이 늘었다: %s' % ' '.join(again))


if __name__ == '__main__':
    unittest.main()
