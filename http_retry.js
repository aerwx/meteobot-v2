// Requête GET avec réessais sur les erreurs temporaires (429, 5xx, réseau)

'use strict';

const axios  = require('axios');
const logger = require('./logger');

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const RETRYABLE_CODES  = new Set(['ECONNABORTED', 'ECONNRESET', 'ETIMEDOUT', 'EAI_AGAIN', 'ENOTFOUND']);

function isRetryable(err) {
    const status = err.response?.status;
    return status ? RETRYABLE_STATUS.has(status) : RETRYABLE_CODES.has(err.code);
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Le délai d'attente double à chaque nouvel essai
async function getWithRetry(url, { timeout = 10000, retries = 3, baseDelay = 2000, label = 'HTTP' } = {}) {
    for (let attempt = 0; ; attempt++) {
        try {
            return await axios.get(url, { timeout });
        } catch (err) {
            if (attempt >= retries || !isRetryable(err)) throw err;
            const delay = baseDelay * 2 ** attempt;
            const reason = err.response?.status ?? err.code;
            logger.warn(`⚠️  ${label} : erreur ${reason}, nouvel essai dans ${delay / 1000}s (${attempt + 1}/${retries})`);
            await sleep(delay);
        }
    }
}

module.exports = { getWithRetry };
