temples = {}
import sqlite3, json, os

db = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'db.sqlite3')
if not os.path.exists(db):
    print(json.dumps({'error':'db not found', 'path': db}))
    raise SystemExit(1)
conn = sqlite3.connect(db)
conn.row_factory = sqlite3.Row
cur = conn.cursor()

def table_columns(table):
    try:
        cur.execute(f"PRAGMA table_info('{table}')")
        return [r['name'] for r in cur.fetchall()]
    except Exception:
        return []

# Discover auth_users columns and select whatever exists
cols = table_columns('auth_users')
if not cols:
    print(json.dumps({'error':'auth_users table not found or empty schema'}))
    raise SystemExit(2)

select_cols = ','.join(cols)
try:
    cur.execute(f"SELECT {select_cols} FROM auth_users ORDER BY id")
    rows = [dict(r) for r in cur.fetchall()]
except Exception as e:
    print(json.dumps({'error':'failed to query auth_users', 'exception': str(e)}))
    raise SystemExit(3)

# load temple mapping if temples_temple exists
temples = {}
temple_cols = table_columns('temples_temple')
if temple_cols:
    try:
        want = ','.join([c for c in ['id','name','address','timing','image_url'] if c in temple_cols])
        cur.execute(f'SELECT {want} FROM temples_temple')
        for r in cur.fetchall():
            temples[r['id']] = dict(r)
    except Exception:
        temples = {}

# Normalize assigned_temple column name if present
assigned_field = None
for candidate in ('assigned_temple', 'assigned_temple_id'):
    if candidate in cols:
        assigned_field = candidate
        break

for r in rows:
    if assigned_field and r.get(assigned_field):
        # some schemas store id in 'assigned_temple' or 'assigned_temple_id'
        try:
            tid = int(r.get(assigned_field))
            r['assigned_temple'] = temples.get(tid)
        except Exception:
            r['assigned_temple'] = None

print(json.dumps({'users': rows, 'temples': temples}, indent=2, default=str))
conn.close()
