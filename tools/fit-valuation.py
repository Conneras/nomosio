"""Optional reproducibility check with Python, NumPy and scikit-learn 1.8.
Run alongside check-valuation.js. Never needed by the site or build.
Use --print to emit the JS constant to stdout for manual review.
"""
import json, os, subprocess, sys
from pathlib import Path
for key in ('OPENBLAS_NUM_THREADS', 'OMP_NUM_THREADS', 'MKL_NUM_THREADS'):
    os.environ[key] = '1'
import numpy as np
from sklearn.ensemble import HistGradientBoostingRegressor as HGB
root = Path(__file__).resolve().parents[1]
rows = json.loads(subprocess.check_output(['node', str(root/'tools/check-valuation.js'), '--calibration']))
district, area, built, floor, proxy, actual, date = np.array(rows).T
assert np.min(date) == 202501 and np.max(date) == 202512
x = np.column_stack((np.clip(np.log(area/75), -1, 1),
                     np.clip((built-1980)/20, -1.5, 2),
                     np.clip(floor, 0, 6)-2,
                     np.clip(proxy, 6.1, 8.5)-7.3))
y = np.log(actual)-proxy
model = HGB(loss='absolute_error', learning_rate=.08, max_iter=30, max_leaf_nodes=8,
            min_samples_leaf=65, early_stopping=False, random_state=17).fit(x,y)
def encode(tree):
    return [[round(n['value'],9)] if n['is_leaf'] else
            [int(n['feature_idx']), float(n['num_threshold']), int(n['left']), int(n['right'])]
            for n in tree.nodes]
# The fixed log allowance tempers one-year drift learned from 2025 sales.
fit = dict(bias=float(model._baseline_prediction.item())-.05,
           trees=[encode(t[0]) for t in model._predictors])
if '--print' in sys.argv:
    print(' const correction='+json.dumps(fit,allow_nan=False,separators=(',',':'))+';')
else:
    bundled = (root/'oikos/acre.js').read_text().split(' const correction=')[1].split(';')[0]
    assert json.loads(bundled)==fit
    print(len(rows), '2025 sales used to reproduce the frozen model. No 2026 prices used.')

# Reproduce the optional second comparison with independent official zone input.
sample=np.array(json.loads(subprocess.check_output(['node',str(root/'tools/check-valuation.js'),'--zone-fit'])))
assert sample.shape==(10459,18) and sample[:,0].max()==202512 and sample[:,0].min()==202501
v=sample[:,2:]
residual=np.clip(sample[:,1]-v[:,3],-.8,.8)
z=HGB(loss='absolute_error',max_iter=45,max_leaf_nodes=7,min_samples_leaf=65,
      early_stopping=False,random_state=17,learning_rate=.07).fit(v,residual)
# Historical drift allowance .05 and fixed conservative log margin .028.
zfit=dict(bias=float(z._baseline_prediction.item())-.078,trees=[encode(t[0]) for t in z._predictors])
if '--print' in sys.argv:
    print(' const zoneModel='+json.dumps(zfit,allow_nan=False,separators=(',',':'))+';')
else:
    bundled=(root/'oikos/acre.js').read_text().split(' const zoneModel=')[1].split(';')[0]
    assert json.loads(bundled)==zfit
    print(len(v),'zone records reproduced using only 2024–2025 history.')
