import sqlite3
import os
import bcrypt

DB_PATH = os.path.join(os.path.dirname(__file__), "bookings.db")


def _hash(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()


def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def init_db():
    conn = get_conn()
    c = conn.cursor()

    c.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            username      TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            is_admin      INTEGER DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS rooms (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            name      TEXT UNIQUE NOT NULL,
            capacity  INTEGER NOT NULL,
            image_url TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS bookings (
            id                 INTEGER PRIMARY KEY AUTOINCREMENT,
            room_id            INTEGER NOT NULL REFERENCES rooms(id),
            user_id            INTEGER NOT NULL REFERENCES users(id),
            title              TEXT NOT NULL,
            start_dt           TEXT NOT NULL,
            end_dt             TEXT NOT NULL,
            recurrence_type    TEXT,
            recurrence_end_date TEXT,
            recurrence_count   INTEGER,
            parent_id          INTEGER REFERENCES bookings(id)
        );
    """)

    _seed_users(c)
    _seed_rooms(c)
    conn.commit()
    conn.close()


def _seed_users(c):
    users = [
        ("anita",   _hash("anita123"),   0),
        ("sunita",  _hash("sunita123"),  0),
        ("rama",    _hash("rama123"),    0),
        ("krishna", _hash("krishna123"), 0),
        ("admin",   _hash("admin123"),   1),
    ]
    for username, pw_hash, is_admin in users:
        c.execute(
            "INSERT OR IGNORE INTO users (username, password_hash, is_admin) VALUES (?,?,?)",
            (username, pw_hash, is_admin),
        )



def _seed_rooms(c):
    rooms = [
        ("Yamuna",  5,  "assets/yamuna.jpg"),
        ("Ganga",   10, "assets/ganga.jpg"),
        ("Kaveri",  15, "assets/kaveri.jpg"),
        ("Kabini",  20, "assets/kabini.jpg"),
    ]
    for name, cap, img in rooms:
        c.execute(
            "INSERT OR IGNORE INTO rooms (name, capacity, image_url) VALUES (?,?,?)",
            (name, cap, img),
        )
