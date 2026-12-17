#!/usr/bin/env python3
"""Independent PR #171 oracle. Decimal from JS source tokens; no float/JS evaluation.
Usage: python area_decimal.py --source js/encyclopedia-profiles.js --actual actual_areas.csv --out area_validation.csv --count <total registered> [--new id1,id2,...]
actual CSV columns: country_id,area_display,ratio_display (real browser text, one row per ID).
--count is the total number of registered countries (world encyclopedia batch N+16 countries after batch N for N>=1... in practice: 161 after batch16, 171 after batch17, etc).
--new is a comma-separated list of this batch's new country IDs, used only for the console "new 10 max_error_pct" summary line; the per-row CSV output and all PASS/FAIL verdicts are unaffected whether or not --new is given.
History: fixed in the batch17 final review to stop hardcoding each batch's own "new 10" IDs as a top-level constant (previously caused the "new" summary line to mislabel a stale batch's country once reused unmodified in a later batch). The underlying Decimal/token-extraction/rounding logic has never changed across batches 13-17.
"""
import argparse,csv,re,json
from pathlib import Path
from decimal import Decimal as D, localcontext, ROUND_HALF_UP, getcontext
getcontext().prec=60
J=D('377973.68'); WIDTHS=(320,390,820,1280)
NUM=r'(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?'
# Lexical tokenizer preserves spelling and ignores comments and quoted strings.
TOKEN=re.compile(r'\s+|//[^\n]*|/\*[\s\S]*?\*/|"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'|`(?:\\.|[^`\\])*`|'+NUM+r'|[A-Za-z_$][\w$]*|[^\s]',re.S)
def tokens(src):
 return [m.group() for m in TOKEN.finditer(src) if not (m.group().isspace() or m.group().startswith(('//','/*')))]
def key(t): return t[1:-1] if t.startswith(('"',"'")) else t
def close(t,i):
 pairs={'{':'}','[':']','(':')'}; stack=[]
 for j in range(i,len(t)):
  if t[j] in pairs:stack.append(pairs[t[j]])
  elif t[j] in pairs.values():
   if not stack or stack.pop()!=t[j]:raise ValueError('unbalanced JS delimiters')
   if not stack:return j
 raise ValueError('unclosed object')
def fields(t,i):
 if t[i]!='{':raise ValueError('object literal required')
 end=close(t,i); j=i+1; out={}
 while j<end:
  if t[j]==',':j+=1;continue
  k=key(t[j]); j+=1
  if j>=end or t[j]!=':':raise ValueError('unsupported nonliteral property '+k)
  j+=1; start=j
  while j<end and t[j]!=',':
   j=close(t,j)+1 if t[j] in ('{','[','(') else j+1
  if k in out:raise ValueError('duplicate key '+k)
  out[k]=(start,j)
 return out
def extract(src):
 t=tokens(src); candidates=[i+2 for i in range(len(t)-2) if t[i]=='ENCYCLOPEDIA_PROFILES' and t[i+1]=='=' and t[i+2]=='{']
 if len(candidates)!=1:raise ValueError('expected one literal ENCYCLOPEDIA_PROFILES object; adapt lexical path to live syntax, never eval')
 result={}
 for cid,(start,end) in fields(t,candidates[0]).items():
  if not re.fullmatch(r'[a-z]{2,3}',cid):raise ValueError('unexpected ID '+cid)
  a=fields(t,start)['basicInfo'][0]; b=fields(t,a)['area'][0]; l,r=fields(t,b)['km2']; raw=''.join(t[l:r])
  if r-l!=1 or not re.fullmatch(NUM,raw) or D(raw)<=0:raise ValueError(cid+': expected positive decimal literal')
  result[cid]=raw
 return result
def quant(x,n):return x.quantize(D(1).scaleb(-n),rounding=ROUND_HALF_UP)
def sig(x,n):return quant(x,n-1-x.adjusted())
def fmt(x):
 a=format(x,',f');return a.rstrip('0').rstrip('.') if '.' in a else a
def area(x):
 if x>=D('10000'):return '約'+fmt(quant(x/D('10000'),2 if x<D('100000') else 1))+'万km²'
 return '約'+fmt(quant(x,1) if x>=1 else sig(x,2))+'km²'
def err(actual,exact):return abs(actual-exact)/exact*100
def ratio(x):
 exact=x/J
 if exact>D('0.5'):
  shown=sig(exact,3);return '約'+fmt(shown)+'倍', exact, shown
 for n in (1,2,3):
  den=sig(J/x,n);shown=1/den
  if err(shown,exact)<=2:return '約1/'+fmt(den),exact,shown
 raise ValueError('fraction tolerance not met')
def norm(s):return re.sub(r'\s+','',s).replace('㎢','km²').replace('km2','km²')
def selftest():
 assert area(D('309500'))=='約31万km²';assert area(D('27750'))=='約2.78万km²';assert area(D('0.44'))=='約0.44km²'
 assert area(D('9999.9'))=='約9,999.9km²';assert area(D('10000'))=='約1万km²';assert area(D('99999'))=='約10万km²';assert area(D('100000'))=='約10万km²'
 assert ratio(D('188986.84'))[0]=='約1/2';assert ratio(D('188986.85'))[0]=='約0.5倍';assert ratio(J)[1:]==(D(1),D(1))
 assert extract('const ENCYCLOPEDIA_PROFILES={jp:{basicInfo:{area:{km2:377973.68}}, intro:"fake km2: 123"},va:{basicInfo:{area:{km2:0.4400}}}};')=={'jp':'377973.68','va':'0.4400'}
 print('selftest PASS')
def readcsv(p):
 with open(p,encoding='utf-8-sig',newline='') as f:
  reader=csv.DictReader(f); assert reader.fieldnames and len(reader.fieldnames)==len(set(reader.fieldnames));rows=list(reader)
  assert all(None not in r and None not in r.values() for r in rows);return rows
def main():
 a=argparse.ArgumentParser();a.add_argument('--selftest',action='store_true');a.add_argument('--source');a.add_argument('--actual');a.add_argument('--out');a.add_argument('--count',type=int,default=161);a.add_argument('--new',default='',help='comma-separated country IDs for the "new" summary line (no default; previously hardcoded per-batch)');args=a.parse_args()
 if args.selftest:selftest();return
 if not all((args.source,args.actual,args.out)):a.error('--source --actual --out required')
 NEW=set(x for x in args.new.split(',') if x)
 raw=extract(Path(args.source).read_text(encoding='utf-8')); rows=readcsv(args.actual); observed={r['country_id']:r for r in rows}
 assert len(raw)==len(rows)==len(observed)==args.count and raw.keys()==observed.keys() and (not NEW or NEW<=raw.keys()) and raw['jp'] and D(raw['jp'])==J
 output=[]
 for cid,token in raw.items():
  x=D(token); expected_area=area(x);expected_ratio,exact,shown=ratio(x);r=observed[cid]; e=err(shown,exact); ok=norm(r['area_display'])==expected_area and norm(r['ratio_display'])==expected_ratio and e<=2
  output.append(dict(country_id=cid,raw_km2=token,exact_ratio=str(exact),expected_area=expected_area,actual_area=r['area_display'],expected_ratio=expected_ratio,actual_ratio=r['ratio_display'],displayed_ratio=str(shown),relative_error_pct=str(e),result='PASS' if ok else 'FAIL'))
 with open(args.out,'w',encoding='utf-8',newline='') as f:
  w=csv.DictWriter(f,fieldnames=output[0].keys());w.writeheader();w.writerows(output)
 groups=[('all',output)]+([('new',[r for r in output if r['country_id'] in NEW])] if NEW else [])
 for label,group in groups:
  m=max(group,key=lambda r:D(r['relative_error_pct']));print(label,len(group),'max_error_pct',m['relative_error_pct'],m['country_id'])
 jp=next(r for r in output if r['country_id']=='jp');assert D(jp['exact_ratio'])==1 and D(jp['relative_error_pct'])==0
 assert all(r['result']=='PASS' for r in output),'area mismatch; inspect CSV'
if __name__=='__main__':main()
