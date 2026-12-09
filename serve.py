# Tiny dev server for the habit tracker.
# Same as `python3 -m http.server 8000`, but it tells the browser
# NEVER to cache the files, so a normal refresh always shows your latest code.
#
# Run it with:  python3 serve.py      then open http://localhost:8000

import http.server


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


print('Habit tracker running at http://localhost:8000  (Ctrl+C to stop)')
http.server.ThreadingHTTPServer(('', 8000), NoCacheHandler).serve_forever()
