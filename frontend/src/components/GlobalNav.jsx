import { useState } from "react";
import "./GlobalNav.css";

const defaultLinks = [
  { label: "Home", href: "https://www.734floors.com" },
  { label: "About", href: "https://www.734floors.com/about.html" },
  { label: "Products", href: "https://www.734floors.com/products.html" },
  { label: "Contact", href: "https://www.734floors.com/contact.html" },
  { label: "Login", href: "/login" },
];

export default function GlobalNav({ activePath = "", links = defaultLinks, className = "" }) {
  const [isOpen, setIsOpen] = useState(false);
  const navClassName = ["global-nav", className].filter(Boolean).join(" ");

  return (
    <nav className={navClassName}>
      <div className="nav-logo">734 Floors</div>

      <button
        type="button"
        className="menu-toggle"
        aria-label="Toggle navigation"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        ☰
      </button>

      <ul className={`nav-links ${isOpen ? "open" : ""}`}>
        {links.map(({ label, href }) => (
          <li key={href}>
            <a
              href={href}
              className={activePath === href ? "active" : ""}
              onClick={() => setIsOpen(false)}
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
