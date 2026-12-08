"""Cross-check TypeScript dashboard logic on the actual clean dataset (Node + tsc required)."""
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from sales_analysis import ROOT,prepare,kpi,select,peak_hours

class DashboardParity(unittest.TestCase):
    @unittest.skipUnless(shutil.which('node') and shutil.which('tsc'),'Node and TypeScript compiler required')
    def test_typescript_parity(self):
        _,_,valid,_=prepare(ROOT)
        # Match only analytics inputs; no customer notes or identifiers are transferred.
        transactions=[dict(timestamp=r.created_at,total=int(r.total),isVoided=False,items=[dict(quantity=int(r.portions_sold))]) for r in valid.itertuples()]
        transactions.append(dict(timestamp='2026-11-30 12:00:00',total=999999,isVoided=True,items=[dict(quantity=99)]))
        cases=[]
        for start,end in [('2026-06-01','2026-11-30'),('2026-11-24','2026-11-30'),('2026-11-01','2026-11-30'),('2026-12-04','2026-12-04'),('2026-07-13','2026-07-13'),('2026-08-17','2026-08-17')]:
            filtered=select(valid,start,end); expected=kpi(filtered)
            cases.append(dict(range=dict(start=start,end=end),expected=[expected[k] for k in ('total_omset','order_count','portions_sold','avg_order')],hourly=peak_hours(filtered).order_count.tolist()))
        with tempfile.TemporaryDirectory() as tmp:
            subprocess.run(['tsc',str(ROOT/'data-science/integration/dashboardMetrics.ts'),'--strict','--target','ES2020','--module','commonjs','--outDir',tmp],check=True)
            js=Path(tmp)/'test.cjs'
            js.write_text('''const assert=require('node:assert/strict'); const fs=require('node:fs'); const {dashboardMetrics,wibParts,timeframeRange}=require('./dashboardMetrics.js');
const {transactions,cases}=JSON.parse(fs.readFileSync(0,'utf8'));
for (const c of cases) {const r=dashboardMetrics(transactions,c.range);assert.deepEqual([r.totalOmset,r.orderCount,r.portionsSold,r.avgOrder],c.expected);assert.deepEqual(r.hourly.map(h=>h.orderCount),c.hourly);assert.equal(r.invalidRows,0);}
assert.deepEqual(wibParts('2026-11-30T17:30:00Z'),{date:'2026-12-01',hour:0});
assert.deepEqual(wibParts('2026-12-01 00:30:00'),{date:'2026-12-01',hour:0});
assert.deepEqual(timeframeRange('7d',new Date('2026-11-30T18:00:00Z')),{start:'2026-11-25',end:'2026-12-01'});
assert.deepEqual(dashboardMetrics([],cases[0].range).peakHours,[]);
assert.equal(dashboardMetrics([{timestamp:'bad',total:10,items:[{quantity:1}]}],cases[0].range).invalidRows,1);
''')
            subprocess.run(['node',str(js)],input=json.dumps(dict(transactions=transactions,cases=cases)),text=True,check=True)
