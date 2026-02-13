import { useEffect, useState } from "react";
import { apiDelete, apiGet, apiPost, apiPut } from "../utils/api";
import PopupTemplate from "../components/layout/PopupTemplate";
import { PageShell, PageStack, PageHeader } from "../components/layout/PageShell";

export default function Grocery() {
  const [lists, setLists] = useState([]);
  const [items, setItems] = useState([]);
  const [activeList, setActiveList] = useState("");
  const [showListModal, setShowListModal] = useState(false);
  const [showItemModal, setShowItemModal] = useState(false);
  const [listName, setListName] = useState("");
  const [itemForm, setItemForm] = useState({ name: "", quantity: "" });

  const loadLists = async () => {
    const data = await apiGet("/api/grocery/lists");
    setLists(data);
    if (data.length && !activeList) setActiveList(data[0]._id);
  };

  const loadItems = async (listId) => {
    if (!listId) return;
    const data = await apiGet(`/api/grocery/items?listId=${listId}`);
    setItems(data);
  };

  useEffect(() => {
    loadLists();
  }, []);

  useEffect(() => {
    loadItems(activeList);
  }, [activeList]);

  const createList = async (e) => {
    e.preventDefault();
    await apiPost("/api/grocery/lists", { name: listName });
    setListName("");
    setShowListModal(false);
    await loadLists();
  };

  const addItem = async (e) => {
    e.preventDefault();
    await apiPost("/api/grocery/items", { ...itemForm, listId: activeList });
    setItemForm({ name: "", quantity: "" });
    setShowItemModal(false);
    loadItems(activeList);
  };

  const toggleItem = async (id) => {
    await apiPost(`/api/grocery/items/${id}/toggle`);
    loadItems(activeList);
  };

  const removeItem = async (id) => {
    await apiDelete(`/api/grocery/items/${id}`);
    loadItems(activeList);
  };

  const renameList = async () => {
    if (!activeList) return;
    await apiPut(`/api/grocery/lists/${activeList}`, { name: listName });
    setListName("");
    setShowListModal(false);
    loadLists();
  };

  return (
    <PageShell>
      <PageStack>
        <PageHeader
          title="Grocery"
          subtitle="Multiple lists for live-in household members."
          actions={
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button className="btn" onClick={() => { setListName(""); setShowListModal(true); }}>New List</button>
              <button className="btn" onClick={() => { setListName(lists.find(l => l._id === activeList)?.name || ""); setShowListModal(true); }} disabled={!activeList}>Rename List</button>
              <button className="btn primary" onClick={() => setShowItemModal(true)} disabled={!activeList}>Add Item</button>
            </div>
          }
        />
        <div className="card">
          <select className="select" value={activeList} onChange={(e) => setActiveList(e.target.value)}>
            {lists.map((l) => (
              <option key={l._id} value={l._id}>{l.name}</option>
            ))}
          </select>
        </div>
        <div className="table-shell card">
          <table className="table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Qty</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i._id}>
                  <td>{i.name}</td>
                  <td>{i.quantity || "-"}</td>
                  <td>{i.purchased ? "Purchased" : "Open"}</td>
                  <td style={{ display: "flex", gap: "0.35rem" }}>
                    <button className="btn" type="button" onClick={() => toggleItem(i._id)}>
                      {i.purchased ? "Unmark" : "Mark"}
                    </button>
                    <button className="btn ghost" type="button" onClick={() => removeItem(i._id)}>Remove</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PageStack>

      <PopupTemplate
        visible={showListModal}
        title={listName ? "Rename Grocery List" : "New Grocery List"}
        onClose={() => setShowListModal(false)}
        actions={
          <>
            <button className="btn ghost" type="button" onClick={() => setShowListModal(false)}>Cancel</button>
            <button className="btn primary" type="submit" form="list-form">{listName ? "Update" : "Create"}</button>
          </>
        }
      >
        <form id="list-form" onSubmit={listName ? renameList : createList} style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
          <input className="input" placeholder="List name" value={listName} onChange={(e) => setListName(e.target.value)} required />
        </form>
      </PopupTemplate>

      <PopupTemplate
        visible={showItemModal}
        title="Add Grocery Item"
        onClose={() => setShowItemModal(false)}
        actions={
          <>
            <button className="btn ghost" type="button" onClick={() => setShowItemModal(false)}>Cancel</button>
            <button className="btn primary" type="submit" form="item-form">Add</button>
          </>
        }
      >
        <form id="item-form" onSubmit={addItem} style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
          <input className="input" placeholder="Item name" value={itemForm.name} onChange={(e) => setItemForm((p) => ({ ...p, name: e.target.value }))} required />
          <input className="input" placeholder="Quantity" value={itemForm.quantity} onChange={(e) => setItemForm((p) => ({ ...p, quantity: e.target.value }))} />
        </form>
      </PopupTemplate>
    </PageShell>
  );
}
