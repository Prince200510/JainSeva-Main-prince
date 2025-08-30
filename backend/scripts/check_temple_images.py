import sqlite3, json, os
DB = os.path.join(os.path.dirname(__file__), '..', 'db.sqlite3')
DB = os.path.abspath(DB)
print('DB:', DB)
try:
    conn = sqlite3.connect(DB)
    cur = conn.cursor()
    tbl = 'temples_temple'
    cur.execute("SELECT name FROM sqlite_master WHERE type='table' AND name=?", (tbl,))
    if not cur.fetchone():
        print(f'{tbl} not found')
    else:
        cur.execute(f"PRAGMA table_info('{tbl}')")
        cols = [r[1] for r in cur.fetchall()]
        print('columns:', cols)
        sel = ['id','name']
        for candidate in ['priest_photo','photo','image_url','priest_name']:
            if candidate in cols and candidate not in sel:
                sel.append(candidate)
        q = f"SELECT {', '.join(sel)} FROM {tbl} LIMIT 20"
        try:
            cur.execute(q)
            rows = cur.fetchall()
            print('sample_rows:')
            for r in rows:
                print(json.dumps(dict(zip(sel, r)), ensure_ascii=False))
        except Exception as e:
            print('select error:', e)
    conn.close()
except Exception as e:
    print('error connecting db:', e)
