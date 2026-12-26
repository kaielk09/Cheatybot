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
    console.log('\n========== RAPORT CHEATYBOT ==========');
    console.log('Wynik: ' + status);
    console.log('Powód rozłączenia: ' + (reason || 'Serwer nie podał powodu.'));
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

  bot.once('spawn', async () => {
    spawned = true;
    if (testRunning) return;
    testRunning = true;

    console.log('[OK] Bot pojawił się w świecie.');
    await sleep(1800);
    if (ended) return;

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
      const delays = [500, 650, 450, 700, 550, 750, 400, 600, 500, 700,
                      450, 650, 550, 750, 400, 600, 500, 700, 450, 650];

      console.log('[START] 20 kontrolowanych prób budowania mostu.');
      for (let i = 0; i < 20; i++) {
        if (ended || !bot.entity) return;
        console.log('Próba ' + (i + 1) + '/20');

        bot.setControlState('sneak', i % 4 === 0);
        await bot.placeBlock(reference, forward);
        await sleep(250);

        const nextPos = reference.position.plus(forward);
        const placed = bot.blockAt(nextPos);
        if (!placed || placed.boundingBox !== 'block') {
          report('TEST ZATRZYMANY', 'Serwer nie potwierdził postawienia kolejnego bloku.');
          return;
        }
        reference = placed;

        bot.setControlState('forward', true);
        await sleep(delays[i]);
        bot.setControlState('forward', false);
        bot.setControlState('sneak', false);
        await sleep(350);
      }

      report('20 PRÓB ZAKOŃCZONE', 'Bot nie został rozłączony podczas testu.');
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
