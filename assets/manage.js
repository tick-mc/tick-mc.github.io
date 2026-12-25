'use strict';
let key = '';
function show(info) {
  $('owner-login').hidden = !!info;
  $('panel').hidden = !info;
  if (!info) { key = ''; return; }
  $('server-name').textContent = info.name;
  $('server-url').textContent = info.url;
  $('server-url').href = info.url;
  $('server-seen').textContent = info.last_seen ? 'Last report ' + new Date(info.last_seen * 1000).toLocaleString() : 'No reports yet';
}
async function act(action, body, done) {
  try {
    const info = await api(action, { key, body });
    if (info.deleted) show(null); else show(info);
    message($('result'), done);
  } catch (e) { message($('result'), e.message, true); }
}
$('owner-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  key = $('key').value.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(key)) { message($('result'), 'The owner key is 64 letters and numbers.', true); return; }
  try {
    show(await api('info', { key }));
    $('key').value = '';
    message($('result'), '');
  } catch (err) { message($('result'), err.message, true); }
});
$('password-form').addEventListener('submit', (e) => {
  e.preventDefault();
  act('password', { password: $('new-password').value }, 'Password changed. Everyone has to sign in again.');
  $('new-password').value = '';
});
$('relink').addEventListener('click', () => {
  if (confirm('Create a new link? The old link stops working immediately.')) act('relink', {}, 'New link created.');
});
$('delete-form').addEventListener('submit', (e) => {
  e.preventDefault();
  if ($('confirm').value !== 'DELETE') { message($('result'), 'Type DELETE to confirm.', true); return; }
  $('confirm').value = '';
  act('delete', {}, 'The server and all its history were deleted. Stop the plugin, or use /tickmc register to start again.');
});
$('done').addEventListener('click', () => { show(null); message($('result'), ''); });
