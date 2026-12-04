import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from .config import DATA_DIR

@contextmanager
def connection():
    db = sqlite3.connect(DATA_DIR / 'warroom.db', timeout=15)
    db.row_factory = sqlite3.Row
    try:
        yield db
        db.commit()
    finally:
        db.close()

def init_db():
    with connection() as db:
        db.executescript('''
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS analyses (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, payload TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS battles (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL, target TEXT, strategy TEXT, destruction REAL, stars INTEGER, notes TEXT, analysis_id TEXT);
        CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, payload TEXT NOT NULL);
        ''')

def now():
    return datetime.now(timezone.utc).isoformat()

def save_analysis(payload):
    with connection() as db:
        db.execute('INSERT OR REPLACE INTO analyses VALUES (?,?,?)',(payload['id'],now(),json.dumps(payload)))

def get_analysis(identifier):
    with connection() as db:
        row = db.execute('SELECT payload FROM analyses WHERE id=?',(identifier,)).fetchone()
    return json.loads(row['payload']) if row else None

def list_analyses():
    with connection() as db:
        return [json.loads(r['payload']) for r in db.execute('SELECT payload FROM analyses ORDER BY created_at DESC LIMIT 30')]

def save_battle(battle):
    with connection() as db:
        values = battle.model_dump()
        cur = db.execute('INSERT INTO battles(created_at,target,strategy,destruction,stars,notes,analysis_id) VALUES (?,?,?,?,?,?,?)',(now(),values['target'],values['strategy'],values['destruction'],values['stars'],values['notes'],values['analysis_id']))
        return dict(db.execute('SELECT * FROM battles WHERE id=?',(cur.lastrowid,)).fetchone())

def battles():
    with connection() as db:
        return [dict(r) for r in db.execute('SELECT * FROM battles ORDER BY id DESC LIMIT 500')]

def save_setting(key, value):
    with connection() as db:
        db.execute('INSERT OR REPLACE INTO settings VALUES (?,?)',(key,json.dumps(value)))

def get_setting(key):
    with connection() as db:
        row = db.execute('SELECT payload FROM settings WHERE key=?',(key,)).fetchone()
        return json.loads(row['payload']) if row else None
