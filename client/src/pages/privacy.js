export default {
  fr: {
    docTitle: 'Politique de confidentialité - Lettres pour la liberté religieuse',
    title: 'Politique de confidentialité',
    tagline: "S'applique à l'application Android Letters (com.jwletters.app) et au site web Lettres pour la liberté religieuse.",
    updated: 'Dernière mise à jour : 16 décembre 2026',
    body: `
      <section class="card">
        <h2>Résumé</h2>
        <p class="callout">Ni l'application Android <strong>Letters</strong> ni le site web <strong>Lettres pour la liberté religieuse</strong> ne collecte, ne stocke, ne transmet, ne vend ni ne partage de données personnelles.</p>
        <p>Dans certains pays, les Témoins de Jéhovah encourent des risques réels ; ces deux outils sont donc conçus dès l'origine pour ne conserver aucune information sur les personnes qui les utilisent.</p>
      </section>

      <section class="card">
        <h2>1. L'application Android Letters</h2>
        <p>L'application Android (<strong>Letters</strong>, identifiant <code>com.jwletters.app</code>) fonctionne entièrement hors ligne sur votre appareil :</p>
        <ul>
          <li><strong>Aucune autorisation Internet :</strong> l'application ne déclare pas la permission <code>INTERNET</code> dans son manifeste Android et ne peut ni envoyer ni recevoir de données sur un réseau.</li>
          <li><strong>Aucune analyse ni suivi tiers :</strong> aucun SDK d'analyse, identifiant publicitaire ou outil de rapport de plantage n'est intégré.</li>
          <li><strong>Enregistrement local facultatif des lettres :</strong> les données non enregistrées n'existent qu'en mémoire vive pendant que l'application est ouverte et sont effacées à sa fermeture. Si vous choisissez « Enregistrer sur cet appareil » ou « Enregistrer et écrire une autre », ces lettres sont enregistrées uniquement dans un fichier privé du dossier sans sauvegarde de l'application (<code>noBackupFilesDir</code>) pour les retrouver plus tard. Elles ne sont jamais envoyées et peuvent être supprimées une par une ou via « Tout effacer ».</li>
          <li><strong>Sauvegardes et protection d'écran :</strong> les sauvegardes cloud Android et les transferts entre appareils sont désactivés (<code>allowBackup="false"</code> et règles d'exclusion). L'application active <code>FLAG_SECURE</code> pour bloquer les captures d'écran et masquer votre texte dans l'aperçu des applications récentes.</li>
          <li><strong>Données de référence intégrées :</strong> les répertoires publics d'élus, modèles de lettres, faits par pays et drapeaux sont inclus en lecture seule dans l'application (copiés une seule fois dans un dossier exclu des sauvegardes pour lire la base de référence).</li>
          <li><strong>Suggestion locale de langue et de pays :</strong> la liste de langues et le fuseau horaire de l'appareil sont lus localement pour suggérer une langue et un pays. Votre région n'est jamais devinée et rien ne quitte l'appareil.</li>
        </ul>
        <p>Pour la section Sécurité des données de Google Play, cette application ne collecte aucune donnée et ne partage aucune donnée avec des tiers.</p>
      </section>

      <section class="card">
        <h2>2. Le site web</h2>
        <p>Le site web associé est un site statique sans serveur applicatif lors de l'exécution :</p>
        <ul>
          <li><strong>Aucun compte ni cookie, enregistrement local facultatif :</strong> nous ne créons aucun compte et ne déposons aucun cookie. Les saisies non enregistrées restent uniquement en mémoire. Si vous choisissez d'enregistrer une lettre sur cet appareil, elle est écrite uniquement dans le <code>localStorage</code> de votre navigateur pour être copiée, imprimée ou envoyée plus tard. Vous pouvez supprimer chaque lettre ou tout effacer à tout moment.</li>
          <li><strong>Aucun traceur ni requête tierce :</strong> une politique de sécurité du contenu (CSP) stricte limite les scripts, styles et connexions à cette origine uniquement, et une politique <code>no-referrer</code> empêche l'envoi d'en-têtes de provenance.</li>
          <li><strong>Génération locale des lettres et PDF :</strong> tout ce que vous saisissez et chaque lettre ou PDF généré restent dans l'onglet de votre navigateur.</li>
          <li><strong>Suggestion locale de langue et de pays :</strong> les paramètres linguistiques et le fuseau horaire du navigateur sont lus localement sans géolocalisation par adresse IP.</li>
          <li><strong>Connexions au serveur web :</strong> comme pour tout site web, le chargement des fichiers HTML, de données et de drapeaux révèle votre adresse IP au serveur ou à l'hébergeur qui sert ces fichiers. Le site est conçu pour être hébergé en TLS avec les journaux d'accès désactivés.</li>
        </ul>
      </section>

      <section class="card">
        <h2>3. Actions que vous déclenchez</h2>
        <p>Lorsque votre lettre est prête, toute action externe n'a lieu que si vous appuyez sur un bouton :</p>
        <ul>
          <li><strong>Application de messagerie :</strong> le bouton d'envoi ouvre votre client de messagerie via une action <code>mailto:</code> avec le destinataire, l'objet et le texte préremplis. Rien n'est envoyé tant que vous n'envoyez pas le message depuis votre messagerie.</li>
          <li><strong>Formulaires de contact, sites web et sources :</strong> l'ouverture du formulaire d'un élu, d'un site officiel ou d'une source ouvre votre navigateur web. Ces sites externes sont régis par leurs propres politiques de confidentialité.</li>
          <li><strong>Presse-papiers :</strong> la copie place le texte de la lettre dans le presse-papiers de votre appareil.</li>
          <li><strong>Partage :</strong> le partage ouvre la feuille de partage du système (ou le lien social choisi sur le web) avec uniquement un lien et une courte description de l'outil, jamais votre lettre ni vos coordonnées.</li>
        </ul>
      </section>

      <section class="card">
        <h2>4. Conservation, suppression des données et enfants</h2>
        <ul>
          <li><strong>Aucun stockage serveur et contrôle total sur l'appareil :</strong> comme nous ne créons pas de comptes et ne collectons ni ne transmettons de renseignements personnels, aucune donnée personnelle n'est conservée sur un serveur. Les lettres que vous choisissez d'enregistrer restent uniquement sur votre appareil et peuvent être supprimées individuellement ou toutes ensemble via « Tout effacer » (ou en désinstallant l'application / en effaçant les données du site).</li>
          <li><strong>Confidentialité des enfants :</strong> l'application et le site ne collectant aucune donnée personnelle auprès de quiconque, nous ne collectons sciemment aucune information personnelle concernant les enfants.</li>
        </ul>
      </section>

      <section class="card">
        <h2>5. Modifications et contact</h2>
        <p>Si cette politique de confidentialité est modifiée, la version mise à jour et sa date seront publiées sur cette page.</p>
        <p>Pour toute question sur la confidentialité ou pour consulter le code source, consultez la page <a href="support.html" data-page-link="support">Aide et FAQ</a>, examinez le projet sur <a href="https://github.com/tysongf/jw-letters" target="_blank" rel="noopener noreferrer">GitHub</a>, ou utilisez l'adresse courriel de contact indiquée sur la fiche Google Play de <strong>Letters</strong>.</p>
      </section>
    `,
  },
  de: {
    docTitle: 'Datenschutzerklärung - Briefe für Religionsfreiheit',
    title: 'Datenschutzerklärung',
    tagline: 'Gilt für die Android-App Letters (com.jwletters.app) und die Website Briefe für Religionsfreiheit.',
    updated: 'Stand: 16. Dezember 2026',
    body: `
      <section class="card">
        <h2>Kurzfassung</h2>
        <p class="callout">Weder die Android-App <strong>Letters</strong> noch die Website <strong>Briefe für Religionsfreiheit</strong> erhebt, speichert, überträgt, verkauft oder teilt personenbezogene Daten.</p>
        <p>Da Zeugen Jehovas in manchen Ländern realen Risiken ausgesetzt sind, sind beide Werkzeuge von Grund auf so gebaut, dass sie keinerlei Daten über die Nutzenden vorhalten.</p>
      </section>

      <section class="card">
        <h2>1. Die Android-App Letters</h2>
        <p>Die Android-App (<strong>Letters</strong>, Paket-ID <code>com.jwletters.app</code>) arbeitet vollständig offline auf Ihrem Gerät:</p>
        <ul>
          <li><strong>Keine Internetberechtigung:</strong> Die App deklariert keine <code>INTERNET</code>-Berechtigung im Android-Manifest und kann keine Daten über ein Netzwerk senden oder empfangen.</li>
          <li><strong>Keine Analyse- oder Tracking-SDKs:</strong> Es sind keine Analyse-Bibliotheken, Werbe-IDs oder Absturzbericht-Dienste eingebunden.</li>
          <li><strong>Optionale lokale Speicherung von Briefen:</strong> Nicht gespeicherte Eingaben verbleiben nur im Arbeitsspeicher, solange die App geöffnet ist, und werden beim Schließen verworfen. Wenn Sie auf „Brief lokal speichern“ oder „Speichern und weiteren schreiben“ tippen, werden diese Briefe ausschließlich in einer privaten Datei im nicht gesicherten Verzeichnis der App (<code>noBackupFilesDir</code>) abgelegt. Sie werden niemals versendet und können jederzeit einzeln oder über „Alle löschen“ entfernt werden.</li>
          <li><strong>Backups und Bildschirmschutz:</strong> Android-Cloud-Backups und Geräteübertragungen sind deaktiviert (<code>allowBackup="false"</code> und Ausschlussregeln). Die App aktiviert <code>FLAG_SECURE</code>, um Screenshots zu blockieren und Inhalte aus der Vorschau der zuletzt genutzten Apps fernzuhalten.</li>
          <li><strong>Mitgelieferte Referenzdaten:</strong> Öffentliche Verzeichnisse von Abgeordneten, Briefvorlagen, Länderfakten und Flaggen sind schreibgeschützt im App-Paket enthalten (einmalig in ein nicht gesichertes Verzeichnis kopiert, um die Referenzdatenbank zu lesen).</li>
          <li><strong>Lokale Sprach- und Ländererkennung:</strong> Spracheinstellungen und Zeitzone Ihres Geräts werden ausschließlich lokal geprüft, um Sprache und Land vorzuschlagen. Ihre Region wird nie geraten, und nichts verlässt das Gerät.</li>
        </ul>
        <p>Für das Formular „Datensicherheit“ bei Google Play gilt: Diese App erhebt keine Daten und gibt keine Daten an Dritte weiter.</p>
      </section>

      <section class="card">
        <h2>2. Die Website</h2>
        <p>Die zugehörige Website ist eine statische Seite ohne Anwendungsserver zur Laufzeit:</p>
        <ul>
          <li><strong>Keine Konten oder Cookies, optionale lokale Speicherung:</strong> Wir legen keine Konten an und setzen keine Cookies. Nicht gespeicherte Eingaben bleiben nur im Arbeitsspeicher. Wenn Sie einen Brief lokal für später speichern, wird er ausschließlich im <code>localStorage</code> Ihres Browsers auf diesem Gerät abgelegt. Sie können jeden gespeicherten Brief einzeln entfernen oder alle auf einmal löschen.</li>
          <li><strong>Keine Tracker oder Drittanbieter-Anfragen:</strong> Eine strikte Content-Security-Policy beschränkt Skripte, Stile und Verbindungen auf diese Herkunft, und eine <code>no-referrer</code>-Richtlinie verhindert Referrer-Header.</li>
          <li><strong>Brief- und PDF-Erzeugung im Browser:</strong> Alles, was Sie eingeben, und jedes erstellte Schreiben oder PDF verbleibt in Ihrem Browser-Tab.</li>
          <li><strong>Lokaler Sprach- und Ländervorschlag:</strong> Browsersprache und Zeitzone werden lokal ohne IP-Geolokalisierung ausgewertet.</li>
          <li><strong>Verbindungen zum Webserver:</strong> Wie bei jeder Website wird beim Abruf der statischen HTML-, Daten- und Flaggendateien Ihre IP-Adresse für den Server oder Hosting-Anbieter sichtbar. Die Website ist für TLS-Betrieb ohne Zugriffsprotokolle ausgelegt.</li>
        </ul>
      </section>

      <section class="card">
        <h2>3. Von Ihnen ausgelöste Aktionen</h2>
        <p>Nach dem Erstellen eines Briefes erfolgt eine externe Aktion erst, wenn Sie ausdrücklich darauf tippen oder klicken:</p>
        <ul>
          <li><strong>E-Mail-Programm:</strong> Die Schaltfläche zum E-Mail-Versand öffnet Ihre E-Mail-App per <code>mailto:</code>-Aktion mit vorausgefülltem Empfänger, Betreff und Text. Gesendet wird erst, wenn Sie in Ihrer E-Mail-App auf Senden drücken.</li>
          <li><strong>Kontaktformulare, Websites und Quellen:</strong> Beim Öffnen eines Kontaktformulars, einer offiziellen Website oder einer Quellenangabe startet Ihr Webbrowser. Für diese externen Seiten gelten deren eigene Datenschutzrichtlinien.</li>
          <li><strong>Zwischenablage:</strong> Beim Kopieren wird der Brieftext in die Zwischenablage Ihres Geräts übernommen.</li>
          <li><strong>Teilen:</strong> Die Teilen-Funktion öffnet das System-Teilen-Menü (bzw. den gewählten Link im Web) ausschließlich mit dem Link und einer kurzen Beschreibung des Werkzeugs, niemals mit Ihrem Brief oder Ihren Angaben.</li>
        </ul>
      </section>

      <section class="card">
        <h2>4. Aufbewahrung, Löschung und Kinder</h2>
        <ul>
          <li><strong>Keine Serverspeicherung und volle Kontrolle vor Ort:</strong> Da wir keine Benutzerkonten anlegen und keine personenbezogenen Daten erheben oder übertragen, liegen keinerlei Daten auf einem Server. Gespeicherte Briefe verbleiben ausschließlich auf Ihrem eigenen Gerät und lassen sich einzeln oder vollständig über „Alle löschen“ (sowie durch Deinstallation der App oder Löschen der Website-Daten) entfernen.</li>
          <li><strong>Datenschutz für Kinder:</strong> Da weder App noch Website personenbezogene Daten von irgendjemandem erheben, werden wissentlich keine Daten von Kindern erfasst.</li>
        </ul>
      </section>

      <section class="card">
        <h2>5. Änderungen und Kontakt</h2>
        <p>Bei Änderungen dieser Datenschutzerklärung werden die aktualisierte Fassung und das Datum auf dieser Seite veröffentlicht.</p>
        <p>Bei Fragen zum Datenschutz oder zur Einsicht in den Quellcode besuchen Sie <a href="support.html" data-page-link="support">Hilfe &amp; FAQ</a>, prüfen Sie das Projekt auf <a href="https://github.com/tysongf/jw-letters" target="_blank" rel="noopener noreferrer">GitHub</a> oder nutzen Sie die im Google Play Store-Eintrag von <strong>Letters</strong> angegebene Kontakt-E-Mail-Adresse.</p>
      </section>
    `,
  },
  es: {
    docTitle: 'Política de privacidad - Cartas por la libertad religiosa',
    title: 'Política de privacidad',
    tagline: 'Se aplica a la aplicación Android Letters (com.jwletters.app) y al sitio web Cartas por la libertad religiosa.',
    updated: 'Última actualización: 16 de diciembre de 2026',
    body: `
      <section class="card">
        <h2>Resumen</h2>
        <p class="callout">Ni la aplicación Android <strong>Letters</strong> ni el sitio web <strong>Cartas por la libertad religiosa</strong> recopila, almacena, transmite, vende ni comparte datos personales.</p>
        <p>En algunos países los testigos de Jehová afrontan riesgos reales, por lo que ambas herramientas están diseñadas desde la base para no guardar nada sobre quienes las utilizan.</p>
      </section>

      <section class="card">
        <h2>1. La aplicación Android Letters</h2>
        <p>La aplicación Android (<strong>Letters</strong>, identificador <code>com.jwletters.app</code>) funciona completamente sin conexión en su dispositivo:</p>
        <ul>
          <li><strong>Sin permiso de Internet:</strong> la aplicación no declara el permiso <code>INTERNET</code> en su manifiesto de Android y no puede enviar ni recibir datos por la red.</li>
          <li><strong>Sin analíticas ni rastreo de terceros:</strong> no incluye SDK de analíticas, identificadores publicitarios ni bibliotecas de informes de fallos.</li>
          <li><strong>Guardado local opcional de cartas:</strong> los datos no guardados existen solo en memoria mientras la aplicación está abierta y se descartan al cerrarla. Si elige pulsar «Guardar carta localmente» o «Guardar y escribir otra», esas cartas se guardan únicamente en un archivo privado dentro del directorio sin copia de seguridad de la aplicación (<code>noBackupFilesDir</code>) para usarlas después. Nunca se envían a ningún sitio y puede eliminarlas una a una o con «Borrar todo».</li>
          <li><strong>Copias de seguridad y protección de pantalla:</strong> las copias de seguridad en la nube de Android y la transferencia entre dispositivos están desactivadas (<code>allowBackup="false"</code> y reglas de exclusión). La aplicación activa <code>FLAG_SECURE</code> para impedir capturas de pantalla y ocultar sus datos en la vista de aplicaciones recientes.</li>
          <li><strong>Datos de referencia incluidos:</strong> los directorios públicos de representantes, plantillas de cartas, datos por país y banderas vienen empaquetados en modo de solo lectura dentro de la aplicación (copiados una sola vez a un directorio sin copia de seguridad únicamente para leer la base de referencia).</li>
          <li><strong>Sugerencia local de idioma y país:</strong> la lista de idiomas y la zona horaria del dispositivo se consultan localmente en su dispositivo para sugerir idioma y país. Nunca se adivina su región y nada sale del dispositivo.</li>
        </ul>
        <p>Para la sección Seguridad de los datos de Google Play, esta aplicación no recopila datos ni comparte datos con terceros.</p>
      </section>

      <section class="card">
        <h2>2. El sitio web</h2>
        <p>El sitio web complementario es un sitio estático sin servidor de aplicaciones en tiempo de ejecución:</p>
        <ul>
          <li><strong>Sin cuentas ni cookies, guardado local opcional:</strong> no creamos cuentas ni establecemos cookies. Las entradas no guardadas quedan solo en memoria. Si decide guardar una carta para más tarde, se guarda únicamente en el <code>localStorage</code> de su navegador en este dispositivo. Puede eliminar cualquier carta o borrar todas en cualquier momento.</li>
          <li><strong>Sin rastreadores ni peticiones a terceros:</strong> una Política de Seguridad de Contenidos (CSP) estricta limita los scripts, estilos y conexiones únicamente a este origen, y una política <code>no-referrer</code> evita enviar cabeceras de referencia.</li>
          <li><strong>Generación local de cartas y PDF:</strong> todo lo que escribe y cada carta o PDF generado permanece en la pestaña de su navegador.</li>
          <li><strong>Sugerencia local de idioma y país:</strong> la configuración de idioma y la zona horaria del navegador se consultan localmente sin geolocalización por IP.</li>
          <li><strong>Conexiones al servidor web:</strong> como en cualquier sitio web, solicitar los archivos estáticos HTML, de datos y de banderas revela su dirección IP al servidor o proveedor de alojamiento que entrega esos archivos. El sitio está pensado para alojarse con TLS y sin registros de acceso.</li>
        </ul>
      </section>

      <section class="card">
        <h2>3. Acciones que usted decide realizar</h2>
        <p>Cuando termina de redactar una carta, cualquier acción externa solo ocurre cuando usted pulsa un botón:</p>
        <ul>
          <li><strong>Aplicación de correo:</strong> elegir la opción de correo abre su aplicación de correo mediante una acción <code>mailto:</code> con el destinatario, el asunto y el texto rellenados. Nada se envía hasta que usted lo envíe desde su aplicación de correo.</li>
          <li><strong>Formularios de contacto, sitios web y fuentes:</strong> abrir el formulario de un representante, su sitio oficial o una fuente abre su navegador web. Esos sitios externos se rigen por sus propias políticas de privacidad.</li>
          <li><strong>Portapapeles:</strong> copiar coloca el texto de la carta en el portapapeles de su dispositivo.</li>
          <li><strong>Compartir:</strong> usar "Compartir" abre la hoja de compartir del sistema (o el enlace elegido en la web) únicamente con un enlace y una breve descripción de la herramienta, nunca su carta ni sus datos personales.</li>
        </ul>
      </section>

      <section class="card">
        <h2>4. Conservación, eliminación de datos y menores</h2>
        <ul>
          <li><strong>Sin almacenamiento en servidores y control total local:</strong> dado que no creamos cuentas de usuario ni recopilamos ni transmitimos información personal, no existe ningún dato personal guardado en servidores. Las cartas que elija guardar permanecen estrictamente en su propio dispositivo y pueden borrarse individualmente o todas a la vez con «Borrar todo» (o al desinstalar la aplicación / borrar los datos del sitio).</li>
          <li><strong>Privacidad infantil:</strong> dado que ni la aplicación ni el sitio web recopilan información personal de nadie, no recopilamos conscientemente información personal de menores.</li>
        </ul>
      </section>

      <section class="card">
        <h2>5. Cambios y contacto</h2>
        <p>Si esta política de privacidad cambia, la versión actualizada y su fecha se publicarán en esta página.</p>
        <p>Si tiene preguntas sobre privacidad o desea revisar el código fuente, visite la página <a href="support.html" data-page-link="support">Ayuda y preguntas frecuentes</a>, consulte el proyecto en <a href="https://github.com/tysongf/jw-letters" target="_blank" rel="noopener noreferrer">GitHub</a>, o utilice el correo de contacto del desarrollador indicado en la ficha de Google Play de <strong>Letters</strong>.</p>
      </section>
    `,
  },
};

