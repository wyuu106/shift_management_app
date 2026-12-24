function PageHeader({
  eyebrow,
  title,
  description,
  action,
  ink = false,
  children,
}) {
  return (
    <header className={`page-header ${ink ? "page-header--ink" : ""}`}>
      <div>
        {eyebrow && <p className="page-header__eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && (
          <p className="page-header__description">{description}</p>
        )}
      </div>
      {action && <div className="page-header__action">{action}</div>}
      {children}
    </header>
  );
}

export default PageHeader;
