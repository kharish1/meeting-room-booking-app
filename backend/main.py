from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from datetime import date, datetime, timedelta
from typing import List
import sqlite3

from database import get_conn, init_db
from auth import verify_password, create_token, get_current_user, require_admin
from models import LoginRequest, BookingCreate, BookingMove

app = FastAPI(title="Cognixia Meeting Room Booking")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    init_db()


# ── Auth ──────────────────────────────────────────────────────────────────────

@app.post("/auth/login")
def login(body: LoginRequest):
    conn = get_conn()
    row = conn.execute(
        "SELECT id, username, password_hash, is_admin FROM users WHERE username=?",
        (body.username,),
    ).fetchone()
    conn.close()
    if not row or not verify_password(body.password, row["password_hash"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    token = create_token(row["id"], row["username"], bool(row["is_admin"]))
    return {"access_token": token, "username": row["username"], "is_admin": bool(row["is_admin"])}


# ── Rooms ─────────────────────────────────────────────────────────────────────

@app.get("/rooms")
def list_rooms(user=Depends(get_current_user)):
    conn = get_conn()
    rows = conn.execute("SELECT id, name, capacity, image_url FROM rooms ORDER BY id").fetchall()
    conn.close()
    return [dict(r) for r in rows]


# ── Bookings ──────────────────────────────────────────────────────────────────

@app.get("/bookings")
def get_bookings(date: str, user=Depends(get_current_user)):
    """Return all bookings whose start_dt falls on the given date (YYYY-MM-DD)."""
    conn = get_conn()
    rows = conn.execute(
        """
        SELECT b.id, b.room_id, b.user_id, u.username, b.title,
               b.start_dt, b.end_dt, b.recurrence_type,
               b.recurrence_end_date, b.recurrence_count, b.parent_id,
               r.name as room_name
        FROM bookings b
        JOIN users u ON u.id = b.user_id
        JOIN rooms r ON r.id = b.room_id
        WHERE b.start_dt LIKE ?
        ORDER BY b.start_dt
        """,
        (f"{date}%",),
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


@app.get("/bookings/all")
def get_all_bookings(user=Depends(require_admin)):
    conn = get_conn()
    rows = conn.execute(
        """
        SELECT b.id, b.room_id, b.user_id, u.username, b.title,
               b.start_dt, b.end_dt, b.recurrence_type,
               b.recurrence_end_date, b.recurrence_count, b.parent_id,
               r.name as room_name
        FROM bookings b
        JOIN users u ON u.id = b.user_id
        JOIN rooms r ON r.id = b.room_id
        ORDER BY b.start_dt DESC
        LIMIT 200
        """
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def _check_conflict(conn, room_id: int, start_dt: str, end_dt: str, exclude_id: int = None):
    q = """
        SELECT id FROM bookings
        WHERE room_id=?
          AND start_dt < ?
          AND end_dt   > ?
    """
    params = [room_id, end_dt, start_dt]
    if exclude_id:
        q += " AND id != ?"
        params.append(exclude_id)
    return conn.execute(q, params).fetchone()


def _expand_recurrence(base: BookingCreate, user_id: int) -> list[dict]:
    """Return list of (start_dt, end_dt) strings for each occurrence."""
    start = datetime.fromisoformat(base.start_dt)
    end   = datetime.fromisoformat(base.end_dt)
    duration = end - start

    occurrences = [(base.start_dt, base.end_dt)]

    if not base.recurrence_type:
        return occurrences

    delta = timedelta(days=1) if base.recurrence_type == "daily" else timedelta(weeks=1)

    if base.recurrence_count:
        for i in range(1, base.recurrence_count):
            s = start + delta * i
            occurrences.append((s.strftime("%Y-%m-%dT%H:%M"), (s + duration).strftime("%Y-%m-%dT%H:%M")))
    elif base.recurrence_end_date:
        cutoff = datetime.fromisoformat(base.recurrence_end_date + "T23:59")
        cur = start + delta
        while cur <= cutoff:
            occurrences.append((cur.strftime("%Y-%m-%dT%H:%M"), (cur + duration).strftime("%Y-%m-%dT%H:%M")))
            cur += delta
    else:
        # default: 4 weeks if no end specified
        for i in range(1, 4):
            s = start + delta * i
            occurrences.append((s.strftime("%Y-%m-%dT%H:%M"), (s + duration).strftime("%Y-%m-%dT%H:%M")))

    return occurrences


@app.post("/bookings", status_code=201)
def create_booking(body: BookingCreate, user=Depends(get_current_user)):
    if body.start_dt >= body.end_dt:
        raise HTTPException(status_code=400, detail="start_dt must be before end_dt")

    user_id = int(user["sub"])
    occurrences = _expand_recurrence(body, user_id)

    conn = get_conn()
    try:
        # conflict check for all occurrences first
        for s, e in occurrences:
            conflict = _check_conflict(conn, body.room_id, s, e)
            if conflict:
                raise HTTPException(
                    status_code=409,
                    detail=f"Room already booked during {s}–{e}",
                )

        # insert parent
        cur = conn.execute(
            """INSERT INTO bookings
               (room_id, user_id, title, start_dt, end_dt,
                recurrence_type, recurrence_end_date, recurrence_count, parent_id)
               VALUES (?,?,?,?,?,?,?,?,NULL)""",
            (body.room_id, user_id, body.title,
             occurrences[0][0], occurrences[0][1],
             body.recurrence_type, body.recurrence_end_date, body.recurrence_count),
        )
        parent_id = cur.lastrowid

        # insert children
        for s, e in occurrences[1:]:
            conn.execute(
                """INSERT INTO bookings
                   (room_id, user_id, title, start_dt, end_dt,
                    recurrence_type, recurrence_end_date, recurrence_count, parent_id)
                   VALUES (?,?,?,?,?,?,?,?,?)""",
                (body.room_id, user_id, body.title, s, e,
                 body.recurrence_type, body.recurrence_end_date, body.recurrence_count, parent_id),
            )
        conn.commit()
        return {"id": parent_id, "occurrences": len(occurrences)}
    finally:
        conn.close()


@app.delete("/bookings/{booking_id}", status_code=204)
def cancel_booking(booking_id: int, user=Depends(get_current_user)):
    user_id = int(user["sub"])
    is_admin = user.get("is_admin", False)
    conn = get_conn()
    try:
        row = conn.execute("SELECT user_id FROM bookings WHERE id=?", (booking_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Booking not found")
        if not is_admin and row["user_id"] != user_id:
            raise HTTPException(status_code=403, detail="Cannot cancel another user's booking")
        conn.execute("DELETE FROM bookings WHERE id=? OR parent_id=?", (booking_id, booking_id))
        conn.commit()
    finally:
        conn.close()


@app.patch("/bookings/{booking_id}")
def move_booking(booking_id: int, body: BookingMove, user=Depends(get_current_user)):
    if body.start_dt >= body.end_dt:
        raise HTTPException(status_code=400, detail="start_dt must be before end_dt")
    user_id = int(user["sub"])
    is_admin = user.get("is_admin", False)
    conn = get_conn()
    try:
        row = conn.execute("SELECT user_id FROM bookings WHERE id=?", (booking_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Booking not found")
        if not is_admin and row["user_id"] != user_id:
            raise HTTPException(status_code=403, detail="Cannot move another user's booking")
        conflict = _check_conflict(conn, body.room_id, body.start_dt, body.end_dt, exclude_id=booking_id)
        if conflict:
            raise HTTPException(status_code=409, detail="Target slot already booked")
        conn.execute(
            "UPDATE bookings SET room_id=?, start_dt=?, end_dt=? WHERE id=?",
            (body.room_id, body.start_dt, body.end_dt, booking_id),
        )
        conn.commit()
        return {"id": booking_id}
    finally:
        conn.close()
