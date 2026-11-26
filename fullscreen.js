(function(){var d=document,e=d.documentElement;function on(){return d.fullscreenElement||d.webkitFullscreenElement}
function go(){try{var f=e.requestFullscreen||e.webkitRequestFullscreen;if(f&&!on()){var p=f.call(e);if(p&&p.catch)p.catch(function(){});}}catch(x){}try{screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape').catch(function(){})}catch(x){}}
function off(){try{(d.exitFullscreen||d.webkitExitFullscreen).call(d)}catch(x){}}
var b=d.createElement('button');b.textContent='\u26F6';b.setAttribute('aria-label','Layar penuh');
b.style.cssText='position:fixed;top:6px;right:6px;z-index:99999;width:38px;height:38px;font-size:20px;border:0;border-radius:8px;background:rgba(0,0,0,.45);color:#fff;opacity:.6;touch-action:manipulation';
b.addEventListener('click',function(ev){ev.stopPropagation();on()?off():go()});
d.addEventListener('fullscreenchange',function(){b.style.display=on()?'none':'block'});
d.addEventListener('webkitfullscreenchange',function(){b.style.display=on()?'none':'block'});
d.addEventListener('DOMContentLoaded',function(){d.body.appendChild(b)});
var once=function(){go();d.removeEventListener('pointerup',once,true);d.removeEventListener('touchend',once,true)};
d.addEventListener('pointerup',once,true);d.addEventListener('touchend',once,true);})();
