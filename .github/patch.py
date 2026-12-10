import os

# Portal milestone 1: public pages moved into app/(site)/. Remove the old copies.
for path in ['app/about/page.tsx', 'app/carriers/page.tsx', 'app/contact/page.tsx', 'app/freight-security/page.tsx', 'app/login/page.tsx', 'app/page.tsx', 'app/privacy/page.tsx', 'app/request-a-quote/page.tsx', 'app/services/page.tsx', 'app/shippers/page.tsx', 'app/terms/page.tsx', 'app/track/page.tsx', 'app/verify/page.tsx']:
    if os.path.exists(path):
        os.remove(path)
        print("removed", path)
        folder = os.path.dirname(path)
        if folder and os.path.isdir(folder) and not os.listdir(folder):
            os.rmdir(folder)
