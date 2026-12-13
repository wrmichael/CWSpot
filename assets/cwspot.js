// CWSpot: DX spot feed that keys call/freq/mode in Morse. All client-side.
(function (global) {
  'use strict';
  // ---- pure logic (tested in node) ----
  function bandOf(freqKhz){
    var f=freqKhz;
    if(f>=1800&&f<2000)return'160M'; if(f>=3500&&f<4000)return'80M'; if(f>=5330&&f<5410)return'60M';
    if(f>=7000&&f<7300)return'40M'; if(f>=10100&&f<10150)return'30M'; if(f>=14000&&f<14350)return'20M';
    if(f>=18068&&f<18168)return'17M'; if(f>=21000&&f<21450)return'15M'; if(f>=24890&&f<24990)return'12M';
    if(f>=28000&&f<29700)return'10M'; if(f>=50000&&f<54000)return'6M'; return'';
  }
  function normMode(m){m=String(m||'').toUpperCase();if(m==='USB'||m==='LSB')return'SSB';return m||'?';}
  function baseCall(c){return String(c||'').toUpperCase().replace(/-@$/,'').split('/')[0];}
  function rosterMap(roster){var m={};(roster||[]).forEach(function(r){m[r[0]]={fpn:r[1],name:r[2],state:r[3]};});return m;}
  function fpOf(call,map){return map[baseCall(call)]||null;}
  function keyText(spot){
    // "AC9HP 7030.5 CW" — freq as sent, trailing .0 dropped
    var f=String(spot.freq); if(/\.0$/.test(f))f=f.slice(0,-2);
    return spot.dxcall+' '+f+' '+spot.mode;
  }
  function dedupeKey(s){return s.dxcall+'|'+Math.round(s.freq*10)+'|'+s.mode;}
  function mergeSpots(existing,incoming,cap){
    var seen={},out=[];
    incoming.concat(existing).forEach(function(s){var k=dedupeKey(s);if(seen[k])return;seen[k]=1;out.push(s);});
    out.sort(function(a,b){return b.time-a.time;});
    return out.slice(0,cap||100);
  }
  function filterSpots(spots,f,map){
    return spots.filter(function(s){
      if(f.fpOnly&&!fpOf(s.dxcall,map))return false;
      if(f.bands&&f.bands.length&&f.bands.indexOf(s.band)<0)return false;
      if(f.modes&&f.modes.length&&f.modes.indexOf(s.mode)<0)return false;
      if(f.search){var q=f.search.toLowerCase(),fp=fpOf(s.dxcall,map);
        var hay=(s.dxcall+' '+s.spotter+' '+s.freq+' '+s.band+' '+s.mode+' '+s.comment+' '+(fp?('fp '+fp.fpn+' '+Math.abs(fp.fpn)+' '+fp.name+' '+fp.state):'')).toLowerCase();
        if(q.split(/\s+/).some(function(t){return hay.indexOf(t)<0;}))return false;}
      return true;
    });
  }
  function normalizeCluster(j){
    return ((j&&j.spots)||[]).map(function(s){return{dxcall:String(s.dxcall||'').toUpperCase(),spotter:String(s.spotter||'').toUpperCase(),
      freq:+s.freq,band:s.band||bandOf(+s.freq),mode:normMode(s.mode),comment:s.comment||'',time:Date.parse(s.time)||Date.now(),source:'Cluster'};})
      .filter(function(s){return s.dxcall&&s.freq;});
  }
  function normalizeRbn(j,now){
    return ((j&&j.spots)||[]).map(function(s){var best=(s.skimmers||[]).slice().sort(function(a,b){return b.snr-a.snr;})[0];
      return{dxcall:String(s.dxcall||'').toUpperCase(),spotter:best?best.call:'RBN',freq:+s.freq,band:s.band||bandOf(+s.freq),
      mode:normMode(s.mode),comment:best?('heard by '+(s.skimmers||[]).length+', best '+(best.snr>=0?'+':'')+best.snr+' dB'):'',
      time:(now||Date.now())-(+s.age||0)*1000,source:'RBN'};}).filter(function(s){return s.dxcall&&s.freq;});
  }
  var pure={bandOf:bandOf,normMode:normMode,baseCall:baseCall,rosterMap:rosterMap,fpOf:fpOf,keyText:keyText,
    dedupeKey:dedupeKey,mergeSpots:mergeSpots,filterSpots:filterSpots,normalizeCluster:normalizeCluster,normalizeRbn:normalizeRbn};
  global.CWSpotPure=pure;
  if(typeof module!=='undefined'&&module.exports){module.exports=pure;return;}

  // ---- browser app ----
  var map=rosterMap(global.CWSPOT_ROSTER||[]);
  var LS='cwspot_settings_v1';
  var settings={wpm:18,pitch:600,volume:0.5,muted:false,playNew:false,fpOnly:false,bands:[],modes:[],theme:'light'};
  try{Object.assign(settings,JSON.parse(localStorage.getItem(LS)||'{}'));}catch(e){}
  function save(){try{localStorage.setItem(LS,JSON.stringify(settings));}catch(e){}}
  var spots=[],revealed={},playingKey=null,queue=[],knownKeys={},firstLoad=true;
  var $=function(id){return document.getElementById(id);};
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function age(t){var m=Math.max(0,Math.round((Date.now()-t)/60000));return m<1?'now':m+'m ago';}
  function filters(){return{fpOnly:settings.fpOnly,bands:settings.bands,modes:settings.modes,search:$('search').value.trim()};}
  function render(){
    var list=filterSpots(spots,filters(),map);
    $('count').textContent=list.length+' spots'+(settings.fpOnly?' · Flying Pigs only':'');
    $('list').innerHTML=list.map(function(s){
      var k=dedupeKey(s),fp=fpOf(s.dxcall,map),open=revealed[k];
      var head=open?('<strong>'+esc(s.dxcall)+'</strong> <span class="freq">'+esc(s.freq)+'</span> <span class="mode">'+esc(s.mode)+'</span>')
                   :'<span class="hidden-text" aria-label="hidden until played">✳ ✳ ✳</span>';
      var rest=open?('<div class="rest">'+(fp?'<span class="fp-badge">FP '+fp.fpn+' · '+esc(fp.name)+' '+esc(fp.state)+'</span> ':'')+
        esc(s.band)+' · de '+esc(s.spotter)+' · '+age(s.time)+' · '+esc(s.source)+'</div>'):'';
      return '<li class="spot'+(playingKey===k?' playing':'')+'" data-key="'+esc(k)+'">'+
        '<div class="row"><button class="play" data-act="play" title="Play in CW">▶</button>'+
        '<div class="main"><div class="head">'+head+'</div>'+
        (s.comment?'<div class="comment">'+esc(s.comment)+'</div>':'')+rest+'</div>'+
        '<button class="mini" data-act="replay" title="Replay">↻</button>'+
        '<button class="mini" data-act="reveal" title="Show details">'+(open?'Hide':'Show')+'</button></div></li>';
    }).join('')||'<li class="empty">No spots match. Loosen the filters or wait for the next refresh.</li>';
  }
  function enqueue(spot){queue.push(spot);pump();}
  var pumping=false;
  function pump(){
    if(pumping||!queue.length)return; pumping=true;
    var s=queue.shift(); playingKey=dedupeKey(s); render();
    global.CWMorse.play(keyText(s),settings).then(function(){
      revealed[playingKey]=true; playingKey=null; pumping=false; render(); pump();
    });
  }
  function stopAll(){queue=[];global.CWMorse.stop();playingKey=null;pumping=false;render();}
  function fetchFeed(){
    var done=0,failed=0,fresh=[];
    function fin(){if(++done<2)return;
      var before={}; spots.forEach(function(s){before[dedupeKey(s)]=1;});
      spots=mergeSpots(spots,fresh,100);
      if(settings.playNew&&!firstLoad){
        filterSpots(spots,filters(),map).filter(function(s){return !before[dedupeKey(s)]&&!knownKeys[dedupeKey(s)];})
          .slice(0,5).forEach(enqueue);
      }
      spots.forEach(function(s){knownKeys[dedupeKey(s)]=1;});
      firstLoad=false;
      $('status').textContent=failed===2?'Feed unreachable — showing last spots. Retrying…':
        'Updated '+new Date().toUTCString().slice(17,25)+' UTC · data: HamQTH cluster + RBN';
      render();
    }
    fetch('https://www.hamqth.com/api/v2/spots?limit=200').then(function(r){return r.json();})
      .then(function(j){fresh=fresh.concat(normalizeCluster(j));}).catch(function(){failed++;}).then(fin);
    fetch('https://www.hamqth.com/api/v2/rbn?maxAge=1800').then(function(r){return r.json();})
      .then(function(j){fresh=fresh.concat(normalizeRbn(j));}).catch(function(){failed++;}).then(fin);
  }
  function chips(id,values,key){
    $(id).innerHTML=values.map(function(v){return '<button class="chip'+(settings[key].indexOf(v)>=0?' on':'')+'" data-v="'+v+'">'+v+'</button>';}).join('');
    $(id).addEventListener('click',function(e){var b=e.target.closest('.chip');if(!b)return;var v=b.dataset.v,i=settings[key].indexOf(v);
      if(i>=0)settings[key].splice(i,1);else settings[key].push(v);save();b.classList.toggle('on');render();});
  }
  function init(){
    document.documentElement.dataset.theme=settings.theme;
    chips('bands',['160M','80M','60M','40M','30M','20M','17M','15M','12M','10M','6M'],'bands');
    chips('modes',['CW','SSB','FT8','FT4','RTTY'],'modes');
    $('fpOnly').checked=settings.fpOnly; $('playNew').checked=settings.playNew;
    $('wpm').value=settings.wpm; $('wpmVal').textContent=settings.wpm+' WPM';
    $('pitch').value=settings.pitch; $('volume').value=settings.volume; $('mute').checked=settings.muted;
    $('fpOnly').addEventListener('change',function(){settings.fpOnly=this.checked;save();render();});
    $('playNew').addEventListener('change',function(){settings.playNew=this.checked;save();});
    $('search').addEventListener('input',render);
    $('wpm').addEventListener('input',function(){settings.wpm=+this.value;$('wpmVal').textContent=settings.wpm+' WPM';save();});
    $('pitch').addEventListener('input',function(){settings.pitch=+this.value;save();});
    $('volume').addEventListener('input',function(){settings.volume=+this.value;save();});
    $('mute').addEventListener('change',function(){settings.muted=this.checked;save();});
    $('stop').addEventListener('click',stopAll);
    $('theme').addEventListener('click',function(){settings.theme=settings.theme==='dark'?'light':'dark';
      document.documentElement.dataset.theme=settings.theme;save();});
    $('refresh').addEventListener('click',fetchFeed);
    $('list').addEventListener('click',function(e){
      var b=e.target.closest('button'); if(!b)return;
      var li=e.target.closest('.spot'),k=li&&li.dataset.key;
      var s=spots.filter(function(x){return dedupeKey(x)===k;})[0]; if(!s)return;
      if(b.dataset.act==='reveal'){revealed[k]=!revealed[k];render();}
      else enqueue(s);
    });
    fetchFeed(); setInterval(fetchFeed,60000); setInterval(render,60000);
  }
  document.addEventListener('DOMContentLoaded',init);
})(typeof window!=='undefined'?window:globalThis);
