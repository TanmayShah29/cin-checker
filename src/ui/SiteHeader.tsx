/** Places the tool beside FileSure's other free tools. */
export const SiteHeader = () => (
  <header className="site">
    <nav aria-label="Free tools">
      <span>Free Tools</span>
      <a href="https://www.filesure.in/tools/compliance-check">Compliance Check</a>
      <a href="https://www.filesure.in/xbrl-viewer">XBRL Viewer</a>
      <a href="/" aria-current="page">CIN Checker</a>
    </nav>
  </header>
)
