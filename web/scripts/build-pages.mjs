import { mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const pub = join(dirname(fileURLToPath(import.meta.url)), "..", "public");
const ORIGIN = "https://pelotadominicanainvernal.com";

const TEAMS = [
  { slug: "aguilas", id: 667, abbr: "AGU", name: "Águilas Cibaeñas", color: "#F5B700", city: "Santiago de los Caballeros", stadium: "Estadio Cibao", capacity: "18,077", opened: "25 de enero de 1958", founded: "2 de enero de 1933", colors: "Amarillo y negro", nicknames: "Las Cuyayas, Los Mameyes, El Conjunto Amarillo",
    body: `
<h2>Identidad</h2>
<p>Las Águilas Cibaeñas nacieron el 2 de enero de 1933 y representan a Santiago, la ciudad corazón del Cibao. Su color amarillo les ganó el apodo de «El Conjunto Amarillo»; también se les conoce como «Las Cuyayas», por la mascota del equipo, y «Los Mameyes». El grito que acompaña a la fanaticada, «¡La leña está aquí!», es una de las frases más reconocibles del béisbol dominicano.</p>
<h2>El estadio</h2>
<p>Juegan en el Estadio Cibao, inaugurado el 25 de enero de 1958 y con capacidad para unas 18,077 personas. Los fanáticos lo llaman el «Valle de la Muerte», y tiene fama de ser uno de los parques más ruidosos y difíciles para los visitantes en todo el Caribe.</p>
<h2>La rivalidad</h2>
<p>El clásico del Cibao enfrenta a las Águilas con los Gigantes del Cibao, de San Francisco de Macorís, aunque la rivalidad histórica más intensa de la franquicia es con los Tigres del Licey, el otro gran equipo de alcance nacional.</p>` },
  { slug: "toros", id: 668, abbr: "TOR", name: "Toros del Este", color: "#E85D04", city: "La Romana", stadium: "Estadio Francisco A. Micheli", capacity: "8,838", opened: "18 de noviembre de 1979", founded: "12 de agosto de 1983", colors: "Naranja y negro", nicknames: "El Torolío, Los Pica Caña, Los Azucareros",
    body: `
<h2>Identidad</h2>
<p>Los Toros del Este se fundaron el 12 de agosto de 1983 y son el equipo de La Romana, en la región Este del país. Visten de naranja y negro, y sus seguidores los llaman «El Torolío», «Los Pica Caña» y «Los Azucareros», apodos ligados a la tradición azucarera de La Romana.</p>
<h2>El estadio</h2>
<p>Su casa es el Estadio Francisco A. Micheli, inaugurado el 18 de noviembre de 1979, con capacidad para unas 8,838 personas. Es uno de los parques más compactos de la liga, lo que hace que el ambiente se sienta muy cerca del terreno.</p>
<h2>La rivalidad</h2>
<p>El duelo regional de los Toros es con las Estrellas Orientales de San Pedro de Macorís. En la temporada 2010-11 ambos equipos del Este se enfrentaron por primera vez en una Serie Final, conocida como la «Serie de la Caña».</p>` },
  { slug: "estrellas", id: 669, abbr: "EST", name: "Estrellas Orientales", color: "#007A33", city: "San Pedro de Macorís", stadium: "Estadio Tetelo Vargas", capacity: "8,000", opened: "25 de noviembre de 1959", founded: "15 de diciembre de 1910", colors: "Verde y blanco", nicknames: "Los Verdes, Los Orientales, Los Paquidermos",
    body: `
<h2>Identidad</h2>
<p>Las Estrellas Orientales se fundaron el 15 de diciembre de 1910 y son uno de los equipos más antiguos del béisbol dominicano. Representan a San Pedro de Macorís, ciudad conocida como la cuna de grandes ligas por la cantidad de peloteros de Grandes Ligas que ha producido. Sus colores son el verde y el blanco, y se les llama «Los Verdes», «Los Orientales» y «Los Paquidermos».</p>
<h2>El estadio</h2>
<p>Juegan en el Estadio Tetelo Vargas, que lleva el nombre del legendario jardinero sampedrano Tetelo Vargas. Fue inaugurado el 25 de noviembre de 1959 y tiene capacidad para unas 8,000 personas.</p>
<h2>La rivalidad</h2>
<p>Su rival regional son los Toros del Este de La Romana; los partidos entre ambos son de los más esperados por la fanaticada del Este.</p>` },
  { slug: "gigantes", id: 670, abbr: "GIG", name: "Gigantes del Cibao", color: "#8B1E2D", city: "San Francisco de Macorís", stadium: "Estadio Julián Javier", capacity: "12,000", opened: "4 de octubre de 1975", founded: "23 de abril de 1996", colors: "Rojo indio, marrón y blanco", nicknames: "Los Indios, Bombarderos del Jaya, Los Potrillos",
    body: `
<h2>Identidad</h2>
<p>Los Gigantes del Cibao son la franquicia más joven de LIDOM: se fundaron el 23 de abril de 1996, cuando la liga pasó de cinco a seis equipos, gracias a un grupo de sanfranciscanos encabezado por el ex grandeliga Julián Javier. Representan a San Francisco de Macorís, en la provincia Duarte. Sus colores son el rojo indio, el marrón y el blanco, y se les conoce como «Los Indios», «Los Bombarderos del Jaya» (por el río Jaya que atraviesa la ciudad) y «Los Potrillos».</p>
<h2>El estadio</h2>
<p>Juegan en el Estadio Julián Javier, inaugurado el 4 de octubre de 1975 y con capacidad para unas 12,000 personas. Lleva el nombre del mismo pelotero que impulsó la llegada de la franquicia a la ciudad.</p>
<h2>La rivalidad</h2>
<p>El clásico del Cibao los enfrenta a las Águilas Cibaeñas de Santiago, y cada visita entre ambas ciudades se vive con mucha intensidad.</p>` },
  { slug: "escogido", id: 671, abbr: "ESC", name: "Leones del Escogido", color: "#C8102E", city: "Santo Domingo", stadium: "Estadio Quisqueya Juan Marichal", capacity: "13,186", opened: "23 de octubre de 1955", founded: "17 de febrero de 1921", colors: "Rojo y blanco", nicknames: "Los Escarlatas, Los Melenudos, La Maquinaria Roja",
    body: `
<h2>Identidad</h2>
<p>Los Leones del Escogido se fundaron el 17 de febrero de 1921 en Santo Domingo. Su color es el rojo, de ahí apodos como «Los Escarlatas» y «La Maquinaria Roja»; también se les llama «Los Melenudos» y «Los Duros de Matar». En la temporada 2025-26 ganaron la Serie Final ante los Toros del Este.</p>
<h2>El estadio</h2>
<p>Juegan en el Estadio Quisqueya Juan Marichal, inaugurado el 23 de octubre de 1955, con capacidad para unas 13,186 personas. Lo comparten con los Tigres del Licey.</p>
<h2>La rivalidad</h2>
<p>El clásico capitalino entre Escogido y Licey es el partido más tradicional del béisbol dominicano: dos equipos de la misma ciudad y del mismo estadio, con fanaticadas que se dividen entre el rojo y el azul.</p>` },
  { slug: "licey", id: 672, abbr: "LIC", name: "Tigres del Licey", color: "#0033A0", city: "Santo Domingo", stadium: "Estadio Quisqueya Juan Marichal", capacity: "13,186", opened: "23 de octubre de 1955", founded: "7 de noviembre de 1907", colors: "Azul y blanco", nicknames: "El Glorioso, El Equipito, El Equipo Azul",
    body: `
<h2>Identidad</h2>
<p>Los Tigres del Licey nacieron el 7 de noviembre de 1907 en la Zona Colonial de Santo Domingo, lo que los convierte en el equipo más antiguo de LIDOM. Su color es el azul, y se les conoce como «El Glorioso», «El Equipito» y «El Equipo Azul». Su mascota es el «Tiguerito».</p>
<h2>El estadio</h2>
<p>Juegan en el Estadio Quisqueya Juan Marichal, inaugurado el 23 de octubre de 1955, con capacidad para unas 13,186 personas. Lo comparten con los Leones del Escogido.</p>
<h2>La rivalidad</h2>
<p>Su gran rival es el Escogido, en el clásico capitalino. También mantiene una rivalidad histórica con las Águilas Cibaeñas de Santiago.</p>` },
];

function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }

