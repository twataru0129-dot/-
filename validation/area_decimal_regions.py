#!/usr/bin/env python3
"""World Encyclopedia Special Edition Batch 1 (その他の地域) area oracle.

validation/area_decimal.py (PR #171) hardcodes an ID regex of [a-z]{2,3},
so it crashes on long region IDs such as "hawaii", "guam", "curacao" when
pointed at the production ENCYCLOPEDIA_PROFILES object after this batch
adds them. Rather than touch that file (kept byte-identical; its SHA256
is cross-checked separately), this is a new, parallel script that reuses
the exact same math/rounding/tokenizer approach (copied, not imported --
the original has no module interface) with one deliberate difference: the
ID allowlist is derived from the real master lists (js/countries.js +
js/map-regions.js), not from a short-ID regex, so it accepts every
registered ID length while still rejecting anything not actually in the
master lists (no truncation, no invented IDs).

Usage:
  python3 area_decimal_regions.py --selftest
  python3 area_decimal_regions.py --source js/encyclopedia-profiles.js \
      --allowlist ids.json --actual actual_areas_207.csv \
      --out area_validation_207.csv --count 207
"""
import argparse, csv, json, re
from pathlib import Path
from decimal import Decimal as D, ROUND_HALF_UP, getcontext

getcontext().prec = 60
J = D('377973.68')
NUM = r'(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?'
TOKEN = re.compile(
    r'\s+|//[^\n]*|/\*[\s\S]*?\*/|"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'|`(?:\\.|[^`\\])*`|'
    + NUM + r'|[A-Za-z_$][\w$]*|[^\s]', re.S)


def tokens(src):
    return [m.group() for m in TOKEN.finditer(src) if not (m.group().isspace() or m.group().startswith(('//', '/*')))]


def key(t):
    return t[1:-1] if t.startswith(('"', "'")) else t


def close(t, i):
    pairs = {'{': '}', '[': ']', '(': ')'}
    stack = []
    for j in range(i, len(t)):
        if t[j] in pairs:
            stack.append(pairs[t[j]])
        elif t[j] in pairs.values():
            if not stack or stack.pop() != t[j]:
                raise ValueError('unbalanced JS delimiters')
            if not stack:
                return j
    raise ValueError('unclosed object')


def fields(t, i):
    if t[i] != '{':
        raise ValueError('object literal required')
    end = close(t, i)
    j = i + 1
    out = {}
    while j < end:
        if t[j] == ',':
            j += 1
            continue
        k = key(t[j])
        j += 1
        if j >= end or t[j] != ':':
            raise ValueError('unsupported nonliteral property ' + k)
        j += 1
        start = j
        while j < end and t[j] != ',':
            j = close(t, j) + 1 if t[j] in ('{', '[', '(') else j + 1
        if k in out:
            raise ValueError('duplicate key ' + k)
        out[k] = (start, j)
    return out


def extract(src, allowed_ids):
    """Extract {id: raw_km2_token} for every id in allowed_ids that has a
    basicInfo.area.km2 literal in the ENCYCLOPEDIA_PROFILES object. IDs in
    allowed_ids with no entry, or no basicInfo/area/km2 at all, are simply
    absent from the result (this is the expected, safe state for batch 2
    regions -- e.g. research/geography-type regions not yet registered --
    and for any region the production file has not yet given an area to;
    it is never treated as an error here)."""
    t = tokens(src)
    candidates = [i + 2 for i in range(len(t) - 2) if t[i] == 'ENCYCLOPEDIA_PROFILES' and t[i + 1] == '=' and t[i + 2] == '{']
    if len(candidates) != 1:
        raise ValueError('expected one literal ENCYCLOPEDIA_PROFILES object; adapt lexical path to live syntax, never eval')
    top = fields(t, candidates[0])
    seen = {}
    for cid, (start, end) in top.items():
        if cid not in allowed_ids:
            raise ValueError('unexpected ID ' + cid + ' (not in the real master-list allowlist)')
        if cid in seen:
            raise ValueError('duplicate id ' + cid)
        seen[cid] = True
        entry = fields(t, start)
        if 'basicInfo' not in entry:
            continue
        bi = fields(t, entry['basicInfo'][0])
        if 'area' not in bi:
            continue
        area_obj = fields(t, bi['area'][0])
        if 'km2' not in area_obj:
            continue
        l, r = area_obj['km2']
        raw = ''.join(t[l:r])
        if r - l != 1 or not re.fullmatch(NUM, raw) or D(raw) <= 0:
            raise ValueError(cid + ': expected positive decimal literal')
        yield cid, raw


def quant(x, n):
    return x.quantize(D(1).scaleb(-n), rounding=ROUND_HALF_UP)


def sig(x, n):
    return quant(x, n - 1 - x.adjusted())


def fmt(x):
    a = format(x, ',f')
    return a.rstrip('0').rstrip('.') if '.' in a else a


def area(x):
    if x >= D('10000'):
        return '約' + fmt(quant(x / D('10000'), 2 if x < D('100000') else 1)) + '万km²'
    return '約' + fmt(quant(x, 1) if x >= 1 else sig(x, 2)) + 'km²'


def err(actual, exact):
    return abs(actual - exact) / exact * 100


def ratio(x):
    exact = x / J
    if exact > D('0.5'):
        shown = sig(exact, 3)
        return '約' + fmt(shown) + '倍', exact, shown
    for n in (1, 2, 3):
        den = sig(J / x, n)
        shown = 1 / den
        if err(shown, exact) <= 2:
            return '約1/' + fmt(den), exact, shown
    raise ValueError('fraction tolerance not met')


def norm(s):
    return re.sub(r'\s+', '', s).replace('㎢', 'km²').replace('km2', 'km²')


def load_allowlist(path):
    with open(path, encoding='utf-8') as f:
        ids = json.load(f)
    if not isinstance(ids, list) or len(ids) != len(set(ids)) or not all(isinstance(i, str) and i for i in ids):
        raise ValueError('allowlist must be a JSON array of unique non-empty strings')
    return set(ids)


def selftest():
    assert area(D('309500')) == '約31万km²'
    assert area(D('27750')) == '約2.78万km²'
    assert area(D('0.44')) == '約0.44km²'
    assert area(D('16634.15')) == '約1.66万km²'  # ハワイ: 長いID(6文字)でも計算式は国と同一
    assert ratio(D('188986.84'))[0] == '約1/2'
    assert ratio(J)[1:] == (D(1), D(1))
    # 長いID(hawaii/guam/curacao)を元の[a-z]{2,3}限定の正規表現では
    # 拒否してしまうが、本スクリプトは実在するマスターリスト由来の
    # allowlistで正しく受理することを確認する
    src1 = 'const ENCYCLOPEDIA_PROFILES={jp:{basicInfo:{area:{km2:377973.68}}},hawaii:{basicInfo:{area:{km2:16634.15}}},guam:{basicInfo:{area:{km2:549.08}}},curacao:{basicInfo:{area:{km2:444}}}};'
    allow1 = {'jp', 'hawaii', 'guam', 'curacao'}
    got1 = dict(extract(src1, allow1))
    assert got1 == {'jp': '377973.68', 'hawaii': '16634.15', 'guam': '549.08', 'curacao': '444'}
    # allowlist外のID: 実在しないIDを捏造・切り詰めず、明示的にエラーにする
    try:
        dict(extract(src1, {'jp'}))
        raise AssertionError('expected ValueError for ID outside allowlist')
    except ValueError as e:
        assert 'not in the real master-list allowlist' in str(e)
    # 重複ID: ソーステキスト走査でも検出できることを確認(実際にはfields()が
    # 辞書なので後勝ちになるが、extract()側のseen集合で重複を検出する)。
    # ただしJSオブジェクトリテラル自体が同一キーを2回持つ構文は
    # fields()のdict構築時点で上書きされ1件になるため、ここでは
    # fields()を直接呼んで重複検出ロジック単体を確認する
    # (実運用ではtools/validate-encyclopedia-profiles.jsのソーステキスト
    # 走査が別途、真の重複を検出する)
    t_dup = tokens('{a:1,a:2}')
    try:
        fields(t_dup, 0)
        raise AssertionError('expected ValueError for duplicate key in a single object literal')
    except ValueError as e:
        assert 'duplicate key' in str(e)
    # 不正な値(0以下・非数値): 安全にエラーにする
    src2 = 'const ENCYCLOPEDIA_PROFILES={bad:{basicInfo:{area:{km2:-5}}}};'
    try:
        dict(extract(src2, {'bad'}))
        raise AssertionError('expected ValueError for non-positive km2')
    except ValueError as e:
        assert 'expected positive decimal literal' in str(e)
    # 第2弾のarea未登録地域(research/geographyタイプ、例: tf/antarctica):
    # allowlistには含まれるがENCYCLOPEDIA_PROFILES自体に未登録、または
    # 登録されていてもbasicInfo/areaが無い場合、エラーにせず単に
    # 結果から除外する(0件断定や値の捏造をしない)
    src3 = 'const ENCYCLOPEDIA_PROFILES={jp:{basicInfo:{area:{km2:377973.68}}},hk:{catchphrase:"x"}};'
    got3 = dict(extract(src3, {'jp', 'hk', 'tf', 'antarctica'}))
    assert got3 == {'jp': '377973.68'}
    print('selftest PASS')


def readcsv(p):
    with open(p, encoding='utf-8-sig', newline='') as f:
        reader = csv.DictReader(f)
        assert reader.fieldnames and len(reader.fieldnames) == len(set(reader.fieldnames))
        rows = list(reader)
    assert all(None not in r and None not in r.values() for r in rows)
    return rows


def main():
    a = argparse.ArgumentParser()
    a.add_argument('--selftest', action='store_true')
    a.add_argument('--source')
    a.add_argument('--allowlist')
    a.add_argument('--actual')
    a.add_argument('--out')
    a.add_argument('--count', type=int)
    a.add_argument('--new', default='', help='comma-separated IDs for the "new" summary line')
    args = a.parse_args()
    if args.selftest:
        selftest()
        return
    if not all((args.source, args.allowlist, args.actual, args.out, args.count)):
        a.error('--source --allowlist --actual --out --count required')
    NEW = set(x for x in args.new.split(',') if x)
    allowed = load_allowlist(args.allowlist)
    raw = dict(extract(Path(args.source).read_text(encoding='utf-8'), allowed))
    rows = readcsv(args.actual)
    observed = {r['id']: r for r in rows}
    assert len(raw) == len(rows) == len(observed) == args.count, (
        f'expected {args.count} entries with a registered area, got raw={len(raw)} actual_rows={len(rows)}'
    )
    assert raw.keys() == observed.keys()
    assert (not NEW) or NEW <= raw.keys()
    assert raw.get('jp') and D(raw['jp']) == J
    output = []
    for cid, token in raw.items():
        x = D(token)
        expected_area = area(x)
        expected_ratio, exact, shown = ratio(x)
        r = observed[cid]
        e = err(shown, exact)
        ok = norm(r['area_display']) == expected_area and norm(r['ratio_display']) == expected_ratio and e <= 2
        output.append(dict(
            id=cid, raw_km2=token, exact_ratio=str(exact), expected_area=expected_area,
            actual_area=r['area_display'], expected_ratio=expected_ratio, actual_ratio=r['ratio_display'],
            displayed_ratio=str(shown), relative_error_pct=str(e), result='PASS' if ok else 'FAIL',
        ))
    with open(args.out, 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=output[0].keys())
        w.writeheader()
        w.writerows(output)
    groups = [('all', output)] + ([('new', [r for r in output if r['id'] in NEW])] if NEW else [])
    for label, group in groups:
        m = max(group, key=lambda r: D(r['relative_error_pct']))
        print(label, len(group), 'max_error_pct', m['relative_error_pct'], m['id'])
    jp = next(r for r in output if r['id'] == 'jp')
    assert D(jp['exact_ratio']) == 1 and D(jp['relative_error_pct']) == 0
    assert all(r['result'] == 'PASS' for r in output), 'area mismatch; inspect CSV'


if __name__ == '__main__':
    main()
