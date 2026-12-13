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
  // ---- clubs / themes ----
  // Name text only — no club logos. Only Flying Pigs ships a roster; other
  // clubs match the visitor's own pasted callsign list + comment mentions.
  var CLUBS=[
    {id:'fp',name:'Flying Pigs QRP Club',short:'Flying Pigs',mark:'FP',badge:'FP',
     tag:'hear the spots',keywords:['W8PIG'],roster:true},
    {id:'skcc',name:'Straight Key Century Club',short:'SKCC',mark:'SKCC',badge:'SKCC',
     tag:'straight key spots, keyed',keywords:['SKCC']},
    {id:'licw',name:'Long Island CW Club',short:'Long Island CW',mark:'LICW',badge:'LICW',
     tag:'spots from the Island, in CW',keywords:['LICW','LONG ISLAND CW']},
    {id:'cwi',name:'CW Innovations',short:'CWI',mark:'CWI',badge:'CWI',
     tag:'spots, keyed the innovative way',keywords:['CWI','CW INNOVATIONS']},
    {id:'naqcc',name:'North American QRP CW Club',short:'NAQCC',mark:'NAQCC',badge:'NAQCC',
     tag:'QRP spots in CW',keywords:['NAQCC']},
    {id:'fists',name:'FISTS CW Club',short:'FISTS',mark:'FISTS',badge:'FISTS',
     tag:'accuracy transcends speed',keywords:['FISTS']},
    {id:'qrp-arci',name:'QRP Amateur Radio Club International',short:'QRP ARCI',mark:'ARCI',badge:'QRP ARCI',
     tag:'QRP spots, keyed',keywords:['QRP ARCI','ARCI']},
    {id:'generic',name:'Generic CW',short:'Generic CW',mark:'CW',badge:'CW',
     tag:'hear the spots',keywords:[]}
  ];
  function clubById(id){
    for(var i=0;i<CLUBS.length;i++)if(CLUBS[i].id===id)return CLUBS[i];
    return CLUBS[0];
  }
  function parseCallsigns(text){
    var seen={},out=[];
    String(text||'').toUpperCase().split(/[\s,;]+/).forEach(function(t){
      var c=baseCall(t.replace(/[^A-Z0-9/]/g,''));
      if(c.length<3||c.length>12)return;
      if(!/[A-Z]/.test(c)||!/[0-9]/.test(c))return; // a callsign has both
      if(seen[c])return; seen[c]=1; out.push(c);
    });
    return out;
  }
  function commentMentionsClub(comment,club){
    var text=' '+String(comment||'').toUpperCase()+' ';
    return club.keywords.some(function(k){
      var re=new RegExp('[^A-Z0-9]'+k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'[^A-Z0-9]');
      return re.test(text);
    });
  }
  // ctx: {map: FP roster map, myCalls: [callsigns]}. Returns null or
  // {via:'roster'|'list'|'comment', fp: roster entry or null}.
  function clubMatch(spot,clubId,ctx){
    var club=clubById(clubId); ctx=ctx||{};
    if(club.id==='generic')return null;
    if(club.roster){var fp=fpOf(spot.dxcall,ctx.map||{});
      if(fp)return{via:'roster',fp:fp};}
    var mine=ctx.myCalls||[];
    if(mine.indexOf(baseCall(spot.dxcall))>=0)return{via:'list',fp:null};
    if(club.keywords.length&&commentMentionsClub(spot.comment,club))
      return{via:'comment',fp:null};
    return null;
  }
  // Club-only filter needs something to match against: the FP roster, or
  // the visitor's own list for other clubs. Generic CW has no club filter.
  function clubFilterAvailable(clubId,myCalls){
    var club=clubById(clubId);
    if(club.roster)return true;
    if(club.id==='generic')return false;
    return !!(myCalls&&myCalls.length);
  }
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
      if(f.clubOnly&&!clubMatch(s,f.club||'fp',{map:map,myCalls:f.myCalls}))return false;
      if(f.fpOnly&&!fpOf(s.dxcall,map))return false; // legacy setting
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
    dedupeKey:dedupeKey,mergeSpots:mergeSpots,filterSpots:filterSpots,normalizeCluster:normalizeCluster,normalizeRbn:normalizeRbn,
    CLUBS:CLUBS,clubById:clubById,parseCallsigns:parseCallsigns,commentMentionsClub:commentMentionsClub,
    clubMatch:clubMatch,clubFilterAvailable:clubFilterAvailable};
  global.CWSpotPure=pure;
  if(typeof module!=='undefined'&&module.exports){module.exports=pure;return;}

  // ---- browser app ----
  var map=rosterMap(global.CWSPOT_ROSTER||[]);
  var LS='cwspot_settings_v1';
  var settings={wpm:18,pitch:600,volume:0.5,muted:false,playNew:false,clubOnly:false,
    bands:[],modes:[],theme:'light',club:'fp',clubCalls:{}};
  try{Object.assign(settings,JSON.parse(localStorage.getItem(LS)||'{}'));}catch(e){}
  if(settings.fpOnly&&!settings.clubOnly)settings.clubOnly=true; // migrate v1
  delete settings.fpOnly;
  if(!settings.clubCalls||typeof settings.clubCalls!=='object')settings.clubCalls={};
  function save(){try{localStorage.setItem(LS,JSON.stringify(settings));}catch(e){}}
  var spots=[],revealed={},playingKey=null,queue=[],knownKeys={},firstLoad=true;
  var $=function(id){return document.getElementById(id);};
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function age(t){var m=Math.max(0,Math.round((Date.now()-t)/60000));return m<1?'now':m+'m ago';}
  function myCalls(){return parseCallsigns(settings.clubCalls[settings.club]||'');}
  function filters(){return{clubOnly:settings.clubOnly,club:settings.club,myCalls:myCalls(),
    bands:settings.bands,modes:settings.modes,search:$('search').value.trim()};}
  function applyClub(){
    var club=clubById(settings.club),mine=myCalls();
    var avail=clubFilterAvailable(club.id,mine);
    if(!avail)settings.clubOnly=false;
    document.documentElement.dataset.club=club.id;
    document.title='CWSpot — '+club.short;
    $('clubTitle').textContent='CWSpot — '+club.short;
    $('clubTag').textContent=club.tag;
    $('clubLogo').hidden=club.id!=='fp';
    $('clubMark').hidden=club.id==='fp';
    $('clubMark').textContent=club.mark;
    $('clubSelect').value=club.id;
    $('clubOnly').checked=settings.clubOnly;
    $('clubOnly').disabled=!avail;
    $('clubOnlyLabel').textContent=club.short+' only';
    $('search').placeholder=club.id==='fp'?'Search call, FP#, state, comment…':'Search call, comment…';
    $('clubSettingsSummary').textContent='My '+club.short+' callsigns';
    if($('clubCalls').value!==(settings.clubCalls[club.id]||''))
      $('clubCalls').value=settings.clubCalls[club.id]||'';
    $('clubCalls').disabled=!!club.roster||club.id==='generic';
    $('clubCallsHint').textContent=club.roster
      ? 'The Flying Pigs roster is built in — the club filter just works.'
      : club.id==='generic'
      ? 'Generic CW theme: no club filter. Pick a club above to use one.'
      : avail
      ? 'Club filter is on: your list below, plus spots whose comment mentions '+club.badge+'.'
      : 'Paste '+club.short+' member callsigns to enable the “'+club.short+' only” filter. No roster is built in for this club.';
    $('clubCallsCount').textContent=mine.length?mine.length+' callsign'+(mine.length===1?'':'s')+' saved for '+club.short+'. ':'';
    $('footerClub').textContent=club.id==='fp'
      ? 'Graphics by Tess K3TEA FP#-5173 · Flying Pigs QRP Club W8PIG'
      : club.name+' theme — name only, not affiliated. Club callsign lists stay in your browser.';
  }
  function render(){
    var list=filterSpots(spots,filters(),map),club=clubById(settings.club),mine=myCalls();
    $('count').textContent=list.length+' spots'+(settings.clubOnly?' · '+club.short+' only':'');
    $('list').innerHTML=list.map(function(s){
      var k=dedupeKey(s),open=revealed[k];
      var m=clubMatch(s,club.id,{map:map,myCalls:mine});
      var badge='';
      if(m&&m.fp)badge='<span class="fp-badge">FP '+m.fp.fpn+' · '+esc(m.fp.name)+' '+esc(m.fp.state)+'</span> ';
      else if(m)badge='<span class="club-badge">'+esc(club.badge)+(m.via==='comment'?' · comment':' · your list')+'</span> ';
      var head=open?('<strong>'+esc(s.dxcall)+'</strong> <span class="freq">'+esc(s.freq)+'</span> <span class="mode">'+esc(s.mode)+'</span>')
                   :'<span class="hidden-text" aria-label="hidden until played">✳ ✳ ✳</span>';
      var rest=open?('<div class="rest">'+badge+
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
    $('playNew').checked=settings.playNew;
    $('wpm').value=settings.wpm; $('wpmVal').textContent=settings.wpm+' WPM';
    $('pitch').value=settings.pitch; $('volume').value=settings.volume; $('mute').checked=settings.muted;
    applyClub();
    $('clubSelect').addEventListener('change',function(){settings.club=this.value;save();applyClub();render();});
    $('clubOnly').addEventListener('change',function(){settings.clubOnly=this.checked;save();render();});
    $('clubCalls').addEventListener('input',function(){
      settings.clubCalls[settings.club]=this.value;save();applyClub();render();});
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
