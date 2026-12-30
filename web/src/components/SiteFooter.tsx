import type { Language } from "../types";
import { openPrivacyPreferences, privacyPolicyAdsHref } from "../privacyPreferences";

export function SiteFooter({ language }: { language: Language }) {
  const en = language === "en";
  return (
    <footer className="site-footer" aria-label={en ? "Site links" : "Enlaces del sitio"}>
      <nav className="site-footer-links">
        <a href="/acerca.html">{en ? "About" : "Acerca"}</a>
        <a href="/guia-lidom.html">{en ? "LIDOM Guide" : "Guía LIDOM"}</a>
        <a href="/equipos.html">{en ? "Teams" : "Equipos"}</a>
        <a href="/anunciate.html">{en ? "Advertise" : "Anúnciate"}</a>
        <a href="/privacy.html">{en ? "Privacy" : "Privacidad"}</a>
        <a href="/support.html">{en ? "Support" : "Soporte"}</a>
        <a
          href={privacyPolicyAdsHref(language)}
          onClick={(event) => {
            if (openPrivacyPreferences()) event.preventDefault();
          }}
        >
          {en ? "Privacy preferences · Do Not Sell or Share My Personal Information" : "Preferencias de privacidad · No vender ni compartir mi información"}
        </a>
      </nav>
      <p className="site-footer-copy">
        © 2026 Pelota Dominicana Invernal ·{" "}
        {en ? "Unofficial LIDOM tracking site." : "Sitio no oficial de seguimiento de LIDOM."}{" "}
        <a href="mailto:support@pelotadominicanainvernal.com">support@pelotadominicanainvernal.com</a>
      </p>
    </footer>
  );
}
