from pathlib import Path
path = Path('frontend/src/components/AdminQuotesPanel.jsx')
text = path.read_text(encoding='utf-8')
start_marker = '          <div style={{ display:  flex, gap: 0.75rem, flexWrap: nowrap, alignItems: flex-start }}>'
notes_marker = '          <div\n            style={{\n              flex: 1 1 240px'
start = text.index(start_marker)
end = text.index(notes_marker)
new_block = '''
          <div style={{ display: flex, gap: 0.75rem, alignItems: flex-start }}>
            <div
              className=admin-card
              style={{
                ...CARD_DECOR,
                display: flex,
                flexDirection: column,
                gap: 0.45rem,
                minWidth: 240px,
                flex: 0 0 240px,
              }}
            >
              <div
                style={{
                  display: flex,
                  justifyContent: flex-start,
                  alignItems: baseline,
                  gap: 0.4rem,
                }}
              >
                <strong>Customer</strong>
              </div>
              <select
                className=form-input
                style={{ width: 180px, maxWidth: 180px }}
                value={form.customerId}
                onChange={(e) => {
                  if (e.target.value === __add__) {
                    setShowAddCustomer(true);
                    return;
                  }
                  setForm((p) => ({ ...p, customerId: e.target.value }));
                }}
                required
              >
                <option value=>Select customer</option>
 <option value=__add__>+ Add customer</option>
 {customers.map((c) => (
 <option key={c._id} value={c._id}>
 {c.name || c.email || c.phone || Customer}
 </option>
 ))}
 </select>
 </div>
 <div
 className=admin-card
 style={{
 ...CARD_DECOR,
 display: flex,
 flexDirection: column,
 gap: 0.35rem,
 minWidth: 220px,
 flex: 0 0 220px,
 alignSelf: flex-start,
 }}
 >
 <div
 style={{
 display: flex,
 justifyContent: space-between,
 alignItems: center,
 gap: 0.3rem,
 width: 100%,
 }}
 >
 <strong>Rooms</strong>
 <button
 type=button
 className=btn
 onClick={() => setShowAddRoomPopup(true)}
 style={{
 borderRadius: 999px,
 border: 1px solid rgba 255 255 255 0.3 ,
 background:  rgba 255 255 255 0.04 ,
 padding:  0.15rem 0.55rem,
 fontSize: 0.75rem,
 lineHeight: 1,
 }}
 >
 + Room
 </button>
 </div>
 <span className=muted style={{ fontSize: 0.75rem }}>
 Rooms added
 </span>
 {measurementRooms.length === 0 ? (
 <p className=muted style={{ margin: 0 }}>
 No rooms yet.
 </p>
 ) : (
 <ul
 style={{
 margin: 0.1rem 0 0,
 paddingLeft: 1rem,
 fontSize: 0.75rem,
 gap: 0.2rem,
 display: flex,
 flexDirection: column,
 }}
 >
 {measurementRooms.map((room) => (
 <li key={room.id}>
 {room.name}
 {room.dimensions ? — : }
                      {room.area ?  () : }
 </li>
 ))}
 </ul>
 )}
 </div>
 </div>
 <div
 className=admin-card
 style={{ ...CARD_DECOR, display: flex, flexDirection: column, gap: 0.45rem }}
 >
 <div
 style={{
 display: flex,
 justifyContent: flex-start,
 alignItems: baseline,
 gap: 0.5rem,
 width: 100%,
 }}
 >
 <strong style={{ textAlign: left }}>Products</strong>
 </div>
 {(form.items || []).length === 0 ? (
 <p className=muted style={{ margin: 0.25rem 0 0 }}>
 No products added yet.
 </p>
 ) : (
 (form.items || []).map((it, idx) => {
 const quantity = Number(it.quantity) || 0;
 const price = Number(it.price) || 0;
 const lineTotal = quantity * price;
 return (
 <div
 key={idx}
 style={{
 display: grid,
 gridTemplateColumns: 2fr 0.6fr 0.8fr 0.9fr 0.9fr,
 gap: 0.5rem,
 alignItems: center,
 padding: 0.4rem 0,
 borderBottom:
 idx < (form.items || []).length - 1 ? 1px solid rgba 255 255 255 0.12  :  none,
 }}
 >
 <div>
 <strong style={{ fontSize: 0.9rem }}>{it.name || Product}</strong>
 {it.note && (
 <div className=muted style={{ fontSize: 0.8rem }}>
 Room: {it.note}
 </div>
 )}
 </div>
 <div style={{ textAlign: center }}>
 <input
 className=form-input
 placeholder=Qty
 type=number
 min=0
 step=1
 value={it.quantity}
 onChange={(e) => updateItem(idx, quantity, e.target.value)}
 style={{ width: 100%, textAlign: center }}
 />
 </div>
 <div style={{ textAlign: right }}>
 <input
 className=form-input
 placeholder=Price
 type=number
 min=0
 step=0.01
 value={it.price}
 onChange={(e) => updateItem(idx, price, e.target.value)}
 style={{ width: 100%, textAlign: right }}
 />
 </div>
 <div style={{ textAlign: right, fontSize: 0.85rem }}>
 {formatCurrency(lineTotal)}
 </div>
 <div
 style={{
 display: flex,
 justifyContent: flex-end,
 gap: 0.35rem,
 }}
 >
 <button
 type=button
 className=btn admin-btn-danger
 onClick={() => removeItem(idx)}
 aria-label=Remove line item
 title=Remove line item
 style={{ minWidth: 32px, padding: 0 }}
 >
 ×
 </button>
 </div>
 </div>
 );
 })
 )}
 </div>
'''.splitlines()
new_block = '\n'.join(new_block) + '\n'
path.write_text(text[:start] + new_block + text[end:], encoding='utf-8')
