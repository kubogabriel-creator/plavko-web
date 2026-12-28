// Popisy cvikov z katalógu: zapojené svaly, postup v krokoch a rada, po slovensky a po anglicky.
import { EN } from './en.js';
import { language } from './i18n.js';

const TEXTS = {
  'Bench press': {
    sk: ['hrudník, triceps, predné ramená', ['Ľahni si, chodidlá pevne na zemi, lopatky stiahni k sebe.', 'Osku pomaly spusti na stred hrudníka.', 'Vytlač ju hore, kým nemáš ruky vystreté.'], 'Zadok nechaj na lavičke a pri ťažkej váhe cvič s istením.'],
    en: ['chest, triceps, front shoulders', ['Lie down, feet firmly on the floor, shoulder blades pulled together.', 'Lower the bar slowly to the middle of your chest.', 'Press it up until your arms are straight.'], 'Keep your hips on the bench and use a spotter for heavy sets.'],
  },
  'Šikmý bench press': {
    sk: ['horná časť hrudníka, predné ramená, triceps', ['Lavičku nastav asi na 30 stupňov a opri sa celým chrbtom.', 'Osku pomaly spusti na hornú časť hrudníka.', 'Vytlač ju rovno hore.'], 'Čím strmšia lavička, tým viac pracujú ramená namiesto hrudníka.'],
    en: ['upper chest, front shoulders, triceps', ['Set the bench to about 30 degrees and rest your whole back on it.', 'Lower the bar slowly to your upper chest.', 'Press it straight up.'], 'The steeper the bench, the more your shoulders work instead of your chest.'],
  },
  'Tlaky s jednoručkami': {
    sk: ['hrudník, triceps, predné ramená', ['Ľahni si na lavičku a jednoručky drž nad hrudníkom.', 'Spúšťaj ich k bokom hrudníka, lakte mierne pri tele.', 'Vytlač ich hore nad hrudník.'], 'Obe ruky majú ísť rovnako rýchlo a rovnako hlboko.'],
    en: ['chest, triceps, front shoulders', ['Lie on the bench and hold the dumbbells above your chest.', 'Lower them to the sides of your chest, elbows slightly tucked in.', 'Press them back up above your chest.'], 'Both arms should move at the same speed and to the same depth.'],
  },
  Rozpažovanie: {
    sk: ['hrudník', ['Ľahni si na lavičku, jednoručky drž nad hrudníkom, lakte mierne ohnuté.', 'Pomaly rozpaž do strán, kým necítiš natiahnutie hrudníka.', 'Vráť ruky oblúkom nad hrudník.'], 'Ohnutie lakťov počas pohybu nemeň a vezmi si ľahšiu váhu.'],
    en: ['chest', ['Lie on the bench, dumbbells above your chest, elbows slightly bent.', 'Slowly open your arms to the sides until you feel a stretch in your chest.', 'Bring your arms back above your chest in an arc.'], 'Keep the same bend in your elbows and use a lighter weight.'],
  },
  Kliky: {
    sk: ['hrudník, triceps, brucho', ['Opri sa o dlane trochu širšie ako ramená, telo v jednej línii.', 'Spúšťaj sa, kým nie je hrudník tesne nad zemou.', 'Odtlač sa späť do vystretých rúk.'], 'Panva nesmie klesnúť. Ľahšia verzia je s kolenami na zemi.'],
    en: ['chest, triceps, abs', ['Place your hands slightly wider than your shoulders, body in one line.', 'Lower yourself until your chest is just above the floor.', 'Push back up to straight arms.'], 'Do not let your hips drop. For an easier version, keep your knees on the floor.'],
  },
  Dipy: {
    sk: ['hrudník, triceps, predné ramená', ['Vzopri sa na bradlách, ruky vystreté.', 'Spúšťaj sa, kým nemáš lakte ohnuté asi do pravého uhla.', 'Vytlač sa späť hore.'], 'Ramená drž ďalej od uší a nechoď hlbšie, ak v nich cítiš bolesť.'],
    en: ['chest, triceps, front shoulders', ['Support yourself on the bars with straight arms.', 'Lower yourself until your elbows are bent to about a right angle.', 'Push back up.'], 'Keep your shoulders away from your ears and do not go deeper if they hurt.'],
  },
  Zhyby: {
    sk: ['široký sval chrbta, biceps', ['Zaves sa nadhmatom trochu širšie ako ramená.', 'Stiahni lopatky a ťahaj lakte dole k telu.', 'Bradu dostaň nad hrazdu a pomaly sa spusti.'], 'Nehojdaj sa. Ak ešte nevládzeš, pomôž si gumou.'],
    en: ['lats, biceps', ['Hang with an overhand grip slightly wider than your shoulders.', 'Pull your shoulder blades down and drive your elbows towards your body.', 'Get your chin over the bar and lower yourself slowly.'], 'Do not swing. If you cannot do one yet, use a resistance band.'],
  },
  'Sťahovanie kladky': {
    sk: ['široký sval chrbta, biceps', ['Sadni si, stehná zapri pod opierku a chyť tyč širšie ako ramená.', 'Ťahaj tyč na hornú časť hrudníka, lakte smerujú dole.', 'Pomaly ju pusti späť hore.'], 'Nezakláňaj sa a tyč neťahaj za hlavu.'],
    en: ['lats, biceps', ['Sit down, lock your thighs under the pad and grip the bar wider than your shoulders.', 'Pull the bar to your upper chest with your elbows pointing down.', 'Let it back up slowly.'], 'Do not lean back and do not pull the bar behind your head.'],
  },
  'Príťahy v predklone': {
    sk: ['stred chrbta, široký sval chrbta, biceps', ['Pokrč kolená a predkloň sa s rovným chrbtom.', 'Osku pritiahni k bruchu, lakte idú dozadu.', 'Pomaly ju spusti do vystretých rúk.'], 'Trup sa nehýbe. Ak sa ti guľatí chrbát, uber váhu.'],
    en: ['middle back, lats, biceps', ['Bend your knees and lean forward with a flat back.', 'Pull the bar to your stomach, elbows going back.', 'Lower it slowly to straight arms.'], 'Your torso stays still. If your back rounds, use less weight.'],
  },
  'Príťahy na kladke': {
    sk: ['stred chrbta, široký sval chrbta, biceps', ['Sadni si vzpriamene, chodidlá opri a kolená mierne pokrč.', 'Pritiahni rukoväť k bruchu a stiahni lopatky k sebe.', 'Pomaly vystri ruky dopredu.'], 'Neťahaj hojdaním trupu, pracujú lakte a lopatky.'],
    en: ['middle back, lats, biceps', ['Sit tall, feet on the platform and knees slightly bent.', 'Pull the handle to your stomach and squeeze your shoulder blades together.', 'Slowly straighten your arms forward.'], 'Do not rock your torso. Let your elbows and shoulder blades do the work.'],
  },
  Pullover: {
    sk: ['široký sval chrbta, hrudník', ['Ľahni si na lavičku a jednoručku drž oboma rukami nad hrudníkom.', 'Takmer vystretými rukami ju spúšťaj oblúkom za hlavu.', 'Rovnakým oblúkom ju vráť nad hrudník.'], 'Choď len tak ďaleko, kým sa ti neprehýba chrbát.'],
    en: ['lats, chest', ['Lie on the bench and hold one dumbbell with both hands above your chest.', 'With almost straight arms, lower it in an arc behind your head.', 'Bring it back above your chest in the same arc.'], 'Only go as far as you can without arching your back.'],
  },
  Hyperextenzie: {
    sk: ['spodný chrbát, zadok, zadné stehná', ['Opri stehná o podložku a zapri päty.', 'S rovným chrbtom sa pomaly predkloň.', 'Zdvihni sa, kým nie je telo v jednej línii.'], 'Hore sa nezakláňaj, stačí rovná línia.'],
    en: ['lower back, glutes, hamstrings', ['Rest your thighs on the pad and lock your heels in.', 'Lean forward slowly with a flat back.', 'Raise yourself until your body is in one line.'], 'Do not lean back at the top. A straight line is enough.'],
  },
  Drep: {
    sk: ['stehná, zadok', ['Osku polož na hornú časť chrbta, nohy na šírku ramien.', 'Zadok posuň dozadu a choď dole s rovným chrbtom.', 'Zatlač celými chodidlami a postav sa.'], 'Kolená smerujú tam, kam špičky. Päty nedvíhaj.'],
    en: ['quads, glutes', ['Rest the bar on your upper back, feet shoulder-width apart.', 'Push your hips back and go down with a flat back.', 'Push through your whole feet and stand up.'], 'Your knees point where your toes point. Keep your heels down.'],
  },
  'Predný drep': {
    sk: ['predné stehná, zadok, brucho', ['Osku polož vpredu na ramená a lakte zdvihni dopredu.', 'Choď dole s vzpriameným trupom.', 'Zatlač do zeme a postav sa.'], 'Keď lakte klesnú, oska sa šmýka. Drž ich hore.'],
    en: ['quads, glutes, abs', ['Rest the bar on the front of your shoulders and lift your elbows forward.', 'Go down with your torso upright.', 'Push into the floor and stand up.'], 'If your elbows drop, the bar slides. Keep them high.'],
  },
  'Mŕtvy ťah': {
    sk: ['zadok, zadné stehná, chrbát', ['Postav sa k osi tak, aby bola nad stredom chodidiel, a chyť ju.', 'Vyrovnaj chrbát, spevni brucho a zatlač nohami do zeme.', 'Postav sa rovno, oska ide celý čas tesne pri nohách.'], 'Chrbát sa nesmie guľatiť. Začni s ľahkou váhou.'],
    en: ['glutes, hamstrings, back', ['Stand with the bar over the middle of your feet and grip it.', 'Flatten your back, brace your abs and push your feet into the floor.', 'Stand up straight with the bar close to your legs all the way.'], 'Your back must not round. Start with a light weight.'],
  },
  'Rumunský mŕtvy ťah': {
    sk: ['zadné stehná, zadok', ['Postav sa s osou v rukách, kolená mierne pokrčené.', 'Zadok tlač dozadu a osku spúšťaj popri stehnách.', 'Keď cítiš natiahnutie vzadu na stehnách, vráť sa hore.'], 'Ohnutie kolien sa takmer nemení, pohyb robia boky.'],
    en: ['hamstrings, glutes', ['Stand holding the bar, knees slightly bent.', 'Push your hips back and lower the bar along your thighs.', 'When you feel a stretch in your hamstrings, come back up.'], 'Your knees barely move. The movement comes from your hips.'],
  },
  Výpady: {
    sk: ['stehná, zadok', ['Postav sa rovno, jednoručky drž vedľa tela.', 'Urob dlhý krok a klesaj, kým nie je zadné koleno tesne nad zemou.', 'Zatlač prednou nohou, vráť sa a nohy vymeň.'], 'Trup drž rovno a predné koleno nech ide smerom špičky.'],
    en: ['quads, glutes', ['Stand tall with the dumbbells at your sides.', 'Take a long step and lower yourself until your back knee is just above the floor.', 'Push with your front leg, come back and switch legs.'], 'Keep your torso upright and your front knee in line with your toes.'],
  },
  'Leg press': {
    sk: ['stehná, zadok', ['Opri sa celým chrbtom a chodidlá daj na plošinu na šírku bokov.', 'Pomaly pokrč kolená smerom k hrudníku.', 'Vytlač plošinu, ale kolená úplne neprepínaj.'], 'Spodný chrbát sa nesmie odlepiť od opierky.'],
    en: ['quads, glutes', ['Rest your whole back on the pad and place your feet hip-width apart on the platform.', 'Slowly bend your knees towards your chest.', 'Push the platform away without locking your knees.'], 'Your lower back must stay on the pad.'],
  },
  'Výskoky na debnu': {
    sk: ['stehná, zadok, lýtka', ['Postav sa kúsok pred debnu, nohy na šírku bokov.', 'Pokrč kolená, švihni rukami a vyskoč.', 'Dopadni mäkko na celé chodidlá, postav sa a zostúp dole.'], 'Dole zostupuj krokom. Vezmi si nižšiu debnu, na ktorú doskočíš istotne.'],
    en: ['quads, glutes, calves', ['Stand a little in front of the box, feet hip-width apart.', 'Bend your knees, swing your arms and jump.', 'Land softly on your whole feet, stand up and step down.'], 'Step down, do not jump. Pick a lower box that you can land on safely.'],
  },
  'Hip thrust': {
    sk: ['zadok, zadné stehná', ['Lopatky opri o lavičku a osku polož na boky cez podložku.', 'Zatlač pätami a zdvihni boky do roviny s trupom.', 'Hore stiahni zadok a pomaly sa spusti.'], 'Bradu drž mierne pritiahnutú a hore sa neprehýbaj v krížoch.'],
    en: ['glutes, hamstrings', ['Rest your shoulder blades on the bench and place the bar on your hips over a pad.', 'Push through your heels and raise your hips level with your torso.', 'Squeeze your glutes at the top and lower slowly.'], 'Keep your chin slightly tucked and do not arch your lower back at the top.'],
  },
  'Výpony na lýtka': {
    sk: ['lýtka', ['Postav sa prednou časťou chodidiel na schodík, päty vo vzduchu.', 'Zdvihni sa čo najvyššie na špičky.', 'Pomaly spusti päty pod úroveň schodíka.'], 'Hore na chvíľu zastav a nepruž.'],
    en: ['calves', ['Stand with the front of your feet on a step, heels in the air.', 'Rise as high as you can onto your toes.', 'Slowly lower your heels below the step.'], 'Pause for a moment at the top and do not bounce.'],
  },
  'Tlak nad hlavu': {
    sk: ['ramená, triceps', ['Osku drž pri kľúčnych kostiach, ruky trochu širšie ako ramená.', 'Spevni brucho a zadok.', 'Vytlač osku rovno nad hlavu a pomaly ju vráť.'], 'Neprehýbaj sa v krížoch. Ak musíš, uber váhu.'],
    en: ['shoulders, triceps', ['Hold the bar at your collarbones, hands slightly wider than your shoulders.', 'Brace your abs and glutes.', 'Press the bar straight overhead and lower it slowly.'], 'Do not arch your lower back. If you have to, use less weight.'],
  },
  Upažovanie: {
    sk: ['bočné ramená', ['Postav sa rovno, jednoručky drž vedľa tela.', 'S mierne ohnutými lakťami zdvihni ruky do strán po výšku ramien.', 'Pomaly ich spusti.'], 'Ramená netlač k ušiam a nepomáhaj si švihom.'],
    en: ['side shoulders', ['Stand tall with the dumbbells at your sides.', 'With slightly bent elbows, raise your arms to the sides to shoulder height.', 'Lower them slowly.'], 'Do not shrug your shoulders and do not swing.'],
  },
  'Face pull': {
    sk: ['zadné ramená, horný chrbát', ['Lano nastav do výšky tváre a chyť ho oboma rukami.', 'Ťahaj ho k tvári, lakte idú do strán.', 'Stiahni lopatky a pomaly vráť ruky dopredu.'], 'Stačí ľahká váha. Pre plavcov dobrá protiváha k záberu.'],
    en: ['rear shoulders, upper back', ['Set the rope at face height and grip it with both hands.', 'Pull it towards your face with your elbows going out to the sides.', 'Squeeze your shoulder blades and slowly return.'], 'A light weight is enough. For swimmers it is a good balance to the pull.'],
  },
  'Vonkajšia rotácia ramena': {
    sk: ['malé svaly okolo ramena', ['Postav sa bokom ku kladke alebo gume, lakeť pri tele ohnutý do pravého uhla.', 'Otáčaj predlaktie smerom von.', 'Pomaly ho vráť pred brucho a potom vymeň ruky.'], 'Lakeť zostáva pri tele. Vezmi si naozaj malú váhu.'],
    en: ['small muscles around the shoulder', ['Stand side-on to the cable or band, elbow at your side bent to a right angle.', 'Rotate your forearm outwards.', 'Slowly bring it back in front of your stomach, then switch arms.'], 'Your elbow stays at your side. Use a really small weight.'],
  },
  'Bicepsový zdvih': {
    sk: ['biceps', ['Postav sa rovno, činky drž vedľa tela dlaňami dopredu.', 'Ohni lakte a zdvihni činky k ramenám.', 'Pomaly ich spusti až dole.'], 'Lakte drž pri tele a nepomáhaj si hojdaním.'],
    en: ['biceps', ['Stand tall with the weights at your sides, palms facing forward.', 'Bend your elbows and raise the weights to your shoulders.', 'Lower them slowly all the way down.'], 'Keep your elbows at your sides and do not swing.'],
  },
  'Kladivový zdvih': {
    sk: ['biceps, predlaktie', ['Postav sa rovno, jednoručky drž dlaňami k telu.', 'Ohni lakte a zdvihni jednoručky, palce smerujú hore.', 'Pomaly ich spusti.'], 'Zápästie drž rovno a lakte pri tele.'],
    en: ['biceps, forearms', ['Stand tall with the dumbbells at your sides, palms facing your body.', 'Bend your elbows and raise the dumbbells with your thumbs up.', 'Lower them slowly.'], 'Keep your wrists straight and your elbows at your sides.'],
  },
  'Tricepsové stláčanie kladky': {
    sk: ['triceps', ['Postav sa ku kladke, lakte ohnuté a pri tele.', 'Stlač rukoväť dole, kým nemáš ruky vystreté.', 'Pomaly ju pusti späť hore.'], 'Hýbe sa len predlaktie, lakte zostávajú na mieste.'],
    en: ['triceps', ['Stand at the cable, elbows bent and at your sides.', 'Push the handle down until your arms are straight.', 'Let it back up slowly.'], 'Only your forearms move. Your elbows stay in place.'],
  },
  'Francúzsky tlak': {
    sk: ['triceps', ['Ľahni si na lavičku a osku drž vystretými rukami nad hrudníkom.', 'Ohni len lakte a osku pomaly spúšťaj k čelu.', 'Vystri ruky späť hore.'], 'Lakte nerozťahuj do strán a začni s ľahkou váhou.'],
    en: ['triceps', ['Lie on the bench and hold the bar above your chest with straight arms.', 'Bend only your elbows and slowly lower the bar towards your forehead.', 'Straighten your arms again.'], 'Do not let your elbows flare out and start light.'],
  },
  Plank: {
    sk: ['brucho, hlboké svaly trupu', ['Opri sa o predlaktia, lakte pod ramenami.', 'Vystri nohy a opri sa o špičky.', 'Spevni brucho aj zadok a drž rovnú líniu.'], 'Dýchaj a nenechaj panvu klesnúť. Počíta sa čas.'],
    en: ['abs, deep core muscles', ['Rest on your forearms, elbows under your shoulders.', 'Straighten your legs and rest on your toes.', 'Brace your abs and glutes and hold a straight line.'], 'Keep breathing and do not let your hips drop. It is measured in time.'],
  },
  'Bočný plank': {
    sk: ['bočné brucho', ['Ľahni si na bok a opri sa o predlaktie, lakeť pod ramenom.', 'Zdvihni boky, aby telo tvorilo rovnú líniu.', 'Drž a potom vymeň stranu.'], 'Boky nesmú klesnúť ani sa vytočiť. Počíta sa čas.'],
    en: ['side abs', ['Lie on your side and rest on your forearm, elbow under your shoulder.', 'Raise your hips so your body forms a straight line.', 'Hold, then switch sides.'], 'Do not let your hips drop or rotate. It is measured in time.'],
  },
  'Hollow hold': {
    sk: ['brucho', ['Ľahni si na chrbát a spodný chrbát pritlač k zemi.', 'Zdvihni nohy aj lopatky a ruky natiahni za hlavu.', 'Drž telo mierne prehnuté ako miska.'], 'Ak sa ti dvíha spodný chrbát, daj nohy vyššie. Počíta sa čas.'],
    en: ['abs', ['Lie on your back and press your lower back into the floor.', 'Raise your legs and shoulder blades and stretch your arms behind your head.', 'Hold your body slightly curved like a bowl.'], 'If your lower back lifts, raise your legs higher. It is measured in time.'],
  },
  'Prednožovanie vo vise': {
    sk: ['spodné brucho, ohýbače bokov', ['Zaves sa na hrazdu, ruky vystreté.', 'Bez švihu zdvihni nohy dopredu.', 'Pomaly ich spusti.'], 'Ľahšia verzia je s pokrčenými kolenami.'],
    en: ['lower abs, hip flexors', ['Hang from the bar with straight arms.', 'Raise your legs forward without swinging.', 'Lower them slowly.'], 'For an easier version, bend your knees.'],
  },
  'Russian twist': {
    sk: ['šikmé brucho', ['Sadni si, pokrč kolená a mierne sa zakloň s rovným chrbtom.', 'Loptu drž pred sebou a otoč trup do jednej strany.', 'Prejdi cez stred na druhú stranu.'], 'Otáča sa trup, nielen ruky. Ťažšie je to s nohami vo vzduchu.'],
    en: ['obliques', ['Sit down, bend your knees and lean back slightly with a flat back.', 'Hold the ball in front of you and rotate your torso to one side.', 'Move through the middle to the other side.'], 'Rotate your torso, not just your arms. It is harder with your feet off the floor.'],
  },
  'Dead bug': {
    sk: ['hlboké svaly trupu', ['Ľahni si na chrbát, ruky hore, kolená nad bokmi.', 'Pomaly spúšťaj jednu ruku za hlavu a opačnú nohu vystri.', 'Vráť sa a vymeň strany.'], 'Spodný chrbát má byť celý čas pritlačený k zemi.'],
    en: ['deep core muscles', ['Lie on your back, arms up, knees above your hips.', 'Slowly lower one arm behind your head and straighten the opposite leg.', 'Come back and switch sides.'], 'Keep your lower back pressed into the floor the whole time.'],
  },
  'Hody medicinbalom': {
    sk: ['brucho, široký sval chrbta, ramená', ['Postav sa s nohami na šírku ramien a loptu zdvihni nad hlavu.', 'Celým telom ju hoď silno o zem pred seba.', 'Zodvihni ju z podrepu a opakuj.'], 'Kresba ukazuje hod o zem. Použi loptu, ktorá sa veľmi neodráža.'],
    en: ['abs, lats, shoulders', ['Stand with your feet shoulder-width apart and raise the ball overhead.', 'Use your whole body to slam it into the floor in front of you.', 'Pick it up from a squat and repeat.'], 'The drawing shows a slam. Use a ball that does not bounce much.'],
  },
  'Stláčanie vystretými rukami': {
    sk: ['široký sval chrbta, triceps', ['Postav sa ku kladke, mierne sa predkloň a chyť tyč vystretými rukami.', 'Stlač tyč oblúkom až k stehnám.', 'Pomaly ju pusti späť do výšky hlavy.'], 'Lakte sa takmer neohýbajú. Pohyb sa podobá záberu pod vodou.'],
    en: ['lats, triceps', ['Stand at the cable, lean forward slightly and grip the bar with straight arms.', 'Push the bar down in an arc to your thighs.', 'Let it back up slowly to head height.'], 'Your elbows barely bend. The movement is similar to the underwater pull.'],
  },
  'Príťahy v ľahu na lavičke': {
    sk: ['stred chrbta, široký sval chrbta, biceps', ['Ľahni si na brucho na vysokú lavičku a činku chyť pod ňou.', 'Pritiahni činku k lavičke, lakte idú hore popri tele.', 'Krátko zastav a pomaly ju spusti.'], 'Hrudník zostáva na lavičke, takže si nepomôžeš švihom.'],
    en: ['middle back, lats, biceps', ['Lie face down on a high bench and grip the bar underneath it.', 'Pull the bar to the bench, elbows going up along your body.', 'Pause briefly and lower it slowly.'], 'Your chest stays on the bench, so you cannot cheat by swinging.'],
  },
  'Príťah jednoručky': {
    sk: ['široký sval chrbta, stred chrbta, biceps', ['Jednou rukou sa opri o lavičku a rovno sa predkloň.', 'Pritiahni jednoručku smerom k boku.', 'Pomaly ju spusti a po sérii vymeň ruky.'], 'Ťahaj k boku, nie k hrudníku. Rameno drž ďalej od ucha.'],
    en: ['lats, middle back, biceps', ['Brace one hand on a bench and lean forward with a flat back.', 'Pull the dumbbell towards your hip.', 'Lower it slowly and switch arms after the set.'], 'Pull to your hip, not to your chest. Keep your shoulder away from your ear.'],
  },
  'Kozácky drep': {
    sk: ['vnútorné a predné stehná, zadok', ['Postav sa naširoko, špičky mierne von.', 'Prenes váhu na jednu nohu a choď do drepu, druhá noha zostane vystretá.', 'Vráť sa do stredu a choď na druhú stranu.'], 'Choď len tak hlboko, kým päta zostáva na zemi. Rozvíja aj pohyblivosť bokov, ktorú treba pri prsiach.'],
    en: ['inner thighs, quads, glutes', ['Take a wide stance with your toes slightly out.', 'Shift your weight to one leg and squat while the other leg stays straight.', 'Come back to the middle and go to the other side.'], 'Only go as deep as your heel stays down. It also builds the hip mobility you need for breaststroke.'],
  },
  'Vnútorná rotácia ramena': {
    sk: ['malé svaly okolo ramena', ['Gumu upevni vo výške pása a postav sa k nej bokom, lakeť ohnutý pri tele.', 'Pritiahni ruku pomaly pred brucho.', 'Kontrolovane ju pusti späť a potom vymeň ruky.'], 'Pod lakeť si môžeš dať zložený uterák. Začni s ľahkou gumou.'],
    en: ['small muscles around the shoulder', ['Anchor the band at waist height and stand side-on to it, elbow bent at your side.', 'Slowly pull your hand in front of your stomach.', 'Let it back with control, then switch arms.'], 'You can hold a folded towel under your elbow. Start with a light band.'],
  },
  'Zdvihy do Y': {
    sk: ['svaly medzi lopatkami, zadné ramená', ['Ľahni si na brucho, ruky daj do strán, palce smerujú hore.', 'Stiahni lopatky a zdvihni ruky zo zeme.', 'Posuň ich k hlave do tvaru Y, na chvíľu podrž a spusti.'], 'Stačí to bez váhy. Krk drž uvoľnený a pozeraj do zeme.'],
    en: ['muscles between the shoulder blades, rear shoulders', ['Lie face down with your arms out to the sides, thumbs up.', 'Squeeze your shoulder blades and lift your arms off the floor.', 'Move them towards your head into a Y, hold for a moment and lower.'], 'No weight is needed. Keep your neck relaxed and look at the floor.'],
  },
  'Klik plus': {
    sk: ['pílovitý sval pod lopatkou, hrudník, triceps', ['Urob obyčajný klik.', 'Hore s vystretými rukami tlač ďalej do zeme, kým sa lopatky neroztiahnu od seba.', 'Na chvíľu podrž a vráť sa do kliku.'], 'Ľahšia verzia je na kolenách alebo opretý o stenu.'],
    en: ['serratus muscle under the shoulder blade, chest, triceps', ['Do a normal push-up.', 'At the top, with straight arms, keep pushing into the floor until your shoulder blades spread apart.', 'Hold for a moment and go into the next push-up.'], 'For an easier version, do it on your knees or against a wall.'],
  },
  'Kraulové nohy v ľahu': {
    sk: ['brucho, ohýbače bokov', ['Ľahni si na chrbát, ruky vedľa tela.', 'Zdvihni vystreté nohy kúsok nad zem.', 'Striedavo nimi kmitaj hore a dole ako pri kraulových nohách.'], 'Spodný chrbát drž pri zemi. Ak sa dvíha, daj nohy vyššie. Počíta sa čas.'],
    en: ['abs, hip flexors', ['Lie on your back with your arms at your sides.', 'Raise your straight legs a little off the floor.', 'Kick them up and down in turn as in freestyle.'], 'Keep your lower back on the floor. If it lifts, raise your legs higher. It is measured in time.'],
  },
  'Plank s kraulovým záberom': {
    sk: ['brucho, ramená', ['Začni vo vzpore na vystretých rukách.', 'Jednou rukou opíš veľký kruh ako pri kraule.', 'Polož ju späť a zopakuj druhou rukou.'], 'Boky drž čo najviac v pokoji. Širší postoj nôh to uľahčí.'],
    en: ['abs, shoulders', ['Start in a push-up position with straight arms.', 'Move one arm in a big circle as in freestyle.', 'Put it back down and repeat with the other arm.'], 'Keep your hips as still as you can. A wider stance makes it easier.'],
  },
  'Výskok z drepu': {
    sk: ['stehná, zadok, lýtka', ['Postav sa na šírku ramien a choď do drepu.', 'Vyskoč čo najvyššie, ruky švihni hore.', 'Dopadni mäkko a pred ďalším skokom sa zastav.'], 'Dôležitá je rýchlosť, nie veľa opakovaní. Pomáha pri štarte a obrátke.'],
    en: ['quads, glutes, calves', ['Stand shoulder-width apart and go into a squat.', 'Jump as high as you can and swing your arms up.', 'Land softly and pause before the next jump.'], 'Speed matters, not lots of reps. It helps with starts and turns.'],
  },
  'Skok do diaľky': {
    sk: ['zadok, stehná, lýtka', ['Postav sa na šírku bokov, pokrč kolená a daj ruky dozadu.', 'Švihni rukami a odraz sa čo najďalej dopredu.', 'Dopadni mäkko do podrepu a chvíľu zostaň stáť.'], 'Podobá sa odrazu z bloku. Skáč na mäkkej, nešmykľavej podlahe.'],
    en: ['glutes, quads, calves', ['Stand hip-width apart, bend your knees and take your arms back.', 'Swing your arms and jump forward as far as you can.', 'Land softly in a half squat and hold for a moment.'], 'It is similar to the push off the block. Jump on a soft, non-slip floor.'],
  },
  'Vysoký ťah': {
    sk: ['zadok, zadné stehná, horný chrbát', ['Osku drž pri stehnách, mierne pokrč kolená a predkloň sa.', 'Prudko vystri boky a kolená.', 'Švih nôh dokonči ťahom osky k hrudníku, lakte idú hore.'], 'Silu dávajú nohy, nie ruky. Techniku sa nauč s trénerom a s ľahkou osou.'],
    en: ['glutes, hamstrings, upper back', ['Hold the bar at your thighs, bend your knees slightly and lean forward.', 'Straighten your hips and knees explosively.', 'Finish the leg drive by pulling the bar to your chest, elbows high.'], 'The power comes from your legs, not your arms. Learn it with a coach and a light bar.'],
  },
  'Expander kraul': {
    sk: ['široký sval chrbta, triceps, ramená', ['Expander upevni vo výške hrudníka, odstúp, aby bol napnutý, a predkloň sa s rovným chrbtom.', 'Jednou rukou zaber ako pri kraule, lakeť drž vysoko a dotiahni až za bok.', 'Ruku pomaly vráť dopredu, kým druhá zaberá.'], 'Opakovanie je jeden záber každou rukou. Radšej ľahšia guma a presný záber.'],
    en: ['lats, triceps, shoulders', ['Anchor the cord at chest height, step back until it is tight and lean forward with a flat back.', 'Pull with one arm as in freestyle, keep your elbow high and finish past your hip.', 'Slowly return the arm forward while the other one pulls.'], 'One rep is one pull with each arm. A lighter cord and a precise pull are better.'],
  },
  'Expander motýľ': {
    sk: ['široký sval chrbta, triceps, hrudník', ['Expander upevni vo výške hrudníka, odstúp a predkloň sa s rovným chrbtom.', 'Zaber oboma rukami naraz, najprv predlaktím, lakte zostávajú vysoko.', 'Rýchlo dotiahni za boky a pomaly vráť ruky dopredu.'], 'Záber začni pomaly a ku koncu zrýchli. Trup sa nehojdá.'],
    en: ['lats, triceps, chest', ['Anchor the cord at chest height, step back and lean forward with a flat back.', 'Pull with both arms at once, forearms first, elbows staying high.', 'Finish fast past your hips and return your arms slowly.'], 'Start the pull slowly and speed up towards the end. Your torso does not rock.'],
  },
  'Expander znak': {
    sk: ['široký sval chrbta, ramená, triceps', ['Expander upevni nízko, ľahni si na lavičku na chrbát, hlavou k nemu.', 'Zo vzpaženia zaber jednou rukou popri boku až k stehnu.', 'Ruku pomaly vráť za hlavu, kým druhá zaberá.'], 'Začni s ľahkou gumou a ruku za hlavou nenaťahuj cez bolesť.'],
    en: ['lats, shoulders, triceps', ['Anchor the cord low and lie on your back on a bench with your head towards it.', 'From overhead, pull with one arm along your side to your thigh.', 'Slowly return the arm behind your head while the other one pulls.'], 'Start with a light cord and do not stretch your arm overhead through pain.'],
  },
  'Expander prsia': {
    sk: ['hrudník, široký sval chrbta, predlaktia', ['Expander upevni vo výške hrudníka, odstúp, predkloň sa a ruky vystri dopredu.', 'Roztiahni ruky do strán a zaber predlaktím, lakte drž vysoko.', 'Spoj ruky pred hrudníkom a vystri ich dopredu.'], 'Lakte neťahaj za ramená. Kresba je pohľad zhora.'],
    en: ['chest, lats, forearms', ['Anchor the cord at chest height, step back, lean forward and stretch your arms out.', 'Sweep your hands outwards and pull with your forearms, elbows high.', 'Bring your hands together in front of your chest and stretch them forward.'], 'Do not pull your elbows behind your shoulders. The drawing is a view from above.'],
  },
  'Expander záchyt': {
    sk: ['široký sval chrbta, predlaktia, ramená', ['Expander upevni vo výške hrudníka, odstúp a v predklone vystri ruky dopredu.', 'Bez pohybu lakťov dole otoč predlaktia, kým prsty nesmerujú k zemi.', 'Na chvíľu podrž a pomaly sa vráť.'], 'Je to len prvá časť záberu. Lakeť je celý čas vyššie ako dlaň.'],
    en: ['lats, forearms, shoulders', ['Anchor the cord at chest height, step back, lean forward and stretch your arms out.', 'Without dropping your elbows, turn your forearms until your fingers point to the floor.', 'Hold for a moment and return slowly.'], 'This is only the first part of the pull. Your elbow stays higher than your hand.'],
  },
  'Expander dotiahnutie': {
    sk: ['triceps', ['Expander upevni vo výške hrudníka, odstúp, predkloň sa a lakte pritlač k telu.', 'Vystri ruky dozadu popri bokoch.', 'Na konci napni triceps a pomaly sa vráť.'], 'Hýbe sa len predlaktie. Je to posledná časť záberu.'],
    en: ['triceps', ['Anchor the cord at chest height, step back, lean forward and press your elbows to your sides.', 'Straighten your arms back past your hips.', 'Squeeze your triceps at the end and return slowly.'], 'Only your forearms move. This is the last part of the pull.'],
  },
  'Expander rozpažovanie': {
    sk: ['zadné ramená, svaly medzi lopatkami', ['Chyť gumu oboma rukami pred sebou vo výške ramien.', 'Roztiahni ju do strán a stiahni lopatky k sebe.', 'Pomaly vráť ruky dopredu.'], 'Ramená netlač k ušiam. Dobré na rozcvičenie pred plávaním.'],
    en: ['rear shoulders, muscles between the shoulder blades', ['Hold the band with both hands in front of you at shoulder height.', 'Pull it apart to the sides and squeeze your shoulder blades.', 'Slowly bring your arms back to the front.'], 'Do not shrug your shoulders. It is a good warm-up before swimming.'],
  },
  Predkopy: {
    sk: ['predné stehná', ['Sadni si na stroj, chrbát opri a valec daj nad členky.', 'Vystri kolená a zdvihni valec dopredu a hore.', 'Hore na chvíľu zastav a pomaly ho spusti.'], 'Kolená maj v osi stroja. Zadok sa nedvíha a váha nesmie padať dole.'],
    en: ['quads', ['Sit on the machine, rest your back and place the pad just above your ankles.', 'Straighten your knees and lift the pad forwards and up.', 'Pause at the top for a moment and lower it slowly.'], 'Line your knees up with the machine pivot. Keep your hips down and do not let the weight drop.'],
  },
  Zákopy: {
    sk: ['zadné stehná', ['Ľahni si na stroj na brucho, kolená kúsok za okrajom lavičky, valec nad pätami.', 'Ohni kolená a pritiahni valec k zadku.', 'Pomaly vystri nohy späť.'], 'Boky drž na lavičke. Na stroji v sede je pohyb rovnaký, len tlačíš valec dole pod seba.'],
    en: ['hamstrings', ['Lie face down on the machine, knees just past the edge of the bench, pad above your heels.', 'Bend your knees and pull the pad towards your glutes.', 'Slowly straighten your legs again.'], 'Keep your hips on the bench. On a seated machine the movement is the same, you just push the pad down under you.'],
  },
  'Fred combo': {
    sk: ['stehná, zadok, ramená, triceps, biceps', ['Jednoručky drž pri bokoch, urob drep a postav sa.', 'Zdvihni jednoručky k ramenám a urob druhý drep.', 'Pri vstávaní z drepu ich plynulo vytlač nad hlavu a potom spusti späť k bokom.'], 'Celé je to jedno opakovanie. Chrbát drž rovno a hore sa neprehýbaj v krížoch.'],
    en: ['quads, glutes, shoulders, triceps, biceps', ['Hold the dumbbells at your sides, squat and stand up.', 'Lift the dumbbells to your shoulders and squat again.', 'As you stand up, press them overhead in one smooth movement, then lower them back to your sides.'], 'All of this is one rep. Keep your back flat and do not arch your lower back at the top.'],
  },
};

/** Názov z katalógu pre cvik zapísaný po slovensky alebo po anglicky; vlastný cvik vráti undefined. */
export const catalogName = (name) => {
  const wanted = name.trim().toLowerCase();
  return Object.keys(TEXTS).find((key) => [key, EN[key] ?? key].some((known) => known.toLowerCase() === wanted));
};

export function describeExercise(key) {
  const [muscles, steps, tip] = TEXTS[key][language];
  return { muscles, steps, tip };
}
