from pathlib import Path
path = Path('src/components/AdminOrdersPanel.jsx')
text = path.read_text(encoding='utf-8')
needle = '      </div>\r\n\r\n      {loading && <p className="muted">Loading...</p>}'
if needle not in text:
    raise SystemExit('needle not found')
insert = '      </div>\r\n\r\n      <div className="list-controls">\r\n        <select\r\n          className="list-select"\r\n          value={sortKey}\r\n          onChange={(e) => {\r\n            setSortKey(e.target.value);\r\n          }}\r\n        >\r\n          <option value="name">Customer</option>\r\n          <option value="date">Date</option>\r\n          <option value="amount">Amount</option>\r\n        </select>\r\n        <input\r\n          className="list-filter"\r\n          type="text"\r\n          placeholder="Search orders..."\r\n          value={search}\r\n          onChange={(e) => {\r\n            setPage(1);\r\n            setSearch(e.target.value);\r\n          }}\r\n        />\r\n      </div>\r\n\r\n      {loading && <p className="muted">Loading...</p>}'
text = text.replace(needle, insert, 1)
path.write_text(text, encoding='utf-8')
