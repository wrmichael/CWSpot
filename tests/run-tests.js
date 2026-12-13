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
// clubs / themes
ok(pure.CLUBS.map(c=>c.id).join(',')==='fp,skcc,licw,cwi,naqcc,fists,qrp-arci,generic','club list');
ok(pure.clubById('skcc').short==='SKCC'&&pure.clubById('nope').id==='fp','club fallback to FP');
ok(pure.parseCallsigns('ac9hp, W8PIG\nK1ABC/P; junk 12345 AC9HP').join(',')==='AC9HP,W8PIG,K1ABC','parse callsigns dedupe/portable/junk');
ok(pure.parseCallsigns('').length===0,'parse empty');
const skSpot={dxcall:'K1ABC',freq:7030,mode:'CW',time:1,spotter:'N0CALL',band:'40M',comment:'SKCC 12345C'};
const plainSpot={dxcall:'K2XYZ',freq:7031,mode:'CW',time:2,spotter:'N0CALL',band:'40M',comment:'CQ'};
ok(pure.clubMatch(a,'fp',{map}).via==='roster','FP roster match');
ok(!pure.clubMatch(skSpot,'fp',{map}),'FP no match nonmember');
ok(pure.clubMatch(skSpot,'skcc',{myCalls:[]}).via==='comment','SKCC comment match');
ok(pure.clubMatch({...plainSpot,comment:'skcc'},'skcc',{}).via==='comment','comment case-insensitive');
ok(!pure.clubMatch({...plainSpot,comment:'SKCCX'},'skcc',{}),'keyword needs word boundary');
ok(pure.clubMatch({...plainSpot,dxcall:'K2XYZ/P'},'licw',{myCalls:['K2XYZ']}).via==='list','my list portable match');
ok(!pure.clubMatch(plainSpot,'naqcc',{myCalls:['K1ABC']}),'no list/comment no match');
ok(pure.clubMatch({...plainSpot,comment:'QRP ARCI net'},'qrp-arci',{}).via==='comment','ARCI comment');
ok(!pure.clubMatch(plainSpot,'generic',{myCalls:['K2XYZ']}),'generic never club-matches');
ok(pure.clubFilterAvailable('fp',[])===true,'FP filter always available');
ok(pure.clubFilterAvailable('skcc',[])===false,'SKCC filter needs list');
ok(pure.clubFilterAvailable('skcc',['K1ABC'])===true,'SKCC filter with list');
ok(pure.clubFilterAvailable('generic',['K1ABC'])===false,'generic no club filter');
ok(pure.filterSpots([skSpot,plainSpot],{clubOnly:true,club:'skcc',myCalls:['K2XYZ']},map).length===2,'club filter list+comment');
ok(pure.filterSpots([a,skSpot],{clubOnly:true,club:'fp',myCalls:[]},map).length===1,'club filter FP roster');
console.log('CWSpot tests: '+n+' passed');
