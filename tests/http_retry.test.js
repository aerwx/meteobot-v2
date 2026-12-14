// Réessais HTTP : erreurs temporaires réessayées, erreurs définitives non.
const test = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');
const { getWithRetry } = require('../http_retry');

function stubAxios(failures, status) {
    let calls = 0;
    axios.get = async () => {
        calls++;
        if (calls <= failures) {
            const err = new Error(`HTTP ${status}`);
            err.response = { status };
            throw err;
        }
        return { status: 200, data: 'ok' };
    };
    return () => calls;
}

test('503 réessayé jusqu\'au succès', async () => {
    const calls = stubAxios(2, 503);
    const res = await getWithRetry('http://test', { baseDelay: 1, label: 'test' });
    assert.equal(res.status, 200);
    assert.equal(calls(), 3);
});

test('404 non réessayé', async () => {
    const calls = stubAxios(5, 404);
    await assert.rejects(getWithRetry('http://test', { baseDelay: 1 }), /404/);
    assert.equal(calls(), 1);
});

test('abandon après le nombre maximal de réessais', async () => {
    const calls = stubAxios(10, 429);
    await assert.rejects(getWithRetry('http://test', { baseDelay: 1, retries: 2 }), /429/);
    assert.equal(calls(), 3);
});
