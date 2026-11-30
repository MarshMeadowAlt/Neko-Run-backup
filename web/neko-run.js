/* Neko Run — a Chrome-dino style pixel cat runner by the Nekomo community.
   Usage: <div data-neko-run data-prefix="myapp_" data-mode="embed|app"></div> + <script src="neko-run.js" defer></script>
   Keys: Space / Up / W jump (hold = higher) · Down / S duck · P pause · F full screen · M mute · Esc close settings. */
(function () {
    'use strict';

    var H = 150, GROUND = 128, PX = 2, CAT_X = 36;
    var STEP = 1000 / 60;
    var FONT = '"Press Start 2P", monospace';
    var AUTO_FS_FRAMES = 60 * 12;

    var DIFFICULTY = {
        easy: { label: 'Easy', start: 4.8, accel: 0.0009, max: 9.5, crowsAfter: 300, gapMul: 1.25 },
        normal: { label: 'Normal', start: 5.5, accel: 0.0014, max: 12, crowsAfter: 180, gapMul: 1 },
        hard: { label: 'Hard', start: 6.5, accel: 0.0022, max: 14, crowsAfter: 80, gapMul: 0.85 }
    };
    var SKINS = {
        white: { label: 'Snow', x: '#f7ecf0', e: '#0c0508', p: '#ff5c7a' },
        sakura: { label: 'Sakura', x: '#ffb3c2', e: '#3a0d1d', p: '#e5395f' },
        ginger: { label: 'Ginger', x: '#f2a65a', e: '#2a160c', p: '#ff7a95' },
        grey: { label: 'Smoke', x: '#a9a3b5', e: '#0c0508', p: '#ff7a95' },
        black: { label: 'Midnight', x: '#2e2430', e: '#ffd166', p: '#ff5c7a', outline: 'rgba(255,179,194,0.75)' },
        ember: { label: 'Ember', x: '#ff9a5c', e: '#33150a', p: '#ffd166', req: 'night_done' },
        spirit: { label: 'Spirit', x: '#cfe4ff', e: '#12203a', p: '#8fb8ff', req: 'story_done' }
    };
    var DEFAULTS = {
        sound: true, volume: 60, difficulty: 'normal', skin: 'white', sky: 'sakura',
        effects: true, autoFullscreen: true, touch: 'auto', mode: 'story',
        char: 'neko', acc: 'none', anim: 'classic', trail: 'none',
        music: true, musicVol: 55
    };
    var GAME_VERSION = '1.5.0';
    var REPO = 'Nekomo-App/Neko-Run';
    /* Multiplayer — P2P races over WebRTC (Trystero/nostr relays, no account or
       keys), leaderboards on the Nekomo site function. */
    var BOARD_URL = 'https://nekomoapp.netlify.app/.netlify/functions/neko-board';
    var SYNC_URL = 'https://nekomoapp.netlify.app/.netlify/functions/neko-sync';
    /* Google sign-in needs an OAuth client id (Google Cloud console). Hosts can
       pass opts.googleClientId or the user can set it via the account card.
       Empty = account features show a setup notice. */
    var GOOGLE_CLIENT_ID = '';
    var MP_ROOM_PRE = 'nr1-';
    var RACE_TARGET = 600;
    var MP_MAX = 6;
    var CODE_ALPH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

    /* Playable characters — sprite sets keyed by CAT_SPRITES names.
       Mochi is a rounder, chubbier cat unlocked by clearing a level. */
    var CHARS = {
        neko: { label: 'Neko' },
        mochi: { label: 'Mochi', req: 'first_clear' }
    };

    /* Accessories — overlay matrices composited onto the cat sprites.
       off = cell offset on main poses (24x14), doff on duck poses (28x9).
       req = achievement unlock; cost = kibble purchase. */
    var ACCS = {
        none: { n: 'None' },
        cap: { n: 'Sakura Cap', rows: ['.PPPPP.', 'PPPPPPP', 'PPPPPPPP'], off: { x: 14, y: 0 }, doff: { x: 20, y: 0 }, pal: { P: '#ff5c7a' } },
        band: { n: 'Gold Headband', rows: ['BBBBBBB', 'B.....B'], off: { x: 15, y: 1 }, doff: { x: 20, y: 1 }, pal: { B: '#ffd166' }, cost: 60 },
        pack: { n: 'Travel Pack', rows: ['PPPPP', 'PDPPP', 'PPPPP'], off: { x: 4, y: 6 }, doff: { x: 3, y: 3 }, pal: { P: '#a06a42', D: '#7a4b2a' }, cost: 80 },
        bow: { n: 'Ribbon Bow', rows: ['BB.BB', 'BBBBB', '.BBB.'], off: { x: 18, y: 0 }, doff: { x: 23, y: 0 }, pal: { B: '#ff8fb0' }, cost: 80 },
        phones: { n: 'Lo-fi Phones', rows: ['.HHHHH.', '.H...H.', 'HH...HH'], off: { x: 15, y: 0 }, doff: { x: 20, y: 0 }, pal: { H: '#8fb8ff' }, req: 'bells_10', cost: 120 },
        shades: { n: 'Cool Shades', rows: ['SSSSSSS', 'SSS.SSS'], off: { x: 15, y: 4 }, doff: { x: 20, y: 3 }, pal: { S: '#14060c' }, req: 'score_500', cost: 150 },
        crown: { n: 'Bell Crown', rows: ['G.G.G', 'GGGGG', 'GGGGG'], off: { x: 16, y: 0 }, doff: { x: 21, y: 0 }, pal: { G: '#ffd166' }, req: 'bells_all' },
        halo: { n: 'Spirit Halo', rows: ['.OOO.', 'O...O', '.OOO.'], off: { x: 16, y: 0 }, doff: { x: 21, y: 0 }, pal: { O: '#ffd166' }, req: 'story_done' },
        medal: { n: 'Champ Medal', rows: ['.R...R.', '..R.R..', '..GGG..', '.GGGGG.', '.GGGGG.', '..GGG..'], off: { x: 16, y: 8 }, doff: { x: 21, y: 5 }, pal: { R: '#e5395f', G: '#ffd166' }, req: 'race_win', cost: 200 }
    };

    /* Level system — 3 worlds x 4 levels, difficulty ramping through each.
       obj: {run: points} | {fish: n}; mod{} overrides the difficulty table;
       bells = hidden collectibles; finale rolls the ending. */
    var WORLDS = [
        { n: 'Sakura Fields', sky: 'sakura' },
        { n: 'Night Forest', sky: 'night' },
        { n: 'Dawn Shrine', sky: 'dusk' }
    ];
    var LEVELS = [
        { t: 'The Stolen Fish', d: 'A crow snatched the last fish off the market stall and flew east. You saw which way it went. Run.', obj: { run: 250 }, bells: 0 },
        { t: 'Petal Drift', d: 'The trail crosses the sakura fields. Pink snow everywhere — keep your eyes on the path, not the petals.', obj: { run: 300 }, bells: 1, mod: { gapMul: 0.95 } },
        { t: 'Hungry Work', d: 'All this chasing burns through dinner fast. Grab 5 fish on the way — no hero runs on an empty stomach.', obj: { fish: 5 }, bells: 1, mod: { fishRate: 0.55 } },
        { t: 'Market Chase', d: 'The thief ducks through the market crowds. The stalls crowd together now — tighter gaps ahead.', obj: { run: 350 }, bells: 2, mod: { start: 6.6, gapMul: 0.9 } },
        { t: 'Under the Moon', d: 'Night falls and the forest swallows the light. Crows hunt by moon here — watch the sky.', obj: { run: 350 }, bells: 1, mod: { crowsAfter: 60 } },
        { t: 'Low Flyers', d: 'The crows fly low and mean in the dark. Stay under them — ducking is survival now.', obj: { run: 380 }, bells: 2, mod: { crowsAfter: 50, crowH: [1, 3, 0] } },
        { t: 'Silver Snacks', d: 'Moonlight makes the fish glow silver. Six of them — enough for the road.', obj: { fish: 6 }, bells: 1, mod: { fishRate: 0.5, crowsAfter: 80 } },
        { t: 'Deep Woods', d: 'The oldest part of the forest. Nothing here wants you to pass.', obj: { run: 420 }, bells: 2, mod: { crowsAfter: 45, gapMul: 0.9 } },
        { t: 'First Light', d: 'Dawn breaks over the shrine hills. You are close — the crows know it too.', obj: { run: 400 }, bells: 1, mod: { crowsAfter: 40, accel: 0.0016 } },
        { t: 'Crow Storm', d: 'Every crow in the valley is awake. A storm of wings stands between you and the gate.', obj: { run: 420 }, bells: 2, mod: { crowsAfter: 25, crowH: [2, 2, 1] } },
        { t: 'Shrine Steps', d: 'Old stone steps, barely a stride apart. This is a sprint now — stay sharp.', obj: { run: 450 }, bells: 2, mod: { gapMul: 0.85, accel: 0.0017 } },
        { t: 'The Dawn Gate', d: 'There! Perched on the old shrine gate, fish still in its beak. One last sprint, little cat.', obj: { run: 400 }, bells: 3, mod: { crowsAfter: 30, accel: 0.002 }, finale: true }
    ];
    LEVELS.forEach(function (l, i) { l.id = i; l.w = Math.floor(i / 4); l.sky = l.sky || WORLDS[l.w].sky; });
    var STORY_END = {
        t: 'Fish Returned',
        d: 'You leap the gate stones and pull the fish clean from the crow\'s beak as the sun comes up over the shrine. The market cat splits it with you for breakfast. Worth every cucumber. THE END.'
    };
    var ACH = [
        { id: 'first_clear', n: 'First Steps', d: 'Clear your first level' },
        { id: 'sakura_done', n: 'Petal Runner', d: 'Clear all of Sakura Fields' },
        { id: 'night_done', n: 'Moonlight Paws', d: 'Clear all of Night Forest — unlocks the Ember cat' },
        { id: 'story_done', n: 'Fish Returned', d: 'Reach the ending — unlocks the Spirit cat' },
        { id: 'bells_10', n: 'Bell Chime', d: 'Collect 10 bells' },
        { id: 'bells_all', n: 'Bell Collector', d: 'Collect every bell in the journey' },
        { id: 'fish_25', n: 'Snack Haul', d: 'Eat 25 fish' },
        { id: 'score_500', n: 'Marathon Cat', d: 'Score 500 in a single run' },
        { id: 'race_done', n: 'Flagbearer', d: 'Finish your first online race' },
        { id: 'race_podium', n: 'On the Podium', d: 'Finish top 3 in an online race' },
        { id: 'race_win', n: 'Champion', d: 'Win an online race — unlocks the Champ Medal' },
        { id: 'social_cat', n: 'Alley Cats', d: 'Share a lobby with another player' },
        { id: 'daily_run', n: 'Daily Devotion', d: 'Post a score to the daily board' }
    ];
    var BASE_PALETTE = {
        c: '#e5395f', y: '#ffd166', '*': '#ff5c7a',
        G: '#3f9e55', g: '#8fdc8a', s: '#7a4b2a', b: '#c9a3b1', f: '#ffd166', k: '#e0a63a',
        w: 'rgba(255,179,194,0.16)', W: '#f7ecf0', Y: '#ffcf5c', O: '#ff9a5c'
    };

    var SPRITES = {
        run1: ['................x.....x.', '...............xpx...xpx', '..xx...........xxxxxxxxx', '.x..x..........xxxxxxxxx', '.x.............xxexxxexx', '.x.............xxxxpxxxx', '..x....xxxxxxxxxxxxxxxx.', '...xxxxxxxxxxxxcccycxx..', '....xxxxxxxxxxxxxxxxx...', '....xxxxxxxxxxxxxxxxx...', '....xxxxxxxxxxxxxxxx....', '....xx..xx.....xx..xx...', '...xx....xx...xx....xx..', '...x......x...x......x..'],
        run2: ['................x.....x.', '...............xpx...xpx', '..xx...........xxxxxxxxx', '.x..x..........xxxxxxxxx', '.x.............xxexxxexx', '.x.............xxxxpxxxx', '..x....xxxxxxxxxxxxxxxx.', '...xxxxxxxxxxxxcccycxx..', '....xxxxxxxxxxxxxxxxx...', '....xxxxxxxxxxxxxxxxx...', '....xxxxxxxxxxxxxxxx....', '.....xxxx.......xxxx....', '.....xxxx.......xxxx....', '......xx.........xx.....'],
        jump: ['................x.....x.', '...............xpx...xpx', '...............xxxxxxxxx', 'xx.............xxxxxxxxx', '..x............xxexxxexx', '..x............xxxxpxxxx', '..x....xxxxxxxxxxxxxxxx.', '...xxxxxxxxxxxxcccycxx..', '....xxxxxxxxxxxxxxxxxxx.', '....xxxxxxxxxxxxxxxx.xx.', '...xxxxxxxxxxxxxxxx.....', '..xx.xx.................', '.xx..x..................', '........................'],
        dead: ['................x.....x.', '...............xpx...xpx', '..xx...........xxxxxxxxx', '.x..x..........x*x*x*x*x', '.x.............xx*xxx*xx', '.x.............x*x*x*x*x', '..x....xxxxxxxxxxxxxpxxx', '...xxxxxxxxxxxxcccycxx..', '....xxxxxxxxxxxxxxxxx...', '....xxxxxxxxxxxxxxxxx...', '....xxxxxxxxxxxxxxxx....', '....xx..xx.....xx..xx...', '....xx..xx.....xx..xx...', '....xx..xx.....xx..xx...'],
        duck1: ['....................x....x..', '...................xpx..xpx.', 'xx.....xxxxxxxxxxxxxxxxxxxx.', '..xx.xxxxxxxxxxxxxxxexxxxex.', '....xxxxxxxxxxxxxxxxxxpxxxx.', '....xxxxxxxxxxxxxxcccycxx...', '....xxxxxxxxxxxxxxxxxxx.....', '....xx..xx......xx..xx......', '...xx....xx....xx....xx.....'],
        duck2: ['....................x....x..', '...................xpx..xpx.', 'xx.....xxxxxxxxxxxxxxxxxxxx.', '..xx.xxxxxxxxxxxxxxxexxxxex.', '....xxxxxxxxxxxxxxxxxxpxxxx.', '....xxxxxxxxxxxxxxcccycxx...', '....xxxxxxxxxxxxxxxxxxx.....', '.....xxxx........xxxx.......', '.....xxxx........xxxx.......'],
        crow1: ['.......b..........', '.......bb.........', '.......bbb........', '...bb..bbbb.......', '..bebbbbbbbbbbbb..', 'yybbbbbbbbbbbbbbbb', '....bbbbbbbbbbb...', '.......bbbbbb.....', '..................', '..................', '..................'],
        crow2: ['..................', '..................', '..................', '...bb.............', '..bebbbbbbbbbbbb..', 'yybbbbbbbbbbbbbbbb', '....bbbbbbbbbbb...', '.......bbbb.......', '.......bbb........', '.......bb.........', '.......b..........'],
        fish: ['...ffff....', '.ffffffff.f', 'fefffkffff.', 'ffffffkfff.', '.ffffffff.f', '...ffff....'],
        cloud: ['..........wwww..........', '.......wwwwwwwwww.......', '....wwwwwwwwwwwwwwww....', 'wwwwwwwwwwwwwwwwwwwwwwww'],
        retry: ['....WWWWWW.', '..WW......W', '.W.......WW', 'W.......WWW', 'W..........', 'W..........', 'W.........W', '.W.......W.', '..WW...WW..', '....WWW....'],
        moon: ['...WWWW...', '.WWWWWW...', 'WWWWWW....', 'WWWWW.....', 'WWWWW.....', 'WWWWWW....', '.WWWWWWW..', '...WWWW...'],
        sun: ['....YYYY....', '..YYYYYYYY..', '.YYYYYYYYYY.', 'YYYYYYYYYYYY', 'YYYYYYYYYYYY', 'YYYYYYYYYYYY', 'YYYYYYYYYYYY', '.YYYYYYYYYY.', '..YYYYYYYY..', '....YYYY....'],
        bell: ['...YY...', '..YYYY..', '.YYYYYY.', '.YYYYYY.', 'YYYYYYYY', 'YYYYYYYY', '...kk...']
    };
    var CAT_SPRITES = ['run1', 'run2', 'jump', 'dead', 'duck1', 'duck2'];

    /* Mochi — a rounder, chubbier cat. Same canvas sizes/hitboxes as Neko. */
    var SPRITES_MOCHI = {
        run1: ['........................', '..............xx....xx..', '..............xxxxxxxxx.', '..............xxxxxxxxx.', '.............xxxexxxexxx', '.............xxxxpxxxxxx', '.x...........xxxxxxxxxxx', '.xx......xxxxxxxxxxxxxxx', '..xxxxxxxxxxxcccycxxxxxx', '.xxxxxxxxxxxxxxxxxxxxxx.', '..xxxxxxxxxxxxxxxxxxxx..', '....xx..xx....xx..xx....', '...xx....xx..xx....xx...', '........................'],
        run2: ['........................', '..............xx....xx..', '..............xxxxxxxxx.', '..............xxxxxxxxx.', '.............xxxexxxexxx', '.............xxxxpxxxxxx', '.x...........xxxxxxxxxxx', '.xx......xxxxxxxxxxxxxxx', '..xxxxxxxxxxxcccycxxxxxx', '.xxxxxxxxxxxxxxxxxxxxxx.', '..xxxxxxxxxxxxxxxxxxxx..', '.....xxxx......xxxx.....', '.....xxxx......xxxx.....', '........................'],
        jump: ['........................', '..............xx....xx..', '..............xxxxxxxxx.', '..............xxxxxxxxx.', '.............xxxexxxexxx', '.............xxxxpxxxxxx', '.xx........xxxxxxxxxxxxx', 'xxx.....xxxxxxxxxxxxxxxx', '..xxxxxxxxxxcccycxxxxxxx', '..xxxxxxxxxxxxxxxxxxxxxx', '...xxxxxxxxxxxxxxxxxxx..', '....xx..xx....xx..xx....', '...xx....xx..xx....xx...', '........................'],
        dead: ['........................', '..............xx....xx..', '..............xxxxxxxxx.', '..............xxxxxxxxx.', '.............x*x*x*x*x*x', '.............xxxxpxxxxxx', '.x...........xxxxxxxxxxx', '.xx......xxxxxxxxxxxxxxx', '..xxxxxxxxxxxcccycxxxxxx', '.xxxxxxxxxxxxxxxxxxxxxx.', '..xxxxxxxxxxxxxxxxxxxx..', '....xx..xx....xx..xx....', '...xx....xx..xx....xx...', '........................'],
        duck1: ['....................xx...xx.', '....................xxxxxxx.', 'xx....xxxxxxxxxxxxxxxxxxxxxx', '..xxxxxxxxxxxxxxxxxxexxxxex.', '...xxxxxxxxxxxxxxxxxpxxxxx..', '...xxxxxxxxxxxxcccycxxxxxx..', '....xxxxxxxxxxxxxxxxxxxxxx..', '....xx..xx......xx..xx......', '...xx....xx....xx....xx.....'],
        duck2: ['....................xx...xx.', '....................xxxxxxx.', 'xx....xxxxxxxxxxxxxxxxxxxxxx', '..xxxxxxxxxxxxxxxxxxexxxxex.', '...xxxxxxxxxxxxxxxxxpxxxxx..', '...xxxxxxxxxxxxcccycxxxxxx..', '....xxxxxxxxxxxxxxxxxxxxxx..', '.....xxxx........xxxx.......', '.....xxxx........xxxx.......']
    };
    var CHAR_SETS = { neko: null, mochi: SPRITES_MOCHI }; // null = SPRITES

    function cucumber(w, h, seed) {
        var rows = [];
        for (var r = 0; r < h; r++) {
            var row = '';
            for (var c = 0; c < w; c++) {
                var edge = (r === 1 || r === h - 1) ? 2 : 1;
                var ch = '.';
                if (r === 0) ch = c === Math.floor(w / 2) ? 's' : '.';
                else if (c >= edge && c < w - edge) {
                    seed = (seed * 9301 + 49297) % 233280;
                    ch = (r > 1 && r < h - 2 && seed / 233280 < 0.13) ? 'g' : 'G';
                }
                row += ch;
            }
            rows.push(row);
        }
        return rows;
    }
    SPRITES.cuke1 = cucumber(7, 15, 3);
    SPRITES.cuke2 = cucumber(9, 22, 7);
    SPRITES.cuke3 = cucumber(7, 18, 11);

    function renderSprite(rows, palette, outline) {
        var w = 0;
        rows.forEach(function (r) { w = Math.max(w, r.length); });
        var pad = outline ? 1 : 0;
        var off = document.createElement('canvas');
        off.width = (w + pad * 2) * PX;
        off.height = (rows.length + pad * 2) * PX;
        var o = off.getContext('2d');
        function solid(x, y) { return y >= 0 && y < rows.length && x >= 0 && x < rows[y].length && !!palette[rows[y][x]]; }
        if (outline) {
            o.fillStyle = outline;
            for (var oy = -1; oy <= rows.length; oy++) {
                for (var ox = -1; ox <= w; ox++) {
                    if (solid(ox, oy)) continue;
                    if (solid(ox - 1, oy) || solid(ox + 1, oy) || solid(ox, oy - 1) || solid(ox, oy + 1)) {
                        o.fillRect((ox + pad) * PX, (oy + pad) * PX, PX, PX);
                    }
                }
            }
        }
        rows.forEach(function (row, y) {
            for (var x = 0; x < row.length; x++) {
                var col = palette[row[x]];
                if (!col) continue;
                o.fillStyle = col;
                o.fillRect((x + pad) * PX, (y + pad) * PX, PX, PX);
            }
        });
        off.pad = pad * PX;
        return off;
    }

    var CSS = [
        '.nr-root{position:relative;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;color:#f7ecf0;-webkit-tap-highlight-color:transparent;}',
        '.nr-stage{position:relative;line-height:0;}',
        '.nr-canvas{display:block;width:100%;image-rendering:pixelated;image-rendering:crisp-edges;border-radius:10px;cursor:pointer;touch-action:manipulation;outline:none;user-select:none;-webkit-user-select:none;}',
        '.nr-canvas:focus-visible{box-shadow:0 0 0 2px #ff5c7a;}',
        '.nr-hud{position:absolute;top:8px;left:8px;display:flex;gap:6px;line-height:1;z-index:3;}',
        '.nr-icon{width:32px;height:32px;display:inline-flex;align-items:center;justify-content:center;border-radius:9px;cursor:pointer;border:1px solid rgba(255,92,122,.25);background:rgba(21,9,16,.72);color:#e7d3da;padding:0;transition:color .15s,border-color .15s,background .15s;}',
        '.nr-icon:hover{color:#fff;border-color:rgba(255,92,122,.55);}',
        '.nr-icon svg{width:16px;height:16px;}',
        '.nr-icon[hidden]{display:none;}',
        '.nr-touch{display:none;gap:10px;margin-top:12px;line-height:1;}',
        '.nr-root.nr-has-touch .nr-touch{display:flex;}',
        '.nr-touch button{flex:1;padding:14px;border-radius:12px;cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:none;border:1px solid rgba(255,92,122,.25);background:rgba(255,92,122,.1);color:#f7ecf0;font:600 .95rem Outfit,Inter,system-ui,sans-serif;}',
        '.nr-touch button:active,.nr-touch button.nr-down{background:rgba(255,92,122,.3);}',
        '.nr-help{margin-top:10px;font-size:.8rem;line-height:1.6;color:#b9929f;text-align:center;}',
        '.nr-help kbd{font-family:inherit;font-size:.75rem;padding:1px 7px;border-radius:6px;border:1px solid rgba(255,92,122,.2);background:rgba(255,92,122,.08);color:#f7ecf0;}',
        '.nr-root.nr-has-touch .nr-help{display:none;}',
        /* full screen (native, pseudo for iPhone, or app mode) */
        '.nr-root.nr-full{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;background:radial-gradient(ellipse 80% 60% at 50% 0%,rgba(229,57,95,.18),transparent 65%),#0c0508;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);}',
        '.nr-root.nr-full:fullscreen{position:static;}',
        '.nr-root.nr-full .nr-stage{flex:1;display:flex;align-items:center;justify-content:center;min-height:0;}',
        '.nr-root.nr-full .nr-canvas{border-radius:0;}',
        '.nr-root.nr-full .nr-help{display:none;}',
        '.nr-root.nr-full.nr-has-touch .nr-touch{position:absolute;right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));margin:0;flex-direction:column-reverse;gap:12px;z-index:3;}',
        '.nr-root.nr-full .nr-touch button{flex:none;width:76px;height:76px;padding:0;border-radius:50%;font-size:.8rem;background:rgba(255,92,122,.16);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);}',
        '.nr-root.nr-full .nr-hud{top:max(10px,env(safe-area-inset-top));left:max(10px,env(safe-area-inset-left));}',
        '.nr-root.nr-full .nr-icon{width:40px;height:40px;}',
        '.nr-root.nr-full .nr-icon svg{width:19px;height:19px;}',
        'html.nr-lock,html.nr-lock body{overflow:hidden !important;}',
        /* settings panel */
        '.nr-panel{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;padding:10px;background:rgba(8,3,6,.72);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);line-height:1.4;border-radius:10px;}',
        '.nr-panel[hidden]{display:none;}',
        '.nr-root.nr-embed:not(.nr-full) .nr-panel{position:absolute;inset:auto 0 auto 0;top:0;min-height:100%;align-items:flex-start;}',
        '.nr-card{width:100%;max-width:440px;max-height:100%;overflow:auto;background:#150910;border:1px solid rgba(255,92,122,.28);border-radius:16px;padding:16px 18px;text-align:left;box-shadow:0 20px 60px rgba(0,0,0,.55);}',
        '.nr-root.nr-full .nr-card{max-height:calc(100vh - 40px);}',
        '.nr-card-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;}',
        '.nr-card h3{margin:0;font:700 1rem Outfit,Inter,system-ui,sans-serif;color:#f7ecf0;}',
        '.nr-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid rgba(255,92,122,.1);font-size:.85rem;color:#e7d3da;}',
        '.nr-row:first-of-type{border-top:none;}',
        '.nr-row small{display:block;color:#b9929f;font-size:.72rem;}',
        '.nr-switch{position:relative;width:40px;height:22px;flex-shrink:0;}',
        '.nr-switch input{position:absolute;opacity:0;width:100%;height:100%;margin:0;cursor:pointer;z-index:1;}',
        '.nr-switch span{position:absolute;inset:0;background:rgba(255,92,122,.18);border:1px solid rgba(255,92,122,.3);border-radius:999px;transition:background .2s;}',
        '.nr-switch span::before{content:"";position:absolute;width:16px;height:16px;left:2px;top:2px;background:#f7ecf0;border-radius:50%;transition:transform .2s;}',
        '.nr-switch input:checked + span{background:linear-gradient(135deg,#ff5c7a,#8d2249);border-color:transparent;}',
        '.nr-switch input:checked + span::before{transform:translateX(18px);}',
        '.nr-switch input:focus-visible + span{box-shadow:0 0 0 2px #ff5c7a;}',
        '.nr-seg{display:inline-flex;flex-wrap:wrap;justify-content:flex-end;gap:4px;}',
        '.nr-seg button{padding:5px 10px;border-radius:8px;cursor:pointer;border:1px solid rgba(255,92,122,.22);background:rgba(255,92,122,.06);color:#e7d3da;font:500 .78rem Inter,system-ui,sans-serif;}',
        '.nr-seg button[aria-pressed="true"]{background:linear-gradient(135deg,#ff5c7a,#8d2249);border-color:transparent;color:#fff;}',
        '.nr-swatch{width:26px;height:26px;padding:0 !important;border-radius:50% !important;}',
        '.nr-swatch[aria-pressed="true"]{box-shadow:0 0 0 2px #150910,0 0 0 4px #ff5c7a;background:var(--sw) !important;}',
        '.nr-range{width:130px;accent-color:#ff5c7a;}',
        '.nr-btn{padding:6px 12px;border-radius:9px;cursor:pointer;border:1px solid rgba(255,92,122,.3);background:rgba(255,92,122,.08);color:#f7ecf0;font:500 .78rem Inter,system-ui,sans-serif;}',
        '.nr-btn:hover{border-color:rgba(255,92,122,.6);}',
        '.nr-keys{margin-top:8px;font-size:.72rem;color:#b9929f;line-height:1.7;}',
        '.nr-keys kbd{font-family:inherit;padding:0 6px;border-radius:5px;border:1px solid rgba(255,92,122,.2);background:rgba(255,92,122,.08);color:#f7ecf0;}',
        '.nr-icon.nr-update{position:relative;border-color:rgba(255,92,122,.65);}',
        '.nr-icon.nr-update::after{content:"";position:absolute;top:-2px;right:-2px;width:9px;height:9px;border-radius:50%;background:#ff5c7a;box-shadow:0 0 8px rgba(255,92,122,.9);}',
        '.nr-story{padding:4px 2px;}',
        '.nr-story-ch{font:500 .68rem Inter,system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#ff5c7a;margin-bottom:8px;}',
        '.nr-story h4{margin:0 0 8px;font:600 1.05rem Inter,system-ui,sans-serif;color:#f7ecf0;}',
        '.nr-story p{margin:0 0 12px;font:.85rem/1.55 Inter,system-ui,sans-serif;color:#cbb3bc;}',
        '.nr-story-obj{margin:0 0 14px;padding:8px 10px;border-radius:8px;border:1px solid rgba(255,92,122,.28);background:rgba(255,92,122,.08);font:500 .78rem Inter,system-ui,sans-serif;color:#ffd9e0;}',
        '.nr-story-btns{display:flex;flex-wrap:wrap;gap:8px;}',
        '.nr-btn-acc{background:#ff5c7a;border-color:#ff5c7a;color:#1c0710;font-weight:600;}',
        '.nr-btn-acc:hover{background:#ff738d;border-color:#ff738d;}',
        '.nr-btn[disabled]{opacity:.5;cursor:default;}',
        '@keyframes nrCardPop{from{opacity:0;transform:translateY(10px) scale(.97)}to{opacity:1;transform:none}}',
        '.nr-panel:not([hidden]) .nr-card{animation:nrCardPop .22s cubic-bezier(.2,.9,.3,1.2)}',
        '.nr-menu-hero{display:flex;align-items:center;justify-content:center;padding:8px 0 12px;color:#9d8a95;font:600 .8rem Outfit,sans-serif;}',
        '.nr-menu-ver{letter-spacing:.06em;}',
        '.nr-menu-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;}',
        '.nr-menu-item{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:11px 12px;border:1px solid rgba(255,92,122,.22);border-radius:12px;background:rgba(255,92,122,.05);color:#f7ecf0;font:700 .86rem Outfit,sans-serif;cursor:pointer;text-align:left;transition:border-color .15s,background .15s,transform .1s;}',
        '.nr-menu-item:hover{border-color:rgba(255,92,122,.6);background:rgba(255,92,122,.12);transform:translateY(-1px);}',
        '.nr-menu-item small{font:500 .68rem Outfit,sans-serif;color:#9d8a95;}',
        '.nr-menu-item.nr-btn-acc{background:rgba(255,92,122,.85);color:#1a0810;}',
        '.nr-menu-item.nr-btn-acc small{color:rgba(26,8,16,.75);}',
        '.nr-acct-me{padding:8px 0 10px;color:#e8d8de;font:600 .84rem Outfit,sans-serif;border-bottom:1px solid rgba(255,92,122,.15);margin-bottom:8px;}',
        '.nr-acct-row{padding:6px 0;color:#c9b6bf;font:500 .82rem Outfit,sans-serif;}',
        '.nr-btnrow{display:flex;flex-wrap:wrap;gap:8px;padding:10px 0 4px;}',
        '.nr-btn-danger{border-color:rgba(255,80,80,.5)!important;color:#ff9d9d!important;}',
        '.nr-hint{font:500 .72rem Outfit,sans-serif;color:#9d8a95;padding-top:6px;}',
        '.nr-privacy{margin-top:12px;padding-top:10px;border-top:1px solid rgba(255,92,122,.15);font:500 .72rem/1.5 Outfit,sans-serif;color:#9d8a95;}',
        '.nr-link{background:none;border:none;color:#ff9db2;text-decoration:underline;cursor:pointer;font:inherit;padding:0;}',
        /* journey map */
        '.nr-world{margin:10px 0 4px;}',
        '.nr-world-name{font:600 .68rem Inter,system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#ff5c7a;margin-bottom:6px;}',
        '.nr-lvls{display:grid;grid-template-columns:1fr 1fr;gap:6px;}',
        '.nr-lvl{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:8px 10px;border-radius:9px;cursor:pointer;border:1px solid rgba(255,92,122,.22);background:rgba(255,92,122,.05);color:#e7d3da;text-align:left;font-family:Inter,system-ui,sans-serif;}',
        '.nr-lvl b{font:600 .78rem Inter,system-ui,sans-serif;color:#f7ecf0;}',
        '.nr-lvl span{font:.66rem Inter,system-ui,sans-serif;color:#b9929f;}',
        '.nr-lvl.nr-done{border-color:rgba(255,209,102,.4);background:rgba(255,209,102,.07);}',
        '.nr-lvl.nr-done span{color:#ffd166;}',
        '.nr-lvl.nr-lock{opacity:.42;cursor:default;}',
        '.nr-lvl:not([disabled]):hover{border-color:rgba(255,92,122,.6);}',
        '.nr-stats{margin:12px 0 8px;font:500 .75rem Inter,system-ui,sans-serif;color:#cbb3bc;}',
        '.nr-achs{display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;}',
        '.nr-ach{display:flex;flex-direction:column;padding:4px 0;}',
        '.nr-ach b{font:600 .7rem Inter,system-ui,sans-serif;color:#ffd166;}',
        '.nr-ach span{font:.62rem Inter,system-ui,sans-serif;color:#b9929f;line-height:1.35;}',
        '.nr-ach-off{opacity:.5;}',
        '.nr-ach-off b{color:#8f7a82;}',
        '.nr-swatch.nr-locked{opacity:.35;filter:grayscale(.6);}',
        /* customization card */
        '.nr-prev{display:block;margin:6px auto 10px;border-radius:10px;border:1px solid rgba(255,92,122,.22);background:rgba(255,92,122,.05);image-rendering:pixelated;}',
        '.nr-prof{margin:0 0 12px;padding:7px 10px;border-radius:8px;border:1px solid rgba(255,92,122,.18);background:rgba(255,92,122,.05);font:500 .74rem Inter,system-ui,sans-serif;color:#cbb3bc;}',
        '.nr-cust-l{margin:12px 0 6px;font:600 .68rem Inter,system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#ff5c7a;}',
        '.nr-opts{display:flex;flex-wrap:wrap;gap:6px;}',
        '.nr-opt{padding:6px 11px;border-radius:8px;cursor:pointer;border:1px solid rgba(255,92,122,.22);background:rgba(255,92,122,.05);color:#e7d3da;font:500 .76rem Inter,system-ui,sans-serif;}',
        '.nr-opt.nr-on{background:linear-gradient(135deg,#ff5c7a,#8d2249);border-color:transparent;color:#fff;}',
        '.nr-opt.nr-locked{opacity:.55;}',
        '.nr-opts.nr-swatches{gap:8px;}',
        /* multiplayer card */
        '.nr-name,.nr-code{padding:8px 10px;border-radius:9px;border:1px solid rgba(255,92,122,.28);background:rgba(255,92,122,.06);color:#f7ecf0;font:500 .8rem Inter,system-ui,sans-serif;outline:none;}',
        '.nr-name{width:100%;box-sizing:border-box;}',
        '.nr-name:focus,.nr-code:focus{border-color:rgba(255,92,122,.65);}',
        '.nr-join{display:flex;gap:6px;margin-top:8px;}',
        '.nr-join .nr-code{flex:1;min-width:0;text-transform:uppercase;letter-spacing:.14em;}',
        '.nr-mp-note{margin:10px 0 0;font:.68rem/1.5 Inter,system-ui,sans-serif;color:#8f7a82;}',
        '.nr-roomcode{font:700 1rem "Press Start 2P",monospace;color:#ffd166;letter-spacing:.12em;}',
        '.nr-roster{margin:8px 0 12px;display:flex;flex-direction:column;gap:4px;}',
        '.nr-rr{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 10px;border-radius:8px;border:1px solid rgba(255,92,122,.14);background:rgba(255,92,122,.04);font:.78rem Inter,system-ui,sans-serif;color:#e7d3da;}',
        '.nr-rr i{color:#8f7a82;font-style:normal;}',
        '.nr-rr b{font:.68rem Inter,system-ui,sans-serif;color:#b9929f;text-align:right;}',
        '.nr-rr b.nr-ok{color:#8fdc8a;}',
        '.nr-btabs{margin:0 0 6px;}',
        '.nr-brows{display:flex;flex-direction:column;gap:3px;max-height:180px;overflow:auto;margin-top:6px;}',
        '.nr-brow{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:5px 8px;border-radius:7px;font:.74rem Inter,system-ui,sans-serif;color:#cbb3bc;}',
        '.nr-brow:nth-child(odd){background:rgba(255,92,122,.05);}',
        '.nr-brow i{color:#8f7a82;font-style:normal;}',
        '.nr-brow b{color:#ffd166;font-weight:600;}',
        '.nr-toast{position:absolute;top:46px;left:50%;transform:translateX(-50%);z-index:6;max-width:90%;padding:7px 14px;border-radius:9px;border:1px solid rgba(255,209,102,.45);background:rgba(21,9,16,.94);color:#ffd166;font:600 .78rem Inter,system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:0 8px 24px rgba(0,0,0,.5);line-height:1.2;}',
        '.nr-toast-in{animation:nrToastIn .25s ease-out;}',
        '@keyframes nrToastIn{from{opacity:0;transform:translateX(-50%) translateY(-8px);}to{opacity:1;transform:translateX(-50%) translateY(0);}}'
    ].join('\n');

    var ICONS = {
        gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
        expand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
        shrink: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
        sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
        muted: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>',
        pause: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>',
        play: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
        close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
        menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>'
    };

    var cssInjected = false;
    function injectCss() {
        if (cssInjected) return;
        cssInjected = true;
        var st = document.createElement('style');
        st.id = 'neko-run-styles';
        st.textContent = CSS;
        document.head.appendChild(st);
    }

    function store(key, val) { try { localStorage.setItem(key, val); } catch (e) { /* storage blocked */ } }
    function load(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
    function rand(a, b) { return a + Math.random() * (b - a); }
    /* Deterministic PRNG — races seed this so every player gets the identical
       obstacle/fish stream on their own screen. */
    function mulberry(seed) {
        var s = seed >>> 0;
        return function () {
            s = (s + 0x6D2B79F5) >>> 0;
            var t = s;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function pad5(n) { return ('00000' + n).slice(-5); }
    function hit(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }

    function mount(host, opts) {
        if (!host || host.__nekoRun) return host && host.__nekoRun;
        opts = opts || {};
        injectCss();
        var prefix = opts.prefix || 'nekorun_';
        var appMode = opts.mode === 'app';
        var allowFs = opts.fullscreen !== false;
        var autoFsFrames = opts.autoFullscreenAfter > 0 ? Math.round(opts.autoFullscreenAfter * 60) : AUTO_FS_FRAMES;
        var onExit = opts.onExit;

        /* ---------- Settings ---------- */
        var settings = {};
        Object.keys(DEFAULTS).forEach(function (k) { settings[k] = DEFAULTS[k]; });
        var saved = null;
        try { saved = JSON.parse(load(prefix + 'settings') || 'null'); } catch (e) { saved = null; }
        if (saved) Object.keys(DEFAULTS).forEach(function (k) { if (k in saved) settings[k] = saved[k]; });
        else if (load(prefix + 'muted') === '1') settings.sound = false;
        if (!DIFFICULTY[settings.difficulty]) settings.difficulty = 'normal';
        if (!SKINS[settings.skin]) settings.skin = 'white';
        if (!CHARS[settings.char]) settings.char = 'neko';
        if (!ACCS[settings.acc]) settings.acc = 'none';
        if (settings.anim !== 'bounce') settings.anim = 'classic';
        if (['none', 'paws', 'sparkle'].indexOf(settings.trail) < 0) settings.trail = 'none';
        var prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!saved && (load('nekomo_reduced_motion') === '1' || (load('nekomo_reduced_motion') === null && prefersReduced))) settings.effects = false;
        function saveSettings() { store(prefix + 'settings', JSON.stringify(settings)); }

        function hiKey(d) { return d === 'normal' ? prefix + 'highscore' : prefix + 'highscore_' + d; }
        function getHi(d) { return parseInt(load(hiKey(d)), 10) || 0; }

        /* Per-mount RNG — solo runs use Math.random; races/daily seeds swap in a
           deterministic stream so every player faces the identical course. */
        var rng = Math.random;
        function rand(a, b) { return a + rng() * (b - a); }
        var runSeed = null;

        /* ---------- DOM ---------- */
        host.innerHTML = '';
        var root = document.createElement('div');
        root.className = 'nr-root ' + (appMode ? 'nr-app nr-full' : 'nr-embed');
        root.innerHTML =
            '<div class="nr-stage">' +
            '  <canvas class="nr-canvas" tabindex="0" role="img" aria-label="Neko Run: a pixel cat running game. Press Space or tap to jump, Down arrow to duck."></canvas>' +
            '  <div class="nr-hud">' +
            '    <button type="button" class="nr-icon" data-act="menu" aria-label="Menu" title="Menu">' + ICONS.menu + '</button>' +
            '    <button type="button" class="nr-icon" data-act="settings" aria-label="Settings" title="Settings">' + ICONS.gear + '</button>' +
            '    <button type="button" class="nr-icon" data-act="pause" aria-label="Pause" title="Pause (P)">' + ICONS.pause + '</button>' +
            '    <button type="button" class="nr-icon" data-act="mute" aria-label="Mute" title="Sound (M)">' + ICONS.sound + '</button>' +
            '    <button type="button" class="nr-icon" data-act="fullscreen" aria-label="Full screen" title="Full screen (F)">' + ICONS.expand + '</button>' +
            (onExit ? '    <button type="button" class="nr-icon" data-act="exit" aria-label="Quit" title="Quit">' + ICONS.close + '</button>' : '') +
            '  </div>' +
            '  <div class="nr-touch">' +
            '    <button type="button" data-touch="jump" aria-label="Jump">&#9650; Jump</button>' +
            '    <button type="button" data-touch="duck" aria-label="Duck">&#9660; Duck</button>' +
            '  </div>' +
            '  <div class="nr-panel" hidden><div class="nr-card" role="dialog" aria-label="Neko Run settings"></div></div>' +
            '</div>' +
            '<div class="nr-help"><kbd>Space</kbd> / <kbd>&uarr;</kbd> jump &middot; <kbd>&darr;</kbd> duck &middot; <kbd>P</kbd> pause &middot; <kbd>F</kbd> full screen &middot; dodge cucumbers &amp; crows, grab fish</div>';
        host.appendChild(root);

        var stage = root.querySelector('.nr-stage');
        var canvas = root.querySelector('.nr-canvas');
        var ctx = canvas.getContext('2d');
        var panel = root.querySelector('.nr-panel');
        var card = root.querySelector('.nr-card');
        var btn = {};
        Array.prototype.forEach.call(root.querySelectorAll('[data-act]'), function (b) { btn[b.getAttribute('data-act')] = b; });
        if (!allowFs) btn.fullscreen.hidden = true;

        /* achievement / notice toast */
        var toastEl = document.createElement('div');
        toastEl.className = 'nr-toast';
        toastEl.hidden = true;
        stage.appendChild(toastEl);
        var toastT = null;
        function toast(msg) {
            toastEl.textContent = msg;
            toastEl.hidden = false;
            toastEl.classList.remove('nr-toast-in');
            void toastEl.offsetWidth;
            toastEl.classList.add('nr-toast-in');
            clearTimeout(toastT);
            toastT = setTimeout(function () { toastEl.hidden = true; }, 2600);
        }

        /* ---------- Sprites ---------- */
        var IMG = {};
        function buildSprites() {
            var skin = SKINS[settings.skin];
            var set = CHAR_SETS[settings.char] || SPRITES;
            var pal = {};
            Object.keys(BASE_PALETTE).forEach(function (k) { pal[k] = BASE_PALETTE[k]; });
            Object.keys(SPRITES).forEach(function (name) {
                if (CAT_SPRITES.indexOf(name) !== -1) return;
                IMG[name] = renderSprite(SPRITES[name], pal);
            });
            pal.x = skin.x; pal.e = skin.e; pal.p = skin.p;
            var acc = ACCS[settings.acc];
            CAT_SPRITES.forEach(function (name) {
                var c = renderSprite(set[name], pal, skin.outline);
                if (acc && acc.rows) {
                    var duck = name.indexOf('duck') === 0;
                    var aRows = (duck && acc.duck) ? acc.duck : acc.rows;
                    var aOff = (duck && acc.doff) ? acc.doff : acc.off;
                    var apal = {}; Object.keys(acc.pal).forEach(function (k) { apal[k] = acc.pal[k]; });
                    var aImg = renderSprite(aRows, apal);
                    c.getContext('2d').drawImage(aImg, aOff.x * PX, aOff.y * PX);
                }
                IMG[name] = c;
            });
        }
        buildSprites();

        /* ---------- Sound ---------- */
        var audio = null;
        function beep(freq, dur, type, slide) {
            if (!settings.sound || settings.volume <= 0) return;
            try {
                if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
                if (audio.state === 'suspended') audio.resume();
                var t = audio.currentTime;
                var osc = audio.createOscillator(), gain = audio.createGain();
                osc.type = type || 'square';
                osc.frequency.setValueAtTime(freq, t);
                if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + dur);
                gain.gain.setValueAtTime(0.09 * settings.volume / 100, t);
                gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
                osc.connect(gain); gain.connect(audio.destination);
                osc.start(t); osc.stop(t + dur);
            } catch (err) { /* audio unavailable */ }
        }
        var sfx = {
            jump: function () { beep(520, 0.12, 'square', 880); },
            point: function () { beep(880, 0.08); setTimeout(function () { beep(1320, 0.12); }, 80); },
            fish: function () { beep(990, 0.06, 'triangle'); setTimeout(function () { beep(1480, 0.1, 'triangle'); }, 60); },
            bell: function () { beep(1568, 0.1, 'triangle'); setTimeout(function () { beep(2093, 0.16, 'triangle'); }, 90); },
            ui: function () { beep(760, 0.05, 'square', 900); },
            rdy: function () { beep(880, 0.07); setTimeout(function () { beep(1175, 0.09); }, 70); },
            buy: function () { beep(1046, 0.08, 'triangle'); setTimeout(function () { beep(1568, 0.12, 'triangle'); }, 80); },
            die: function () { beep(330, 0.25, 'sawtooth', 90); }
        };

        /* ---------- Music — original chiptune, synthesized live on WebAudio.
           No audio files: tracks are note tables (0 = rest), so everything is
           original, tiny, and works identically on every platform. Host apps
           can add/re-map tracks via mount opts (opts.tracks, opts.trackMap). */
        var NOTE = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };
        var TRACKS = {
            menu: {
                bpm: 92, wave: 'triangle', bassWave: 'triangle',
                lead: [76, 0, 79, 0, 83, 0, 79, 0, 76, 0, 74, 0, 72, 0, 74, 0],
                bass: [60, 0, 0, 0, 55, 0, 0, 0, 57, 0, 0, 0, 55, 0, 0, 0]
            },
            sakura: {
                bpm: 118, wave: 'square', bassWave: 'triangle',
                lead: [72, 76, 79, 76, 81, 79, 76, 72, 74, 76, 79, 81, 83, 81, 79, 76],
                bass: [60, 0, 64, 0, 67, 0, 64, 0, 62, 0, 65, 0, 67, 0, 59, 0],
                hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1]
            },
            night: {
                bpm: 96, wave: 'triangle', bassWave: 'triangle',
                lead: [69, 0, 72, 0, 76, 0, 72, 0, 68, 0, 69, 0, 72, 0, 64, 0],
                bass: [45, 0, 0, 45, 48, 0, 0, 48, 41, 0, 0, 41, 43, 0, 40, 0],
                hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1]
            },
            dusk: {
                bpm: 132, wave: 'square', bassWave: 'sawtooth',
                lead: [69, 72, 76, 72, 81, 79, 76, 72, 74, 77, 81, 77, 83, 81, 79, 77],
                bass: [45, 45, 0, 45, 48, 48, 0, 48, 50, 50, 0, 50, 52, 52, 0, 52],
                hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1]
            },
            race: {
                bpm: 140, wave: 'square', bassWave: 'sawtooth',
                lead: [76, 76, 79, 76, 83, 83, 81, 79, 76, 76, 79, 81, 84, 83, 81, 79],
                bass: [52, 0, 52, 0, 55, 0, 55, 0, 57, 0, 57, 0, 59, 0, 55, 0],
                hat: [1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1]
            }
        };
        if (opts.tracks && typeof opts.tracks === 'object') {
            Object.keys(opts.tracks).forEach(function (k) { if (opts.tracks[k] && opts.tracks[k].bpm) TRACKS[k] = opts.tracks[k]; });
        }
        var mus = { ctx: null, gain: null, name: null, pos: 0, nextT: 0, noise: null };
        function musVol() { return settings.music ? Math.max(0, Math.min(1, settings.musicVol / 100)) * 0.22 : 0; }
        function musEnsure() {
            if (mus.ctx) return mus.ctx;
            var AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            try {
                mus.ctx = new AC();
                mus.gain = mus.ctx.createGain();
                mus.gain.gain.value = 0;
                mus.gain.connect(mus.ctx.destination);
                mus.nextT = mus.ctx.currentTime + 0.05;
                setInterval(musTick, 160);
            } catch (e) { mus.ctx = null; return null; }
            return mus.ctx;
        }
        function musPlay(f, t, dur, wave, vol) {
            var o = mus.ctx.createOscillator(), g = mus.ctx.createGain();
            o.type = wave; o.frequency.value = f;
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(vol, t + 0.015);
            g.gain.exponentialRampToValueAtTime(0.001, t + Math.max(0.03, dur * 0.92));
            o.connect(g); g.connect(mus.gain);
            o.start(t); o.stop(t + dur);
        }
        function musHat(t) {
            if (!mus.noise) {
                var n = Math.floor(mus.ctx.sampleRate * 0.06);
                mus.noise = mus.ctx.createBuffer(1, n, mus.ctx.sampleRate);
                var d = mus.noise.getChannelData(0);
                for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
            }
            var s = mus.ctx.createBufferSource(), g = mus.ctx.createGain();
            s.buffer = mus.noise;
            g.gain.setValueAtTime(0.5, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
            s.connect(g); g.connect(mus.gain);
            s.start(t); s.stop(t + 0.07);
        }
        function musTick() {
            if (!mus.ctx || !mus.name || !TRACKS[mus.name]) return;
            if (mus.ctx.state === 'suspended') return;
            var tr = TRACKS[mus.name];
            var ahead = mus.ctx.currentTime + 0.45;
            var beatSec = 60 / tr.bpm;
            var cellSec = (tr.spb || 0.5) * beatSec;
            while (mus.nextT < ahead) {
                var i = mus.pos % tr.lead.length;
                if (tr.lead[i]) musPlay(NOTE(tr.lead[i]), mus.nextT, cellSec * 0.95, tr.wave, 0.30);
                if (tr.bass && tr.bass[i % tr.bass.length]) musPlay(NOTE(tr.bass[i % tr.bass.length]), mus.nextT, cellSec * 0.98, tr.bassWave || 'triangle', 0.55);
                if (tr.hat && tr.hat[i % tr.hat.length]) musHat(mus.nextT);
                mus.nextT += cellSec;
                mus.pos++;
            }
            if (mus.nextT - mus.ctx.currentTime > 3) mus.nextT = mus.ctx.currentTime + 0.05; // resync after a long sleep
        }
        /* Crossfade into a track — quiet fade-down, swap pattern, ease back up. */
        function musSet(name) {
            if (mus.name === name) return;
            if (musEnsure() && mus.ctx.state !== 'suspended') {
                var t = mus.ctx.currentTime;
                mus.gain.gain.cancelScheduledValues(t);
                mus.gain.gain.setValueAtTime(Math.max(0.0001, mus.gain.gain.value), t);
                mus.gain.gain.linearRampToValueAtTime(0.0001, t + 0.22);
                mus.gain.gain.linearRampToValueAtTime(Math.max(0.0001, musVol()), t + 0.6);
            }
            mus.name = name;
            mus.pos = 0;
        }
        function musApplyVol() {
            if (!mus.ctx) return;
            var t = mus.ctx.currentTime;
            mus.gain.gain.cancelScheduledValues(t);
            mus.gain.gain.setValueAtTime(Math.max(0.0001, mus.gain.gain.value), t);
            mus.gain.gain.linearRampToValueAtTime(Math.max(0.0001, musVol()), t + 0.2);
        }
        /* Which theme fits right now — world env drives the run themes, lobby /
           menus get their own, races get the race track. */
        function musPick() {
            var ctx = 'menu';
            if (mp.phase === 'racing' || mp.phase === 'countdown') ctx = 'race';
            else if (state === 'running' || state === 'paused') ctx = chapterSky || settings.sky;
            var name = (opts.trackMap && opts.trackMap[ctx]) || ctx;
            if (!TRACKS[name]) name = 'menu';
            musSet(name);
        }
        /* One-shot jingles on the music bus (stings still respect music mute). */
        function sting(notes, wave) {
            if (!settings.music || !musEnsure()) return;
            var t = mus.ctx.currentTime + 0.02;
            notes.forEach(function (n) { musPlay(NOTE(n[0]), t, n[1], wave || 'square', 0.5); t += n[1]; });
        }
        var STING = {
            clear: [[76, .1], [80, .1], [83, .22]],
            over: [[64, .16], [60, .16], [55, .34]],
            win: [[72, .09], [76, .09], [79, .09], [84, .28]],
            ach: [[88, .07], [95, .18]],
            cd: [[84, .07]],
            go: [[88, .16]]
        };

        /* ---------- State ---------- */
        var W = 480;
        var state, cat, obstacles, fishes, clouds, petals, stars, specks, speed, distance, score, bonus, hi, flashUntil,
            overAt, nextMilestone, frame, runFrames, popups, newRecord, diff, runDiff, nextSpawnAt = Infinity;
        var input = { jump: false, duck: false };
        var autoFsDone = false;

        /* ---- Journey progress (persisted per-mount prefix) ----
           prog = { lvl: highest unlocked, done: story finished, best/bells per
           level id, fish: lifetime, ach: [] }. lvlIdx = the level being played
           (default prog.lvl; replays pick any unlocked level from the map). */
        var prog, ch, chProg, chapterSky, cardMode = 'settings', updateInfo = null;
        var lvlIdx = 0, bellMarks = [], bellItems = [], parts = [], trailPx = [];
        try { prog = JSON.parse(load(prefix + 'levels') || 'null'); } catch (e) { prog = null; }
        if (!prog || typeof prog.lvl !== 'number') {
            prog = { lvl: 0, done: false, best: {}, bells: {}, fish: 0, ach: [], kibble: 0, owned: [] };
            try {
                var old = JSON.parse(load(prefix + 'story') || 'null');
                if (old && typeof old.i === 'number') { prog.lvl = Math.min(old.i * 2, LEVELS.length - 1); prog.done = !!old.done; }
            } catch (e) { /* fresh save */ }
        }
        if (!prog.best) prog.best = {};
        if (!prog.bells) prog.bells = {};
        if (!prog.ach) prog.ach = [];
        if (typeof prog.kibble !== 'number') prog.kibble = 0;
        if (!prog.owned) prog.owned = [];
        lvlIdx = clamp(prog.lvl, 0, LEVELS.length - 1);
        function saveProg() { store(prefix + 'levels', JSON.stringify(prog)); if (typeof syncPush === 'function') syncPush(); }
        function achHas(id) { return prog.ach.indexOf(id) >= 0; }
        function achDef(id) { for (var i = 0; i < ACH.length; i++) if (ACH[i].id === id) return ACH[i]; return null; }
        function grantAch(id) {
            if (achHas(id)) return;
            prog.ach.push(id);
            saveProg();
            var a = achDef(id);
            if (a) { toast('Achievement — ' + a.n); sting(STING.ach, 'triangle'); }
        }
        function bellsTotal() { var n = 0; for (var k in prog.bells) n += prog.bells[k] | 0; return n; }
        function bellsMax() { var n = 0; LEVELS.forEach(function (l) { n += l.bells || 0; }); return n; }
        function worldCleared(w) { return prog.done || prog.lvl > w * 4 + 3; }
        function skinLocked(k) { var r = SKINS[k].req; return r ? !achHas(r) : false; }
        function charLocked(k) { var r = CHARS[k].req; return r ? !achHas(r) : false; }
        /* An accessory is usable when free, achievement-unlocked, or bought. */
        function accOwned(k) {
            var a = ACCS[k];
            if (!a || !a.rows) return true;
            if (a.req && achHas(a.req)) return true;
            return prog.owned.indexOf(k) >= 0;
        }
        function accLockText(k) {
            var a = ACCS[k];
            if (!a) return '';
            if (a.req && achHas(a.req)) return '';
            if (prog.owned.indexOf(k) >= 0) return '';
            if (a.req && a.cost) return achDef(a.req).d + ' — or ' + a.cost + ' kibble';
            if (a.req) return achDef(a.req).d;
            return a.cost + ' kibble';
        }
        if (skinLocked(settings.skin)) settings.skin = 'white';
        if (charLocked(settings.char)) settings.char = 'neko';
        if (!accOwned(settings.acc)) settings.acc = 'none';
        function earnKibble(n) { prog.kibble += n; }

        /* Player profile — prefix-scoped so each install/mount is its own
           racer identity (name + lifetime multiplayer stats). */
        var profile = null;
        try { profile = JSON.parse(load(prefix + 'profile') || 'null'); } catch (e) { profile = null; }
        if (!profile || typeof profile.id !== 'string') {
            profile = { id: 'p' + Math.random().toString(36).slice(2, 10), name: 'Cat-' + Math.random().toString(36).slice(2, 6).toUpperCase(), stats: {} };
        }
        if (!profile.stats || typeof profile.stats !== 'object') profile.stats = {};
        ['races', 'wins', 'podium', 'daily'].forEach(function (k) { if (typeof profile.stats[k] !== 'number') profile.stats[k] = 0; });
        if (typeof profile.public !== 'boolean') profile.public = false; // private by default — no public board posts
        if (!profile.acct || typeof profile.acct !== 'object') profile.acct = null; // {provider,sub,name,email,linked}
        if (typeof profile.name !== 'string' || !profile.name.trim()) profile.name = 'Cat-' + Math.random().toString(36).slice(2, 6).toUpperCase();
        function saveProfile() { store(prefix + 'profile', JSON.stringify(profile)); }
        /* Applies the selected level to the freshly-reset run: world env +
           one-off difficulty tweaks from ch.mod + bell spawn marks. */
        function storyApply() {
            ch = null; chapterSky = null; bellMarks = []; bellItems = [];
            if (settings.mode !== 'story' || runSeed != null) return;
            lvlIdx = clamp(lvlIdx, 0, LEVELS.length - 1);
            ch = LEVELS[lvlIdx];
            chapterSky = ch.sky;
            if (ch.mod) {
                var m = {};
                for (var k in diff) m[k] = diff[k];
                for (var mk in ch.mod) m[mk] = ch.mod[mk];
                diff = m;
            }
            if (ch.bells) {
                var span = ch.obj.run ? ch.obj.run * 40 : 2600;
                for (var bi = 1; bi <= ch.bells; bi++) bellMarks.push(Math.round(span * bi / (ch.bells + 1)));
            }
        }
        /* Unlocks the next level only when clearing the frontier level;
           replays just update records. */
        function recordClear() {
            if (score > (prog.best[ch.id] || 0)) prog.best[ch.id] = score;
            if (chProg.bells > (prog.bells[ch.id] || 0)) prog.bells[ch.id] = chProg.bells;
            var advance = lvlIdx === prog.lvl && !prog.done;
            if (ch.finale) prog.done = true;
            if (advance && !ch.finale) prog.lvl = Math.min(prog.lvl + 1, LEVELS.length - 1);
            earnKibble(50);
            saveProg();
            grantAch('first_clear');
            if (worldCleared(0)) grantAch('sakura_done');
            if (worldCleared(1)) grantAch('night_done');
            if (ch.finale) grantAch('story_done');
            if (bellsTotal() >= 10) grantAch('bells_10');
            if (bellsMax() > 0 && bellsTotal() >= bellsMax()) grantAch('bells_all');
            if (score >= 500) grantAch('score_500');
            return advance;
        }

        function newPetal(x) { return { x: x, y: rand(-10, GROUND - 20), vx: rand(-0.6, -0.2), vy: rand(0.15, 0.45), ph: rand(0, 6.28) }; }
        /* Race courses use a fixed difficulty table and a distance-scheduled
           obstacle stream — identical on every player's device. */
        var RACE_DIFF = { label: 'Race', start: 6.2, accel: 0.0018, max: 13, crowsAfter: 80, gapMul: 0.92, fishRate: 0.3 };
        function reset() {
            state = 'ready';
            rng = runSeed == null ? Math.random : mulberry(runSeed);
            runDiff = runSeed == null ? settings.difficulty : 'race';
            diff = runSeed == null ? DIFFICULTY[runDiff] : RACE_DIFF;
            nextSpawnAt = runSeed == null ? Infinity : 700;
            hi = getHi(settings.difficulty);
            cat = { y: 0, vy: 0, ducking: false, grounded: true };
            obstacles = []; fishes = []; popups = [];
            speed = diff.start; distance = 0; score = 0; bonus = 0; flashUntil = 0; frame = 0; runFrames = 0;
            nextMilestone = 100; newRecord = false;
            chProg = { fish: 0, bells: 0 };
            storyApply();
            seedScenery();
        }
        function seedScenery() {
            var span = Math.max(W, 900);
            clouds = [];
            for (var i = 0; i < Math.ceil(span / 160); i++) clouds.push({ x: rand(0, span), y: rand(12, 60), s: rand(0.15, 0.35) });
            petals = [];
            for (var j = 0; j < Math.ceil(span / 48); j++) petals.push(newPetal(rand(0, span)));
            stars = [];
            for (var s = 0; s < Math.ceil(span / 14); s++) stars.push({ x: rand(0, span), y: rand(4, GROUND - 30), t: rand(0, 6.28), b: rng() < 0.2 });
            specks = [];
            for (var k = 0; k < Math.ceil(span / 12); k++) specks.push({ x: rand(0, span), y: GROUND + rand(4, 18), w: rng() < 0.3 ? 4 : 2 });
        }

        function catSprite() {
            if (state === 'over') return IMG.dead;
            if (!cat.grounded) return IMG.jump;
            var alt = state === 'running' && Math.floor(frame / 6) % 2;
            if (cat.ducking) return alt ? IMG.duck2 : IMG.duck1;
            return alt ? IMG.run2 : IMG.run1;
        }
        function catBoxes() {
            var top = GROUND - cat.y;
            if (cat.ducking && cat.grounded) {
                var h = SPRITES.duck1.length * PX;
                return [{ x: CAT_X + 8, y: top - h + 6, w: 44, h: h - 8 }];
            }
            var sh = SPRITES.run1.length * PX;
            var y0 = top - sh;
            return [
                { x: CAT_X + 32, y: y0 + 4, w: 14, h: 12 },
                { x: CAT_X + 10, y: y0 + 14, w: 34, h: 10 },
                { x: CAT_X + 10, y: y0 + 22, w: 32, h: sh - 24 }
            ];
        }

        function pickW(wts) {
            var t = wts[0] + wts[1] + wts[2], r = rng() * t;
            return r < wts[0] ? 0 : r < wts[0] + wts[1] ? 1 : 2;
        }
        function spawnObstacle() {
            if (score > diff.crowsAfter && rng() < 0.3) {
                // y = sprite top; hitbox is the 8px body band 8px below. low = jump, mid = duck, high = harmless.
                var heights = [GROUND - 18, GROUND - 34, GROUND - 70];
                var img = IMG.crow1;
                obstacles.push({ type: 'crow', x: W + 10, y: heights[pickW(diff.crowH || [1, 1, 1])], w: img.width, h: img.height, extra: rand(0.4, 1.2) });
                return;
            }
            var maxGroup = speed > 9 ? 3 : speed > 7 ? 2 : 1;
            var count = 1 + Math.floor(rng() * maxGroup);
            var x = W + 10;
            for (var i = 0; i < count; i++) {
                var im = IMG[['cuke1', 'cuke2', 'cuke3'][Math.floor(rng() * 3)]];
                obstacles.push({ type: 'cuke', img: im, x: x, y: GROUND - im.height + 2, w: im.width, h: im.height });
                x += im.width + 4;
            }
            if (rng() < (diff.fishRate || 0.35)) {
                var fi = IMG.fish;
                fishes.push({ x: x - (x - W) / 2 - fi.width / 2, y: GROUND - 70 - rand(0, 20), w: fi.width, h: fi.height, t: 0 });
            }
        }

        function start() {
            if (state === 'over') { if (performance.now() - overAt < 450) return; reset(); }
            if (state === 'paused') { resume(); return; }
            state = 'running';
            jump();
        }
        function jump() {
            if (state !== 'running' || !cat.grounded) return;
            cat.vy = 10.4; cat.grounded = false; cat.ducking = false;
            sfx.jump();
        }
        function pause() {
            if (state !== 'running') return;
            state = 'paused';
            input.jump = input.duck = false;
            updateButtons();
            draw();
        }
        function pauseCard() {
            return '<div class="nr-card-head"><h3>Paused</h3><button type="button" class="nr-icon" data-presume aria-label="Resume">' + ICONS.play + '</button></div>' +
                '<div class="nr-story-btns"><button type="button" class="nr-btn nr-btn-acc" data-presume>Resume</button>' +
                '<button type="button" class="nr-btn" data-prestart>Restart</button>' +
                '<button type="button" class="nr-btn" data-menu>Menu</button></div>';
        }
        /* Pause into the menu card — used by Esc/gamepad-back paths that want
           a visible pause UI instead of the bare overlay. */
        function resume() {
            if (state !== 'paused' || !panel.hidden) return;
            state = 'running';
            lastT = 0;
            updateButtons();
        }

        function update() {
            frame++;
            var moving = state === 'running';
            if (state === 'paused') return;
            clouds.forEach(function (c) {
                c.x -= c.s * (moving ? speed / 6 : 0.3);
                if (c.x < -60) { c.x = W + rand(0, 80); c.y = rand(12, 60); }
            });
            petals.forEach(function (p, i) {
                p.ph += 0.05;
                p.x += p.vx - (moving ? speed * 0.15 : 0);
                p.y += p.vy;
                if (p.x < -6 || p.y > GROUND) petals[i] = newPetal(W + rand(0, 40));
            });
            stars.forEach(function (s) {
                s.t += 0.04;
                if (moving) { s.x -= speed * 0.04; if (s.x < -2) { s.x = W + rand(0, 20); s.y = rand(4, GROUND - 30); } }
            });
            parts.forEach(function (p) { p.t++; p.x += p.vx; p.y += p.vy; p.vy += 0.08; });
            parts = parts.filter(function (p) { return p.t < 90 && p.y < H; });
            trailPx.forEach(function (p) { p.t++; if (moving) p.x -= speed * 0.6; });
            trailPx = trailPx.filter(function (p) { return p.t < 24; });
            if (!moving) return;

            runFrames++;
            speed = Math.min(diff.max, speed + diff.accel);
            distance += speed;
            var newScore = Math.floor(distance * 0.025) + bonus;
            if (newScore >= nextMilestone) {
                nextMilestone += 100;
                flashUntil = frame + 45;
                sfx.point();
            }
            score = newScore;
            if (mp.phase === 'racing' && !mp.ended) {
                if (frame % 30 === 0) mpSend({ t: 'pg', id: profile.id, s: score });
                if (score >= RACE_TARGET) { raceFinish(true); return; }
            }

            if (cat.grounded) {
                cat.ducking = input.duck;
                if (input.jump) jump();
            } else {
                cat.vy -= input.duck ? 1.6 : 0.62;
                if (!input.jump && cat.vy > 4.5) cat.vy = 4.5;
                cat.y += cat.vy;
                if (cat.y <= 0) { cat.y = 0; cat.vy = 0; cat.grounded = true; cat.ducking = input.duck; }
            }

            specks.forEach(function (s) { s.x -= speed; if (s.x < -4) { s.x = W + rand(0, 20); s.y = GROUND + rand(4, 18); } });

            var last = obstacles[obstacles.length - 1];
            if (runSeed != null) {
                /* Race/daily mode: spawn on a pure distance schedule so every
                   player's course is identical regardless of screen width. */
                if (distance >= nextSpawnAt) {
                    spawnObstacle();
                    nextSpawnAt = distance + (rand(200, 330) + speed * 14) * diff.gapMul;
                }
            } else {
                var gap = last ? (W - (last.x + last.w)) : Infinity;
                if (!last || gap > (last.gap || 0)) {
                    if (!last || rng() < 0.06 || gap > 520) {
                        spawnObstacle();
                        obstacles[obstacles.length - 1].gap = (rand(200, 330) + speed * 14) * diff.gapMul;
                    }
                }
            }

            if (ch && bellMarks.length && distance >= bellMarks[0]) {
                bellMarks.shift();
                bellItems.push({ x: W + 10, y: GROUND - 62 - rand(0, 18), w: IMG.bell.width, h: IMG.bell.height, t: 0 });
            }

            var boxes = catBoxes();
            for (var i = obstacles.length - 1; i >= 0; i--) {
                var o = obstacles[i];
                o.x -= speed + (o.type === 'crow' ? o.extra : 0);
                if (o.x + o.w < -10) { obstacles.splice(i, 1); continue; }
                var ob = o.type === 'crow'
                    ? { x: o.x + 2, y: o.y + 8, w: o.w - 4, h: 8 }
                    : { x: o.x + 3, y: o.y + 3, w: o.w - 6, h: o.h - 3 };
                for (var b = 0; b < boxes.length; b++) {
                    if (hit(boxes[b], ob)) { gameOver(); return; }
                }
            }
            for (var f = fishes.length - 1; f >= 0; f--) {
                var fi = fishes[f];
                fi.x -= speed; fi.t++;
                if (fi.x + fi.w < -10) { fishes.splice(f, 1); continue; }
                var fb = { x: fi.x, y: fi.y + Math.sin(fi.t / 8) * 3, w: fi.w, h: fi.h };
                for (var c = 0; c < boxes.length; c++) {
                    if (hit(boxes[c], fb)) {
                        bonus += 25;
                        prog.fish++;
                        earnKibble(5);
                        saveProg();
                        if (prog.fish >= 25) grantAch('fish_25');
                        if (ch) chProg.fish++;
                        popups.push({ x: fi.x, y: fb.y, t: 0, txt: '+25' });
                        fishes.splice(f, 1);
                        sfx.fish();
                        break;
                    }
                }
            }
            for (var bi = bellItems.length - 1; bi >= 0; bi--) {
                var be = bellItems[bi];
                be.x -= speed; be.t++;
                if (be.x + be.w < -10) { bellItems.splice(bi, 1); continue; }
                var bb = { x: be.x, y: be.y + Math.sin(be.t / 8) * 3, w: be.w, h: be.h };
                for (var bc = 0; bc < boxes.length; bc++) {
                    if (hit(boxes[bc], bb)) {
                        chProg.bells++;
                        earnKibble(20);
                        popups.push({ x: be.x, y: bb.y, t: 0, txt: 'BELL' });
                        bellItems.splice(bi, 1);
                        sfx.bell();
                        break;
                    }
                }
            }
            if (settings.trail !== 'none' && frame % 4 === 0) {
                trailPx.push({ x: CAT_X + rand(2, 12), y: GROUND - cat.y - rand(2, 12), t: 0 });
            }
            popups.forEach(function (p) { p.t++; p.y -= 0.6; });
            popups = popups.filter(function (p) { return p.t < 40; });

            if (ch && ((ch.obj.run && score >= ch.obj.run) || (ch.obj.fish && chProg.fish >= ch.obj.fish))) levelClear();
        }

        /* Level done — record it, grant achievements, then either advance to
           the next level card, roll the ending, or return to the map. */
        function levelClear() {
            var cleared = ch;
            sfx.point();
            sting(STING.clear, 'triangle');
            for (var cf = 0; cf < 16; cf++) {
                parts.push({ x: CAT_X + rand(0, 70), y: GROUND - rand(10, 60), vx: rand(-1.2, 1.2), vy: rand(-2.4, -0.4), t: 0, c: cf % 3 });
            }
            var advance = recordClear();
            state = 'story';
            if (cleared.finale || prog.done) {
                updateButtons();
                showCard(endingCard());
            } else if (advance) {
                lvlIdx = prog.lvl;
                reset();
                state = 'story';
                updateButtons();
                showCard(levelCard('Level clear — ' + cleared.t));
            } else {
                reset();
                state = 'story';
                updateButtons();
                showCard(mapCard('Level clear — ' + cleared.t));
            }
            draw();
        }
        function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
        function levelCard(heading) {
            var w = WORLDS[ch.w];
            var o = ch.obj.run
                ? 'Survive ' + ch.obj.run + ' points of trail'
                : 'Catch ' + ch.obj.fish + ' fish';
            if (ch.bells) o += ' · ' + ch.bells + ' hidden bell' + (ch.bells > 1 ? 's' : '');
            return '<div class="nr-card-head"><h3>' + esc(heading) + '</h3></div>' +
                '<div class="nr-story"><div class="nr-story-ch">' + esc(w.n) + ' — Level ' + (lvlIdx + 1) + ' of ' + LEVELS.length + '</div>' +
                '<h4>' + esc(ch.t) + '</h4><p>' + esc(ch.d) + '</p>' +
                '<div class="nr-story-obj">Objective: ' + esc(o) + '</div>' +
                '<div class="nr-story-btns"><button type="button" class="nr-btn nr-btn-acc" data-run>Run</button>' +
                '<button type="button" class="nr-btn" data-map>Journey map</button></div></div>';
        }
        /* Level select — locked / unlocked / cleared with best score + bells,
           plus stats and the achievement list. */
        function mapCard(heading) {
            var html = '<div class="nr-card-head"><h3>' + esc(heading || 'Journey map') + '</h3><button type="button" class="nr-icon" data-close aria-label="Close">' + ICONS.close + '</button></div>';
            for (var w = 0; w < WORLDS.length; w++) {
                html += '<div class="nr-world"><div class="nr-world-name">' + esc(WORLDS[w].n) + '</div><div class="nr-lvls">';
                for (var i = w * 4; i < w * 4 + 4; i++) {
                    var l = LEVELS[i];
                    var unlocked = prog.done || i <= prog.lvl;
                    var done = unlocked && (prog.best[i] | 0) > 0;
                    var st = !unlocked ? 'lock' : done ? 'done' : 'open';
                    var meta = st === 'lock' ? 'Locked' : (done ? (prog.best[i] | 0) + ' pts' : 'New');
                    if (l.bells) meta += ' · ' + Math.min(prog.bells[i] | 0, l.bells) + '/' + l.bells + ' bells';
                    html += '<button type="button" class="nr-lvl nr-' + st + '" data-lvl="' + i + '"' + (unlocked ? '' : ' disabled') + '>' +
                        '<b>' + (i + 1) + '. ' + esc(l.t) + '</b><span>' + esc(meta) + '</span></button>';
                }
                html += '</div></div>';
            }
            html += '<div class="nr-stats">Bells ' + bellsTotal() + '/' + bellsMax() + ' · Fish ' + prog.fish + ' · Achievements ' + prog.ach.length + '/' + ACH.length + '</div>';
            html += '<div class="nr-achs">' + ACH.map(function (a) {
                var has = achHas(a.id);
                return '<div class="nr-ach' + (has ? '' : ' nr-ach-off') + '"><b>' + (has ? '★' : '☆') + ' ' + esc(a.n) + '</b><span>' + esc(a.d) + '</span></div>';
            }).join('') + '</div>';
            return html;
        }
        function endingCard() {
            return '<div class="nr-card-head"><h3>' + esc(STORY_END.t) + '</h3></div>' +
                '<div class="nr-story"><div class="nr-story-ch">Final score ' + pad5(score) + '</div>' +
                '<p>' + esc(STORY_END.d) + '</p>' +
                '<div class="nr-story-obj">Journey complete — every level is open for replay.</div>' +
                '<div class="nr-story-btns">' +
                '<button type="button" class="nr-btn nr-btn-acc" data-end="epilogue">Keep running</button>' +
                '<button type="button" class="nr-btn" data-map>Journey map</button>' +
                '<button type="button" class="nr-btn" data-end="endless">Endless mode</button>' +
                '</div></div>';
        }
        /* Customization card — character, skin, accessories shop, animation
           and trail options, live preview, and a profile summary. */
        function customCard() {
            var html = '<div class="nr-card-head"><h3>Customize</h3><button type="button" class="nr-icon" data-close aria-label="Close">' + ICONS.close + '</button></div>';
            html += '<canvas class="nr-prev" width="140" height="76" aria-hidden="true"></canvas>';
            html += '<div class="nr-prof">' + esc(CHARS[settings.char].label) + ' — ' + esc(SKINS[settings.skin].label) + ' · Level ' + (prog.done ? LEVELS.length : prog.lvl + 1) + ' of ' + LEVELS.length + ' · ' + prog.ach.length + '/' + ACH.length + ' achievements · ' + prog.kibble + ' kibble</div>';
            html += '<div class="nr-cust-l">Character</div><div class="nr-opts">' + Object.keys(CHARS).map(function (k) {
                var lock = charLocked(k);
                return '<button type="button" class="nr-opt' + (settings.char === k ? ' nr-on' : '') + (lock ? ' nr-locked' : '') + '" data-pick="char" data-val="' + k + '"' + (lock ? ' title="Locked: ' + esc(achDef(CHARS[k].req).d) + '"' : '') + '>' + esc(CHARS[k].label) + (lock ? ' 🔒' : '') + '</button>';
            }).join('') + '</div>';
            html += '<div class="nr-cust-l">Skin</div><div class="nr-opts nr-swatches">' + Object.keys(SKINS).map(function (k) {
                var lock = skinLocked(k);
                return '<button type="button" class="nr-swatch' + (lock ? ' nr-locked' : '') + '" data-pick="skin" data-val="' + k + '" title="' + SKINS[k].label + (lock ? ' — locked: ' + esc(achDef(SKINS[k].req).d) : '') + '" aria-pressed="' + (settings.skin === k) + '" style="--sw:' + SKINS[k].x + ';background:' + SKINS[k].x + '"></button>';
            }).join('') + '</div>';
            html += '<div class="nr-cust-l">Accessories</div><div class="nr-opts">' + Object.keys(ACCS).map(function (k) {
                var a = ACCS[k], owned = accOwned(k);
                if (owned) return '<button type="button" class="nr-opt' + (settings.acc === k ? ' nr-on' : '') + '" data-pick="acc" data-val="' + k + '">' + esc(a.n) + '</button>';
                return '<button type="button" class="nr-opt nr-locked" data-buy="' + k + '" title="' + esc(accLockText(k)) + '">' + esc(a.n) + (a.cost ? ' — ' + a.cost + ' kibble' : ' 🔒') + '</button>';
            }).join('') + '</div>';
            html += '<div class="nr-cust-l">Run animation</div>' + seg('anim', [['classic', 'Classic'], ['bounce', 'Bounce']], settings.anim);
            html += '<div class="nr-cust-l">Trail effect</div>' + seg('trail', [['none', 'None'], ['paws', 'Paws'], ['sparkle', 'Sparkle']], settings.trail);
            return html;
        }
        var pvT = null;
        function drawPreview(alt) {
            var cv = card.querySelector('.nr-prev');
            if (!cv) return;
            var c = cv.getContext('2d');
            c.imageSmoothingEnabled = false;
            c.clearRect(0, 0, cv.width, cv.height);
            var img = IMG[alt ? 'run2' : 'run1'];
            var s = Math.max(1, Math.floor(Math.min(cv.width / img.width, cv.height / img.height)));
            c.drawImage(img, Math.round((cv.width - img.width * s) / 2), Math.round((cv.height - img.height * s) / 2), img.width * s, img.height * s);
        }
        function startPreview() {
            stopPreview();
            var alt = false;
            drawPreview(alt);
            pvT = setInterval(function () { alt = !alt; drawPreview(alt); }, 380);
        }
        function stopPreview() { clearInterval(pvT); pvT = null; }
        function openCustomize() { showCard(customCard(), 'custom'); }
        function pickCosmetic(kind, val) {
            if (kind === 'skin' && skinLocked(val)) { toast('Locked — ' + achDef(SKINS[val].req).d); return; }
            if (kind === 'char' && charLocked(val)) { toast('Locked — ' + achDef(CHARS[val].req).d); return; }
            if (kind === 'acc' && !accOwned(val)) return;
            applySetting(kind, val);
            if (cardMode === 'custom') { card.innerHTML = customCard(); drawPreview(false); }
        }
        function buyAcc(k) {
            var a = ACCS[k];
            if (!a || accOwned(k)) return;
            if (!a.cost) { toast('Locked — ' + accLockText(k)); return; }
            if (prog.kibble < a.cost) { toast('Need ' + a.cost + ' kibble — you have ' + prog.kibble); return; }
            prog.kibble -= a.cost;
            prog.owned.push(k);
            saveProg();
            applySetting('acc', k);
            sfx.buy();
            toast('Unlocked ' + a.n + '!');
            if (cardMode === 'custom') { card.innerHTML = customCard(); drawPreview(false); }
        }
        function showCard(html, mode) {
            stopPreview();
            cardMode = mode || 'story';
            card.innerHTML = html;
            panel.hidden = false;
            if (mode === 'custom') startPreview();
            var first = card.querySelector('button:not([data-close])');
            if (first) first.focus({ preventScroll: true });
        }
        function dismissCard() { cardMode = 'settings'; closePanel(); }
        function endChoice(kind) {
            if (kind === 'epilogue') {
                dismissCard();
                ch = null; chapterSky = null;
                state = 'running'; lastT = 0;
                updateButtons();
            } else if (kind === 'endless') {
                settings.mode = 'endless';
                saveSettings();
                dismissCard();
                reset();
                updateButtons(); draw();
            } else {
                // replay: start the journey over — records and unlocks stay
                lvlIdx = 0;
                dismissCard();
                reset();
                state = 'story';
                updateButtons();
                showCard(levelCard('A new journey'));
                draw();
            }
        }
        function playLevel(i) {
            lvlIdx = i;
            mpLeave();
            dismissCard();
            reset();
            state = 'ready';
            updateButtons(); draw();
        }

        /* ---------- Multiplayer (P2P races + boards) ----------
           Transport: Trystero (nostr relays → WebRTC data channels), vendored
           in trystero.min.js and lazy-loaded on first use. No server, account,
           or API keys — rooms are just shared codes. Tests inject
           window.__nrNet(roomId, handlers) instead. */
        var mp = {
            room: null, code: null, isHost: false, hostGone: false,
            players: {}, phase: 'off', ended: false, cdUntil: 0, cdTimer: null,
            tab: 'g'
        };
        var netCbs = null;
        function netSrc() {
            var sc = document.querySelector('script[src*="neko-run.js"]');
            if (sc && sc.src) return sc.src.replace(/neko-run\.js(\?.*)?$/, 'trystero.min.js');
            return 'trystero.min.js';
        }
        function trysteroConn(roomId, h) {
            try {
                var room = Trystero.joinRoom({ appId: 'nekomo-neko-run' }, roomId);
                var act = room.makeAction('nrv1');
                var peerIdOf = function (x) { return x && x.peerId ? x.peerId : x; };
                act.onMessage(function (data, ctx) { h.msg(data, peerIdOf(ctx)); });
                room.onPeerJoin(function (ctx) { h.join(peerIdOf(ctx)); });
                room.onPeerLeave(function (ctx) { h.leave(peerIdOf(ctx)); });
                return { send: function (m) { try { act.send(m); } catch (e) { /* net down */ } }, leave: function () { try { room.leave(); } catch (e) { /* ignore */ } } };
            } catch (e) { return null; }
        }
        function loadNet(cb) {
            if (typeof window.__nrNet === 'function') return cb(function (roomId, h) { return window.__nrNet(roomId, h); });
            if (window.Trystero && window.Trystero.joinRoom) return cb(trysteroConn);
            if (netCbs) { netCbs.push(cb); return; }
            netCbs = [cb];
            var done = function () {
                var cbs = netCbs; netCbs = null;
                var f = (window.Trystero && window.Trystero.joinRoom) ? trysteroConn : null;
                cbs.forEach(function (c) { c(f); });
            };
            var s = document.createElement('script');
            s.onload = done; s.onerror = done;
            s.src = netSrc();
            document.head.appendChild(s);
        }
        function mpSend(m) { if (mp.room) mp.room.send(m); }
        function mpMe() { return mp.players[profile.id]; }
        function myHi(nj) {
            return { t: 'hi', id: profile.id, name: profile.name, char: settings.char, skin: settings.skin, r: mpMe() ? mpMe().ready : false, h: mp.isHost, nj: nj ? 1 : 0 };
        }
        function addPlayer(m, peer) {
            var p = mp.players[m.id] = {
                id: m.id, peer: peer || null, name: String(m.name || 'Cat').slice(0, 18),
                char: m.char || 'neko', skin: m.skin || 'white', ready: false,
                host: !!m.h, gone: false, me: m.id === profile.id, s: 0, ended: false, win: false, ms: 0
            };
            return p;
        }
        function livePlayers() {
            var ps = [];
            Object.keys(mp.players).forEach(function (k) { if (!mp.players[k].gone) ps.push(mp.players[k]); });
            return ps;
        }
        function standings() {
            var rows = livePlayers().slice();
            rows.sort(function (a, b) {
                if (a.win !== b.win) return a.win ? -1 : 1;
                if (a.win && b.win) return (a.ms || 0) - (b.ms || 0);
                if (a.ended !== b.ended) return a.ended ? -1 : 1;
                return (b.s || 0) - (a.s || 0) || (a.id < b.id ? -1 : 1);
            });
            return rows;
        }
        function checkSocial() { if (livePlayers().length >= 2) grantAch('social_cat'); }
        function checkAllEnded() {
            var ps = livePlayers();
            if (mp.spectator) ps = ps.filter(function (p) { return !p.me; });
            var all = ps.length > 0 && ps.every(function (p) { return p.ended; });
            if (all && mp.phase === 'racing') finishRace();
            return all;
        }
        function onMpMsg(m, peer) {
            if (!m || typeof m !== 'object' || typeof m.id !== 'string' || m.id === profile.id) return;
            var p = mp.players[m.id];
            switch (m.t) {
                case 'hi':
                    var np = p || addPlayer(m, peer);
                    np.peer = peer; np.name = String(m.name || 'Cat').slice(0, 18);
                    np.char = m.char || 'neko'; np.skin = m.skin || 'white';
                    np.gone = false;
                    if (typeof m.r === 'boolean') np.ready = m.r;
                    if (m.h) np.host = true;
                    if (m.nj) mpSend(myHi(false));
                    checkSocial(); refreshMp();
                    break;
                case 'rdy': if (p) { p.ready = !!m.v; refreshMp(); } break;
                case 'st':
                    if (p && p.host && mp.phase === 'lobby') {
                        /* Participant list keeps late joiners from ghosting
                           into a race they never saw start. */
                        mp.spectator = !!(m.ps && m.ps.indexOf(profile.id) < 0);
                        beginRace(m.seed >>> 0);
                    }
                    break;
                case 'pg':
                    if (p) p.s = m.s | 0;
                    if (mp.phase === 'lobby') { mp.phase = 'racing'; mp.spectator = true; refreshMp(); }
                    break;
                case 'fin':
                    if (p) { p.s = m.s | 0; p.ms = m.ms | 0; p.win = !!m.win; p.ended = true; checkAllEnded(); refreshMp(); }
                    break;
                case 'lb':
                    if (p && p.host && (mp.phase === 'results' || mp.phase === 'racing')) backToLobby();
                    break;
                case 'bye':
                    if (p) { p.gone = true; if (p.host) mp.hostGone = true; if (mp.phase === 'racing') { p.ended = true; checkAllEnded(); } refreshMp(); }
                    break;
            }
        }
        function onMpPeerJoin() {
            /* A new connection just opened — re-announce so the roster
               converges even if an earlier broadcast was dropped. */
            if (mp.room) mpSend(myHi(false));
        }
        function onMpPeerLeave(peer) {
            var p = null;
            Object.keys(mp.players).forEach(function (k) { if (mp.players[k].peer === peer) p = mp.players[k]; });
            if (!p) return;
            p.gone = true;
            if (p.host) mp.hostGone = true;
            if (mp.phase === 'racing' && !p.ended) { p.ended = true; checkAllEnded(); }
            refreshMp();
        }
        function mpJoin(code, asHost, cb) {
            mpLeave();
            code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
            if (code.length < 4) { toast('Room code needs 4+ characters'); cb && cb(false); return; }
            loadNet(function (factory) {
                if (!factory) { toast('Could not load multiplayer — check your connection.'); cb && cb(false); return; }
                var conn = factory(MP_ROOM_PRE + code, { msg: onMpMsg, join: onMpPeerJoin, leave: onMpPeerLeave });
                if (!conn) { toast('Could not join room ' + code); cb && cb(false); return; }
                mp.room = conn; mp.code = code; mp.isHost = !!asHost; mp.hostGone = false;
                mp.players = {}; mp.phase = 'lobby'; mp.ended = false; mp.spectator = false;
                var me = addPlayer(myHi(true), null); me.me = true; me.peer = 'self';
                me.host = !!asHost;
                mpSend(myHi(true));
                if (cardMode === 'mp') renderMpCard(); else showCard(mpCard(), 'mp');
                cb && cb(true);
            });
        }
        function mpCreate(cb) {
            var code = '';
            for (var i = 0; i < 5; i++) code += CODE_ALPH[Math.floor(Math.random() * CODE_ALPH.length)];
            mpJoin(code, true, cb);
        }
        function mpLeave() {
            if (!mp.room && mp.phase === 'off') return;
            try { if (mp.room) mpSend({ t: 'bye', id: profile.id }); } catch (e) { /* ignore */ }
            try { if (mp.room) mp.room.leave(); } catch (e) { /* ignore */ }
            clearTimeout(mp.cdTimer);
            mp.room = null; mp.code = null; mp.isHost = false; mp.hostGone = false;
            mp.players = {}; mp.phase = 'off'; mp.ended = false; mp.spectator = false;
            if (runSeed != null) { runSeed = null; dailySeed = null; reset(); updateButtons(); draw(); }
        }
        function mpToggleReady() {
            var me = mpMe();
            if (!me || mp.phase !== 'lobby') return;
            me.ready = !me.ready;
            sfx.rdy();
            mpSend({ t: 'rdy', id: profile.id, v: me.ready });
            renderMpCard();
        }
        function mpStartRace() {
            if (!mp.isHost || mp.phase !== 'lobby') return;
            var seed = (Math.random() * 0xFFFFFFFF) >>> 0;
            var ps = livePlayers().map(function (p) { return p.id; });
            mp.spectator = false;
            mpSend({ t: 'st', id: profile.id, seed: seed, ps: ps });
            beginRace(seed);
        }
        function beginRace(seed) {
            Object.keys(mp.players).forEach(function (k) { var p = mp.players[k]; p.s = 0; p.ended = false; p.win = false; p.ms = 0; });
            mp.phase = 'countdown'; mp.ended = false;
            runSeed = seed >>> 0; dailySeed = null;
            if (!mp.spectator) mp.spectator = false;
            cardMode = 'settings'; panel.hidden = true; stopPreview();
            reset(); updateButtons(); draw();
            mp.cdUntil = Date.now() + 3200;
            sting(STING.cd); setTimeout(function () { sting(STING.cd); }, 1050);
            setTimeout(function () { sting(STING.cd); }, 2100);
            setTimeout(function () { sting(STING.go); }, 3150);
            clearTimeout(mp.cdTimer);
            mp.cdTimer = setTimeout(function () {
                if (mp.phase !== 'countdown') return;
                mp.phase = 'racing';
                if (mp.spectator) { refreshMp(); return; } // watch only
                input.jump = input.duck = false;
                state = 'running'; lastT = 0;
                jump();
                updateButtons();
            }, 3200);
            canvas.focus({ preventScroll: true });
        }
        function raceFinish(win) {
            if (mp.ended) return;
            mp.ended = true;
            var me = mpMe();
            if (me) { me.s = score; me.ms = runFrames; me.win = !!win; me.ended = true; }
            mpSend({ t: 'fin', id: profile.id, s: score, ms: runFrames, win: !!win });
            state = 'over'; overAt = performance.now();
            input.jump = input.duck = false;
            if (win) { sfx.point(); sting(STING.win, 'triangle'); } else { sfx.die(); sting(STING.over, 'triangle'); }
            updateButtons(); draw();
            if (!checkAllEnded()) showCard(mpCard(), 'mp'); // waiting for the others
        }
        function finishRace() {
            mp.phase = 'results';
            var rows = standings();
            var rank = rows.indexOf(mpMe()) + 1;
            var field = rows.length >= 2 && !mp.spectator;
            if (field) {
                profile.stats.races++;
                grantAch('race_done');
                if (rank === 1) { profile.stats.wins++; grantAch('race_win'); }
                if (rank <= 3) { profile.stats.podium++; grantAch('race_podium'); }
                earnKibble(rank === 1 ? 150 : rank <= 3 ? 80 : 40);
                saveProg(); saveProfile();
                boardPost({ b: 'w', id: profile.id, n: profile.name, w: rank === 1 ? 1 : 0, r: 1 });
            }
            if (cardMode === 'mp' && !panel.hidden) renderMpCard();
            else { showCard(mpCard(), 'mp'); }
        }
        function backToLobby() {
            Object.keys(mp.players).forEach(function (k) { var p = mp.players[k]; p.ready = false; p.s = 0; p.ended = false; p.win = false; });
            mp.phase = 'lobby'; mp.ended = false; mp.spectator = false;
            if (runSeed != null) { runSeed = null; reset(); updateButtons(); draw(); }
            if (!mp.room) return;
            showCard(mpCard(), 'mp');
        }
        /* ---- Daily seeded run: solo, everyone gets the same course ---- */
        var dailySeed = null;
        function startDaily(seed) {
            mpLeave();
            runSeed = seed >>> 0; dailySeed = seed >>> 0;
            cardMode = 'settings'; panel.hidden = true;
            reset(); updateButtons(); draw();
            toast('Daily seed ' + seed + ' — post your best!');
        }
        function boardGet(b, cb) {
            if (typeof fetch !== 'function') return cb(null);
            fetch(BOARD_URL + '?b=' + b)
                .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
                .then(function (j) { cb(j); })
                .catch(function () { cb(null); });
        }
        function boardPost(d, cb) {
            if (typeof fetch !== 'function') { if (cb) cb(null); return; }
            if (!profile.public) { if (cb) cb(null); return; } // private profile: never posted publicly
            fetch(BOARD_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) })
                .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
                .then(function (j) { if (cb) cb(j); })
                .catch(function () { if (cb) cb(null); });
        }
        function postDaily() {
            grantAch('daily_run'); profile.stats.daily++; saveProfile();
            boardPost({ b: 'd', id: profile.id, n: profile.name, s: score, sd: dailySeed }, function (j) {
                if (j && j.ok) toast('Posted ' + score + ' to the daily board');
                else if (!profile.public) toast('Private profile — score kept local');
            });
        }

        /* ---- Account, cloud sync & privacy ----
           Sign-in links a Google account (GIS ID token verified server-side by
           the neko-sync function) or a device-local "guest" account for sync
           testing. Synced payload = progress + settings + profile, merged by
           timestamp. Public/private controls whether scores ever leave the
           device; nothing is posted while private. */
        var syncState = { pending: false, lastPull: 0, pushTimer: null };
        function acctLinked() { return !!(profile.acct && profile.acct.sub); }
        function syncCred() {
            return profile.acct ? { t: profile.acct.token || '', id: profile.acct.sub } : null;
        }
        function syncPayload() {
            return {
                settings: settings, prog: prog,
                profile: { name: profile.name, stats: profile.stats, public: profile.public },
                at: Date.now()
            };
        }
        function syncPost(mode, extra, cb) {
            if (typeof fetch !== 'function' || !acctLinked() && mode !== 'link') { if (cb) cb(null); return; }
            var body = { mode: mode };
            if (mode !== 'link') body.cred = syncCred();
            if (extra) Object.keys(extra).forEach(function (k) { body[k] = extra[k]; });
            fetch(SYNC_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
                .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
                .then(function (j) { if (cb) cb(j); })
                .catch(function () { if (cb) cb(null); });
        }
        /* Merge remote snapshot into local state when it's newer. */
        function syncApply(remote) {
            if (!remote || !remote.at) return false;
            if (remote.at <= (prog.syncAt || 0)) return false;
            if (remote.prog && typeof remote.prog === 'object') {
                ['lvl', 'bells', 'fish', 'kibble', 'done'].forEach(function (k) { if (remote.prog[k] !== undefined) prog[k] = remote.prog[k]; });
                if (remote.prog.scores) prog.scores = remote.prog.scores;
                if (remote.prog.ach) remote.prog.ach.forEach(function (a) { if (prog.ach.indexOf(a) < 0) prog.ach.push(a); });
                if (remote.prog.owned) Object.keys(remote.prog.owned).forEach(function (k) { prog.owned[k] = remote.prog.owned[k]; });
                saveProg();
            }
            if (remote.settings && typeof remote.settings === 'object') {
                Object.keys(DEFAULTS).forEach(function (k) { if (k in remote.settings) settings[k] = remote.settings[k]; });
                saveSettings(); buildSprites();
            }
            if (remote.profile && remote.profile.name) { profile.name = String(remote.profile.name).slice(0, 18); saveProfile(); }
            toast('Synced from your account');
            return true;
        }
        function syncPull(cb) {
            syncPost('pull', null, function (j) {
                if (j && j.ok && j.data) { prog.syncAt = j.data.at || Date.now(); saveProg(); syncApply(j.data); }
                if (cb) cb(j);
            });
        }
        /* Debounced push — call after anything worth syncing changes. */
        function syncPush() {
            if (!acctLinked() || !syncState) return;
            clearTimeout(syncState.pushTimer);
            syncState.pushTimer = setTimeout(function () {
                prog.syncAt = Date.now();
                store(prefix + 'levels', JSON.stringify(prog)); // direct write — no recursion
                syncPost('push', { data: syncPayload() }, function (j) {
                    if (j && j.ok) toast('Progress synced');
                });
            }, 2500);
        }
        function syncDelete(cb) {
            syncPost('delete', null, function (j) {
                profile.acct = null; saveProfile();
                toast('Account unlinked — cloud save deleted');
                if (cb) cb(j);
            });
        }
        /* Google Identity Services — lazy-loaded only when sign-in is used. */
        function gisLoad(cb) {
            if (window.google && google.accounts && google.accounts.id) return cb(true);
            var s = document.createElement('script');
            s.src = 'https://accounts.google.com/gsi/client';
            s.onload = function () { cb(true); };
            s.onerror = function () { cb(false); };
            document.head.appendChild(s);
        }
        function googleClientId() {
            return opts.googleClientId || GOOGLE_CLIENT_ID || load(prefix + 'gcid') || '';
        }
        function googleSignIn() {
            var cid = googleClientId();
            if (!cid) { toast('Google sign-in needs an OAuth client id — see README'); return; }
            gisLoad(function (ok) {
                if (!ok) { toast('Could not load Google sign-in'); return; }
                google.accounts.id.initialize({
                    client_id: cid,
                    callback: function (resp) {
                        if (!resp || !resp.credential) return;
                        /* Function verifies the token with Google, links the
                           account server-side, and returns the cloud save. */
                        syncPost('link', { gtoken: resp.credential }, function (j) {
                            if (j && j.ok && j.sub) {
                                profile.acct = { provider: 'google', sub: j.sub, name: j.name || '', email: j.email || '', token: resp.credential, linked: Date.now() };
                                saveProfile();
                                syncPull(function () { refreshAcct(); });
                                toast('Signed in as ' + (j.name || j.email || 'Google user'));
                            } else toast('Sign-in failed');
                        });
                    }
                });
                google.accounts.id.prompt();
            });
        }
        /* Guest account — links this device into sync without Google (also the
           dev path for exercising the pipeline end to end). */
        function guestSignIn() {
            var sub = 'dev-' + profile.id;
            profile.acct = { provider: 'guest', sub: sub, name: profile.name, token: 'dev:' + sub, linked: Date.now() };
            saveProfile();
            syncPull(function () { refreshAcct(); });
            toast('Guest account linked — progress syncs to this device id');
        }
        function refreshAcct() { if (cardMode === 'acct' && !panel.hidden) card.innerHTML = acctCard(); }
        function acctCard() {
            var h = '<div class="nr-card-head"><h3>Account</h3><button type="button" class="nr-icon" data-close aria-label="Close">' + ICONS.close + '</button></div>';
            var st = profile.stats;
            h += '<div class="nr-acct-me">' + esc(profile.name) + ' &middot; ' + st.races + 'R ' + st.wins + 'W ' + st.podium + ' podium &middot; ' + st.daily + ' daily</div>';
            if (acctLinked()) {
                var a = profile.acct;
                h += '<div class="nr-acct-row">Signed in via <b>' + esc(a.provider) + '</b>' + (a.email ? ' &middot; ' + esc(a.email) : '') + '</div>';
                h += '<div class="nr-row"><span>Public profile<small>Show name &amp; stats on public leaderboards — private profiles never post scores</small></span>' + sw('public', profile.public) + '</div>';
                h += '<div class="nr-btnrow"><button type="button" class="nr-btn" data-sync-pull>Sync now</button>' +
                    '<button type="button" class="nr-btn" data-acct-out>Sign out</button>' +
                    '<button type="button" class="nr-btn nr-btn-danger" data-acct-del>Unlink &amp; delete cloud data</button></div>';
            } else {
                h += '<div class="nr-acct-row">Sign in to sync progress, achievements, settings &amp; unlocks across devices.</div>';
                h += '<div class="nr-btnrow"><button type="button" class="nr-btn nr-btn-acc" data-acct-google>Sign in with Google</button>' +
                    '<button type="button" class="nr-btn" data-acct-guest>Guest sync</button></div>';
                if (!googleClientId()) h += '<div class="nr-hint">Google sign-in needs an OAuth client id configured (see README &rarr; Google account setup). Guest sync works now.</div>';
            }
            h += '<div class="nr-privacy"><b>Data notice.</b> Game progress, achievements, settings and your display name are stored on this device' +
                (acctLinked() ? ' and in your linked cloud account' : '') + '. ' +
                'When Public profile is ON, your display name, race record and scores can appear on public leaderboards. When OFF, nothing is posted publicly. ' +
                'Multiplayer rooms are peer-to-peer; no account is needed to race. ' +
                'See <button type="button" class="nr-link" data-privacy>Privacy Policy</button> &amp; <button type="button" class="nr-link" data-terms>Terms</button>.</div>';
            return h;
        }

        /* ---- Main menu card ---- */
        function menuCard() {
            var h = '<div class="nr-card-head"><h3>Neko Run</h3><button type="button" class="nr-icon" data-close aria-label="Close">' + ICONS.close + '</button></div>';
            h += '<div class="nr-menu-hero"><span class="nr-menu-ver">v' + GAME_VERSION + (acctLinked() ? ' &middot; ' + esc(profile.name) : '') + '</span></div>';
            h += '<div class="nr-menu-grid">' +
                '<button type="button" class="nr-menu-item nr-btn-acc" data-menu-play>Play<small>' + (settings.mode === 'story' ? 'Continue the journey' : 'Endless run') + '</small></button>' +
                '<button type="button" class="nr-menu-item" data-menu-map>Journey<small>Level select &amp; worlds</small></button>' +
                '<button type="button" class="nr-menu-item" data-menu-mp>Multiplayer<small>Races, lobbies &amp; daily run</small></button>' +
                '<button type="button" class="nr-menu-item" data-menu-ach>Achievements<small>' + prog.ach.length + '/' + ACH.length + ' earned</small></button>' +
                '<button type="button" class="nr-menu-item" data-menu-custom>Customize<small>Character, skins &amp; gear</small></button>' +
                '<button type="button" class="nr-menu-item" data-menu-boards>Leaderboards<small>Global, daily &amp; wins</small></button>' +
                '<button type="button" class="nr-menu-item" data-menu-acct>Profile &amp; Account<small>' + (acctLinked() ? 'Signed in' : 'Local profile') + '</small></button>' +
                '<button type="button" class="nr-menu-item" data-menu-settings>Settings<small>Audio, controls &amp; more</small></button>' +
                '</div>';
            return h;
        }
        function openMenu() { pause(); showCard(menuCard(), 'menu'); }
        function menuPlay() {
            closePanel();
            if (settings.mode === 'story') playLevel(prog.done ? lvlIdx : Math.min(prog.lvl, LEVELS.length - 1));
            else pressJump();
        }

        /* ---- Multiplayer card ---- */

        function mpCard() {
            var h = '<div class="nr-card-head"><h3>Multiplayer</h3><button type="button" class="nr-icon" data-close aria-label="Close">' + ICONS.close + '</button></div>';
            if (mp.phase === 'lobby') return h + mpLobbyHtml();
            if (mp.phase === 'countdown') return h + '<div class="nr-story"><p>Room ' + esc(mp.code) + ' — race starting&hellip;</p></div>';
            if (mp.phase === 'results' || (mp.phase === 'racing' && mp.ended) || (mp.phase === 'racing' && !panel.hidden)) return h + mpResultsHtml();
            return h + mpEntryHtml();
        }
        function mpEntryHtml() {
            var st = profile.stats;
            var h = '<div class="nr-prof"><b>' + esc(profile.name) + '</b> · ' + st.races + ' races · ' + st.wins + ' wins · ' + st.podium + ' podiums · ' + st.daily + ' daily runs</div>';
            h += '<div class="nr-cust-l">Display name</div><input class="nr-name" type="text" maxlength="16" value="' + esc(profile.name) + '" placeholder="Your racer name">';
            h += '<div class="nr-cust-l">Race a friend</div><div class="nr-story-btns">' +
                '<button type="button" class="nr-btn nr-btn-acc" data-mp-create>Create private room</button>' +
                '<button type="button" class="nr-btn" data-mp-quick>Quick match</button></div>';
            h += '<div class="nr-join"><input class="nr-code" type="text" maxlength="8" placeholder="ROOM CODE" autocapitalize="characters"><button type="button" class="nr-btn" data-mp-join>Join</button></div>';
            h += '<div class="nr-mp-note">Rooms are peer-to-peer over WebRTC — no account, no servers, share the code or the link <b>?room=CODE</b>.</div>';
            h += '<div class="nr-cust-l">Daily challenge</div><div class="nr-story-btns"><button type="button" class="nr-btn" data-daily' +
                (dailySeed == null ? ' disabled>Today&rsquo;s seeded run&hellip;' : '>Daily run — same course for everyone today') + '</button></div>';
            h += '<div class="nr-cust-l">Leaderboards</div>' +
                '<div class="nr-seg nr-btabs">' +
                '<button type="button" data-mp-tab="g" aria-pressed="' + (mp.tab === 'g') + '">Top scores</button>' +
                '<button type="button" data-mp-tab="d" aria-pressed="' + (mp.tab === 'd') + '">Daily</button>' +
                '<button type="button" data-mp-tab="w" aria-pressed="' + (mp.tab === 'w') + '">Race wins</button></div>' +
                '<div class="nr-brows"><div class="nr-brow">Loading&hellip;</div></div>';
            return h;
        }
        function mpLobbyHtml() {
            var ps = Object.keys(mp.players).map(function (k) { return mp.players[k]; })
                .sort(function (a, b) { return (b.host - a.host) || (a.id < b.id ? -1 : 1); });
            var h = '<div class="nr-prof">Room <b class="nr-roomcode">' + esc(mp.code) + '</b>' +
                (mp.isHost ? ' · you are the host' : '') + ' · ' + livePlayers().length + '/' + MP_MAX + ' cats</div>';
            h += '<div class="nr-roster">' + ps.map(function (p) {
                if (p.gone) return '';
                return '<div class="nr-rr"><span>' + esc(p.name) + (p.host ? ' 👑' : '') + (p.me ? ' <i>(you)</i>' : '') + '</span>' +
                    '<b class="' + (p.ready ? 'nr-ok' : '') + '">' + (p.ready ? 'READY' : 'waiting') + '</b></div>';
            }).join('') + '</div>';
            if (mp.hostGone) h += '<div class="nr-mp-note">The host left — grab a new room to keep racing.</div>';
            h += '<div class="nr-story-btns">' +
                '<button type="button" class="nr-btn" data-mp-ready>' + (mpMe() && mpMe().ready ? 'Unready' : 'Ready up') + '</button>' +
                (mp.isHost ? '<button type="button" class="nr-btn nr-btn-acc" data-mp-start>Start race</button>' : '') +
                '<button type="button" class="nr-btn" data-mp-leave>Leave</button></div>';
            return h;
        }
        function mpResultsHtml() {
            var rows = standings();
            var done = mp.phase === 'results';
            var h = '<div class="nr-prof">' + (done ? 'Race ' : 'Racing — ') + esc(mp.code || '') +
                ' · first to ' + RACE_TARGET + (done ? '' : ' · waiting for the others&hellip;') + '</div>';
            h += '<div class="nr-roster">' + rows.map(function (p, i) {
                var medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : (i + 1) + '.';
                var st = p.ended ? (p.win ? 'FINISHED ' + p.s + ' pts' : 'out · ' + p.s + ' pts') : 'running · ' + (p.s | 0) + ' pts';
                return '<div class="nr-rr"><span>' + medal + ' ' + esc(p.name) + (p.me ? ' <i>(you)</i>' : '') + '</span><b>' + st + '</b></div>';
            }).join('') + '</div>';
            if (done) {
                h += '<div class="nr-story-btns">' +
                    (mp.isHost ? '<button type="button" class="nr-btn nr-btn-acc" data-mp-rematch>Back to lobby</button>' : '<span class="nr-mp-note">Host decides the rematch.</span>') +
                    '<button type="button" class="nr-btn" data-mp-leave>Leave</button></div>';
            } else {
                h += '<div class="nr-story-btns"><button type="button" class="nr-btn" data-mp-leave>Leave race</button></div>';
            }
            return h;
        }
        function refreshMp() { if (cardMode === 'mp' && !panel.hidden) renderMpCard(); }
        function renderMpCard() {
            if (cardMode !== 'mp' || panel.hidden) return;
            var keep = {};
            var nm = card.querySelector('.nr-name'), cd = card.querySelector('.nr-code');
            if (nm) keep.name = nm.value;
            if (cd) keep.code = cd.value;
            card.innerHTML = mpCard();
            if (keep.name != null) { var n2 = card.querySelector('.nr-name'); if (n2) n2.value = keep.name; }
            if (keep.code != null) { var c2 = card.querySelector('.nr-code'); if (c2) c2.value = keep.code; }
            if (mp.phase === 'off') loadBoardTab(mp.tab);
        }
        function openMp(prejoin) {
            if (state === 'running') pause();
            showCard(mpCard(), 'mp');
            if (mp.phase === 'off') {
                loadBoardTab(mp.tab);
                boardGet('d', function (d) {
                    var b = card.querySelector('[data-daily]');
                    if (!b) return;
                    if (d && d.seed != null) { dailySeed = d.seed >>> 0; b.textContent = 'Today\u2019s seeded run — post to the daily board'; b.disabled = false; }
                    else { b.textContent = 'Daily board unavailable'; }
                });
            }
            if (prejoin) mpJoin(prejoin, false);
        }
        function loadBoardTab(b) {
            mp.tab = b;
            var el = card.querySelector('.nr-brows');
            if (!el) return;
            el.innerHTML = '<div class="nr-brow">Loading&hellip;</div>';
            boardGet(b, function (d) {
                var el2 = card.querySelector('.nr-brows');
                if (!el2 || mp.tab !== b) return;
                if (!d || !d.rows) { el2.innerHTML = '<div class="nr-brow">Board unavailable — check your connection.</div>'; return; }
                if (!d.rows.length) { el2.innerHTML = '<div class="nr-brow">No scores yet — be the first.</div>'; return; }
                el2.innerHTML = d.rows.slice(0, 25).map(function (r, i) {
                    var medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : (i + 1) + '.';
                    var right = b === 'w' ? (r.w + 'W · ' + r.r + 'R') : (r.s + ' pts');
                    return '<div class="nr-brow"><span>' + medal + ' ' + esc(r.n) + (r.id === profile.id ? ' <i>(you)</i>' : '') + '</span><b>' + esc(String(right)) + '</b></div>';
                }).join('');
            });
        }

        function gameOver() {
            if (mp.phase === 'racing' && !mp.ended) { raceFinish(false); return; }
            state = 'over';
            overAt = performance.now();
            input.jump = false;
            newRecord = runSeed == null && score > hi;
            if (newRecord) { hi = score; store(hiKey(runDiff), String(hi)); }
            sfx.die();
            sting(STING.over, 'triangle');
            updateButtons();
            draw();
            if (dailySeed != null) postDaily();
        }

        /* ---------- Drawing ---------- */
        function text(str, x, y, size, color, align) {
            ctx.font = size + 'px ' + FONT;
            ctx.fillStyle = color;
            ctx.textAlign = align || 'left';
            ctx.textBaseline = 'top';
            ctx.fillText(str, x, y);
        }
        function blit(img, x, y) { ctx.drawImage(img, Math.round(x) - (img.pad || 0), Math.round(y) - (img.pad || 0)); }

        function draw() {
            if (!state) return;
            ctx.clearRect(0, 0, W, H);
            var env = chapterSky || settings.sky;
            var night = env === 'night', dusk = env === 'dusk';
            if (night || dusk) {
                var g = ctx.createLinearGradient(0, 0, 0, H);
                if (night) { g.addColorStop(0, '#0a0d24'); g.addColorStop(1, '#1d1030'); }
                else { g.addColorStop(0, '#2b1030'); g.addColorStop(0.7, '#57204a'); g.addColorStop(1, '#8a3a4e'); }
                ctx.fillStyle = g;
                ctx.fillRect(0, 0, W, H);
                blit(night ? IMG.moon : IMG.sun, W - 76, night ? 34 : 28);
            }
            if (settings.effects) {
                if (night) {
                    stars.forEach(function (s) {
                        if (s.x > W) return;
                        ctx.fillStyle = 'rgba(247,236,240,' + (0.35 + 0.35 * Math.sin(s.t)).toFixed(2) + ')';
                        ctx.fillRect(Math.round(s.x), Math.round(s.y), s.b ? 2 : 1, s.b ? 2 : 1);
                    });
                }
                clouds.forEach(function (c) { if (c.x < W) blit(IMG.cloud, c.x, c.y); });
                ctx.fillStyle = dusk ? 'rgba(255,154,92,0.75)' : 'rgba(255,122,149,0.75)';
                petals.forEach(function (p) {
                    if (p.x > W) return;
                    ctx.fillRect(Math.round(p.x), Math.round(p.y), Math.sin(p.ph) > 0 ? 4 : 2, 2);
                });
            }

            ctx.fillStyle = 'rgba(247,236,240,0.55)';
            ctx.fillRect(0, GROUND, W, 2);
            ctx.fillStyle = 'rgba(185,146,159,0.45)';
            specks.forEach(function (s) { if (s.x < W) ctx.fillRect(Math.round(s.x), Math.round(s.y), s.w, 2); });

            fishes.forEach(function (f) { blit(IMG.fish, f.x, f.y + Math.sin(f.t / 8) * 3); });
            bellItems.forEach(function (b) { blit(IMG.bell, b.x, b.y + Math.sin(b.t / 8) * 3); });
            obstacles.forEach(function (o) {
                blit(o.type === 'crow' ? (Math.floor(frame / 10) % 2 ? IMG.crow2 : IMG.crow1) : o.img, o.x, o.y);
            });

            trailPx.forEach(function (p) {
                ctx.fillStyle = (settings.trail === 'sparkle' ? 'rgba(255,209,102,' : 'rgba(185,146,159,') + (0.8 - p.t / 24).toFixed(2) + ')';
                ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
            });
            parts.forEach(function (p) {
                ctx.fillStyle = 'rgba(' + ['255,92,122', '255,209,102', '143,220,138'][p.c] + ',' + (1 - p.t / 90).toFixed(2) + ')';
                ctx.fillRect(Math.round(p.x), Math.round(p.y), 3, 2);
            });

            var spr = catSprite();
            var bob = (settings.anim === 'bounce' && state === 'running' && cat.grounded) ? Math.round(Math.abs(Math.sin(frame / 7)) * 3) : 0;
            blit(spr, CAT_X, GROUND - cat.y - (spr.height - 2 * (spr.pad || 0)) + 2 - bob);

            popups.forEach(function (p) {
                text(p.txt || '+25', Math.round(p.x), Math.round(p.y), 8, 'rgba(255,209,102,' + (1 - p.t / 40).toFixed(2) + ')');
            });

            var blink = frame < flashUntil && Math.floor(frame / 8) % 2 === 0;
            if (!blink) text(pad5(score), W - 10, 10, 10, '#f7ecf0', 'right');
            if (hi) text('HI ' + pad5(hi), W - 72, 10, 10, '#b9929f', 'right');
            if (runDiff !== 'normal') text(diff.label.toUpperCase(), W - 10, 24, 6, '#b9929f', 'right');
            if (ch && (state === 'running' || state === 'paused')) {
                var objTxt = ch.obj.run
                    ? Math.min(score, ch.obj.run) + '/' + ch.obj.run
                    : 'FISH ' + Math.min(chProg.fish, ch.obj.fish) + '/' + ch.obj.fish;
                if (ch.bells) objTxt += ' B' + Math.min(chProg.bells, ch.bells) + '/' + ch.bells;
                text('L' + (lvlIdx + 1) + ' ' + objTxt, 8, H - 12, 6, '#b9929f');
            }
            if (runSeed != null && state === 'running') {
                text('RACE TO ' + RACE_TARGET, 8, H - 12, 6, '#ffd166');
            }
            if (mp.phase === 'countdown') {
                var cd = Math.max(0, Math.ceil((mp.cdUntil - performance.now()) / 1000));
                text(cd > 0 ? String(cd) : 'GO!', W / 2, 50, 22, '#ff5c7a', 'center');
                text('ROOM ' + (mp.code || ''), W / 2, 78, 7, '#b9929f', 'center');
            }
            if (mp.phase === 'racing' || mp.phase === 'countdown') {
                var rows = livePlayers().sort(function (a, b) { return (b.s || 0) - (a.s || 0); }).slice(0, 6);
                for (var ri = 0; ri < rows.length; ri++) {
                    var rp = rows[ri];
                    var lbl = (rp.me ? 'YOU' : rp.name.slice(0, 6).toUpperCase()) + ' ' + (rp.ended ? (rp.win ? 'FIN' : 'OUT') : (rp.s | 0));
                    text(lbl, 8, 26 + ri * 9, 6, rp.me ? '#ffd166' : '#b9929f');
                }
            }

            var tap = root.classList.contains('nr-has-touch');
            if (state === 'ready') {
                text('NEKO RUN', W / 2, 36, 16, '#ff5c7a', 'center');
                text(tap ? 'TAP TO START' : 'PRESS SPACE TO START', W / 2, 64, 8, '#f7ecf0', 'center');
            } else if (state === 'paused') {
                text('PAUSED', W / 2, 40, 16, '#ff5c7a', 'center');
                text(tap ? 'TAP TO CONTINUE' : 'SPACE / P TO CONTINUE', W / 2, 68, 8, '#f7ecf0', 'center');
            } else if (state === 'over') {
                text('MEOW OVER', W / 2, 30, 16, '#ff5c7a', 'center');
                text(newRecord ? 'NEW HIGH SCORE!' : (tap ? 'TAP' : 'SPACE') + ' TO TRY AGAIN', W / 2, 56, 8, '#f7ecf0', 'center');
                blit(IMG.retry, W / 2 - 11, 74);
            }
        }

        /* ---------- Layout & full screen ---------- */
        var pseudoFs = false;
        function nativeFsEl() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
        function realFs() { return pseudoFs || nativeFsEl() === root; }
        function isFs() { return appMode || realFs(); }
        function canNativeFs() { return !!(root.requestFullscreen || root.webkitRequestFullscreen); }

        function enterFs() {
            if (!allowFs || realFs()) return;
            var wasRunning = state === 'running';
            var p = null;
            try {
                if (root.requestFullscreen) p = root.requestFullscreen({ navigationUI: 'hide' });
                else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
            } catch (e) { p = null; }
            if (!canNativeFs()) { if (appMode) return; setPseudo(true); }
            if (p && p.then) {
                p.then(function () {
                    if (screen.orientation && screen.orientation.lock && root.classList.contains('nr-has-touch')) {
                        screen.orientation.lock('landscape').catch(function () { });
                    }
                }, function () { if (!appMode) setPseudo(true); });
            }
            if (wasRunning) lastT = 0;
            canvas.focus({ preventScroll: true });
        }
        function exitFs() {
            if (pseudoFs) { setPseudo(false); pause(); return; }
            if (nativeFsEl() === root) {
                if (document.exitFullscreen) document.exitFullscreen().catch(function () { });
                else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
            }
        }
        function setPseudo(on) {
            pseudoFs = on;
            document.documentElement.classList.toggle('nr-lock', on);
            layout();
        }
        function toggleFs() { if (realFs()) exitFs(); else enterFs(); }

        var dpr = 1;
        function layout() {
            var full = isFs();
            root.classList.toggle('nr-full', full);
            var cssW, cssH;
            if (full) {
                var sw = stage.clientWidth || window.innerWidth, sh = stage.clientHeight || window.innerHeight;
                W = clamp(Math.round(H * sw / Math.max(1, sh)), 320, 900);
                var s = Math.min(sw / W, sh / H);
                cssW = Math.floor(W * s); cssH = Math.floor(H * s);
                canvas.style.width = cssW + 'px';
            } else {
                cssW = stage.clientWidth || 480;
                W = cssW < 520 ? 320 : 480;
                cssH = Math.round(cssW * H / W);
                canvas.style.width = '100%';
            }
            canvas.style.height = cssH + 'px';
            dpr = Math.min(3, window.devicePixelRatio || 1);
            canvas.width = Math.max(1, Math.round(cssW * dpr));
            canvas.height = Math.max(1, Math.round(cssH * dpr));
            ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
            ctx.imageSmoothingEnabled = false;
            btn.fullscreen.innerHTML = realFs() ? ICONS.shrink : ICONS.expand;
            btn.fullscreen.setAttribute('aria-label', realFs() ? 'Exit full screen' : 'Full screen');
            if (appMode && !opts.desktop) btn.fullscreen.hidden = true;
            draw();
        }
        function onFsChange() {
            if (state === 'running' && !realFs()) pause();
            layout();
        }
        document.addEventListener('fullscreenchange', onFsChange);
        document.addEventListener('webkitfullscreenchange', onFsChange);
        window.addEventListener('resize', layout);
        if (window.ResizeObserver) new ResizeObserver(function () { layout(); }).observe(appMode ? root : host);

        function maybeAutoFs() {
            if (!allowFs || appMode || autoFsDone || !settings.autoFullscreen || isFs()) return;
            if (state === 'running' && runFrames >= autoFsFrames) { autoFsDone = true; enterFs(); }
        }

        /* ---------- Touch detection ---------- */
        var touchSeen = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
        function applyTouch() {
            var on = settings.touch === 'on' || (settings.touch === 'auto' && touchSeen);
            root.classList.toggle('nr-has-touch', on);
        }
        window.addEventListener('touchstart', function () { if (!touchSeen) { touchSeen = true; applyTouch(); layout(); } }, { passive: true });

        /* ---------- Settings panel ---------- */
        function seg(name, options, current) {
            return '<div class="nr-seg" data-setting="' + name + '">' + options.map(function (o) {
                return '<button type="button" data-value="' + o[0] + '" aria-pressed="' + (String(current) === o[0]) + '">' + o[1] + '</button>';
            }).join('') + '</div>';
        }
        function sw(name, on) {
            return '<label class="nr-switch"><input type="checkbox" data-setting="' + name + '"' + (on ? ' checked' : '') + '><span></span></label>';
        }
        function renderPanel() {
            card.innerHTML =
                '<div class="nr-card-head"><h3>Neko Run settings</h3><button type="button" class="nr-icon" data-close aria-label="Close settings">' + ICONS.close + '</button></div>' +
                '<div class="nr-row"><span>Game mode<small>Story: chapters &amp; an ending &middot; Endless: never stops</small></span>' + seg('mode', [['story', 'Story'], ['endless', 'Endless']], settings.mode) + '</div>' +
                (settings.mode === 'story' ? '<div class="nr-row"><span>Journey<small>' + (prog.done ? 'Story complete — all levels open' : 'Level ' + (prog.lvl + 1) + ' of ' + LEVELS.length) + ' · ' + bellsTotal() + '/' + bellsMax() + ' bells · ' + prog.ach.length + '/' + ACH.length + ' achievements</small></span><button type="button" class="nr-btn" data-map>Journey map</button></div>' : '') +
                '<div class="nr-row"><span>Sound</span>' + sw('sound', settings.sound) + '</div>' +
                '<div class="nr-row"><span>Volume</span><input class="nr-range" type="range" min="0" max="100" step="5" value="' + settings.volume + '" data-setting="volume" aria-label="Volume"></div>' +
                '<div class="nr-row"><span>Music<small>Original chiptunes per world &amp; mode</small></span>' + sw('music', settings.music) + '</div>' +
                '<div class="nr-row"><span>Music volume</span><input class="nr-range" type="range" min="0" max="100" step="5" value="' + settings.musicVol + '" data-setting="musicVol" aria-label="Music volume"></div>' +
                '<div class="nr-row"><span>Difficulty<small>Starts with your next run</small></span>' + seg('difficulty', [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], settings.difficulty) + '</div>' +
                '<div class="nr-row"><span>Cat<small>Character, skins &amp; accessories</small></span><button type="button" class="nr-btn" data-customize>Customize</button></div>' +
                '<div class="nr-row"><span>Multiplayer<small>Race friends, leaderboards &amp; daily runs' + (profile.stats.races ? ' &middot; ' + profile.stats.wins + 'W/' + profile.stats.races + 'R' : '') + '</small></span><button type="button" class="nr-btn" data-mp>Play</button></div>' +
                '<div class="nr-row"><span>Sky</span>' + seg('sky', [['sakura', 'Sakura'], ['night', 'Night']], settings.sky) + '</div>' +
                '<div class="nr-row"><span>Clouds, petals &amp; stars</span>' + sw('effects', settings.effects) + '</div>' +
                (allowFs && !appMode ? '<div class="nr-row"><span>Auto full screen<small>After ~12 seconds of play</small></span>' + sw('autoFullscreen', settings.autoFullscreen) + '</div>' : '') +
                '<div class="nr-row"><span>Touch buttons</span>' + seg('touch', [['auto', 'Auto'], ['on', 'On'], ['off', 'Off']], settings.touch) + '</div>' +
                '<div class="nr-row"><span>Best<small>Easy ' + getHi('easy') + ' &middot; Normal ' + getHi('normal') + ' &middot; Hard ' + getHi('hard') + '</small></span><button type="button" class="nr-btn" data-reset>Reset</button></div>' +
                '<div class="nr-row"><span>Version<small>' + (updateInfo ? 'v' + GAME_VERSION + ' — v' + updateInfo + ' available' : 'v' + GAME_VERSION + ' &middot; Nekomo-App/Neko-Run') + '</small></span><button type="button" class="nr-btn" ' + (updateInfo ? 'data-update' : 'data-check-update') + '>' + (updateInfo ? 'Get update' : 'Check') + '</button></div>' +
                '<div class="nr-keys"><kbd>Space</kbd>/<kbd>&uarr;</kbd> jump (hold = higher) &middot; <kbd>&darr;</kbd> duck &middot; <kbd>P</kbd> pause &middot; <kbd>F</kbd> full screen &middot; <kbd>M</kbd> mute &middot; <kbd>Esc</kbd> close</div>';
        }
        function openPanel() {
            pause();
            cardMode = 'settings';
            renderPanel();
            panel.hidden = false;
            var first = card.querySelector('input,button:not([data-close])');
            if (first) first.focus({ preventScroll: true });
        }
        function closePanel() {
            if (panel.hidden) return;
            if (cardMode === 'story') return; // story cards only close via their buttons
            panel.hidden = true;
            if ((cardMode === 'map' || cardMode === 'custom') && state === 'story') state = 'ready';
            cardMode = 'settings';
            stopPreview();
            canvas.focus({ preventScroll: true });
            draw();
        }
        function applySetting(name, value) {
            if (name === 'public') {
                profile.public = !!value; saveProfile(); syncPush();
                toast(profile.public ? 'Public profile — scores can post to leaderboards' : 'Private profile — nothing is posted publicly');
                return;
            }
            if (name === 'mode' && value === settings.mode) return;
            if (name === 'skin' && skinLocked(value)) { toast('Locked — ' + (achDef(SKINS[value].req) || {}).d); return; }
            settings[name] = value;
            saveSettings();
            if (name === 'skin' || name === 'char' || name === 'acc') buildSprites();
            if (name === 'difficulty' && state !== 'running' && state !== 'paused') reset();
            if (name === 'mode') {
                mpLeave();
                if (value === 'story') {
                    lvlIdx = prog.done ? lvlIdx : Math.min(prog.lvl, LEVELS.length - 1);
                    reset();
                    state = 'story';
                    showCard(prog.done ? endingCard() : levelCard(prog.lvl ? 'The journey continues' : 'Story mode'));
                } else {
                    reset();
                    if (!panel.hidden && cardMode === 'settings') renderPanel();
                }
            }
            if (name === 'touch') { applyTouch(); layout(); }
            if (name === 'music' || name === 'musicVol') { musApplyVol(); musPick(); }
            updateButtons();
            draw();
        }
        card.addEventListener('click', function (e) {
            var t = e.target.closest('button');
            if (!t) return;
            audKick();
            if (t.hasAttribute('data-close')) { closePanel(); return; }
            sfx.ui();
            if (t.hasAttribute('data-run')) {
                dismissCard();
                state = 'ready';
                updateButtons(); draw();
                return;
            }
            if (t.hasAttribute('data-menu')) { showCard(menuCard(), 'menu'); return; }
            if (t.hasAttribute('data-menu-play')) { menuPlay(); return; }
            if (t.hasAttribute('data-menu-map')) { showCard(mapCard(), 'map'); return; }
            if (t.hasAttribute('data-menu-mp')) { showCard(mpCard(), 'mp'); return; }
            if (t.hasAttribute('data-menu-ach')) { showCard(mapCard('Achievements'), 'map'); return; }
            if (t.hasAttribute('data-menu-custom')) { openCustomize(); return; }
            if (t.hasAttribute('data-menu-boards')) { showCard(mpCard(), 'mp'); return; }
            if (t.hasAttribute('data-menu-acct')) { showCard(acctCard(), 'acct'); return; }
            if (t.hasAttribute('data-menu-settings')) { cardMode = 'settings'; renderPanel(); return; }
            if (t.hasAttribute('data-presume')) { closePanel(); resume(); return; }
            if (t.hasAttribute('data-prestart')) { closePanel(); reset(); state = 'running'; lastT = 0; updateButtons(); draw(); return; }
            if (t.hasAttribute('data-acct-google')) { googleSignIn(); return; }
            if (t.hasAttribute('data-acct-guest')) { guestSignIn(); return; }
            if (t.hasAttribute('data-acct-out')) { profile.acct = null; saveProfile(); refreshAcct(); toast('Signed out — progress stays on this device'); return; }
            if (t.hasAttribute('data-acct-del')) {
                if (window.confirm('Unlink your account and delete all cloud data? Local progress stays on this device.')) syncDelete(function () { refreshAcct(); });
                return;
            }
            if (t.hasAttribute('data-sync-pull')) { t.disabled = true; t.textContent = '…'; syncPull(function () { refreshAcct(); }); return; }
            if (t.hasAttribute('data-privacy')) { openExt('https://nekomoapp.netlify.app/privacy.html'); return; }
            if (t.hasAttribute('data-terms')) { openExt('https://nekomoapp.netlify.app/terms.html'); return; }
            if (t.hasAttribute('data-end')) { endChoice(t.getAttribute('data-end')); return; }
            if (t.hasAttribute('data-update')) { openUpdate(); return; }
            if (t.hasAttribute('data-check-update')) {
                t.textContent = '…';
                t.disabled = true;
                checkUpdates(true);
                return;
            }
            if (t.hasAttribute('data-map')) { showCard(mapCard(), 'map'); return; }
            if (t.hasAttribute('data-lvl')) { playLevel(parseInt(t.getAttribute('data-lvl'), 10)); return; }
            if (t.hasAttribute('data-customize')) { openCustomize(); return; }
            if (t.hasAttribute('data-pick')) { pickCosmetic(t.getAttribute('data-pick'), t.getAttribute('data-val')); return; }
            if (t.hasAttribute('data-buy')) { buyAcc(t.getAttribute('data-buy')); return; }
            if (t.hasAttribute('data-mp')) { openMp(); return; }
            if (t.hasAttribute('data-mp-create')) { t.disabled = true; t.textContent = '…'; mpCreate(function (ok) { if (!ok) renderMpCard(); }); return; }
            if (t.hasAttribute('data-mp-quick')) { t.disabled = true; t.textContent = '…'; mpJoin('PUBLIC', false, function (ok) { if (!ok) renderMpCard(); }); return; }
            if (t.hasAttribute('data-mp-join')) {
                var inp = card.querySelector('.nr-code');
                var c = inp ? inp.value : '';
                t.disabled = true; t.textContent = '…';
                mpJoin(c, false, function (ok) { if (!ok) renderMpCard(); });
                return;
            }
            if (t.hasAttribute('data-mp-ready')) { mpToggleReady(); return; }
            if (t.hasAttribute('data-mp-start')) { mpStartRace(); return; }
            if (t.hasAttribute('data-mp-leave')) { mpLeave(); renderMpCard(); return; }
            if (t.hasAttribute('data-mp-rematch')) { mpSend({ t: 'lb', id: profile.id }); backToLobby(); return; }
            if (t.hasAttribute('data-mp-tab')) { loadBoardTab(t.getAttribute('data-mp-tab')); return; }
            if (t.hasAttribute('data-daily')) { if (dailySeed != null) startDaily(dailySeed); return; }
            if (t.hasAttribute('data-reset')) {
                if (window.confirm('Reset all Neko Run high scores?')) {
                    Object.keys(DIFFICULTY).forEach(function (d) { try { localStorage.removeItem(hiKey(d)); } catch (err) { /* ignore */ } });
                    hi = 0;
                    renderPanel();
                    draw();
                }
                return;
            }
            var group = t.closest('[data-setting]');
            if (group && t.hasAttribute('data-value')) {
                applySetting(group.getAttribute('data-setting'), t.getAttribute('data-value'));
                Array.prototype.forEach.call(group.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(b === t)); });
            }
        });
        card.addEventListener('change', function (e) {
            var t = e.target;
            var name = t.getAttribute('data-setting');
            if (!name) return;
            if (t.type === 'checkbox') applySetting(name, t.checked);
        });
        card.addEventListener('input', function (e) {
            var t = e.target;
            if (t.type === 'range') { applySetting(t.getAttribute('data-setting'), parseInt(t.value, 10)); }
            if (t.classList && t.classList.contains('nr-name')) {
                profile.name = String(t.value || 'Cat').slice(0, 16);
                saveProfile();
                var me = mpMe();
                if (me) { me.name = profile.name; mpSend(myHi(false)); }
            }
        });
        card.addEventListener('pointerup', function (e) {
            if (e.target.type === 'range') beep(660, 0.08);
        });
        panel.addEventListener('click', function (e) { if (e.target === panel) closePanel(); });

        function updateButtons() {
            var mutedNow = !settings.sound || settings.volume <= 0;
            btn.mute.innerHTML = mutedNow ? ICONS.muted : ICONS.sound;
            btn.mute.setAttribute('aria-pressed', String(mutedNow));
            btn.mute.setAttribute('aria-label', mutedNow ? 'Unmute' : 'Mute');
            var paused = state === 'paused';
            btn.pause.innerHTML = paused ? ICONS.play : ICONS.pause;
            btn.pause.setAttribute('aria-label', paused ? 'Resume' : 'Pause');
            btn.pause.hidden = !(state === 'running' || paused);
            btn.settings.classList.toggle('nr-update', !!updateInfo);
            musPick();
        }
        function toggleMute() {
            if (!settings.sound || settings.volume <= 0) { settings.sound = true; if (settings.volume <= 0) settings.volume = 60; }
            else settings.sound = false;
            saveSettings();
            updateButtons();
            if (!panel.hidden) renderPanel();
        }

        btn.settings.addEventListener('click', function () { if (panel.hidden) openPanel(); else closePanel(); });
        btn.pause.addEventListener('click', function () {
            if (state === 'paused') { if (!panel.hidden && cardMode === 'pause') { closePanel(); resume(); } else showCard(pauseCard(), 'pause'); }
            else if (state === 'running') { pause(); showCard(pauseCard(), 'pause'); }
            canvas.focus({ preventScroll: true });
        });
        btn.menu.addEventListener('click', function () { sfx.ui(); openMenu(); canvas.focus({ preventScroll: true }); });
        btn.mute.addEventListener('click', function () { toggleMute(); canvas.focus({ preventScroll: true }); });
        btn.fullscreen.addEventListener('click', function () { toggleFs(); });
        if (btn.exit) btn.exit.addEventListener('click', function () { onExit(); });

        /* ---------- Input ---------- */
        function blocked(e) {
            var t = e.target;
            if (!panel.hidden) return true;
            if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return true;
            if (t && /^(BUTTON|A)$/.test(t.tagName) && (e.code === 'Space' || e.code === 'Enter')) return true;
            return !!document.querySelector('.nk-gate-overlay, .nk-search-overlay.nk-open, .nk-wallpaper-overlay.nk-open');
        }
        function inView() {
            if (isFs()) return true;
            var r = canvas.getBoundingClientRect();
            return r.bottom > 0 && r.top < window.innerHeight;
        }
        function audKick() {
            if (musEnsure() && mus.ctx.state === 'suspended') { try { mus.ctx.resume(); } catch (e) {} mus.nextT = mus.ctx.currentTime + 0.05; }
            try { if (audio && audio.state === 'suspended') audio.resume(); } catch (e) {}
        }
        function pressJump() {
            if (!panel.hidden) return;
            if (mp.phase === 'countdown') return;
            audKick();
            input.jump = true;
            if (state === 'running') jump(); else start();
            maybeAutoFs();
            updateButtons();
        }

        // Android WebView/IME-delivered key events carry only e.key (e.code is ''),
        // so every control is matched on both e.code and e.key.
        function isJumpKey(e) { return e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW' || e.key === ' ' || e.key === 'Spacebar' || e.key === 'ArrowUp' || e.key === 'Up' || e.key === 'w' || e.key === 'W' || e.key === 'Enter'; }
        function isDuckKey(e) { return e.code === 'ArrowDown' || e.code === 'KeyS' || e.key === 'ArrowDown' || e.key === 'Down' || e.key === 's' || e.key === 'S'; }

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') {
                if (!panel.hidden) { closePanel(); e.preventDefault(); return; }
                if (pseudoFs) { setPseudo(false); pause(); return; }
            }
            if (e.ctrlKey || e.metaKey || e.altKey || blocked(e) || !inView()) return;
            var focused = document.activeElement === canvas || root.contains(document.activeElement);
            var arrow = e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'Up' || e.key === 'Down';
            if (arrow && state !== 'running' && !focused && !isFs()) return;
            if (isJumpKey(e)) {
                e.preventDefault();
                if (!e.repeat) pressJump();
            } else if (isDuckKey(e)) {
                e.preventDefault();
                input.duck = true;
                maybeAutoFs();
            } else if (e.code === 'KeyP' || e.key === 'p' || e.key === 'P') {
                if (state === 'running') pause(); else if (state === 'paused') resume();
            } else if ((e.code === 'KeyF' || e.key === 'f' || e.key === 'F') && allowFs && (!appMode || opts.desktop)) {
                toggleFs();
            } else if (e.code === 'KeyM' || e.key === 'm' || e.key === 'M') {
                toggleMute();
            }
        });
        document.addEventListener('keyup', function (e) {
            if (isJumpKey(e)) input.jump = false;
            if (isDuckKey(e)) input.duck = false;
        });

        canvas.addEventListener('pointerdown', function (e) {
            if (e.pointerType === 'touch' && !touchSeen) { touchSeen = true; applyTouch(); layout(); }
            e.preventDefault();
            canvas.focus({ preventScroll: true });
            pressJump();
        });
        window.addEventListener('pointerup', function () { input.jump = false; });
        window.addEventListener('pointercancel', function () { input.jump = false; input.duck = false; });
        window.addEventListener('blur', function () { input.jump = input.duck = false; pause(); });
        document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); });

        Array.prototype.forEach.call(root.querySelectorAll('[data-touch]'), function (el) {
            var kind = el.getAttribute('data-touch');
            function down(e) {
                e.preventDefault();
                el.classList.add('nr-down');
                if (kind === 'jump') pressJump();
                else { input.duck = true; maybeAutoFs(); }
            }
            function up() {
                el.classList.remove('nr-down');
                if (kind === 'jump') input.jump = false; else input.duck = false;
            }
            el.addEventListener('pointerdown', down);
            ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { el.addEventListener(ev, up); });
            el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
        });

        /* ---------- GitHub update checker ---------- */
        /* Semver-ish compare: is tag a newer than b? */
        function newer(a, b) {
            var pa = String(a).split('.'), pb = String(b).split('.');
            for (var i = 0; i < 3; i++) { var x = pa[i] | 0, y = pb[i] | 0; if (x !== y) return x > y; }
            return false;
        }
        /* Polls the releases API (max once per 6h unless forced) and flags the
           settings gear + a "Get update" button when a newer tag exists. */
        function checkUpdates(force) {
            try {
                var t = parseInt(load(prefix + 'upd_t') || '0', 10);
                var cached = load(prefix + 'upd_v');
                if (!force && Date.now() - t < 6 * 3600 * 1000) {
                    if (cached && newer(cached, GAME_VERSION)) { updateInfo = cached; updateButtons(); }
                    return;
                }
                if (typeof fetch !== 'function') return;
                fetch('https://api.github.com/repos/' + REPO + '/releases/latest', { headers: { Accept: 'application/vnd.github+json' } })
                    .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
                    .then(function (d) {
                        store(prefix + 'upd_t', String(Date.now()));
                        var v = String(d.tag_name || d.name || '').replace(/^v/i, '');
                        if (v) store(prefix + 'upd_v', v);
                        if (v && newer(v, GAME_VERSION)) { updateInfo = v; updateButtons(); }
                        if (!panel.hidden && cardMode === 'settings') renderPanel();
                    }).catch(function () { /* offline or rate-limited — try later */ });
            } catch (e) { /* no storage/fetch — skip */ }
        }
        function openExt(url) {
            var isAndroid = document.documentElement.getAttribute('data-platform') === 'android';
            if (!isAndroid) { try { window.open(url, '_blank', 'noopener'); } catch (e) { /* ignore */ } }
            else location.href = url;
        }
        function openUpdate() {
            var url = 'https://github.com/' + REPO + '/releases/latest';
            var isAndroid = document.documentElement.getAttribute('data-platform') === 'android';
            if (!isAndroid) {
                try { window.open(url, '_blank', 'noopener'); } catch (e) { /* ignore */ }
            } else {
                /* Android WebView ignores window.open — navigating lets the
                   shell intercept and hand the link to the real browser. */
                location.href = url;
            }
        }

        /* ---------- Loop ---------- */
        var lastT = 0, acc = 0, padPrev = {};
        /* Gamepad — A/up jump or confirm the focused card button, B back,
           Start pause, dpad left/right moves card focus. */
        function padTick() {
            if (!navigator.getGamepads) return;
            var gp = navigator.getGamepads()[0];
            if (!gp) return;
            var pressed = function (i) {
                var on = !!(gp.buttons[i] && gp.buttons[i].pressed);
                var was = padPrev[i]; padPrev[i] = on;
                return on && !was;
            };
            var cardBtns = function () {
                if (panel.hidden) return [];
                var bs = card.querySelectorAll('button:not([disabled]):not([data-close])');
                return Array.prototype.slice.call(bs);
            };
            if (pressed(9)) { // start — pause/resume
                if (state === 'running') { pause(); showCard(pauseCard(), 'pause'); }
                else if (state === 'paused' && !panel.hidden && cardMode === 'pause') { closePanel(); resume(); }
            }
            if (pressed(1)) { // B — back
                if (!panel.hidden && cardMode !== 'story') { closePanel(); if (state === 'paused' && cardMode === 'pause') resume(); }
                else if (state === 'running') pause();
            }
            if (pressed(14) || pressed(15)) { // dpad L/R — move focus in card
                var bs = cardBtns();
                if (bs.length) {
                    var cur = bs.indexOf(document.activeElement);
                    var nx = cur < 0 ? 0 : (cur + (pressed(15) ? 1 : bs.length - 1)) % bs.length;
                    bs[nx].focus({ preventScroll: true });
                }
            }
            if (pressed(0) || pressed(12)) { // A / dpad up — confirm or jump
                if (!panel.hidden && document.activeElement && card.contains(document.activeElement) && document.activeElement.tagName === 'BUTTON') {
                    document.activeElement.click();
                } else pressJump();
            }
            input.duck = !!(gp.buttons[13] && gp.buttons[13].pressed) || input.duck && padPrev.kduck;
            padPrev.kduck = input.duck;
        }
        function loop(t) {
            if (!lastT) lastT = t;
            acc += Math.min(100, t - lastT);
            lastT = t;
            padTick();
            while (acc >= STEP) {
                update();
                acc -= STEP;
                if (state === 'over') { acc = 0; break; }
            }
            if (state !== 'over' && state !== 'paused') draw();
            requestAnimationFrame(loop);
        }

        reset();
        applyTouch();
        updateButtons();
        layout();
        if (settings.mode === 'story') {
            lvlIdx = Math.min(prog.lvl, LEVELS.length - 1);
            if (prog.done) {
                state = 'story';
                showCard(endingCard());
            } else if (ch) {
                state = 'story';
                showCard(levelCard(prog.lvl ? 'The journey continues' : 'Story mode'));
            }
        }
        checkUpdates();
        if (appMode && panel.hidden && state === 'ready' && !ch) openMenu();
        try {
            var roomQ = /[?&]room=([A-Za-z0-9]{4,8})/.exec(location.search || '');
            if (roomQ) setTimeout(function () { openMp(roomQ[1].toUpperCase()); }, 400);
        } catch (e) { /* no location */ }
        if (document.fonts && document.fonts.load) document.fonts.load('12px "Press Start 2P"').then(draw, draw);
        requestAnimationFrame(loop);

        var api = {
            /* Returns true if it handled the back action (closing settings / leaving full screen / pausing). */
            back: function () {
                if (!panel.hidden) { closePanel(); return true; }
                if (!appMode && isFs()) { exitFs(); return true; }
                if (state === 'running') { pause(); return true; }
                return false;
            },
            pause: pause,
            settings: settings,
            checkUpdates: checkUpdates,
            state: function () {
                return {
                    state: state, score: score, fullscreen: realFs(), runSeconds: runFrames / 60,
                    level: ch ? lvlIdx + 1 : null, storyDone: !!prog.done, update: updateInfo
                };
            }
        };
        host.__nekoRun = api;
        return api;
    }

    window.NekoRun = { mount: mount };

    function autoMount() {
        Array.prototype.forEach.call(document.querySelectorAll('[data-neko-run]'), function (el) {
            mount(el, {
                prefix: el.getAttribute('data-prefix') || undefined,
                mode: el.getAttribute('data-mode') || 'embed',
                fullscreen: el.getAttribute('data-fullscreen') !== 'off',
                desktop: el.getAttribute('data-desktop') === 'true'
            });
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoMount);
    else autoMount();
})();
