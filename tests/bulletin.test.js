// Bulletin : cache, une seule génération pour des appels simultanés, délai /meteo.
// Les appels réseau (Open-Meteo, Gemini) et le dessin de la carte sont simulés.
const test = require('node:test');
const assert = require('node:assert/strict');

const meteo  = require('../meteo_helper');
const gemini = require('../gemini_helper');
let generations = 0;
meteo.fetchTemperatures = async () => {
    generations++;
    await new Promise(r => setTimeout(r, 20));
    return [{ name: 'Lyon', current: 12, max: 14, min: 6, weathercode: 3, description: 'Couvert' }];
};
meteo.fetchWeatherMap   = async () => Buffer.from('png');
gemini.generateMeteoMessage = async () => 'Synthèse';

const { getBulletin } = require('../bulletin');
const meteoCmd = require('../commands/meteo');

test('appels simultanés : une seule génération, puis cache', async () => {
    const [a] = await Promise.all([getBulletin(), getBulletin(), getBulletin()]);
    assert.equal(generations, 1);
    assert.match(a.content, /Synthèse/);
    assert.deepEqual(a.allowedMentions, { parse: [] });
    assert.equal(a.files.length, 1);
    await getBulletin();
    assert.equal(generations, 1);
    await getBulletin({ fresh: true });
    assert.equal(generations, 2);
});

test('/meteo : délai de 60 s par utilisateur', async () => {
    const replies = [];
    const fake = id => ({
        user: { id },
        reply: async o => replies.push(`refus:${id}`),
        deferReply: async () => {},
        editReply: async () => replies.push(`bulletin:${id}`),
    });
    await meteoCmd.execute(fake('a'));
    await meteoCmd.execute(fake('a'));
    await meteoCmd.execute(fake('b'));
    assert.deepEqual(replies, ['bulletin:a', 'refus:a', 'bulletin:b']);
    assert.equal(meteoCmd._cooldownLeft('a', Date.now() + 61_000), 0);
});
