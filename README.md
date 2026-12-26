# Cheatybot

Kontrolowany bot testowy Minecraft Java do sprawdzania antycheata na serwerze, którego jesteś właścicielem lub na którym masz zgodę.

## Termux — jedna komenda

```bash
pkg update -y && pkg install -y git nodejs-lts && rm -rf Cheatybot && git clone https://github.com/kaielk09/Cheatybot.git && cd Cheatybot && bash start.sh
```

Bot łączy się jako `testmc111` w trybie offline. Serwer musi dopuszczać takie logowanie. Wpisz adres i port serwera. Bot wysyła `/pcs antycheat on`, a następnie wykonuje maksymalnie 20 kontrolowanych prób budowania mostu.

Bot musi mieć bloki w ekwipunku i stać na pełnym bloku. Testuj na zabezpieczonej platformie bez wrogich mobów. Bot stale monitoruje moby i zdrowie; po wykryciu zagrożenia przerywa test. Nie daje to pełnej odporności na ataki, dlatego arena testowa powinna być odgrodzona.

Cheatybot wykonuje ograniczone, kontrolowane próby stawiania bloków. Nie używa spoofingu pakietów ani metod omijania antycheata. Samo rozłączenie nie dowodzi bana; dokładny powód jest dostępny tylko wtedy, gdy serwer przekaże go klientowi.

Nie używaj na serwerach bez zgody właściciela.
