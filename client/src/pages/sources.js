export default {
  fr: {
    docTitle: 'Sources des données et attributions - Lettres pour la liberté religieuse',
    title: 'Sources des données et attributions',
    tagline: 'Répertoires publics officiels, sources factuelles, licences des drapeaux et logiciels libres.',
    body: `
      <section class="card">
        <h2>1. Références factuelles et juridiques</h2>
        <p>Chaque lettre cite les sources principales de la situation décrite :</p>
        <ul>
          <li><strong>Témoins de Jéhovah (jw.org) :</strong> chiffres des personnes détenues ou emprisonnées par pays (<a href="https://www.jw.org/en/news/region/global/jehovahs-witnesses-in-prison/" target="_blank" rel="noopener noreferrer">jw.org/en/news/region/global/jehovahs-witnesses-in-prison/</a>). Les chiffres pour l'Ukraine, Singapour et la Crimée reposent actuellement sur les seuls rapports de jw.org.</li>
          <li><strong>U.S. Commission on International Religious Freedom (USCIRF) :</strong> chapitres Russie et Érythrée du rapport annuel 2026, apportant une corroboration indépendante lorsque cela est indiqué.</li>
          <li><strong>Textes internationaux cités :</strong> Pacte international relatif aux droits civils et politiques (PIDCP, article 18), Déclaration universelle des droits de l'homme (DUDH, article 18) et Observation générale n° 22 du Comité des droits de l'homme de l'ONU (paragraphe 11).</li>
        </ul>
      </section>

      <section class="card">
        <h2>2. Répertoires d'élus et licences</h2>
        <p>Les coordonnées des élus proviennent de sources parlementaires, gouvernementales et de données ouvertes officielles. Chaque section indique les jeux de données et licences utilisés.</p>
        <div id="country-sources">
          <h3>Allemagne (DE)</h3>
          <ul class="sourcelist">
            <li><a href="https://www.bundestag.de/services/opendata" target="_blank" rel="noopener noreferrer">Deutscher Bundestag Open Data : MdB-Stammdaten</a><span class="licence">Conditions Open Data du Bundestag (attribution : Deutscher Bundestag).</span></li>
            <li><a href="https://www.bundestag.de/xml/v2/mdb/index.xml" target="_blank" rel="noopener noreferrer">Index des députés du Deutscher Bundestag</a><span class="licence">Données parlementaires publiques officielles (Deutscher Bundestag).</span></li>
            <li><a href="https://www.abgeordnetenwatch.de/api" target="_blank" rel="noopener noreferrer">API v2 abgeordnetenwatch.de</a><span class="licence">CC0 1.0 Domaine public.</span></li>
            <li><a href="https://www.bundesrat.de/DE/bundesrat/laender/laender-node.html" target="_blank" rel="noopener noreferrer">Pages des membres des Landtage</a><span class="licence">Pages officielles publiques des Landtage ; URL source par fiche incluse.</span></li>
            <li><a href="https://www.bundeskanzler.de/bk-de" target="_blank" rel="noopener noreferrer">Bundeskanzler.de / Auswärtiges Amt</a><span class="licence">Pages gouvernementales publiques (exécutif).</span></li>
          </ul>

          <h3>Australie (AU)</h3>
          <ul class="sourcelist">
            <li><a href="https://handbookapi.aph.gov.au/swagger/index.html" target="_blank" rel="noopener noreferrer">API du Manuel parlementaire (Parlement d'Australie)</a><span class="licence">Service OData public utilisé par handbook.aph.gov.au.</span></li>
            <li><a href="https://query.wikidata.org/" target="_blank" rel="noopener noreferrer">Wikidata (sites officiels des députés et sénateurs fédéraux)</a><span class="licence">CC0 1.0</span></li>
            <li><a href="https://www.pm.gov.au/" target="_blank" rel="noopener noreferrer">Premier ministre d'Australie / Ministre des Affaires étrangères</a><span class="licence">Site du gouvernement australien ; noms des titulaires et URL officielles.</span></li>
            <li><a href="https://www.parliament.vic.gov.au/members/" target="_blank" rel="noopener noreferrer">Parlement de Victoria : profils des députés</a><span class="licence">Coordonnées publiques publiées par le Parlement de Victoria.</span></li>
            <li><a href="https://www.parliament.sa.gov.au/en/How-Do-I/Contact-a-Member" target="_blank" rel="noopener noreferrer">Parlement d'Australie-Méridionale : API Contact Details</a><span class="licence">Flux public de coordonnées du Parlement d'Australie-Méridionale.</span></li>
          </ul>

          <h3>Canada (CA)</h3>
          <ul class="sourcelist">
            <li><a href="https://www.ourcommons.ca/Members/en/search/xml" target="_blank" rel="noopener noreferrer">Liste des députés de la Chambre des communes (ourcommons.ca)</a><span class="licence">Licence de données ouvertes de la Chambre des communes (attribuée à la Chambre des communes).</span></li>
            <li><a href="https://www.pm.gc.ca/en/cabinet" target="_blank" rel="noopener noreferrer">Premier ministre du Canada, page du Cabinet</a><span class="licence">Conditions d'utilisation du gouvernement du Canada.</span></li>
            <li><a href="https://represent.opennorth.ca/" target="_blank" rel="noopener noreferrer">Open North Represent</a><span class="licence">API Represent ; données issues des assemblées législatives canadiennes (attribuées à Open North et aux assemblées).</span></li>
            <li><a href="https://www.assnat.qc.ca/en/deputes/index.html" target="_blank" rel="noopener noreferrer">Assemblée nationale du Québec (assnat.qc.ca)</a><span class="licence">Attribuée à l'Assemblée nationale du Québec.</span></li>
            <li><a href="https://www.assembly.nl.ca/js/members-index.js" target="_blank" rel="noopener noreferrer">Chambre d'assemblée de Terre-Neuve-et-Labrador</a><span class="licence">Attribuée à la Chambre d'assemblée de Terre-Neuve-et-Labrador.</span></li>
            <li><a href="https://assembly.nu.ca/members/mla" target="_blank" rel="noopener noreferrer">Assemblée législative du Nunavut</a><span class="licence">Attribuée à l'Assemblée législative du Nunavut.</span></li>
            <li><a href="https://www.legnb.ca/en/members/current" target="_blank" rel="noopener noreferrer">Assemblée législative du Nouveau-Brunswick</a><span class="licence">Attribuée à l'Assemblée législative du Nouveau-Brunswick.</span></li>
          </ul>

          <h3>États-Unis (US)</h3>
          <ul class="sourcelist">
            <li><a href="https://unitedstates.github.io/congress-legislators/legislators-current.json" target="_blank" rel="noopener noreferrer">unitedstates/congress-legislators</a><span class="licence">CC0 1.0 Universel (domaine public ; issu des sources officielles du Congrès).</span></li>
            <li><a href="https://github.com/openstates/people" target="_blank" rel="noopener noreferrer">Dépôt Open States people</a><span class="licence">CC0 / Domaine public aux États-Unis.</span></li>
            <li><a href="https://www.whitehouse.gov/administration/the-cabinet/" target="_blank" rel="noopener noreferrer">Maison-Blanche, le Cabinet</a><span class="licence">Œuvre du gouvernement fédéral américain, domaine public (17 U.S.C. 105).</span></li>
          </ul>

          <h3>Royaume-Uni (GB)</h3>
          <ul class="sourcelist">
            <li><a href="https://members-api.parliament.uk" target="_blank" rel="noopener noreferrer">API des membres du Parlement britannique</a><span class="licence">Open Parliament Licence v3.0.</span></li>
            <li><a href="https://geoportal.statistics.gov.uk" target="_blank" rel="noopener noreferrer">ONS Open Geography Portal</a><span class="licence">Open Government Licence v3.0 (contient des données OS &copy; Crown copyright and database right ; Office for National Statistics).</span></li>
            <li><a href="https://data.parliament.scot" target="_blank" rel="noopener noreferrer">API de données ouvertes du Parlement écossais</a><span class="licence">Scottish Parliament Copyright Licence.</span></li>
            <li><a href="https://business.senedd.wales/mgwebservice.asmx" target="_blank" rel="noopener noreferrer">Service web du Senedd Cymru</a><span class="licence">Données publiques du Senedd Cymru / Parlement gallois.</span></li>
            <li><a href="https://data.niassembly.gov.uk" target="_blank" rel="noopener noreferrer">Données ouvertes de l'Assemblée d'Irlande du Nord</a><span class="licence">Contient des informations parlementaires sous licence Open Government Licence v3.0.</span></li>
            <li><a href="https://www.gov.uk/government/ministers" target="_blank" rel="noopener noreferrer">Pages des ministres et contacts sur GOV.UK</a><span class="licence">Open Government Licence v3.0.</span></li>
          </ul>
        </div>
      </section>

      <section class="card">
        <h2>3. Crédits et licences des drapeaux</h2>
        <ul>
          <li><strong>Drapeaux nationaux et drapeaux d'Écosse, du pays de Galles et d'Irlande du Nord :</strong> <a href="https://github.com/lipis/flag-icons" target="_blank" rel="noopener noreferrer">flag-icons</a> (licence MIT).</li>
          <li><strong>Drapeaux régionaux (AU, CA, DE, US) :</strong> fichiers SVG du domaine public provenant de Wikimedia Commons. Consultez la liste complète par drapeau dans <a href="flags/ATTRIBUTION.md" target="_blank" rel="noopener noreferrer">flags/ATTRIBUTION.md</a>.</li>
          <li><strong>Icônes d'interface :</strong> SVG intégrés créés pour ce projet.</li>
        </ul>
      </section>

      <section class="card">
        <h2>4. Logiciels libres</h2>
        <ul>
          <li><strong>Application web :</strong> Vue 3 (MIT), vue-i18n (MIT), jsPDF (MIT).</li>
          <li><strong>Application Android :</strong> Jetpack Compose et AndroidX (Apache 2.0), Kotlinx Serialization (Apache 2.0), Coil (Apache 2.0).</li>
          <li><strong>Code source du projet :</strong> <a href="https://github.com/tysongf/jw-letters" target="_blank" rel="noopener noreferrer">github.com/tysongf/jw-letters</a></li>
        </ul>
      </section>
    `,
  },
  de: {
    docTitle: 'Datenquellen & Nachweise - Briefe für Religionsfreiheit',
    title: 'Datenquellen & Nachweise',
    tagline: 'Offizielle öffentliche Verzeichnisse, Faktenquellen, Flaggenlizenzen und Open-Source-Hinweise.',
    body: `
      <section class="card">
        <h2>1. Fakten- und Rechtsquellen</h2>
        <p>Jeder Brief nennt die Primärquellen für die beschriebene Lage:</p>
        <ul>
          <li><strong>Zeugen Jehovas (jw.org):</strong> Zahlen zu inhaftierten Personen nach Land (<a href="https://www.jw.org/en/news/region/global/jehovahs-witnesses-in-prison/" target="_blank" rel="noopener noreferrer">jw.org/en/news/region/global/jehovahs-witnesses-in-prison/</a>). Die Zahlen für die Ukraine, Singapur und die Krim beruhen derzeit allein auf Berichten von jw.org.</li>
          <li><strong>U.S. Commission on International Religious Freedom (USCIRF):</strong> Jahresbericht 2026 (Kapitel Russland und Eritrea) als unabhängige Bestätigung, soweit vermerkt.</li>
          <li><strong>Zitierte internationale Texte:</strong> Internationaler Pakt über bürgerliche und politische Rechte (IPbpR, Artikel 18), Allgemeine Erklärung der Menschenrechte (AEMR, Artikel 18) und Allgemeine Bemerkung Nr. 22 des UN-Menschenrechtsausschusses (Absatz 11).</li>
        </ul>
      </section>

      <section class="card">
        <h2>2. Abgeordnetenverzeichnisse und Lizenzen</h2>
        <p>Die Kontaktdaten stammen aus offiziellen Parlaments-, Regierungs- und Open-Data-Quellen. Jeder Länderabschnitt führt die genutzten Datensätze und Lizenzen auf.</p>
        <div id="country-sources">
          <h3>Australien (AU)</h3>
          <ul class="sourcelist">
            <li><a href="https://handbookapi.aph.gov.au/swagger/index.html" target="_blank" rel="noopener noreferrer">Parliamentary Handbook API (Parlament von Australien)</a><span class="licence">Öffentlicher OData-Dienst von handbook.aph.gov.au.</span></li>
            <li><a href="https://query.wikidata.org/" target="_blank" rel="noopener noreferrer">Wikidata (offizielle Websites von Bundesabgeordneten und Senatoren)</a><span class="licence">CC0 1.0</span></li>
            <li><a href="https://www.pm.gov.au/" target="_blank" rel="noopener noreferrer">Premierminister von Australien / Außenministerin</a><span class="licence">Website der australischen Regierung; Amtsinhaber-Namen und offizielle URLs.</span></li>
            <li><a href="https://www.parliament.vic.gov.au/members/" target="_blank" rel="noopener noreferrer">Parliament of Victoria: Abgeordnetenprofile</a><span class="licence">Öffentliche Kontaktdaten des Parlaments von Victoria.</span></li>
            <li><a href="https://www.parliament.sa.gov.au/en/How-Do-I/Contact-a-Member" target="_blank" rel="noopener noreferrer">Parliament of South Australia: Contact Details API</a><span class="licence">Öffentlicher Kontaktdaten-Feed des Parlaments von South Australia.</span></li>
          </ul>

          <h3>Deutschland (DE)</h3>
          <ul class="sourcelist">
            <li><a href="https://www.bundestag.de/services/opendata" target="_blank" rel="noopener noreferrer">Deutscher Bundestag Open Data: MdB-Stammdaten</a><span class="licence">Open-Data-Bedingungen des Bundestags (Quellenangabe: Deutscher Bundestag).</span></li>
            <li><a href="https://www.bundestag.de/xml/v2/mdb/index.xml" target="_blank" rel="noopener noreferrer">Mitgliederverzeichnis des Deutschen Bundestages</a><span class="licence">Öffentliche amtliche Parlamentsdaten (Deutscher Bundestag).</span></li>
            <li><a href="https://www.abgeordnetenwatch.de/api" target="_blank" rel="noopener noreferrer">abgeordnetenwatch.de API v2</a><span class="licence">CC0 1.0 Gemeinfreiheit.</span></li>
            <li><a href="https://www.bundesrat.de/DE/bundesrat/laender/laender-node.html" target="_blank" rel="noopener noreferrer">Abgeordnetenseiten der Landtage</a><span class="licence">Öffentliche amtliche Landtagsseiten; Einzelquellen-URL je Eintrag hinterlegt.</span></li>
            <li><a href="https://www.bundeskanzler.de/bk-de" target="_blank" rel="noopener noreferrer">Bundeskanzler.de / Auswärtiges Amt</a><span class="licence">Öffentliche Regierungsseiten (Exekutive).</span></li>
          </ul>

          <h3>Kanada (CA)</h3>
          <ul class="sourcelist">
            <li><a href="https://www.ourcommons.ca/Members/en/search/xml" target="_blank" rel="noopener noreferrer">Mitgliederliste des House of Commons (ourcommons.ca)</a><span class="licence">House of Commons Open Data / Open Parliament Licence (Nachweis: House of Commons).</span></li>
            <li><a href="https://www.pm.gc.ca/en/cabinet" target="_blank" rel="noopener noreferrer">Premierminister von Kanada, Kabinettsseite</a><span class="licence">Nutzungsbedingungen der kanadischen Regierung.</span></li>
            <li><a href="https://represent.opennorth.ca/" target="_blank" rel="noopener noreferrer">Open North Represent</a><span class="licence">Represent API; Daten von offiziellen kanadischen Parlamenten (Nachweis: Open North und Parlamente).</span></li>
            <li><a href="https://www.assnat.qc.ca/en/deputes/index.html" target="_blank" rel="noopener noreferrer">Nationalversammlung von Québec (assnat.qc.ca)</a><span class="licence">Nachweis: Assemblée nationale du Québec.</span></li>
            <li><a href="https://www.assembly.nl.ca/js/members-index.js" target="_blank" rel="noopener noreferrer">House of Assembly von Neufundland und Labrador</a><span class="licence">Nachweis: House of Assembly of Newfoundland and Labrador.</span></li>
            <li><a href="https://assembly.nu.ca/members/mla" target="_blank" rel="noopener noreferrer">Legislative Assembly of Nunavut</a><span class="licence">Nachweis: Legislative Assembly of Nunavut.</span></li>
            <li><a href="https://www.legnb.ca/en/members/current" target="_blank" rel="noopener noreferrer">Legislative Assembly of New Brunswick</a><span class="licence">Nachweis: Legislative Assembly of New Brunswick.</span></li>
          </ul>

          <h3>Vereinigtes Königreich (GB)</h3>
          <ul class="sourcelist">
            <li><a href="https://members-api.parliament.uk" target="_blank" rel="noopener noreferrer">UK Parliament Members API</a><span class="licence">Open Parliament Licence v3.0.</span></li>
            <li><a href="https://geoportal.statistics.gov.uk" target="_blank" rel="noopener noreferrer">ONS Open Geography Portal</a><span class="licence">Open Government Licence v3.0 (enthält OS-Daten &copy; Crown copyright and database right; Office for National Statistics).</span></li>
            <li><a href="https://data.parliament.scot" target="_blank" rel="noopener noreferrer">Open-Data-API des Schottischen Parlaments</a><span class="licence">Scottish Parliament Copyright Licence.</span></li>
            <li><a href="https://business.senedd.wales/mgwebservice.asmx" target="_blank" rel="noopener noreferrer">Senedd Cymru Webservice</a><span class="licence">Öffentliche Daten des Senedd Cymru / Walisischen Parlaments.</span></li>
            <li><a href="https://data.niassembly.gov.uk" target="_blank" rel="noopener noreferrer">Open Data der Northern Ireland Assembly</a><span class="licence">Enthält parlamentarische Informationen unter der Open Government Licence v3.0.</span></li>
            <li><a href="https://www.gov.uk/government/ministers" target="_blank" rel="noopener noreferrer">GOV.UK Ministerien- und Kontaktseiten</a><span class="licence">Open Government Licence v3.0.</span></li>
          </ul>

          <h3>Vereinigte Staaten (US)</h3>
          <ul class="sourcelist">
            <li><a href="https://unitedstates.github.io/congress-legislators/legislators-current.json" target="_blank" rel="noopener noreferrer">unitedstates/congress-legislators</a><span class="licence">CC0 1.0 Universal (Gemeinfreiheit; abgeleitet aus offiziellen Quellen von Repräsentantenhaus, Senat und Bioguide).</span></li>
            <li><a href="https://github.com/openstates/people" target="_blank" rel="noopener noreferrer">Open States people-Repository</a><span class="licence">CC0 / Gemeinfrei in den Vereinigten Staaten.</span></li>
            <li><a href="https://www.whitehouse.gov/administration/the-cabinet/" target="_blank" rel="noopener noreferrer">The White House, The Cabinet</a><span class="licence">Werk der US-Bundesregierung, gemeinfrei (17 U.S.C. 105).</span></li>
          </ul>
        </div>
      </section>

      <section class="card">
        <h2>3. Flaggennachweise und Lizenzen</h2>
        <ul>
          <li><strong>Länderflaggen sowie Flaggen Schottlands, Wales' und Nordirlands:</strong> <a href="https://github.com/lipis/flag-icons" target="_blank" rel="noopener noreferrer">flag-icons</a> (MIT-Lizenz).</li>
          <li><strong>Regionale Flaggen (AU, CA, DE, US):</strong> Gemeinfreie SVG-Dateien von Wikimedia Commons. Die vollständige Liste je Flagge steht in <a href="flags/ATTRIBUTION.md" target="_blank" rel="noopener noreferrer">flags/ATTRIBUTION.md</a>.</li>
          <li><strong>UI-Symbole:</strong> Eigene Inline-SVGs für dieses Projekt.</li>
        </ul>
      </section>

      <section class="card">
        <h2>4. Open-Source-Software</h2>
        <ul>
          <li><strong>Web-App:</strong> Vue 3 (MIT), vue-i18n (MIT), jsPDF (MIT).</li>
          <li><strong>Android-App:</strong> Jetpack Compose und AndroidX (Apache 2.0), Kotlinx Serialization (Apache 2.0), Coil (Apache 2.0).</li>
          <li><strong>Quellcode des Projekts:</strong> <a href="https://github.com/tysongf/jw-letters" target="_blank" rel="noopener noreferrer">github.com/tysongf/jw-letters</a></li>
        </ul>
      </section>
    `,
  },
  es: {
    docTitle: 'Fuentes de datos y atribuciones - Cartas por la libertad religiosa',
    title: 'Fuentes de datos y atribuciones',
    tagline: 'Directorios públicos oficiales, fuentes de hechos, licencias de banderas y créditos de software libre.',
    body: `
      <section class="card">
        <h2>1. Referencias fácticas y jurídicas</h2>
        <p>Cada carta cita las fuentes principales de la situación descrita:</p>
        <ul>
          <li><strong>Testigos de Jehová (jw.org):</strong> cifras de personas detenidas o encarceladas por país (<a href="https://www.jw.org/en/news/region/global/jehovahs-witnesses-in-prison/" target="_blank" rel="noopener noreferrer">jw.org/en/news/region/global/jehovahs-witnesses-in-prison/</a>). Las cifras de Ucrania, Singapur y Crimea se basan actualmente solo en informes de jw.org.</li>
          <li><strong>Comisión de EE. UU. sobre Libertad Religiosa Internacional (USCIRF):</strong> capítulos de Rusia y Eritrea del Informe Anual 2026, que aportan corroboración independiente donde se indica.</li>
          <li><strong>Instrumentos internacionales citados:</strong> Pacto Internacional de Derechos Civiles y Políticos (PIDCP, artículo 18), Declaración Universal de Derechos Humanos (DUDH, artículo 18) y Observación General n.º 22 del Comité de Derechos Humanos de la ONU (párrafo 11).</li>
        </ul>
      </section>

      <section class="card">
        <h2>2. Directorios de representantes y licencias</h2>
        <p>Los datos de contacto de los representantes se recopilan de fuentes oficiales parlamentarias, gubernamentales y de datos abiertos. Cada sección muestra los conjuntos de datos y licencias utilizados.</p>
        <div id="country-sources">
          <h3>Alemania (DE)</h3>
          <ul class="sourcelist">
            <li><a href="https://www.bundestag.de/services/opendata" target="_blank" rel="noopener noreferrer">Deutscher Bundestag Open Data: MdB-Stammdaten</a><span class="licence">Condiciones de datos abiertos del Bundestag (atribución: Deutscher Bundestag).</span></li>
            <li><a href="https://www.bundestag.de/xml/v2/mdb/index.xml" target="_blank" rel="noopener noreferrer">Índice de diputados del Deutscher Bundestag</a><span class="licence">Datos parlamentarios públicos oficiales (Deutscher Bundestag).</span></li>
            <li><a href="https://www.abgeordnetenwatch.de/api" target="_blank" rel="noopener noreferrer">abgeordnetenwatch.de API v2</a><span class="licence">CC0 1.0 Dominio público.</span></li>
            <li><a href="https://www.bundesrat.de/DE/bundesrat/laender/laender-node.html" target="_blank" rel="noopener noreferrer">Páginas de diputados de los Landtage</a><span class="licence">Páginas oficiales públicas de cada Landtag; incluye URL fuente por registro.</span></li>
            <li><a href="https://www.bundeskanzler.de/bk-de" target="_blank" rel="noopener noreferrer">Bundeskanzler.de / Auswärtiges Amt</a><span class="licence">Páginas gubernamentales públicas (ejecutivo).</span></li>
          </ul>

          <h3>Australia (AU)</h3>
          <ul class="sourcelist">
            <li><a href="https://handbookapi.aph.gov.au/swagger/index.html" target="_blank" rel="noopener noreferrer">API del Manual Parlamentario (Parlamento de Australia)</a><span class="licence">Servicio OData público utilizado por handbook.aph.gov.au.</span></li>
            <li><a href="https://query.wikidata.org/" target="_blank" rel="noopener noreferrer">Wikidata (sitios web oficiales de diputados y senadores federales)</a><span class="licence">CC0 1.0</span></li>
            <li><a href="https://www.pm.gov.au/" target="_blank" rel="noopener noreferrer">Primer Ministro de Australia / Ministro de Asuntos Exteriores</a><span class="licence">Sitio web del Gobierno de Australia; nombres de titulares y URL oficiales.</span></li>
            <li><a href="https://www.parliament.vic.gov.au/members/" target="_blank" rel="noopener noreferrer">Parlamento de Victoria: perfiles de miembros</a><span class="licence">Datos de contacto públicos publicados por el Parlamento de Victoria.</span></li>
            <li><a href="https://www.parliament.sa.gov.au/en/How-Do-I/Contact-a-Member" target="_blank" rel="noopener noreferrer">Parlamento de Australia Meridional: API de datos de contacto</a><span class="licence">Fuente pública de contacto de miembros del Parlamento de Australia Meridional.</span></li>
          </ul>

          <h3>Canadá (CA)</h3>
          <ul class="sourcelist">
            <li><a href="https://www.ourcommons.ca/Members/en/search/xml" target="_blank" rel="noopener noreferrer">Lista de miembros de la Cámara de los Comunes (ourcommons.ca)</a><span class="licence">Licencia de datos abiertos de la Cámara de los Comunes (atribuida a la Cámara de los Comunes).</span></li>
            <li><a href="https://www.pm.gc.ca/en/cabinet" target="_blank" rel="noopener noreferrer">Primer Ministro de Canadá, página del Gabinete</a><span class="licence">Términos y condiciones del Gobierno de Canadá.</span></li>
            <li><a href="https://represent.opennorth.ca/" target="_blank" rel="noopener noreferrer">Open North Represent</a><span class="licence">API Represent; datos obtenidos de legislaturas oficiales canadienses (atribuido a Open North y a las legislaturas).</span></li>
            <li><a href="https://www.assnat.qc.ca/en/deputes/index.html" target="_blank" rel="noopener noreferrer">Asamblea Nacional de Quebec (assnat.qc.ca)</a><span class="licence">Atribuida a la Assemblée nationale du Québec.</span></li>
            <li><a href="https://www.assembly.nl.ca/js/members-index.js" target="_blank" rel="noopener noreferrer">Cámara de la Asamblea de Terranova y Labrador</a><span class="licence">Atribuida a la House of Assembly of Newfoundland and Labrador.</span></li>
            <li><a href="https://assembly.nu.ca/members/mla" target="_blank" rel="noopener noreferrer">Asamblea Legislativa de Nunavut</a><span class="licence">Atribuida a la Legislative Assembly of Nunavut.</span></li>
            <li><a href="https://www.legnb.ca/en/members/current" target="_blank" rel="noopener noreferrer">Asamblea Legislativa de Nuevo Brunswick</a><span class="licence">Atribuida a la Legislative Assembly of New Brunswick.</span></li>
          </ul>

          <h3>Estados Unidos (US)</h3>
          <ul class="sourcelist">
            <li><a href="https://unitedstates.github.io/congress-legislators/legislators-current.json" target="_blank" rel="noopener noreferrer">unitedstates/congress-legislators</a><span class="licence">CC0 1.0 Universal (dominio público; derivado de fuentes oficiales del Congreso y Bioguide).</span></li>
            <li><a href="https://github.com/openstates/people" target="_blank" rel="noopener noreferrer">Repositorio Open States people</a><span class="licence">CC0 / Dominio público en Estados Unidos.</span></li>
            <li><a href="https://www.whitehouse.gov/administration/the-cabinet/" target="_blank" rel="noopener noreferrer">La Casa Blanca, el Gabinete</a><span class="licence">Obra del Gobierno de EE. UU., dominio público (17 U.S.C. 105).</span></li>
          </ul>

          <h3>Reino Unido (GB)</h3>
          <ul class="sourcelist">
            <li><a href="https://members-api.parliament.uk" target="_blank" rel="noopener noreferrer">API de miembros del Parlamento del Reino Unido</a><span class="licence">Open Parliament Licence v3.0.</span></li>
            <li><a href="https://geoportal.statistics.gov.uk" target="_blank" rel="noopener noreferrer">ONS Open Geography Portal</a><span class="licence">Open Government Licence v3.0 (contiene datos OS &copy; Crown copyright and database right; Office for National Statistics).</span></li>
            <li><a href="https://data.parliament.scot" target="_blank" rel="noopener noreferrer">API de datos abiertos del Parlamento Escocés</a><span class="licence">Scottish Parliament Copyright Licence.</span></li>
            <li><a href="https://business.senedd.wales/mgwebservice.asmx" target="_blank" rel="noopener noreferrer">Servicio web del Senedd Cymru</a><span class="licence">Datos públicos del Senedd Cymru / Parlamento de Gales.</span></li>
            <li><a href="https://data.niassembly.gov.uk" target="_blank" rel="noopener noreferrer">Datos abiertos de la Asamblea de Irlanda del Norte</a><span class="licence">Contiene información parlamentaria bajo la Open Government Licence v3.0.</span></li>
            <li><a href="https://www.gov.uk/government/ministers" target="_blank" rel="noopener noreferrer">Páginas de ministros y contacto en GOV.UK</a><span class="licence">Open Government Licence v3.0.</span></li>
          </ul>
        </div>
      </section>

      <section class="card">
        <h2>3. Créditos y licencias de banderas</h2>
        <ul>
          <li><strong>Banderas de países y de Escocia, Gales e Irlanda del Norte:</strong> <a href="https://github.com/lipis/flag-icons" target="_blank" rel="noopener noreferrer">flag-icons</a> (licencia MIT).</li>
          <li><strong>Banderas regionales (AU, CA, DE, US):</strong> archivos SVG de dominio público de Wikimedia Commons. Consulte la lista completa por bandera en <a href="flags/ATTRIBUTION.md" target="_blank" rel="noopener noreferrer">flags/ATTRIBUTION.md</a>.</li>
          <li><strong>Iconos de interfaz:</strong> SVG integrados creados para este proyecto.</li>
        </ul>
      </section>

      <section class="card">
        <h2>4. Software libre</h2>
        <ul>
          <li><strong>Aplicación web:</strong> Vue 3 (MIT), vue-i18n (MIT), jsPDF (MIT).</li>
          <li><strong>Aplicación Android:</strong> Jetpack Compose y AndroidX (Apache 2.0), Kotlinx Serialization (Apache 2.0), Coil (Apache 2.0).</li>
          <li><strong>Código fuente del proyecto:</strong> <a href="https://github.com/tysongf/jw-letters" target="_blank" rel="noopener noreferrer">github.com/tysongf/jw-letters</a></li>
        </ul>
      </section>
    `,
  },
};

