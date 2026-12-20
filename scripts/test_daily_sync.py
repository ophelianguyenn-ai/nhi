import unittest, sys
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parent))
import daily_sync as s


class DailySync(unittest.TestCase):
    def test_live_edits(self):
        sync = ({'demo':{'date':'2099-12-17','items':{'0':['a','w','','sách','책'],'1':['b','w','','bút','펜']}}},
                {'uv1':{'v':{'vi':'áo','ko':'옷','lesson':'demo'}}},
                {'a':{'v':{'ko':'책자 (1)'}}},{'b':{'v':True}})
        by_date, public, order = s.gather(sync)
        self.assertEqual(by_date['2099-12-17'],[('vi|sách','ko|책자'),('vi|áo','ko|옷')])
        self.assertEqual(order[:2],['vi|sách','ko|책자'])
        self.assertEqual(len(set(order)),len(order))

    def test_spoken(self):
        self.assertEqual(s.spoken('  ví  dụ (abc (def)) !'),'ví dụ!')
        self.assertNotEqual(s.token('ko|a'),s.token('vi|a'))