function layout({ path, title, description, current, body }) {
  const nav = [
    ["/", "Inicio"],
    ["/acerca.html", "Acerca"],
    ["/guia-lidom.html", "Guía LIDOM"],
    ["/equipos.html", "Equipos"],
    ["/anunciate.html", "Anúnciate"],
  ].map(([href, label]) => `<a href="${href}"${href === current ? ' aria-current="page"' : ""}>${label}</a>`).join("\n      ");
  return `<!doctype html>
<html lang="es-DO">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0B0F17">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${ORIGIN}${path}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Pelota Dominicana Invernal">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${ORIGIN}${path}">
<meta property="og:image" content="${ORIGIN}/app-icon.png">
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="/site.css">
</head>
<body>
<header class="site-header">
  <div class="inner">
    <a class="brand" href="/"><img src="/app-icon.png" alt=""><span>Pelota Dominicana Invernal</span></a>
    <nav class="site-nav" aria-label="Navegación del sitio">
      ${nav}
    </nav>
  </div>
</header>
<main>
${body}
</main>
<footer class="site-footer">
  <div class="inner">
    <a href="/">Marcadores en vivo</a>
    <a href="/acerca.html">Acerca</a>
    <a href="/guia-lidom.html">Guía LIDOM</a>
    <a href="/equipos.html">Equipos</a>
    <a href="/anunciate.html">Anúnciate</a>
    <a href="/privacy.html">Privacidad</a>
    <a href="/support.html">Soporte</a>
    <a href="mailto:support@pelotadominicanainvernal.com">support@pelotadominicanainvernal.com</a>
    <span class="copy">© 2026 Pelota Dominicana Invernal · Sitio no oficial de seguimiento de LIDOM. No está afiliado a LIDOM ni a sus equipos.</span>
  </div>
</footer>
</body>
</html>
`;
}

