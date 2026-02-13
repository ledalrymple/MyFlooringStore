import React, { useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { useUser } from "../context/UserContext";
import "../styles/dashboard.css";

const toDateKey = (date) => {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
};

function MonthCalendar({
  referenceDate,
  onPrev,
  onToday,
  onNext,
  onSelectDay,
  selectedDate,
  eventsByDate,
}) {
  const today = new Date();
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();
  const first = new Date(year, month, 1);
  const startDay = first.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const weeks = [];
  let current = 1 - startDay;
  while (current <= daysInMonth) {
    const week = [];
    for (let i = 0; i < 7; i += 1) {
      week.push(current > 0 && current <= daysInMonth ? current : null);
      current += 1;
    }
    weeks.push(week);
  }

  const selectedKey = selectedDate ? toDateKey(selectedDate) : null;

  return (
    <div className="calendar-shell">
      <div className="calendar-panel">
        <div className="calendar-header">
          <button
            type="button"
            className="btn auth-submit calendar-nav-btn"
            onClick={onPrev}
          >
            {"<"}
          </button>
          <div className="muted calendar-title">
            {referenceDate.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
          </div>
          <button
            type="button"
            className="btn auth-submit calendar-nav-btn"
            onClick={onNext}
          >
            {">"}
          </button>
          <button
            type="button"
            className="btn auth-submit calendar-today-btn"
            onClick={onToday}
          >
            Today
          </button>
        </div>
        <div className="calendar-grid">
          {["S", "M", "T", "W", "T", "F", "S"].map((d) => (
            <div key={d} className="muted calendar-weekday">
              {d}
            </div>
          ))}
          {weeks.flat().map((day, idx) => {
            if (!day) {
              return <div key={idx} className="calendar-day calendar-day--empty" />;
            }

            const cellDate = new Date(year, month, day);
            const dateKey = toDateKey(cellDate);
            const isToday =
              day === today.getDate() &&
              month === today.getMonth() &&
              year === today.getFullYear();
            const isSelected = selectedKey === dateKey;
            const eventCount = eventsByDate?.[dateKey]?.length || 0;

            return (
              <button
                key={idx}
                type="button"
                className={`calendar-day${isToday ? " calendar-day--today" : ""}${
                  isSelected ? " calendar-day--selected" : ""
                }`}
                onClick={() => onSelectDay(cellDate)}
              >
                <span className="calendar-day-number">{day}</span>
                {eventCount > 0 ? <span className="calendar-day-dot" /> : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function Scheduler() {
  const { isAuthenticated, loading } = useUser() || {};
  const [selectedDate, setSelectedDate] = useState(null);
  const [eventsByDate, setEventsByDate] = useState({});
  const [draftTitle, setDraftTitle] = useState("");
  const [draftNote, setDraftNote] = useState("");
  const [formError, setFormError] = useState("");

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-bg text-text">
        <p>Loading scheduler…</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const [currentMonth, setCurrentMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const goMonth = (delta) => {
    setCurrentMonth((prev) => {
      const d = new Date(prev);
      d.setMonth(d.getMonth() + delta);
      return new Date(d.getFullYear(), d.getMonth(), 1);
    });
  };

  const selectedDateKey = useMemo(
    () => (selectedDate ? toDateKey(selectedDate) : null),
    [selectedDate]
  );
  const selectedEvents = selectedDateKey ? eventsByDate[selectedDateKey] || [] : [];

  const closeModal = () => {
    setSelectedDate(null);
    setDraftTitle("");
    setDraftNote("");
    setFormError("");
  };

  const handleAddEvent = (event) => {
    event.preventDefault();
    const title = draftTitle.trim();
    const note = draftNote.trim();
    if (!title && !note) {
      setFormError("Add a title or note to save.");
      return;
    }
    if (!selectedDateKey) {
      return;
    }
    setEventsByDate((prev) => {
      const next = { ...prev };
      const existing = next[selectedDateKey] ? [...next[selectedDateKey]] : [];
      existing.push({
        id: `${selectedDateKey}-${Date.now()}`,
        title: title || "Untitled",
        note,
      });
      next[selectedDateKey] = existing;
      return next;
    });
    setDraftTitle("");
    setDraftNote("");
    setFormError("");
  };

  return (
    <>
      <div className="page-shell">
        <div className="page-stack">
          <div className="dashboard-header">
            <div>
              <h1>Scheduler</h1>
              <p className="muted">Live staff scheduling and calendar workstream</p>
            </div>
          </div>

          <section className="dashboard-section scheduler-section">
            <div className="panel panel--full-width calendar-panel-shell">
              <MonthCalendar
                referenceDate={currentMonth}
                onPrev={() => goMonth(-1)}
                onToday={() => setCurrentMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}
                onNext={() => goMonth(1)}
                onSelectDay={(date) => {
                  setSelectedDate(date);
                  setDraftTitle("");
                  setDraftNote("");
                  setFormError("");
                }}
                selectedDate={selectedDate}
                eventsByDate={eventsByDate}
              />
            </div>
          </section>
        </div>
      </div>

      {selectedDate ? (
        <div className="scheduler-modal-backdrop" onClick={closeModal}>
          <div
            className="scheduler-modal"
            role="dialog"
            aria-modal="true"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="scheduler-modal-header">
              <div>
                <h2>Add schedule item</h2>
                <p className="muted">
                  {selectedDate.toLocaleDateString(undefined, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
              </div>
              <button type="button" className="btn auth-submit scheduler-close-btn" onClick={closeModal}>X</button>
            </div>

            <form className="scheduler-modal-form" onSubmit={handleAddEvent}>
              <label>
                <span>Title</span>
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(event) => setDraftTitle(event.target.value)}
                  placeholder="e.g., Install crew onsite"
                />
              </label>
              <label>
                <span>Note</span>
                <textarea
                  rows={3}
                  value={draftNote}
                  onChange={(event) => setDraftNote(event.target.value)}
                  placeholder="Optional details for the team"
                />
              </label>
              {formError ? <p className="scheduler-modal-error">{formError}</p> : null}
              <div className="scheduler-modal-footer">
                <button type="submit" className="btn auth-submit">
                  Add item
                </button>
              </div>
            </form>

            <div className="scheduler-modal-list">
              <h3>Scheduled items</h3>
              {selectedEvents.length ? (
                <ul>
                  {selectedEvents.map((entry) => (
                    <li key={entry.id}>
                      <strong>{entry.title}</strong>
                      {entry.note ? <p>{entry.note}</p> : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">No items yet for this day.</p>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

