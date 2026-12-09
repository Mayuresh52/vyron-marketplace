"""Dashboard layout: no empty gaps when the dues card or revenue section is hidden.

Run from the project root:  python apply_dashboard_layout.py
All-or-nothing: if any old text is not found exactly once, nothing is changed.
"""
from pathlib import Path

PATH = "frontend/src/pages/Dashboard.jsx"

EDITS = [
    # 1. Row of KPI cards: 6 columns with the dues card, 5 without it
    (
        '      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">\n'
        '        <Stat\n',
        '      <div className={`grid grid-cols-2 gap-4 lg:grid-cols-3 ${dues ? "xl:grid-cols-6" : "xl:grid-cols-5"}`}>\n'
        '        <Stat\n',
    ),
    # 2. Revenue + Quick actions row: Quick actions goes full width without revenue
    (
        '      <div className="grid gap-4 lg:grid-cols-2">\n'
        '        {isOwner && (\n'
        '          <section className="bg-slate-800/50 p-5">\n'
        '            <h2 className="text-sm text-slate-400">Revenue this month</h2>\n',
        '      <div className={`grid gap-4 ${isOwner ? "lg:grid-cols-2" : ""}`}>\n'
        '        {isOwner && (\n'
        '          <section className="bg-slate-800/50 p-5">\n'
        '            <h2 className="text-sm text-slate-400">Revenue this month</h2>\n',
    ),
    # 3. Alert lists row: 3 columns with the dues list, 2 without it
    (
        '      <div className="grid gap-4 lg:grid-cols-3">\n'
        '        {dues && (\n',
        '      <div className={`grid gap-4 ${dues ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>\n'
        '        {dues && (\n',
    ),
]

p = Path(PATH)
raw = p.read_bytes().decode("utf-8")
crlf = "\r\n" in raw
text = raw.replace("\r\n", "\n")
for old, new in EDITS:
    n = text.count(old)
    if n != 1:
        raise SystemExit(f"STOP: old text found {n} times (need 1). Nothing changed.\n{old}")
    text = text.replace(old, new)
p.write_bytes((text.replace("\n", "\r\n") if crlf else text).encode("utf-8"))
print("updated", PATH)
print("Done.")
