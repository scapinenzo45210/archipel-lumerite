'use strict';
/* =========================================================
   L'ARCHIPEL DE LUMÉRITE — démarrage
   ========================================================= */
addEventListener('resize', () => { resize(); fitCam(); });
addEventListener('beforeunload', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

load();
if (!S.world) genWorld();
resize();
setScene('home');
advance();
updateHud();
if (!S.intro) startIntro();
requestAnimationFrame(loop);