function write(rel, html) {
  const p = join(pub, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, html);
  console.log("wrote", rel);
}

const teamLinks = TEAMS.map((t) => `<a class="team-tile" style="--team:${t.color}" href="/equipos/${t.slug}.html"><strong>${t.name}</strong><span>${t.city} · ${t.stadium}</span></a>`).join("\n");

write("acerca.html", layout({
  path: "/acerca.html", current: "/acerca.html",
  title: "Acerca de Pelota Dominicana Invernal · LIDOM en vivo",
  description: "Qué es Pelota Dominicana Invernal: marcadores LIDOM en vivo, posiciones, jugada por jugada y noticias para fanáticos en República Dominicana y la diáspora.",
  body: `<p class="kicker">Acerca</p>
<h1>Acerca de Pelota Dominicana Invernal</h1>
<p class="lead">Pelota Dominicana Invernal es una app y un sitio web no oficiales para seguir el béisbol invernal dominicano (LIDOM) en vivo, desde República Dominicana o desde cualquier lugar donde viva la diáspora.</p>

<h2>Qué puedes hacer</h2>
<ul>
  <li><strong>Marcadores en vivo:</strong> sigue cada juego de la jornada con marcador, entrada, outs, conteo y corredores en base.</li>
  <li><strong>Posiciones:</strong> consulta la tabla de la Serie Regular y la del Round Robin por separado.</li>
  <li><strong>Jugada por jugada:</strong> abre cualquier juego para ver el desarrollo entrada por entrada y el box score.</li>
  <li><strong>Narración en vivo:</strong> escucha la narración jugada por jugada en español o inglés, incluso con la pantalla bloqueada, o entra a la radio oficial de cada equipo.</li>
  <li><strong>Noticias:</strong> titulares de LIDOM con filtros por liga y por equipo.</li>
  <li><strong>Calendario y equipos:</strong> próximos juegos, resultados recientes y plantillas de las seis franquicias.</li>
  <li><strong>Comunidad:</strong> comenta los juegos y participa en el Pick'Em con una cuenta opcional.</li>
</ul>

<h2>App para iPhone y sitio web</h2>
<p>La app para iPhone, <strong>Pelota Dominicana Invernal</strong>, añade notificaciones de tu equipo favorito y Live Activities en la pantalla bloqueada y la Dynamic Island para seguir un juego sin abrir la app. Este sitio web ofrece los mismos marcadores, posiciones, calendario, equipos y noticias desde cualquier navegador, sin instalar nada.</p>
<p><a class="btn" href="/">Ver marcadores en vivo</a> <a class="btn secondary" href="/guia-lidom.html">Leer la guía de LIDOM</a></p>

<h2>Para quién es</h2>
<p>Para el fanático que está en el estadio o en su casa en Santiago, Santo Domingo, San Pedro de Macorís, San Francisco de Macorís o La Romana, y para los dominicanos en Nueva York, Nueva Jersey, Massachusetts, Florida, España y el resto del mundo que quieren saber cómo va su equipo aunque el juego sea de noche en la isla.</p>

<h2>Idioma</h2>
<p>El sitio y la app funcionan en español de forma predeterminada, y puedes cambiar a inglés con el selector ES/EN.</p>

<h2>Independencia</h2>
<p>Pelota Dominicana Invernal es un proyecto independiente. No está afiliado a la Liga de Béisbol Profesional de la República Dominicana (LIDOM) ni a ninguno de sus equipos. Los nombres de los equipos se usan solo para identificarlos.</p>

<h2>Contacto</h2>
<div class="card">
  ¿Tienes sugerencias, encontraste un error o quieres anunciar tu negocio? Escríbenos a <a href="mailto:support@pelotadominicanainvernal.com">support@pelotadominicanainvernal.com</a>.<br>
  <a href="/support.html">Soporte</a> · <a href="/privacy.html">Política de privacidad</a> · <a href="/anunciate.html">Anúnciate</a>
</div>`,
}));

