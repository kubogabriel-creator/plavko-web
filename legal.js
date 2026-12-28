// Zásady súkromia, úložisko a podmienky. Keď sa zmení, čo appka ukladá alebo kam čo posiela,
// treba zmeniť aj tieto texty (v oboch jazykoch) a dátum. Odsek je text, zoznam je pole.
export const UPDATED = '2026-12-28';
export const AUTHOR = { name: 'Jakub Gabriel', email: 'kubogabriel@gmail.com' };

export const LEGAL = {
  sk: [
    { title: 'Stručne', blocks: [
      'Plavko nemá účty, reklamy, analytiku ani sledovanie. Tvoje tréningy, tep a váha neprichádzajú k autorovi appky. Sú v tvojom zariadení a v službe, ktorú si sám pripojíš.',
    ] },
    { title: 'Čo je uložené v zariadení', blocks: [
      'Len to, čo appka potrebuje, aby fungovala:',
      [
        'prístup k pripojenému účtu (API kľúč Intervals.icu alebo prihlásenie cez Polar) a meno z neho',
        'rekordy, preteky, číslo profilu na swimrankings.net a tepové zóny',
        'rozpísaný tréning, jazyk, vzhľad, meno do PDF a ďalšie nastavenia',
        'pri Polare aj tréningy, tep, váha, pocit a náročnosť',
      ],
    ] },
    { title: 'Kam údaje odchádzajú', blocks: [
      [
        'Intervals.icu, ak si ho pripojíš: appka odtiaľ číta tréningy, tep a váhu a zapisuje, čo v nej uložíš. Rekordy, preteky, zóny a meno do PDF ukladá do poznámky „Plavko“ v tvojom kalendári, aby ich mali aj tvoje ďalšie zariadenia. Poznámku môže vidieť aj tréner s prístupom ku kalendáru.',
        'Polar, ak sa cezeň prihlásiš: požiadavky idú cez malý server Plavka v službe Cloudflare. Server údaje len posúva a nič neukladá.',
        'GitHub, kde je stránka uložená: ako každý hosting vidí pri otvorení tvoju IP adresu a ukladá si ju kvôli bezpečnosti.',
        'swimrankings.net: otvorí sa len vtedy, keď ťukneš na odkaz. Appka mu nič neposiela, v adrese je iba číslo profilu.',
      ],
      'Tieto služby majú vlastné zásady súkromia. PDF a záloha vznikajú v zariadení a odídu, len keď ich niekomu pošleš.',
    ] },
    { title: 'Údaje o zdraví', blocks: [
      'Tep, váha a pocit môžu hovoriť o tvojom zdraví, preto majú v GDPR prísnejšiu ochranu. Appka ich používa len na to, aby ti ich ukázala. Pri Polare prechádzajú cez server Plavka, preto si appka pred prihlásením pýta výslovný súhlas. Zrušíš ho odpojením účtu v Nastaveniach.',
    ] },
    { title: 'Ako dlho a aké máš práva', blocks: [
      'Údaje ostávajú v zariadení, kým ich nezmažeš. Pozrieť a opraviť ich môžeš priamo v appke, kópiu dostaneš cez Zálohu v Nastaveniach a zmažeš ich tlačidlom nižšie. Údaje v Intervals.icu a v Polare spravuješ v účte danej služby.',
      'Ak si myslíš, že sa s tvojimi údajmi zaobchádza nesprávne, môžeš podať sťažnosť na Úrad na ochranu osobných údajov Slovenskej republiky alebo na úrad v krajine, kde žiješ.',
    ] },
    { title: 'Cookies', blocks: [
      'Plavko nepoužíva cookies. Používa len úložisko prehliadača na veci zo zoznamu vyššie. Bez neho by appka nefungovala, preto naň podľa zákona netreba súhlas a nevidíš tu cookie lištu.',
    ] },
    { title: 'Podmienky používania', blocks: [
      [
        'Plavko je zadarmo a nič sa v ňom nepredáva, preto nemá platby ani pravidlá vrátenia peňazí.',
        'Pripájaj len svoj vlastný účet. API kľúč nikomu nedávaj; keby unikol, vytvor si v Intervals.icu nový.',
        'Štatistiky, zóny a návrh ladenia formy sú orientačné. Nie sú to lekárske rady a nenahrádzajú trénera ani lekára. Pri bolesti alebo ťažkostiach prestaň cvičiť.',
        'Appka sa môže zmeniť alebo prestať fungovať, napríklad keď sa zmení pripojená služba. Občas si sprav zálohu.',
        'Plavko je nezávislá appka. Intervals.icu, Polar, swimrankings.net ani GitHub ju nevytvorili ani neschválili.',
        'Tvoje práva zo zákona týmito podmienkami nie sú obmedzené.',
      ],
    ] },
    { title: 'Obrázky a cudzie súčasti', blocks: [
      'Nákresy cvikov sú vlastné kresby Plavka. Cudzie súčasti sú jsPDF (licencia MIT) a písmo Inter (licencia SIL OFL).',
    ] },
  ],
  en: [
    { title: 'In short', blocks: [
      'Plavko has no accounts, ads, analytics or tracking. Your workouts, heart rate and weight never reach the author of the app. They stay on your device and in the service you connect yourself.',
    ] },
    { title: 'What is stored on your device', blocks: [
      'Only what the app needs to work:',
      [
        'access to the connected account (the Intervals.icu API key or the Polar sign-in) and the name on it',
        'records, races, your swimrankings.net profile number and heart rate zones',
        'an unfinished workout, language, appearance, the name for PDFs and other settings',
        'with Polar also workouts, heart rate, weight, feel and effort',
      ],
    ] },
    { title: 'Where data goes', blocks: [
      [
        'Intervals.icu, if you connect it: the app reads workouts, heart rate and weight from it and writes what you save. Records, races, zones and the name for PDFs are kept in a “Plavko” note in your calendar so that your other devices have them too. A coach with access to the calendar can see the note.',
        'Polar, if you sign in with it: requests go through a small Plavko server hosted by Cloudflare. The server only passes data along and stores nothing.',
        'GitHub, which hosts this page: like any host, it sees your IP address when you open the page and stores it for security.',
        'swimrankings.net: opened only when you tap the link. The app sends it nothing; the address contains just the profile number.',
      ],
      'These services have their own privacy policies. PDFs and backups are created on your device and leave it only when you send them to someone.',
    ] },
    { title: 'Health data', blocks: [
      'Heart rate, weight and feel can say something about your health, so the GDPR protects them more strictly. The app uses them only to show them to you. With Polar they pass through the Plavko server, so the app asks for your explicit consent before you sign in. You withdraw it by disconnecting the account in Settings.',
    ] },
    { title: 'How long, and your rights', blocks: [
      'Data stays on the device until you delete it. You can view and correct it in the app, get a copy with Backup in Settings and delete it with the button below. Data in Intervals.icu and Polar is managed in your account there.',
      'If you think your data is being handled wrongly, you can complain to the Office for Personal Data Protection of the Slovak Republic or to the authority in the country where you live.',
    ] },
    { title: 'Cookies', blocks: [
      'Plavko uses no cookies. It only uses browser storage for the items listed above. The app would not work without it, so the law does not require consent and there is no cookie banner here.',
    ] },
    { title: 'Terms of use', blocks: [
      [
        'Plavko is free and sells nothing, so it has no payments and no refund rules.',
        'Connect only your own account. Do not give your API key to anyone; if it leaks, create a new one in Intervals.icu.',
        'Statistics, zones and the taper suggestion are only a guide. They are not medical advice and do not replace a coach or a doctor. Stop exercising if you feel pain or unwell.',
        'The app may change or stop working, for example when a connected service changes. Make a backup from time to time.',
        'Plavko is an independent app. It was not made or approved by Intervals.icu, Polar, swimrankings.net or GitHub.',
        'These terms do not limit your rights under the law.',
      ],
    ] },
    { title: 'Pictures and third-party parts', blocks: [
      'The exercise drawings are Plavko’s own. Third-party parts are jsPDF (MIT licence) and the Inter font (SIL OFL licence).',
    ] },
  ],
};
