/* До отрисовки: слабый телефон или нет. Telegram для Android сам сообщает класс устройства в User-Agent (LOW/AVERAGE/HIGH);
   у остальных судим по памяти и ядрам. Слабым — класс lite: без зерна, размытий и видео в шапках. */
(function () {
  "use strict";
  var ua = /Telegram-Android\/[^)]*;\s*(LOW|AVERAGE|HIGH)\)/.exec(navigator.userAgent), lite;
  if (ua) lite = ua[1] === "LOW";
  else lite = (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2;
  if (/[?&]lite=1/.test(location.search)) lite = true;
  if (lite) document.documentElement.classList.add("lite");
})();