write("anunciate.html", layout({
  path: "/anunciate.html", current: "/anunciate.html",
  title: "Anúnciate · Pelota Dominicana Invernal",
  description: "Anuncia tu negocio con Pelota Dominicana Invernal: patrocinios directos para restaurantes dominicanos, colmados, barberías, tiendas deportivas y negocios de la diáspora.",
  body: `<p class="kicker">Patrocinios</p>
<h1>Anúnciate con Pelota Dominicana Invernal</h1>
<p class="lead">Llega a fanáticos de LIDOM en República Dominicana y en la diáspora con un patrocinio directo de un negocio local.</p>

<h2>¿Para quién es?</h2>
<p>Buscamos negocios que ya forman parte de la vida del fanático de béisbol:</p>
<ul>
  <li>Restaurantes y food trucks dominicanos</li>
  <li>Colmados, bodegas y supermercados</li>
  <li>Barberías y salones</li>
  <li>Tiendas deportivas y de artículos de equipos</li>
  <li>Negocios de Washington Heights, el Bronx, Lawrence, Paterson, Providence y otras comunidades dominicanas</li>
  <li>Servicios para la diáspora: envíos, viajes, seguros y remesas</li>
</ul>

<h2>Espacios disponibles</h2>
<div class="grid">
  <div class="card"><h3>Páginas de equipos</h3><p class="muted">Presencia de tu marca en las guías de cada equipo, junto a contenido que los fanáticos consultan durante toda la temporada.</p></div>
  <div class="card"><h3>Resumen semanal</h3><p class="muted">Mención de tu negocio como patrocinador del resumen de la semana en LIDOM.</p></div>
  <div class="card"><h3>Banners en el sitio web</h3><p class="muted">Un banner de tu negocio en espacios reservados del sitio, siempre identificado como publicidad y sin interrumpir los marcadores.</p></div>
</div>
<p>Los espacios de patrocinio directo se están preparando. Escríbenos para conocer disponibilidad y precios.</p>

<h2>Nuestras reglas</h2>
<ul>
  <li>No aceptamos publicidad de casas de apuestas ni de juegos de azar.</li>
  <li>Todo contenido patrocinado se identifica claramente como «Publicidad» o «Patrocinado».</li>
  <li>Los anuncios nunca tapan marcadores, comentarios ni pantallas de inicio de sesión.</li>
</ul>

<h2>Contacto</h2>
<div class="card">
  Escríbenos a <a href="mailto:support@pelotadominicanainvernal.com?subject=An%C3%BAnciate%20en%20Pelota%20Dominicana%20Invernal">support@pelotadominicanainvernal.com</a> con el nombre de tu negocio, la ciudad y el espacio que te interesa. Te respondemos en 24–48 horas.
</div>`,
}));

