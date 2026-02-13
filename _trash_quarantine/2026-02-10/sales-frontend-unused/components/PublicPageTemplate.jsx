import GlobalNav from "./GlobalNav";
import SiteFooter from "./SiteFooter";

export default function PublicPageTemplate({ title, subtitle, children, navLinks, activePath = "" }) {
  return (
    <>
      <GlobalNav links={navLinks} activePath={activePath} />

      <main>
        <div className="page-card">
          <div className="page-content">
            {title && <h1>{title}</h1>}
            {subtitle && <p>{subtitle}</p>}
            {children}
          </div>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
