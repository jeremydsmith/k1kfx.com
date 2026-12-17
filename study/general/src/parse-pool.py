# Parses the NCVEC General pool .docx into data/pool.json (+ the figure image).
# Run from the study/general folder:  python src/parse-pool.py "<path to pool .docx>"
# Then rebuild the drills:            node src/build-drills.js
import html, json, re, sys, zipfile

z = zipfile.ZipFile(sys.argv[1])
xml = z.read('word/document.xml').decode('utf8')
paras = [html.unescape(re.sub(r'<[^>]+>', '', p)).strip()
         for p in re.findall(r'<w:p[ >].*?</w:p>', xml, flags=re.S)]
paras = [p.replace(' ', ' ') for p in paras if p.strip()]

start = next(i for i, p in enumerate(paras) if re.match(r'^G1A01 \(', p))
pool, groups, i = [], {}, start
for p in paras[:start]:  # group titles from the syllabus part
    m = re.match(r'^(G\d[A-Z])\s*[–-]\s*(.+)$', p)
    if m: groups[m.group(1)] = m.group(2)
while i < len(paras):
    m = re.match(r'^(G\d[A-Z]\d\d) \(([A-D])\)\s*(?:\[(.*?)\])?', paras[i])
    if not m: i += 1; continue
    qid, key, ref = m.group(1), m.group(2), m.group(3) or ''
    text = paras[i + 1]
    ans = {}
    for k in range(4):
        a = re.match(r'^([A-D])\.\s*(.*)$', paras[i + 2 + k])
        if not a or a.group(1) != 'ABCD'[k]: raise SystemExit(f'{qid}: bad answer line {paras[i + 2 + k]!r}')
        ans[a.group(1)] = a.group(2).strip()
    q = {'id': qid, 'subelement': qid[:2], 'group': qid[:3], 'question': text, 'answers': ans, 'correct': key, 'ref': ref}
    f = re.search(r'[Ff]igure (G\d-\d)', text)
    if f: q['figure'] = f.group(1) + '.png'
    pool.append(q)
    i += 6

ids = [q['id'] for q in pool]
assert len(ids) == len(set(ids)), 'duplicate ids'
assert len(groups) == 35, f'{len(groups)} group titles'
json.dump(pool, open('data/pool.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
json.dump(groups, open('src/groups.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
media = [n for n in z.namelist() if n.startswith('word/media/')]
if len(media) == 1:  # the pool has a single diagram: Figure G7-1
    open('img/figure-G7-1.png', 'wb').write(z.read(media[0]))
print(len(pool), 'questions,', len(groups), 'groups,', len(media), 'figure(s)')
