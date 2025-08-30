import sqlite3, json, os
DB = os.path.join(os.path.dirname(__file__), '..', 'db.sqlite3')
DB = os.path.abspath(DB)
print('DB:', DB)
try:
    conn = sqlite3.connect(DB)
    cur = conn.cursor()
    cur.execute("SELECT name FROM sqlite_master WHERE type='table'")
    tables = [r[0] for r in cur.fetchall()]
    print('tables:', ','.join(tables))
    if 'auth_users' not in tables:
        print('auth_users table not found')
    else:
        cur.execute("PRAGMA table_info('auth_users')")
        cols = [r[1] for r in cur.fetchall()]
        print('columns:', cols)
        sel_cols = ['id','name','phone']
        for candidate in ['photo','image_url','photo_url','priest_photo']:
            if candidate in cols and candidate not in sel_cols:
                sel_cols.append(candidate)
        q = 'SELECT %s FROM auth_users LIMIT 10' % (', '.join(sel_cols))
        try:
            cur.execute(q)
            rows = cur.fetchall()
            print('sample_rows:')
            for r in rows:
                print(json.dumps(dict(zip(sel_cols, r)), ensure_ascii=False))
        except Exception as e:
            print('select error:', e)
    conn.close()
except Exception as e:
    print('error connecting db:', e)
