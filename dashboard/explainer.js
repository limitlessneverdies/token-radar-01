// Token Radar — AI explainer (Global AI Builder's Challenge, Nov 2026).
//
// One-click plain-English explanation of any ranked protocol, built for the
// challenge's "meaningfully improve an existing project" rule: the dashboard
// already ranked protocols; this adds the AI layer that explains the ranking.
//
// Two modes, both honest about what they are:
//  1. Local explanation (default, always works, no network, no key):
//     explainProtocol(row) turns the row's own numbers — TVL, 7-day change,
//     age, category, chains, base multiple, growth/maturity multipliers —
//     into plain English. It is a deterministic reading of the model, not
//     a prediction and not a promise of a token or an airdrop.
//  2. Live AI (optional, best-effort): if the user fills in their own
//     OpenAI-compatible endpoint + API key + model in the panel, the
//     dashboard asks that model to rewrite the same facts in plain English.
//     Endpoint/key/model live ONLY in the browser's localStorage on the
//     user's own machine — they are never written into this repo, never
//     sent anywhere except the endpoint the user typed. No key is bundled:
//     the public repo must never contain one. If the fetch fails (offline,
//     CORS, bad key), the panel says so and the local explanation stays.
//
// Works in the browser (window.TokenRadarExplainer) and in Node
// (module.exports) so the same logic can be unit-tested.
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TokenRadarExplainer = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function pct(n, digits) { return (n >= 0 ? '+' : '') + n.toFixed(digits == null ? 1 : digits) + '%'; }

  function whatItDoes(row) {
    var c = (row.category || '').toLowerCase();
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0) return 'people lend and borrow crypto here';
    if (c.indexOf('dex') >= 0) return 'people swap tokens here';
    if (c.indexOf('yield') >= 0) return 'it puts deposited crypto to work to earn yield';
    if (c.indexOf('bridge') >= 0) return 'it moves crypto between blockchains';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'people stake crypto here to secure a chain and earn rewards';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'people trade leveraged perpetual contracts here';
    if (c.indexOf('stable') >= 0) return 'it issues or manages a stablecoin';
    if (c.indexOf('rwa') >= 0) return 'it brings real-world assets on-chain';
    if (c.indexOf('risk') >= 0) return 'it manages risk for other DeFi protocols — curating vaults and watching positions';
    if (c === 'chain' || c.indexOf('chain') >= 0) return 'it is a blockchain network itself, where apps are built and transactions settle';
    if (c.indexOf('liquid') >= 0) return 'it turns staked crypto into a liquid token people can still use';
    if (c.indexOf('farm') >= 0) return 'it helps people farm yield across protocols';
    return 'it is a DeFi protocol people use to move, lend or earn with crypto';
  }

  // Rows come in two shapes: dashboard data.js carries growth/maturity
  // multipliers flat on the row; board.json nests them under row.model.
  // Accept both so the same code works in the page and in tests.
  function mult(row, key) {
    if (row[key] != null) return row[key];
    if (row.model && row.model[key] != null) return row.model[key];
    return null;
  }

  function explainProtocol(row) {
    var gm = mult(row, 'growth_multiplier'), mm = mult(row, 'maturity_multiplier');
    var base = (row.model && row.model.base_multiple != null) ? row.model.base_multiple
      : (row.tvl_usd > 0 && gm != null && mm != null ? row.implied_value_usd / (row.tvl_usd * gm * mm) : 0);
    var ratio = row.tvl_usd > 0 ? row.implied_value_usd / row.tvl_usd : 0;
    var lines = [];
    lines.push('<p><strong>In plain English:</strong> ' + esc(row.name) + ' is a ' +
      esc((row.category || 'DeFi').toLowerCase()) + ' protocol where ' + whatItDoes(row) + '. ' +
      'It holds ' + money(row.tvl_usd) + ' of user funds (TVL) across ' +
      esc(row.chains && row.chains.length ? row.chains.join(', ') : 'its chains') + '.</p>');
    var rankLine = 'It ranks #' + row.rank + ' of 200 because its implied value is ' +
      money(row.implied_value_usd) + ' — about ' + ratio.toFixed(2) +
      '× its TVL. That number comes from the model: TVL × a base multiple of ' + base.toFixed(3) +
      ' (the median market-cap / TVL of tokenized ' + esc(row.category || 'protocols') +
      ' like it)' + (gm != null && mm != null ? ' × a growth multiplier of ' + gm + ' × a maturity multiplier of ' + mm : '') + '.';
    lines.push('<p>' + rankLine + '</p>');
    var growth = row.change_7d == null
      ? 'Its 7-day change is unknown, so growth neither helps nor hurts its score much.'
      : row.change_7d >= 0
        ? 'It grew ' + pct(row.change_7d) + ' in the last 7 days, which lifts its score — money is flowing in.'
        : 'It shrank ' + pct(row.change_7d) + ' in the last 7 days, which drags its score down — money is flowing out.';
    var age = row.age_days == null
      ? 'Its age is unknown, so the model treats it as about a year old.'
      : row.age_days < 180
        ? 'It is young — listed only ' + row.age_days + ' days ago — so the model discounts it a little for being unproven.'
        : 'It has been listed ' + row.age_days + ' days, so the model trusts it more than a brand-new protocol.';
    lines.push('<p>' + growth + ' ' + age + '</p>');
    var verdict = row.rank <= 10
      ? 'Verdict: one of the biggest pre-token names on the board — worth watching, but size is not safety.'
      : row.rank <= 40
        ? 'Verdict: on the 40-protocol watchlist — big enough to matter, still early enough to be interesting.'
        : 'Verdict: an early find below the $50M watchlist floor — smaller, so a token launch would move it more, and the risks are bigger too.';
    lines.push('<p><strong>' + verdict + '</strong></p>');
    lines.push('<p><strong>Risks, honestly:</strong> it has no token yet, so there may never be one and there is no guaranteed airdrop; ' +
      'the implied value is a model estimate, not a market price; and TVL can leave fast if yields drop or a bug is found. ' +
      'Never farm with money you cannot afford to lose.</p>');
    return lines.join('');
  }

  function buildAIPrompt(row) {
    return 'Explain this pre-token DeFi protocol in plain English for a beginner, in under 120 words. ' +
      'Use ONLY these facts, do not invent a token, price, or airdrop: name ' + row.name +
      ', category ' + (row.category || 'unknown') +
      ', chains ' + (row.chains || []).join(', ') +
      ', TVL $' + Math.round(row.tvl_usd) +
      ', 7-day change ' + (row.change_7d == null ? 'unknown' : row.change_7d + '%') +
      ', age ' + (row.age_days == null ? 'unknown' : row.age_days + ' days') +
      ', rank #' + row.rank + ' of 200, implied value $' + Math.round(row.implied_value_usd) +
      ' (a model estimate = TVL x base multiple x growth x maturity, NOT a market price). ' +
      'Cover: what it does, why it ranks here, and the two biggest risks. End with one sentence: this is not financial advice.';
  }

  // settings: { endpoint, apiKey, model } — endpoint like https://host/v1
  function fetchAIExplanation(row, settings) {
    var endpoint = (settings.endpoint || '').replace(/\/$/, '');
    var url = endpoint + '/chat/completions';
    return fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + settings.apiKey
      },
      body: JSON.stringify({
        model: settings.model || 'glm-5.3-flash',
        messages: [
          { role: 'system', content: 'You explain DeFi in plain English. Use only the facts given. Never invent a token, price, or airdrop.' },
          { role: 'user', content: buildAIPrompt(row) }
        ],
        temperature: 0.3
      })
    }).then(function (res) {
      if (!res.ok) throw new Error('AI endpoint returned HTTP ' + res.status);
      return res.json();
    }).then(function (data) {
      var text = data && data.choices && data.choices[0] && data.choices[0].message
        ? data.choices[0].message.content : '';
      if (!text) throw new Error('AI endpoint returned no text');
      return text;
    });
  }

  return { explainProtocol: explainProtocol, buildAIPrompt: buildAIPrompt, fetchAIExplanation: fetchAIExplanation, esc: esc };
});