write("guia-lidom.html", layout({
  path: "/guia-lidom.html", current: "/guia-lidom.html",
  title: "Guía de LIDOM: serie regular, round robin, final y Serie del Caribe",
  description: "Guía en español de la Liga de Béisbol Profesional de la República Dominicana: cómo funcionan la Serie Regular, el Round Robin, la Serie Final y la Serie del Caribe, y los seis equipos con sus ciudades y estadios.",
  body: `<p class="kicker">Guía</p>
<h1>Guía de LIDOM: cómo funciona el béisbol invernal dominicano</h1>
<p class="lead">La Liga de Béisbol Profesional de la República Dominicana (LIDOM) juega su campeonato entre octubre y enero. Esta guía explica sus etapas, presenta a los seis equipos y te dice cómo seguir cada juego en vivo.</p>

<h2>Las etapas del campeonato</h2>
<h3>1. Serie Regular</h3>
<p>Los seis equipos juegan entre sí durante la Serie Regular. En la temporada 2026-27 cada club disputa 50 juegos, 25 en casa y 25 como visitante, entre mediados de octubre y finales de diciembre. La tabla se ordena por porcentaje de juegos ganados, y los cuatro primeros clasifican a la siguiente etapa. Para el quinto y el sexto lugar, la temporada termina ahí.</p>
<h3>2. Round Robin (Todos Contra Todos)</h3>
<p>Los cuatro clasificados juegan un Round Robin, también llamado «Todos Contra Todos», porque cada uno se enfrenta solo a los otros tres. Es una tabla nueva: en esta etapa el récord de la Serie Regular no se modifica ni se suma. En 2026-27 el Round Robin es de 18 juegos por equipo y arrancó el 27 de diciembre de 2026. Antes de empezar, los clasificados pueden reforzarse en un draft de reingreso con jugadores de los equipos eliminados.</p>
<h3>3. Serie Final</h3>
<p>Los dos primeros del Round Robin disputan la Serie Final, al mejor de siete juegos: el primero que gana cuatro se corona campeón. Se juega en enero.</p>
<h3>4. Serie del Caribe</h3>
<p>El campeón de LIDOM representa a la República Dominicana en la Serie del Caribe, el torneo que reúne a los campeones de las ligas invernales de la región. La Serie del Caribe 2027 se celebra en Hermosillo, Sonora (México), del 1 al 7 de febrero de 2027.</p>

<div class="table-wrap">
<table>
  <thead><tr><th>Etapa</th><th>Quién juega</th><th>Qué está en juego</th></tr></thead>
  <tbody>
    <tr><td>Serie Regular</td><td>Los 6 equipos</td><td>Los 4 primeros pasan al Round Robin</td></tr>
    <tr><td>Round Robin</td><td>Los 4 clasificados</td><td>Los 2 primeros pasan a la Serie Final</td></tr>
    <tr><td>Serie Final</td><td>Los 2 finalistas</td><td>Campeón de LIDOM (mejor de 7)</td></tr>
    <tr><td>Serie del Caribe</td><td>El campeón de LIDOM</td><td>Representar a República Dominicana</td></tr>
  </tbody>
</table>
</div>

<h2>Los seis equipos</h2>
<div class="grid">
${teamLinks}
</div>

<h2>Los clásicos</h2>
<ul>
  <li><strong>Clásico capitalino:</strong> Tigres del Licey contra Leones del Escogido, los dos equipos de Santo Domingo, que comparten el Estadio Quisqueya Juan Marichal.</li>
  <li><strong>Clásico del Cibao:</strong> Águilas Cibaeñas (Santiago) contra Gigantes del Cibao (San Francisco de Macorís).</li>
  <li><strong>Duelo del Este:</strong> Estrellas Orientales (San Pedro de Macorís) contra Toros del Este (La Romana).</li>
</ul>

<h2>Cómo seguir LIDOM en vivo</h2>
<ol class="steps">
  <li>Abre <a href="/">los marcadores en vivo</a> en este sitio o en la app para iPhone y elige tu equipo favorito.</li>
  <li>Toca un juego para ver la jugada por jugada, el box score y los comentarios de otros fanáticos.</li>
  <li>Activa la narración jugada por jugada en español o inglés, o entra a la radio oficial de tu equipo.</li>
  <li>En el iPhone, fija un juego para seguirlo en la pantalla bloqueada con Live Activities, y activa las notificaciones de tu equipo.</li>
  <li>Revisa <a href="/#/standings">las posiciones</a> para ver quién está en zona de clasificación, y <a href="/#/news">las noticias</a> para enterarte de refuerzos y movimientos.</li>
</ol>
<p><a class="btn" href="/">Ver marcadores en vivo</a></p>`,
}));

