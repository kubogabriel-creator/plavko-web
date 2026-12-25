# Prihlásenie do Polaru

Malý medziserver pre Cloudflare Workers (stačí bezplatný plán). Drží tajný kľúč appky a posúva požiadavky do Polar AccessLink. Nič neukladá.

1. Na [admin.polaraccesslink.com](https://admin.polaraccesslink.com) vytvor klienta s adresou presmerovania `https://kubogabriel-creator.github.io/plavko-web/`.
2. [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/kubogabriel-creator/plavko-web/tree/main/polar-server) a zadaj Client ID a Client secret.
3. Adresu servera (`https://plavko-polar.….workers.dev`) zapíš do `polar-config.js` a do `connect-src` v `index.html`.

Client secret patrí len do Cloudflare, nikdy do tohto repozitára.
