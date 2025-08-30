import os
p = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'media', 'priest_photos'))
print('dir:', p)
for fn in os.listdir(p):
    fp = os.path.join(p, fn)
    try:
        print(fn, os.path.getsize(fp))
    except Exception as e:
        print(fn, 'err', e)
