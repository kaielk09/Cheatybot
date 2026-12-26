const mineflayer = require('mineflayer');
const { Vec3 } = require('vec3');
const readline = require('node:readline/promises');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = async q => (await rl.question(q)).trim();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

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
  let hasSpawned = false;
  let cycleRunning = false;
  let generation = 0;
  let deaths = 0;
  let respawnPending = false;
  let spawnTimeout = null;
  const maxDeaths = 10;
  const totalAttempts = 100;

  const bot = mineflayer.createBot({
    host,
    port,
    username: 'testmc111',
    auth: 'offline',
    version: false
  });

  function report(status, details = '') {
    if (ended) return;
    ended = true;
    generation++;
    if (spawnTimeout) clearTimeout(spawnTimeout);
    try { bot.clearControlStates(); } catch {}
    console.log('\n========== RAPORT CHEATYBOT ==========');
    console.log('Wynik: ' + status);
    console.log('Szczegóły: ' + (details || 'Brak dodatkowych informacji.'));
    console.log('Liczba śmierci i respawnów: ' + deaths);
    console.log('Uwaga: samo rozłączenie nie potwierdza bana.');
    console.log('======================================');
    try { bot.quit('Cheatybot test finished'); } catch {}
    rl.close();
  }

  const isCurrent = id => !ended && id === generation && bot.entity && bot.health > 0;
  const waitCurrent = async (ms, id) => {
    await sleep(ms);
    return isCurrent(id);
  };

  bot.on('login', () => console.log('[OK] Zalogowano do serwera.'));
  bot.on('messagestr', message => console.log('[CHAT] ' + message));
  bot.on('kicked', reason => {
    const text = typeof reason === 'string' ? reason : JSON.stringify(reason);
    const lower = text.toLowerCase();
    const looksLikeBan = /ban|banned|zban|zablokowan|cheat|anticheat|blacklist/.test(lower);
    report(looksLikeBan ? 'PRAWDOPODOBNY BAN' : 'ROZŁĄCZONY / SPRAWDŹ POWÓD', text);
  });
  bot.on('end', reason => {
    if (!ended) report('POŁĄCZENIE ZAKOŃCZONE', String(reason || 'Serwer zakończył połączenie.'));
  });
  bot.on('error', error => console.log('[BŁĄD] ' + error.message));

  bot.on('death', () => {
    if (ended || respawnPending) return;
    deaths++;
    generation++;
    cycleRunning = false;
    respawnPending = true;
    try { bot.clearControlStates(); } catch {}
    console.log('\n[RESPAWN] Bot zginął. Próba ' + deaths + '/' + maxDeaths + '. Odrodzenie za chwilę...');
    if (deaths > maxDeaths) {
      report('LIMIT ŚMIERCI', 'Bot zginął 10 razy. Zatrzymano automatyczne próby, aby uniknąć zapętlenia.');
      return;
    }

    setTimeout(() => {
      if (ended) return;
      try {
        if (typeof bot.respawn === 'function') bot.respawn();
        else bot.chat('/respawn');
      } catch (error) {
        console.log('[RESPAWN] Nie udało się wysłać żądania respawnu: ' + error.message);
      }

      if (spawnTimeout) clearTimeout(spawnTimeout);
      spawnTimeout = setTimeout(() => {
        if (!ended && respawnPending) {
          report('RESPAWN NIEUDANY', 'Serwer nie odrodził bota w ciągu 20 sekund. Sprawdź ustawienia respawnu.');
        }
      }, 20000);
    }, 1200);
  });

  async function runTestCycle() {
    if (ended || cycleRunning || !bot.entity || bot.health <= 0) return;
    cycleRunning = true;
    const id = ++generation;

    try {
      console.log('\n[OK] Bot jest w świecie. Uruchamiam cykl testowy.');
      if (!await waitCurrent(1200, id)) return;

      console.log('[INFO] Wysyłam /give testmc111 minecraft:stone 64');
      bot.chat('/give testmc111 minecraft:stone 64');

      let block = null;
      for (let attempt = 0; attempt < 30; attempt++) {
        if (!await waitCurrent(400, id)) return;
        block = bot.inventory.items().find(item =>
          /stone|dirt|cobblestone|planks|deepslate|netherrack|sandstone|andesite|granite|diorite|tuff|bricks/i.test(item.name)
        );
        if (block) break;
      }

      if (!block) {
        report('BRAK BLOKÓW', 'Nie otrzymano bloków po /give. Nick testmc111 musi mieć uprawnienia do tej komendy, a serwer musi obsługiwać minecraft:stone.');
        return;
      }

      console.log('[OK] Bloki gotowe: ' + block.name + ' x' + block.count);
      if (!await waitCurrent(500, id)) return;

      console.log('[INFO] Wysyłam poprawną komendę: /pcs anticheat on');
      bot.chat('/pcs anticheat on');
      if (!await waitCurrent(1800, id)) return;

      await bot.equip(block, 'hand');
      if (!isCurrent(id)) return;

      const failedTargets = new Set();
      const posKey = p => [p.x, p.y, p.z].join(',');

      const placementFaces = [
        new Vec3(1, 0, 0), new Vec3(-1, 0, 0),
        new Vec3(0, 1, 0), new Vec3(0, -1, 0),
        new Vec3(0, 0, 1), new Vec3(0, 0, -1)
      ];

      function findPlacementSpot(radius = 4) {
        const p = bot.entity.position;
        const center = new Vec3(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z));
        // Szukaj dowolnego pełnego bloku: naturalnego albo wcześniej postawionego.
        for (let y = -2; y <= 2; y++) {
          for (let x = -radius; x <= radius; x++) {
            for (let z = -radius; z <= radius; z++) {
              const refPos = center.plus(new Vec3(x, y, z));
              const reference = bot.blockAt(refPos);
              if (!reference || reference.boundingBox !== 'block') continue;
              for (const face of placementFaces) {
                const targetPos = refPos.plus(face);
                if (failedTargets.has(posKey(targetPos))) continue;
                const target = bot.blockAt(targetPos);
                if (target && ['air', 'cave_air', 'void_air'].includes(target.name) && target.boundingBox === 'empty') {
                  return { reference, face, targetPos };
                }
              }
            }
          }
        }
        return null;
      }

      async function moveToAnotherArea(reason = 'brak miejsca') {
        if (!isCurrent(id)) return false;
        console.log('[RUCH] Zmieniam miejsce (' + reason + ').');
        bot.chat('/gamemode creative testmc111');
        if (!await waitCurrent(700, id)) return false;
        try {
          if (bot.creative && typeof bot.creative.startFlying === 'function') bot.creative.startFlying();
          bot.setControlState('forward', true);
          bot.setControlState('sprint', true);
          bot.setControlState('jump', true);
          if (!await waitCurrent(1800, id)) return false;
        } finally {
          try { bot.clearControlStates(); } catch {}
          try { if (bot.creative && typeof bot.creative.stopFlying === 'function') bot.creative.stopFlying(); } catch {}
        }
        bot.chat('/gamemode survival testmc111');
        return waitCurrent(1100, id);
      }

      async function searchForPlacementSpot() {
        // Przemieszczaj się w creative, sprawdzając teren po każdym krótkim locie.
        for (let search = 1; search <= 60; search++) {
          if (!isCurrent(id)) return null;
          const spot = findPlacementSpot(5);
          if (spot) {
            console.log('[OK] Znaleziono miejsce do budowania na bloku: ' + spot.reference.name);
            bot.chat('/gamemode survival testmc111');
            if (!await waitCurrent(1400, id)) return null;
            return spot;
          }

          console.log('[SZUKANIE] Brak wolnego miejsca (' + search + '/60). Przelatuję dalej w creative.');
          bot.chat('/gamemode creative testmc111');
          if (!await waitCurrent(1200, id)) return null;
          try {
            if (bot.creative && typeof bot.creative.startFlying === 'function') bot.creative.startFlying();
            bot.setControlState('forward', true);
            bot.setControlState('sprint', true);
            bot.setControlState('jump', true);
            if (!await waitCurrent(1100, id)) return null;
          } finally {
            try { bot.clearControlStates(); } catch {}
            try {
              if (bot.creative && typeof bot.creative.stopFlying === 'function') bot.creative.stopFlying();
            } catch {}
          }
          bot.chat('/gamemode survival testmc111');
          if (!await waitCurrent(1500, id)) return null;
        }
        return null;
      }

      let placedCount = 0;
      let skippedCount = 0;
      const delays = [180, 220, 160, 240, 190, 210, 170, 230, 160, 200];

      async function movementBurst(step) {
        if (!isCurrent(id)) return false;
        const yaw = bot.entity.yaw;
        const forward = new Vec3(Math.round(-Math.sin(yaw)), 0, Math.round(Math.cos(yaw)));
        const right = new Vec3(forward.z, 0, -forward.x);
        const p = bot.entity.position;
        const base = new Vec3(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z));
        const side = step % 2 === 0 ? right : right.scaled(-1);
        const next = base.plus(forward);
        const sideNext = base.plus(side);
        const safeAhead = bot.blockAt(new Vec3(next.x, base.y - 1, next.z));
        const safeSide = bot.blockAt(new Vec3(sideNext.x, base.y - 1, sideNext.z));

        bot.setControlState('sprint', true);
        bot.setControlState('jump', step % 2 === 0);
        if (safeAhead && safeAhead.boundingBox === 'block') {
          bot.setControlState('forward', true);
          bot.setControlState('left', false);
          bot.setControlState('right', false);
        } else if (safeSide && safeSide.boundingBox === 'block') {
          bot.setControlState('forward', false);
          bot.setControlState(step % 2 === 0 ? 'right' : 'left', true);
        } else {
          bot.setControlState('forward', false);
          bot.setControlState('left', false);
          bot.setControlState('right', false);
          bot.setControlState('jump', false);
          bot.setControlState('sprint', false);
          await waitCurrent(250, id);
          return isCurrent(id);
        }

        if (!await waitCurrent(220 + (step % 3) * 70, id)) return false;
        bot.setControlState('forward', false);
        bot.setControlState('left', false);
        bot.setControlState('right', false);
        bot.setControlState('jump', false);
        bot.setControlState('sprint', false);
        return waitCurrent(100, id);
      }

      console.log('[START] 100 prób budowania + sprint, skoki i ruch boczny. Używane są zwykłe akcje klienta; brak speedhacka i spoofowania pakietów.');
      for (let i = 0; i < totalAttempts; i++) {
        if (!isCurrent(id)) return;
        console.log('Próba ' + (i + 1) + '/' + totalAttempts);

        let spot = findPlacementSpot(5);
        if (!spot) spot = await searchForPlacementSpot();
        if (!spot || !isCurrent(id)) {
          skippedCount++;
          console.log('[POMINIĘTO] Nie znaleziono miejsca po 60 przeszukaniach; przechodzę do następnej próby.');
          continue;
        }

        const reference = spot.reference;
        const face = spot.face;
        const targetPos = spot.targetPos;

        await bot.lookAt(targetPos, true);
        if (!isCurrent(id)) return;

        let placementError = null;
        try {
          await bot.placeBlock(reference, face);
        } catch (error) {
          placementError = error;
        }

        if (!await waitCurrent(70, id)) return;
        const placed = bot.blockAt(targetPos);
        if (placed && placed.boundingBox === 'block') {
          placedCount++;
          console.log('[OK] Postawiono blok (' + placedCount + '/' + totalAttempts + ').');
        } else {
          skippedCount++;
          failedTargets.add(posKey(targetPos));
          console.log('[ZMIANA MIEJSCA] Serwer nie potwierdził bloku w ' + posKey(targetPos) +
            (placementError ? '. Powód: ' + placementError.message : '.'));
          if (!await moveToAnotherArea('serwer nie potwierdził postawienia')) return;
          if (!findPlacementSpot(7)) {
            console.log('[SZUKANIE] Po zmianie miejsca nadal brak podłoża. Szukam dalej.');
            await searchForPlacementSpot();
          }
        }

        if (!await movementBurst(i)) return;
        await waitCurrent(Math.min(120, delays[i % delays.length]), id);
      }

      report('TEST ZAKOŃCZONY — 100 PRÓB', 'Zakończono ' + totalAttempts + ' prób; postawione bloki: ' + placedCount + '/' + totalAttempts + ', pominięte/nieudane: ' + skippedCount + '. Nie wykryto rozłączenia z powodem bana.');
    } catch (error) {
      if (isCurrent(id)) report('BŁĄD TESTU', error.message);
    } finally {
      if (id === generation) cycleRunning = false;
    }
  }

  bot.on('spawn', () => {
    if (ended) return;
    hasSpawned = true;
    respawnPending = false;
    if (spawnTimeout) clearTimeout(spawnTimeout);
    spawnTimeout = null;
    console.log('[SPAWN] Bot odrodził się. Ponawiam /give i test.');
    cycleRunning = false;
    runTestCycle();
  });

  setTimeout(() => {
    if (!hasSpawned && !ended) report('BRAK POŁĄCZENIA', 'Bot nie pojawił się w świecie w ciągu 60 sekund.');
  }, 60000);
}

main().catch(error => {
  console.error(error);
  rl.close();
});
