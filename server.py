"""
無双ゲーム用 — キャッシュ無効化サーバー (port 8766)
"""
import http.server, os

PORT = 8766
DIRECTORY = r'D:\ゲームチーム\無双ゲーム'

class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()
    def log_message(self, format, *args):
        print(f"[Server] {format % args}")

if __name__ == '__main__':
    with http.server.HTTPServer(('', PORT), NoCacheHandler) as httpd:
        print(f"Chain Musou サーバー起動: http://localhost:{PORT}")
        httpd.serve_forever()
