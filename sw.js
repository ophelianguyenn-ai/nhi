// Offline support: network-first for GitHub Pages and static assets.
// Fall back to cache only when offline. Different cache key forces eviction of earlier stale CSS/JS.
const CACHE = 'nhi-corner-v163-editor-dictionary-feedback';
const CORE = [
  'nhi-cover-icon-32.png','nhi-cover-icon-180.png','nhi-cover-icon-192.png','nhi-cover-icon-512.png',
  'nhi-flower-v135-32.png','nhi-flower-v135-180.png','nhi-flower-v135-192.png','nhi-flower-v135-512.png','manifest.webmanifest?v=135',
  'nhi-action-layout-v122.js','nhi-corner-v2.js?v=160','study-update-v6.js?v=163','nhi-english-v5.js?v=162',
  'nhi-fixes-20261123.css','study-update-v6.js','study-update-v6.css','nhi-november-v15.js','nhi-november-v15.css',
  'nhi-late-2026.js','nhi-late-2026.css','nhi-romance-v1.js','nhi-romance-v1.css','nhi-luong-v1.svg','nhi-couple-gif-v1.js','nhi-couple-gif-v1.css',
  'nhi-romance-v2.js','nhi-romance-v2.css','nhi-controls-v3.css','nhi-bubble-effects-v3.css','nhi-luong-reference-v2.svg','nhi-luong-kiss-v2.svg','nhi-luong-demo-approved-v3.svg',
  'nhi-cover-girl-rig-v3.svg','nhi-cover-airplane-v3.js','nhi-cover-story-v3.js','nhi-cover-story-v3.css',
  'nhi-cover-gif-player-v4.js','nhi-cover-gif-player-v4.css','luong-nhi-goc.gif',
  'nhi-romantic-cover-v5-1.js','nhi-romantic-cover-v5-1.css','nhi-luong-hands-at-sides-v5.svg',
  'nhi-demo-pixel-cover-v5-2.js','nhi-demo-pixel-cover-v5-2.css',
  'nhi-solo-cover-v7.css','nhi-card-polish-v8.css','nhi-card-polish-v9.css','nhi-card-polish-v10.css','nhi-cover-palette-v12.css','nhi-card-controls-v8.js','nhi-card-controls-v8.js?v=163',
  'assets/romantic-demo/nhi-demo-original-pixels.png',
  'assets/romantic-demo/luong-demo-original-pixels.png',
  'assets/romantic-demo/luong-demo-head-v52.png',
  'assets/romantic-demo/luong-demo-torso-v52.png',
  'assets/romantic-demo/luong-demo-leg-left-v52.png',
  'assets/romantic-demo/luong-demo-leg-right-v52.png',
  'assets/cover-gif/manifest.json',
  'assets/cover-gif/frame-00.webp','assets/cover-gif/frame-01.webp','assets/cover-gif/frame-02.webp','assets/cover-gif/frame-03.webp','assets/cover-gif/frame-04.webp','assets/cover-gif/frame-05.webp','assets/cover-gif/frame-06.webp','assets/cover-gif/frame-07.webp','assets/cover-gif/frame-08.webp',
  'nhi-luong-articulated-v4.svg','nhi-romance-art-v4.css','nhi-polish-20261115.css','nhi-stage-move-v1.js','nhi-refine-20261115.css','nhi-celebration-cat-v1.svg','nhi-final-tight-v1.css','nhi-kitten-lifelike-v2.svg','nhi-kitten-meow-v1.js','nhi-card-no-overlap-v1.js','nhi-kitten-photo-v3.svg',
  './','index.html','lich-hoc-khoi-phuc.html','manifest.webmanifest','qrcode.js','lessons.json',
  'icon-192.png','icon-512.png','refresh-v9.css','study-enhancements-v13.css',
  'hanja-v9.js','hanja-extra-v12.js','nhi-avatar.png','nhi-mascot.webp',
  'nhi-puzzled.webp','garden-v10.js','card-images-v11.js','technical-images.json',
  'nhi-google-images-v1.js','nhi-hard-minimal-v1.js','nhi-updates-v1.css','nhi-ai-resize-v2.js','nhi-ai-resize-v2.css',
  'nhi-study-motion-v3.css','nhi-fireworks-v3.js','nhi-interface-v5.css','nhi-interface-v5.js','nhi-seasons-v1.css','nhi-seasons-v1.js','nhi-living-garden-v1.css','nhi-living-garden-v1.js','nhi-phrases-v5.js','nhi-daily-pairs.js','nhi-lesson-20261121-segments-v1.js','nhi-chat-voice-v1.js','nhi-chat-image-notes-v1.css','nhi-corner-v2.js','nhi-corner-v2.css','nhi-chat-note-card-v2.css','nhi-cat-phu-ba-20261117-v2.svg','nhi-original-gif-review-v1.css','nhi-cat-original-8frames-20261117.gif','nhi-verified-pairs-20261117.js','nhi-longpress-dictionary-v1.js','nhi-money-cat-20261117.svg','nhi-seven-fixes-20261117.css','nhi-english-data-v6.js','nhi-english-v5.js','nhi-ui-refine-v2.js','nhi-ui-refine-v2.css','nhi-last-hard-question-v1.webp','nhi-interface-v4.css','nhi-interface-v4.js',
  'recorded-voices-v11.js','recorded-voices-v11.js?v=159','audio-manifest.json','backup-portable-v1.js',
  'nhi-lesson-finish-v1.css','nhi-card-image-compact-v1.css','audio/ui/kitten-meow.mp3','audio/ui/lesson-finish.mp3',
  'garden-day.webp','garden-night.webp',
  'garden-summer-day.webp','garden-summer-night.webp',
  'garden-autumn-day.webp','garden-autumn-night.webp',
  'garden-winter-day.webp','garden-winter-night.webp'
];
self.addEventListener('install', function(e) {
  e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(['./','index.html','lessons.json']).then(function(){return Promise.allSettled(CORE.filter(function(path){return !['./','index.html','lessons.json'].includes(path);}).map(function(path){return c.add(path);}));});}).then(function(){return self.skipWaiting();}));
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){return k!==CACHE;}).map(function(k){return caches.delete(k);}));
  }).then(function(){return self.clients.claim();}));
});
self.addEventListener('fetch', function(e){
  var req=e.request;
  if(req.method!=='GET')return;
  var url=new URL(req.url);
  var fonts=/(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if(url.origin!==self.location.origin && !fonts)return;
  if(fonts){
    e.respondWith(caches.match(req).then(function(hit){return hit||fetch(req).then(function(res){
      if(res && (res.ok||res.type==='opaque')) caches.open(CACHE).then(function(c){c.put(req,res.clone());});
      return res;
    });}));
    return;
  }
  // Do not serve outdated JS/CSS as long as network works.
  e.respondWith(fetch(req,{cache:req.mode==='navigate'?'no-store':'no-cache'}).then(function(res){
    if(res && res.ok){
      var copy=res.clone();
      caches.open(CACHE).then(function(c){return c.put(req,copy);}).catch(function(){});
    }
    return res;
  }).catch(function(){
    return caches.match(req).then(function(hit){
      return hit || (req.mode==='navigate' ? caches.match('index.html') : Response.error());
    });
  }));
});
