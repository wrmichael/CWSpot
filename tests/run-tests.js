const assert=require('assert');
const morse=require('../assets/morse.js');
const pure=require('../assets/cwspot.js');
let n=0;function ok(c,m){assert(c,m);n++;}
// morse
ok(morse.encode('SOS')==='... --- ...','encode SOS');
ok(morse.encode('AC9HP').includes('----.'),'digit');
ok(morse.schedule('E')[0].units===1&&morse.schedule('T')[0].units===3,'dit/dah');
ok(Math.abs(morse.durationMs('PARIS',20)-2580)<1,'PARIS 20wpm=3s');
// band/mode
ok(pure.bandOf(7030)==='40M'&&pure.bandOf(14044)==='20M'&&pure.bandOf(999)==='','bands');
ok(pure.normMode('USB')==='SSB','usb');
// key text
ok(pure.keyText({dxcall:'AC9HP',freq:7030.0,mode:'CW'})==='AC9HP 7030 CW','key .0');
ok(pure.keyText({dxcall:'AC9HP',freq:7030.5,mode:'CW'})==='AC9HP 7030.5 CW','key .5');
// roster / FP
const map=pure.rosterMap([['AC9HP',-4286,'Wayne','IN'],['W8PIG',0,'Flying Pigs','OH']]);
ok(pure.fpOf('AC9HP/P',map).fpn===-4286,'portable FP');
ok(pure.fpOf('W8PIG-@',map),'club');
ok(!pure.fpOf('K1ABC',map),'nonmember');
// dedupe/merge
const a={dxcall:'AC9HP',freq:7030.5,mode:'CW',time:100,spotter:'W8PIG',band:'40M',comment:''};
const b={dxcall:'AC9HP',freq:7030.54,mode:'CW',time:200,spotter:'K1ABC',band:'40M',comment:''};
ok(pure.mergeSpots([a],[b]).length===1,'dedupe same freq');
ok(pure.mergeSpots([a],[{...b,freq:14044,band:'20M'}]).length===2,'different freq kept');
// filters
const spots=[a,{dxcall:'K1ABC',freq:14044,mode:'FT8',time:300,spotter:'N0CALL',band:'20M',comment:'hi'}];
ok(pure.filterSpots(spots,{fpOnly:true},map).length===1,'fp only');
ok(pure.filterSpots(spots,{bands:['20M']},map).length===1,'band filter');
ok(pure.filterSpots(spots,{modes:['CW']},map).length===1,'mode filter');
ok(pure.filterSpots(spots,{search:'4286'},map).length===1,'search fp');
ok(pure.filterSpots(spots,{search:'wayne in'},map).length===1,'search name state');
// normalize
const c=pure.normalizeCluster({spots:[{dxcall:'ac9hp',spotter:'w8pig',freq:7030.5,mode:'CW',comment:'FP',time:'2026-12-13T16:50:54Z'}]});
ok(c[0].dxcall==='AC9HP'&&c[0].band==='40M'&&c[0].source==='Cluster','cluster norm');
const r=pure.normalizeRbn({spots:[{dxcall:'AC9HP',freq:7030.5,mode:'CW',age:60,skimmers:[{call:'K1ABC',snr:5},{call:'N0CALL',snr:12}]}]},1000000);
ok(r[0].spotter==='N0CALL'&&r[0].time===940000,'rbn best skimmer');
console.log('CWSpot tests: '+n+' passed');