write("equipos.html", layout({
  path: "/equipos.html", current: "/equipos.html",
  title: "Los seis equipos de LIDOM · Pelota Dominicana Invernal",
  description: "Guías de los seis equipos de LIDOM: Águilas Cibaeñas, Toros del Este, Estrellas Orientales, Gigantes del Cibao, Leones del Escogido y Tigres del Licey.",
  body: `<p class="kicker">Equipos</p>
<h1>Los seis equipos de LIDOM</h1>
<p class="lead">Conoce la ciudad, el estadio, los colores y la identidad de cada franquicia, y sigue sus juegos en vivo.</p>
<div class="grid">
${teamLinks}
</div>
<p><a class="btn" href="/#/teams">Ver equipos y posiciones en vivo</a> <a class="btn secondary" href="/guia-lidom.html">Guía de LIDOM</a></p>`,
}));

for (const t of TEAMS) {
  const others = TEAMS.filter((o) => o.slug !== t.slug).map((o) => `<a class="team-tile" style="--team:${o.color}" href="/equipos/${o.slug}.html"><strong>${o.name}</strong><span>${o.city}</span></a>`).join("\n");
  write(`equipos/${t.slug}.html`, layout({
    path: `/equipos/${t.slug}.html`, current: "/equipos.html",
    title: `${t.name}: guía del equipo · Pelota Dominicana Invernal`,
    description: `Guía de ${t.name}: ${t.city}, ${t.stadium}, colores, apodos e identidad, y cómo seguir sus juegos de LIDOM en vivo.`,
    body: `<p class="kicker">${t.abbr} · LIDOM</p>
<div class="team-hero" style="--team:${t.color}">
  <h1>${t.name}</h1>
  <p>${t.city} · ${t.stadium}</p>
</div>
<p><a class="btn" href="/#/teams/${t.id}">Ver a ${t.name} en vivo</a> <a class="btn secondary" href="/#/news?team=${t.id}">Noticias de ${t.name}</a></p>
<dl class="facts">
  <div><dt>Ciudad</dt><dd>${t.city}</dd></div>
  <div><dt>Estadio</dt><dd>${t.stadium}</dd></div>
  <div><dt>Capacidad aproximada</dt><dd>${t.capacity} espectadores</dd></div>
  <div><dt>Estadio inaugurado</dt><dd>${t.opened}</dd></div>
  <div><dt>Fundación</dt><dd>${t.founded}</dd></div>
  <div><dt>Colores</dt><dd>${t.colors}</dd></div>
  <div><dt>Apodos</dt><dd>${t.nicknames}</dd></div>
</dl>
${t.body}
<h2>Sigue a ${t.name}</h2>
<p>Consulta sus <a href="/#/teams/${t.id}">próximos juegos, resultados y plantilla</a>, mira <a href="/#/scores">los marcadores de hoy</a> y revisa <a href="/#/standings">la tabla de posiciones</a>.</p>
<h2>Los otros equipos</h2>
<div class="grid">
${others}
</div>`,
  }));
}

const pages = ["/", "/acerca.html", "/guia-lidom.html", "/equipos.html", ...TEAMS.map((t) => `/equipos/${t.slug}.html`), "/anunciate.html", "/privacy.html", "/support.html"];
writeFileSync(join(pub, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>${ORIGIN}${p}</loc></url>`).join("\n")}
</urlset>
`);
writeFileSync(join(pub, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);
console.log("wrote sitemap.xml robots.txt");
