import { useEffect, useMemo, useState } from "react";
import PageEditorModal from "../../components/admin/PageEditorModal";
import PageNotesModal from "../../components/admin/PageNotesModal";
import { subscribePageNotesSummary } from "../../services/pageNotesSummaryStore";
import { getDefaultPageNotesModuleKey } from "../../utils/pageNotesConfig";

const LABEL_STYLE = {
  display: "inline-flex",
  alignItems: "center",
  gap: "0.35rem",
  fontSize: "0.78rem",
  color: "hsl(var(--color-muted))",
  whiteSpace: "nowrap",
};

export default function PopupHeaderEditorToggle({
  pageId,
  scope = "global",
  adapter = null,
  label = "Page Editor",
  disabled = false,
  tooltip,
  modalProps = {},
  notesTitle,
  notesModuleKey,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [notesSummary, setNotesSummary] = useState({});
  const { onClose: userOnClose, defaultPageId, sourcePageId, defaultScope, ...restModalProps } = modalProps;

  useEffect(() => {
    if (disabled && isOpen) {
      setIsOpen(false);
    }
    if (disabled && notesOpen) {
      setNotesOpen(false);
    }
  }, [disabled, isOpen]);

  const adapterPageMeta = adapter?.getPageMeta?.() || null;
  const effectivePageId = adapterPageMeta?.pageId || defaultPageId || pageId;
  const effectiveSourcePageId = adapterPageMeta?.sourcePageId || sourcePageId || effectivePageId;
  const modalNotesTitle = modalProps?.notesTitle;
  const modalNotesModuleKey = modalProps?.notesModuleKey;
  const effectiveNotesModuleKey =
    notesModuleKey || modalNotesModuleKey || getDefaultPageNotesModuleKey();
  const openNotesCount = useMemo(() => {
    if (!effectivePageId) return 0;
    return Number(notesSummary[effectivePageId]) || 0;
  }, [effectivePageId, notesSummary]);

  useEffect(() => {
    setNotesOpen(false);
  }, [effectivePageId]);

  useEffect(() => {
    if (!isOpen) {
      setNotesOpen(false);
    }
  }, [isOpen]);

  useEffect(() => {
    const unsubscribe = subscribePageNotesSummary(effectiveNotesModuleKey, (data) => {
      setNotesSummary(data || {});
    });
    return unsubscribe;
  }, [effectiveNotesModuleKey]);

  const handleChange = (event) => {
    if (disabled) {
      return;
    }
    setIsOpen(event.target.checked);
  };

  const handleNotesChange = (event) => {
    if (disabled) {
      return;
    }
    setNotesOpen(event.target.checked);
  };

  const handleClose = () => {
    setIsOpen(false);
    if (typeof userOnClose === "function") {
      userOnClose();
    }
  };

  return (
    <>
      <div style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
        <label title={tooltip} style={LABEL_STYLE}>
          <input
            type="checkbox"
            checked={isOpen}
            onChange={handleChange}
            disabled={disabled}
          />
          <span>{label}</span>
        </label>
        <label style={LABEL_STYLE}>
          <input
            type="checkbox"
            checked={!!notesOpen}
            onChange={handleNotesChange}
            disabled={disabled}
          />
          <span>Notes</span>
          {openNotesCount > 0 && (
            <span className="notes-count-badge">{openNotesCount}</span>
          )}
        </label>
      </div>
      <PageEditorModal
        {...restModalProps}
        defaultPageId={effectivePageId}
        sourcePageId={effectiveSourcePageId}
        defaultScope={defaultScope || scope}
        adapter={adapter || null}
        open={isOpen}
        onClose={handleClose}
      />
      <PageNotesModal
        open={notesOpen}
        onClose={() => setNotesOpen(false)}
        pageId={effectivePageId}
        pageTitle={
          notesTitle || modalNotesTitle || effectivePageId || label
        }
        moduleKey={
          notesModuleKey ||
          modalNotesModuleKey ||
          getDefaultPageNotesModuleKey()
        }
      />
    </>
  );
}
