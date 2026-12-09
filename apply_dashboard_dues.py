"""Gap 3: Dashboard works when the role has no 'view_payments' switch.

Run from the project root:  python apply_dashboard_dues.py
All-or-nothing: if any old text is not found exactly once, nothing is changed.
"""
from pathlib import Path

PATH = "frontend/src/pages/Dashboard.jsx"

EDITS = [
    # 1. a flag for the switch
    (
        '  const isOwner = can("view_revenue");\n',
        '  const isOwner = can("view_revenue");\n'
        '  const canDues = can("view_payments");\n',
    ),
    # 2. only ask for dues when allowed
    (
        '      api("/reports/dues/"),\n',
        '      canDues ? api("/reports/dues/") : null,\n',
    ),
    # 3. reload if the switch changes
    (
        "  }, [isOwner]);\n",
        "  }, [isOwner, canDues]);\n",
    ),
    # 4. 'Collected today' needs revenue switch AND dues data
    (
        '...(isOwner ? [{ label: "Collected today"',
        '...(isOwner && dues ? [{ label: "Collected today"',
    ),
    # 5. Pending dues card
    (
        '        <Stat\n'
        '          to="/payments"\n'
        '          icon={Banknote}\n'
        '          tone="rose"\n'
        '          label="Pending dues"\n'
        '          value={formatCompactMoney(dues.total_due)}\n'
        '          valueTitle={formatMoney(dues.total_due)}\n'
        '          hint={`${dues.count} ${dues.count === 1 ? "member owes" : "members owe"} money`}\n'
        '        />\n',
        '        {dues && (\n'
        '          <Stat\n'
        '            to="/payments"\n'
        '            icon={Banknote}\n'
        '            tone="rose"\n'
        '            label="Pending dues"\n'
        '            value={formatCompactMoney(dues.total_due)}\n'
        '            valueTitle={formatMoney(dues.total_due)}\n'
        '            hint={`${dues.count} ${dues.count === 1 ? "member owes" : "members owe"} money`}\n'
        '          />\n'
        '        )}\n',
    ),
    # 6a. Pending dues alert list: opening
    (
        '        <Alerts\n'
        '          title="Pending dues"\n'
        '          rows={dues.results}\n',
        '        {dues && (\n'
        '        <Alerts\n'
        '          title="Pending dues"\n'
        '          rows={dues.results}\n',
    ),
    # 6b. Pending dues alert list: closing
    (
        'Thank you!`\n'
        '          }\n'
        '        />\n',
        'Thank you!`\n'
        '          }\n'
        '        />\n'
        '        )}\n',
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
