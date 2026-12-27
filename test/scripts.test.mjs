// scripts/: the image's defaults, the first boot and the first login.
//   node --test test/*.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sandbox } from './helpers/shell.mjs';

test('the build sets Breeze Dark and JetBrains Mono for everyone', (t) => {
  const box = sandbox(t);
  box.stub('kwriteconfig6');
  const { code, out } = box.run('scripts/build.sh');
  assert.equal(code, 0);
  assert.match(out, /Breeze Dark and JetBrains Mono are the defaults/);
  const set = box.calls('kwriteconfig6').map(box.plain);
  assert.equal(set.length, 3);
  assert.ok(set.every((c) => c.startsWith('kwriteconfig6 --file /etc/xdg/kdeglobals --group ')));
  assert.match(set[0], /LookAndFeelPackage org\.kde\.breezedark\.desktop$/);
  assert.match(set[2], /--key fixed JetBrains Mono,10,/);
});

test('a setting that cannot be written stops the build', (t) => {
  const { code, out } = sandbox(t).run('scripts/build.sh');
  assert.equal(code, 99);
  assert.doesNotMatch(out, /defaults/);
});

test('the first boot turns on podman and notes the time', (t) => {
  const box = sandbox(t);
  box.stub('systemctl');
  assert.equal(box.run('scripts/first-boot.sh').code, 0);
  assert.deepEqual(box.calls(), ['systemctl enable --now podman.socket']);
  assert.match(box.read('/var/lib/foundry/installed'), /^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\dZ\n$/);
});

test('the first login makes a Projects folder, and leaves one that is there alone', (t) => {
  const box = sandbox(t);
  box.stub('git');
  box.copy('files/cheatsheet.md', '/usr/share/foundry/cheatsheet.md');
  assert.equal(box.run('scripts/first-login.sh').code, 0);
  assert.equal(box.read('/home/Projects/README.md'), box.read('/usr/share/foundry/cheatsheet.md'));
  assert.deepEqual(box.calls('git'), ['git config --global init.defaultBranch main']);
  box.write('/home/Projects/README.md', 'my notes');
  assert.equal(box.run('scripts/first-login.sh').code, 0);
  assert.equal(box.read('/home/Projects/README.md'), 'my notes');
});
