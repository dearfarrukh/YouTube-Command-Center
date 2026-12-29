"""Serve only the compiled app on loopback. No Google credentials or API proxy."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser

class Static(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(Path(__file__).resolve().parent / "dist"), **kwargs)

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *args):
        pass

if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 5173), Static) as httpd:
        print("Open http://localhost:5173 in your browser. Press Ctrl+C to stop.")
        webbrowser.open("http://localhost:5173")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass
