// Morse encode + WebAudio keying. Pure timing logic exported for tests.
(function (global) {
  'use strict';
  var CODE = {A:'.-',B:'-...',C:'-.-.',D:'-..',E:'.',F:'..-.',G:'--.',H:'....',I:'..',J:'.---',K:'-.-',L:'.-..',M:'--',N:'-.',O:'---',P:'.--.',Q:'--.-',R:'.-.',S:'...',T:'-',U:'..-',V:'...-',W:'.--',X:'-..-',Y:'-.--',Z:'--..',
    '0':'-----','1':'.----','2':'..---','3':'...--','4':'....-','5':'.....','6':'-....','7':'--...','8':'---..','9':'----.',
    '/':'-..-.','.':'.-.-.-',',':'--..--','?':'..--..','-':'-....-','=':'-...-','+':'.-.-.','@':'.--.-.'};
  function encode(text){return String(text||'').toUpperCase().split('').map(function(c){return c===' '?' / ':(CODE[c]||'');}).filter(Boolean).join(' ');}
  // schedule: [{on:bool,units:n}] dit=1 unit; unit ms = 1200/wpm
  function schedule(text){
    var out=[],words=String(text||'').toUpperCase().split(/\s+/).filter(Boolean);
    words.forEach(function(word,wi){
      word.split('').forEach(function(ch,ci){
        var code=CODE[ch]; if(!code)return;
        code.split('').forEach(function(el,ei){
          out.push({on:true,units:el==='-'?3:1});
          if(ei<code.length-1)out.push({on:false,units:1});
        });
        if(ci<word.length-1)out.push({on:false,units:3});
      });
      if(wi<words.length-1)out.push({on:false,units:7});
    });
    return out;
  }
  function durationMs(text,wpm){var u=1200/Math.max(1,wpm);return schedule(text).reduce(function(a,s){return a+s.units*u;},0);}
  var ctx=null,current=null;
  function stop(){if(current){try{current.osc.stop();}catch(e){}current=null;}}
  function play(text,opts){
    opts=opts||{};stop();
    var AC=global.AudioContext||global.webkitAudioContext; if(!AC)return Promise.resolve(false);
    if(!ctx)ctx=new AC(); if(ctx.state==='suspended')ctx.resume();
    var wpm=opts.wpm||18,pitch=opts.pitch||600,vol=opts.muted?0:(opts.volume==null?0.5:opts.volume);
    var unit=1200/wpm/1000,t=ctx.currentTime+0.05,start=t;
    var osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.type='sine';osc.frequency.value=pitch;gain.gain.value=0;
    osc.connect(gain);gain.connect(ctx.destination);
    schedule(text).forEach(function(s){
      if(s.on){gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(vol,t+0.004);
        gain.gain.setValueAtTime(vol,t+s.units*unit-0.004);gain.gain.linearRampToValueAtTime(0,t+s.units*unit);}
      t+=s.units*unit;
    });
    osc.start(start);osc.stop(t+0.05);current={osc:osc};
    return new Promise(function(res){osc.onended=function(){if(current&&current.osc===osc)current=null;res(true);};});
  }
  var api={CODE:CODE,encode:encode,schedule:schedule,durationMs:durationMs,play:play,stop:stop};
  global.CWMorse=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
