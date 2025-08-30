import urllib.request, json, sys
API = 'http://127.0.0.1:8000/api/auth/priest/?phone=9653158177'
print('Fetching', API)
try:
    with urllib.request.urlopen(API) as r:
        text = r.read().decode('utf-8')
        print('API status:', r.status)
        try:
            obj = json.loads(text)
            print('API JSON keys:', list(obj.keys()))
            photo = obj.get('photo')
            at = obj.get('assigned_temple') or {}
            at_priest = at.get('priest_photo')
            print('photo:', photo)
            print('assigned_temple.priest_photo:', at_priest)
            for candidate in (photo, at_priest):
                if not candidate:
                    continue
                try:
                    print('\nFetching image URL:', candidate)
                    with urllib.request.urlopen(candidate) as ir:
                        print('Image status:', ir.status)
                        print('Content-Type:', ir.getheader('Content-Type'))
                        data = ir.read(64)
                        print('First bytes:', data[:16])
                except Exception as e:
                    print('Image fetch error:', e)
        except Exception as e:
            print('JSON parse error:', e)
except Exception as e:
    print('API fetch error:', e)
    sys.exit(1)
