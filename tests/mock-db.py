#!/usr/bin/env python3
import json, sqlite3, threading
from http.server import BaseHTTPRequestHandler, HTTPServer

DB = sqlite3.connect('/tmp/moody-ai-integration.db', check_same_thread=False)
DB.row_factory = sqlite3.Row
LOCK = threading.Lock()

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_): pass
    def send_json(self, status, payload):
        raw = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)
    def do_POST(self):
        size = int(self.headers.get('Content-Length', '0'))
        body = json.loads(self.rfile.read(size) or b'{}')
        if self.path.endswith('/database/create'):
            return self.send_json(200, {'ok': True})
        if self.path.endswith('/database/query'):
            sql, params = body.get('sql', ''), body.get('params', [])
            try:
                with LOCK:
                    cur = DB.execute(sql, params)
                    rows = [dict(row) for row in cur.fetchall()] if cur.description else []
                    DB.commit()
                return self.send_json(200, {'ok': True, 'rows': rows})
            except Exception as exc:
                return self.send_json(400, {'ok': False, 'error': str(exc)})
        self.send_json(404, {'error': 'not found'})

HTTPServer(('127.0.0.1', 4000), Handler).serve_forever()
