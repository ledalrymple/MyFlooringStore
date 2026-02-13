from pathlib import Path
path = Path('src/components/AdminOrdersPanel.jsx')
lines = path.read_text(encoding='utf-8').splitlines()
start = 254
end = 293
new_block = [
    '        <div className="admin-toolbar__right">',
    '          <div className="admin-toolbar__actions">',
    '            <button type="button" className="btn auth-submit admin-cta" onClick={startAdd} aria-label="Add order" title="Add order">',
    '              <span aria-hidden="true">+</span>',
    '              <span>Order</span>',
    '            </button>',
    '            <button type="button" className="btn auth-submit admin-cta" onClick={loadOrders} aria-label="Refresh orders" title="Refresh orders">',
    '              <span aria-hidden="true">?</span>',
    '              <span>Refresh</span>',
    '            </button>',
    '          </div>',
    '        </div>',
]
lines[start:end+1] = new_block
path.write_text('\r\n'.join(lines) + '\r\n', encoding='utf-8')
