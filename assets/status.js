'use strict';
api('ping').then(() => { $('api-status').textContent = 'TickMC service: online'; })
  .catch(() => { $('api-status').textContent = 'TickMC service: unreachable right now'; });
