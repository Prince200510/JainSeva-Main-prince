import os
p = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'media', 'priest_photos', 'pandit_placeholder_lRdjwgj.jpg'))
print('path:', p)
try:
    sz = os.path.getsize(p)
    print('size:', sz)
    with open(p, 'rb') as f:
        data = f.read(256)
    print('first bytes:', data[:32])
    print('hex:', data[:64].hex())
except Exception as e:
    print('error:', e)
