const mineflayer = require('mineflayer');
const { Vec3 } = require('vec3');
const readline = require('node:readline/promises');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = async (q) => (await rl.question(q)).trim();
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function main() {
  console.log('\n=== CHEATYBOT | TEST ANTYCHEATA ===');
  const host = await ask('Adres serwera: ');
  const rawPort = await ask('Port [25565]: ');
  const port = Number(rawPort || 25565);

  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
    console.log('Nieprawidłowy adres lub port.');
    rl.close();
    return;
  }

  console.log('\nBot użyje nicku testmc111 w trybie offline.');
  console.log('Serwer musi zezwalać na logowanie offline.');
  const confirm = (await ask('Czy to Twój serwer lub masz zgodę na test? (tak/nie): ')).toLowerCase();
  if (!['tak', 't', 'yes', 'y'].includes(confirm)) {
    console.log('Test anulowany.');
    rl.close();
    return;
  }

  let ended = false;
  let spawned = false;
  let testRunning = false;
  let disconnectReason = '';
  let deathHandled = false;
  let safetyMonitor = null;

  // Korzystamy z name/displayName, bez przestarzałych pól encji.
  const hostileNames = /(?:^|[^a-z])(zombie|skeleton|creeper|spider|witch|drowned|husk|stray|phantom|pillager|vindicator|ravager|slime|guardian|blaze|ghast|hoglin|zoglin|warden|silverfish|endermite)(?:$|[^a-z])/i;
  function nearbyHostile(radius = 16) {
    if (!bot.entity || !bot.entities) return null;
    let nearest = null;
    let nearestDistance = Infinity;
    for (const entity of Object.values(bot.entities)) {
      if (!entity || entity === bot.entity || !entity.position) continue;
      const label = `${entity.name || ''} ${entity.displayName || ''}`.toLowerCase();
      if (!hostileNames.test(label)) continue;
      const distance = entity.position.distanceTo(bot.entity.position);
      if (distance <= radius && distance < nearestDistance) {
        nearest = entity;
        nearestDistance = distance;
      }
    }
    return nearest ? { entity: nearest, distance: nearestDistance } : null;
  }
  function safeToTest() {
    if (!bot.entity || bot.health <= 0) return { ok: false, reason: 'Bot nie ma aktywnej postaci lub stracił całe zdrowie.' };
    const threat = nearbyHostile(16);
    if (threat) {
      const label = threat.entity.name || threat.entity.displayName || 'wrogi mob';
      return { ok: false, reason: `Wykryto ${label} w odległości ${threat.distance.toFixed(1)} bloku/bloków. Test zatrzymany.` };
    }
    if (bot.health < 14) return { ok: false, reason: `Niskie zdrowie: ${bot.health}/20. Test zatrzymany.` };
    return { ok: true };
  }

  const bot = mineflayer.createBot({
    host,
    port,
    username: 'testmc111',
    auth: 'offline',
    version: false
  });

  function report(status, reason = '') {
    if (ended) return;
    ended = true;
    try { bot.clearControlStates(); } catch {}
    if (safetyMonitor) clearInterval(safetyMonitor);
    safetyMonitor = null;
    try { if (bot && bot.quit) bot.quit('Cheatybot test finished'); } catch {}
    console.log('\n========== RAPORT CHEATYBOT ==========');
    console.log('Wynik: ' + status);
    console.log('Szczegóły: ' + (reason || 'Brak dodatkowych informacji.'));
    console.log('Uwaga: samo rozłączenie nie potwierdza bana.');
    console.log('======================================');
    rl.close();
  }

  bot.on('login', () => console.log('[OK] Zalogowano do serwera.'));
  bot.on('messagestr', message => console.log('[CHAT] ' + message));
  bot.on('kicked', reason => {
    disconnectReason = typeof reason === 'string' ? reason : JSON.stringify(reason);
    report('ROZŁĄCZONY / SPRAWDŹ, CZY TO BAN', disconnectReason);
  });
  bot.on('end', reason => {
    if (!ended) report('POŁĄCZENIE ZAKOŃCZONE', String(reason || disconnectReason || 'Brak informacji'));
  });
  bot.on('error', error => console.log('[BŁĄD] ' + error.message));
  bot.on('death', () => {
    if (deathHandled || ended) return;
    deathHandled = true;
    report('TEST PRZERWANY — BOT ZGINĄŁ', 'Bot zginął. To błąd warunków testowych, a nie dowód wykrycia cheata ani bana.');
  });
  bot.on('health', () => {
    if (!ended && testRunning && bot.health < 14) {
      report('TEST ZATRZYMANY — NISKIE ZDROWIE', `Bot ma ${bot.health}/20 zdrowia. Test przerwany, zanim sytuacja stanie się niebezpieczna.`);
    }
  });

  bot.once('spawn', async () => {
    spawned = true;
    if (testRunning) return;
    testRunning = true;

    console.log('[OK] Bot pojawił się w świecie.');
    // Monitoring działa stale, także w trakcie oczekiwania i ruchu.
    safetyMonitor = setInterval(() => {
      if (ended || !testRunning) return;
      const safety = safeToTest();
      if (!safety.ok) {
        report('TEST WSTRZYMANY — ZAGROŻENIE', safety.reason + ' Usuń moby lub przenieś bota na zabezpieczoną platformę.');
      }
    }, 250);
    await sleep(1800);
    if (ended) return;
    const initialSafety = safeToTest();
    if (!initialSafety.ok) {
      report('TEST WSTRZYMANY — NIEBEZPIECZNA OKOLICA', initialSafety.reason + ' Przenieś bota na zabezpieczoną platformę i uruchom ponownie.');
      return;
    }

    console.log('[INFO] Wysyłam komendę give dla testmc111...');
    bot.chat('/give testmc111 minecraft:stone 64');
    console.log('[INFO] Czekam na bloki z serwera (do 10 sekund)...');

    let block = null;
    for (let attempt = 0; attempt < 20; attempt++) {
      await sleep(500);
      if (ended) return;
      block = bot.inventory.items().find(item =>
        /stone|dirt|cobblestone|planks|deepslate|netherrack|sandstone|andesite|granite|diorite|tuff|bricks/i.test(item.name)
      );
      if (block) break;
    }

    if (!block) {
      report('TEST PRZERWANY', 'Nie otrzymano bloków. Komenda /give wymaga uprawnień operatora lub odpowiednich permisji dla testmc111. Nadaj je botowi albo daj mu bloki ręcznie.');
      return;
    }

    console.log('[OK] Otrzymano bloki: ' + block.name + ' x' + block.count);
    const beforeAntiCheat = safeToTest();
    if (!beforeAntiCheat.ok) {
      report('TEST WSTRZYMANY — NIEBEZPIECZNA OKOLICA', beforeAntiCheat.reason);
      return;
    }
    await sleep(1000);
    if (ended) return;

    console.log('[INFO] Wysyłam: /pcs antycheat on');
    bot.chat('/pcs antycheat on');
    await sleep(2500);
    if (ended) return;

    try {
      await bot.equip(block, 'hand');
      const p = bot.entity.position;
      const below = new Vec3(Math.floor(p.x), Math.floor(p.y) - 1, Math.floor(p.z));
      let reference = bot.blockAt(below);

      if (!reference || reference.boundingBox !== 'block') {
        report('TEST PRZERWANY', 'Bot nie stoi na pełnym bloku. Ustaw go na przygotowanej platformie.');
        return;
      }

      const forward = new Vec3(
        Math.round(-Math.sin(bot.entity.yaw)),
        0,
        Math.round(Math.cos(bot.entity.yaw))
      );
      const delays = [650, 700, 600, 750, 650, 700, 600, 260, 220, 280,
                      240, 300, 250, 280, 500, 800, 450, 900, 550, 750];
      const scenarioName = i => i < 7 ? 'MOST — TEMPO NORMALNE' : i < 14 ? 'MOST — SZYBSZE TEMPO KONTROLNE' : 'MOST — ZMIENNE ODSTĘPY';

      console.log('[START] 20 kontrolowanych prób w 3 scenariuszach: normalnym, szybszym i ze zmiennymi odstępami.');
      for (let i = 0; i < 20; i++) {
        if (ended || !bot.entity) return;
        const safety = safeToTest();
        if (!safety.ok) {
          report('TEST WSTRZYMANY — MOB LUB ŚMIERĆ', safety.reason + ' Wynik prób wykonanych do tej pory nie jest traktowany jako wykrycie cheata.');
          return;
        }
        if (bot.health < 10) {
          report('TEST WSTRZYMANY — NISKIE ZDROWIE', 'Bot ma mniej niż 5 serc. Uzupełnij zdrowie i uruchom test ponownie.');
          return;
        }
        console.log('Próba ' + (i + 1) + '/20 — ' + scenarioName(i));

        bot.setControlState('sneak', i % 4 === 0);
        const nextPos = reference.position.plus(forward);
        const beforePlace = bot.blockAt(nextPos);
        if (!beforePlace || !/air/.test(beforePlace.name)) {
          report('TEST ZATRZYMANY', 'Miejsce docelowe nie jest wolnym, załadowanym blokiem powietrza. Sprawdź platformę i chunk.');
          return;
        }

        // Ustawienie celownika na miejsce docelowe poprawia zgodność z wymaganiami serwera.
        await bot.lookAt(nextPos, true);
        let placementError = null;
        try {
          await bot.placeBlock(reference, forward);
        } catch (error) {
          placementError = error;
          // Nie zakładamy od razu porażki: serwer mógł wysłać zmianę bloku z opóźnieniem.
          for (let retry = 0; retry < 10; retry++) {
            await sleep(200);
            const observed = bot.blockAt(nextPos);
            if (observed && observed.boundingBox === 'block') break;
          }
        }
        await sleep(200);

        const placed = bot.blockAt(nextPos);
        if (!placed || placed.boundingBox !== 'block') {
          report('TEST ZATRZYMANY — BLOK NIEPOTWIERDZONY',
            placementError
              ? 'Mineflayer nie otrzymał potwierdzenia, a blok nie pojawił się w świecie. Możliwe: brak uprawnień, zła pozycja, ochrona regionu lub opóźnienie serwera. Szczegóły: ' + placementError.message
              : 'Serwer nie potwierdził postawienia kolejnego bloku.');
          return;
        }
        reference = placed;

        bot.setControlState('forward', true);
        await sleep(delays[i]);
        bot.setControlState('forward', false);
        bot.setControlState('sneak', false);
        await sleep(350);
      }

      report('TEST ZAKOŃCZONY — 20/20', 'Wszystkie kontrolowane próby zakończyły się bez rozłączenia. Nie oznacza to automatycznie, że antycheat działa lub nie działa.');
    } catch (error) {
      report('BŁĄD TESTU', error.message);
    }
  });

  setTimeout(() => {
    if (!spawned && !ended) report('BRAK POŁĄCZENIA', 'Nie udało się pojawić w świecie w ciągu 60 sekund.');
  }, 60000);
}

main().catch(error => {
  console.error(error);
  rl.close();
});
