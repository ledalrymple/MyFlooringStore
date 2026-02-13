import React, { useEffect, useMemo, useState } from "react";
import { useUser } from "../context/UserContext";
import VoiceNoteModal from "./VoiceNoteModal";

export default function Sidebar({ name, email, roleLabel, links = [], onNavigate, onLogout, onAvatarClick, avatarUrl }) {
  const { user } = useUser() || {};
  const [isVoiceNoteOpen, setIsVoiceNoteOpen] = useState(false);
  const [savedVoiceNote, setSavedVoiceNote] = useState("");
  const [openSections, setOpenSections] = useState({});
  const resolvedAvatarUrl = avatarUrl || user?.avatarUrl || "";
  const storageKey = "dashboardSidebarSectionsV2";
  const sectionOrder = ["Home", "Sales", "Stock", "Partners", "Admin", "Other"];
  const linksBySection = useMemo(
    () =>
      links.reduce((acc, link) => {
        const section = link?.section || "Other";
        if (!acc[section]) acc[section] = [];
        acc[section].push(link);
        return acc;
      }, {}),
    [links]
  );
  const orderedSections = useMemo(
    () => sectionOrder.filter((section) => linksBySection[section]?.length),
    [linksBySection]
  );
  const activeSections = useMemo(
    () =>
      orderedSections.filter((section) =>
        linksBySection[section]?.some((link) => Boolean(link.active))
      ),
    [orderedSections, linksBySection]
  );

  useEffect(() => {
    const defaults = orderedSections.reduce((acc, section) => {
      acc[section] = false;
      return acc;
    }, {});
    let stored = {};
    try {
      stored = JSON.parse(localStorage.getItem(storageKey) || "{}");
    } catch (err) {
      stored = {};
    }
    const next = { ...defaults };
    Object.keys(next).forEach((section) => {
      if (typeof stored[section] === "boolean") {
        next[section] = stored[section];
      }
    });
    if (activeSections.length) {
      Object.keys(next).forEach((section) => {
        next[section] = false;
      });
      activeSections.forEach((section) => {
        next[section] = true;
      });
    } else {
      const firstOpen = orderedSections.find((section) => next[section]);
      if (firstOpen) {
        Object.keys(next).forEach((section) => {
          next[section] = section === firstOpen;
        });
      }
    }
    setOpenSections(next);
  }, [orderedSections, activeSections]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(openSections));
    } catch (err) {
      // ignore storage failures
    }
  }, [openSections]);

  const handleAvatarClick = () => {
    if (onAvatarClick) {
      onAvatarClick();
      return;
    }
    setIsVoiceNoteOpen(true);
  };

  const handleCloseVoiceNote = () => {
    setIsVoiceNoteOpen(false);
    onNavigate?.("/dashboard/notes");
  };
  const handleSaveVoiceNote = (text) => {
    setSavedVoiceNote(text);
    setIsVoiceNoteOpen(false);
  };

  const handleToggleSection = (section) => {
    setOpenSections((prev) => ({
      ...orderedSections.reduce((acc, key) => {
        acc[key] = false;
        return acc;
      }, {}),
      [section]: !prev[section],
    }));
  };

  return (
    <aside>
      <div className="sidebar-user">
        <button
          type="button"
          className="sidebar-avatar"
          onClick={handleAvatarClick}
          title="Open voice note"
          aria-label="Open voice note"
        >
          {resolvedAvatarUrl ? (
            <img
              src={resolvedAvatarUrl}
              alt={`${name || "User"} avatar`}
              className="sidebar-avatar-image"
            />
          ) : (
            (name || "U").charAt(0).toUpperCase()
          )}
        </button>

        <div className="sidebar-meta">
          <div className="sidebar-name">{name}</div>
          <div className="sidebar-role">{roleLabel}</div>
        </div>
      </div>

      <nav className="sidebar-nav">
        {orderedSections.map((section, sectionIndex) => (
          <div key={section} className="sidebar-section">
            {sectionIndex > 0 && <div className="sidebar-section-divider" aria-hidden="true" />}
            <button
              type="button"
              className={`sidebar-section-toggle ${openSections[section] ? "is-open" : ""}`}
              onClick={() => handleToggleSection(section)}
              aria-expanded={openSections[section] ? "true" : "false"}
            >
              <span className="sidebar-section-label">{section}</span>
              <span className="sidebar-section-chevron" aria-hidden="true">
                <svg viewBox="0 0 20 20" width="12" height="12" fill="currentColor">
                  <path d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.4z" />
                </svg>
              </span>
            </button>
            <div className={`sidebar-section-links ${openSections[section] ? "is-open" : ""}`}>
              {linksBySection[section].map((link) => (
                <button
                  key={link.label}
                  type="button"
                  className={`sidebar-link ${link.active ? "active" : ""}`}
                  onClick={() => {
                    if (link.href === "logout") {
                      onLogout?.();
                      return;
                    }
                    onNavigate?.(link.href);
                  }}
                >
                  {link.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <VoiceNoteModal
        isOpen={isVoiceNoteOpen}
        onClose={handleCloseVoiceNote}
        onSave={handleSaveVoiceNote}
        initialText={savedVoiceNote}
      />
    </aside>
  );
}
