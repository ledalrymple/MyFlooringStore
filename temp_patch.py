from pathlib import Path
path = Path('frontend/src/components/AdminOrdersPanel.jsx')
text = path.read_text(encoding='utf-8')
start = text.index('          <div className= panel-body panel-body--scroll>')
end = text.index('          {filtered.length > pageSize', start)
new_block = '''          <div className=panel-body panel-body--scroll>
            <div className=admin-list admin-list--grow>
              {paged.map((o) => {
                const dateLabel = o.createdAt ? new Date(o.createdAt).toLocaleDateString() : ;
 const phoneLabel = o.customer?.phone ? Phone: : undefined;
 const totalAmount = formatCurrency(o.total ?? o.subtotal ?? 0);
 return (
 <ListRowTemplate
 key={o._id || o.number}
 compact
 className=order-row
 title={o.customer?.name || Customer}
 dateLabel={dateLabel}
 phoneLabel={phoneLabel}
 meta={[totalAmount]}
 status={o.status || pending}
 statusStyle={statusStyle(o.status)}
 actionsClassName=order-actions
 actions={[
 <button
 key=view
 type=button
 className=action-btn action-btn--small
 onClick={() => handleView(o._id)}
 title=View order
 aria-label={View }
 >
 View
 </button>,
 <button
 key=edit
 type=button
 className=action-btn action-btn--small
 onClick={() => startEdit(o)}
 title=Edit order
 aria-label={Edit }
 >
 Edit
 </button>,
 <button
 key=revert
 type=button
 className=action-btn action-btn--small
 onClick={() => handleRevertToQuote(o._id)}
 title=Revert order to quote
 aria-label={Revert to quote}
 >
 Revert
 </button>,
 <button
 key=delete
 type=button
 className=action-btn action-btn--danger action-btn--small
 onClick={() => handleDelete(o)}
 title=Delete order
 aria-label={Delete }
 >
 Delete
 </button>,
 ]}
 />
 );
 })}
 </div>
 </div>
'''
path.write_text(text[:start] + new_block + text[end:], encoding='utf-8')
