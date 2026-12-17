/* The canonical public guide. All inserted markup is authored here. Visitor input
   stays in form fields and is used only to compose the requested email or file. */
(() => {
  const main = document.getElementById('content');
  const media = document.body.dataset.media;
  const board = document.getElementById('midwood-board');
  const wallMarkup = board.content.querySelector('.field-wall').outerHTML;
  const nextAssembly = document.getElementById('next-session-folder').innerHTML;
  const email = 'urbanism@aiabrooklyn.org';
  const menu = document.querySelector('.menu');
  const nav = document.getElementById('site-nav');
  const places = [
    {
      id: 'newkirk', name: 'Newkirk Plaza', topic: 'Transit & storefronts',
      image: 'newkirk.webp', width: 1107, height: 567,
      alt: 'View across the subway cut toward the shops and pedestrian deck at Newkirk Plaza.',
      credit: 'Newkirk Plaza, 2020. NYCity News Service. Detail from the committee’s Field Notes poster.',
      summary: 'A pedestrian plaza above the trains, between Newkirk and Foster avenues.',
      body: 'At the northern edge of the atlas study, a station entrance opens onto a shopping plaza. People moving between trains and shops share the deck with neighbors who stop to talk.',
      prompt: 'Where can you pause here without getting in the way of someone heading for a train?',
      source: 'Brooklyn Community Board 14', url: 'https://cb14brooklyn.com/newkirk-plaza-video/'
    },
    {
      id: 'hillel', name: 'Hillel Plaza', topic: 'Street to plaza',
      image: 'hillel.webp', width: 1044, height: 615,
      alt: 'Road closure barrels and storefronts along Hillel Place during the street’s conversion.',
      credit: 'Hillel Place during its conversion, 2018. NYC DOT, reproduced in the Midwood atlases.',
      summary: 'A public space linking the Flatbush Junction shops and the Brooklyn College approach.',
      body: 'Between Flatbush Avenue and Kenilworth Place, one-day plaza events in 2017 gave neighbors a chance to try a different use of the street. NYC DOT announced the plaza opening in August 2018.',
      prompt: 'What helps you recognize where the plaza begins, and what invites you to stay?',
      source: 'NYC Department of Transportation', url: 'https://nycdotprojects.info/hillel-place'
    },
    {
      id: 'avenue-j', name: 'Avenue J', topic: 'Library & everyday routes',
      image: 'avenue-j.webp', width: 1120, height: 747,
      alt: 'Interior of Midwood Library before renovation, with readers, bookshelves and the information desk.',
      credit: 'Midwood Library before renovation. Brooklyn Public Library, reproduced in the neighborhood atlas.',
      summary: 'Library, shops and station meet along the Avenue J corridor.',
      body: 'Midwood Library stands at 975 East 16th Street, at Avenue J. Its outdoor plaza was added in 2013. Brooklyn Public Library lists the branch as closed for renovation beginning in May 2026. Check the branch page for current service options.',
      prompt: 'Where along Avenue J can you sit, meet someone or wait comfortably between errands?',
      source: 'Brooklyn Public Library', url: 'https://www.bklynlibrary.org/locations/midwood'
    }
  ];
  const people = [
    ['Catherine Moreno','Committee Co-Chair','Job Captain, Gensler','catherinemorenochavez'],
    ['Casandra Jones','Committee Co-Chair','Architectural Designer','casandra-jones-50a0321a7'],
    ['Afreen Anjum Khan','Committee Board Member',"Architectural Lighting Designer & Urban Designer | Int'l Assoc. AIA",'afreen-anjum-khan'],
    ['Tony Powers','Committee Board Member','Early Professional, Architecture · WSP','tonypowersdesign'],
    ['Grace Soliman','Committee Board Member','Junior Architect, Emara Ghobrial Architects','grace-soliman-702444187']
  ];

  const hosted = location.protocol !== 'file:';
  // Search engines ignore fragments, so every public page also opens from its plain path.
  const pathRoute = () => hosted ? location.pathname.replace(/\/index\.html$/,'/').replace(/(.)\/+$/,'$1') : '/';
  const route = () => location.hash.slice(1) || pathRoute();
  const connected = () => document.body.dataset.connected === 'true';
  function kicker(label) { return '<div class="kicker"><span class="rule"></span>'+label+'</div>'; }
  function image(p, lazy = true) {
    return '<img src="'+media+p.image+'" width="'+p.width+'" height="'+p.height+'" alt="'+p.alt+'"'+(lazy?' loading="lazy"':'')+'>';
  }
  function edition(label) {
    const location=label==='COMMITTEE'?'BROOKLYN, NEW YORK':'MIDWOOD, BROOKLYN';
    return '<div class="edition"><span><i></i> '+location+'</span><span>'+label+'</span></div>';
  }
  function intro(label, title, copy) {
    return '<header class="intro">'+kicker(label)+'<h1 class="page-title">'+title+'</h1><p class="lede">'+copy+'</p></header>';
  }
  function page(label, body) {
    return '<div class="wrap inner">'+edition(label)+body+'</div>';
  }
  const sessionCode = 'FN4A2F37D';
  const folderPath = '/sessions/'+sessionCode;
  const fileHref = (section = '', detail = '') =>
    '#'+folderPath+(section ? '/'+section : '')+(detail ? '/'+encodeURIComponent(detail) : '');
  const sections = [
    ['','About the session'], ['map','Session map'], ['fieldnotes','Field notes'], ['journal','Journal'],
    ['atlas','Atlas'], ['assembly','Assembly'], ['records','Records & archives']
  ];
  function sessionCollage(openImage=false) {
    const photo=`<img src="${media}gate-and-street.webp" width="1485" height="794" alt="Collage of the Brooklyn College gate, neighbors at a table, and inset photographs of campus and school life.">`;
    return `<figure class="session-collage">${openImage?`<a href="${media}gate-and-street.webp" aria-label="Enlarge Between the Gate and the Street">${photo}</a>`:photo}
      <figcaption><strong>Between the Gate and the Street</strong><span>Midwood neighborhood atlas · AI-assisted interpretive collage with documentary insets.</span></figcaption></figure>`;
  }
  const posters = [
    ['event-poster.svg','Room to gather','Neighbors mark places on a map at a neighborhood mixer.'],
    ['neighborhood-knowledge.webp','Your neighborhood. Your knowledge.','A drawing of a Brooklyn block shows storefronts, a crossing and places to sit.'],
    ['public-place.webp','What makes a place public?','A bench, bus stop and sidewalk illustrate places to sit, enter and belong.'],
    ['newkirk-field-notes.webp','Newkirk. Pass through. Stay a while.','A photograph of Newkirk Plaza highlights the red railing above the train tracks.'],
    ['collective-work.webp','The city is a collective work.','A red silhouette walks past a monochrome storefront beside bold poster lettering.'],
    ['assembly-notebook.svg','Room to gather · Notebook edition','A spiral-bound event poster shows neighbors discussing a map. The printed QR box is a placeholder.']
  ];
  let posterIndex=0, posterTimer, playing=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The projector is for the room: one question, the posters, one voice at a time, and a code to join.
  const joinAddress='aiabrooklynurbanism.com/join';
  function projectorView(){
    return `<div class="projector">
      <h1 class="visually-hidden">Midwood Assembly 001, projected</h1>
      <header class="projector-top"><span class="projector-mark">B// Midwood · Assembly 001</span>
        <span class="projector-live"><span id="wall-status" role="status">Connecting…</span><span id="feed-count"></span></span>
        <div class="projector-tools"><a class="projector-home" href="#/home">Home</a><button type="button" id="projector-play">Pause</button><button type="button" id="projector-full">Full screen</button><a class="wall-mode projector-exit" href="#/sessions/FN4A2F37D">Exit</a></div></header>
      <div class="projector-stage">
        <div class="projector-lead">
          <span class="lead-label">AIA Brooklyn invitation · Cortelyou Library · December 15, 6:00–7:45 pm</span>
          <figure class="invite-frame"><img src="${media}meet-me-in-midwood.webp" width="1600" height="900" alt="AIA Brooklyn Invitation: Midwood Public Space Community Conversation. Meet me in Midwood. The city as a collective work: a mixer."></figure>
          <p class="projector-question">Where do you pause, cross or meet a neighbor <em>in Midwood?</em></p>
        </div>
        <div class="projector-side" data-show="map">
          <div class="side-switch" aria-label="Show on screen"><button type="button" data-side="map" aria-pressed="true">Live map</button><button type="button" data-side="poll" aria-pressed="false">Room poll</button></div>
          <div class="side-frame">
            <figure class="projector-map side-map"><div id="projector-map"></div></figure>
            <section class="projector-poll side-poll" aria-labelledby="poll-title"><div class="poll-card"><h2 id="poll-title">Which voices does the room back?</h2><ol id="poll-bars"></ol></div></section>
          </div>
          <div class="side-caption">
            <p class="side-map"><span id="map-caption"></span><span class="map-key">${Object.entries(topics).map(([t,c])=>'<i style="--pin:'+c+'">'+t+'</i>').join('')}<i style="--pin:#a32028">Journal place</i></span></p>
            <p class="side-poll"><span id="poll-total"></span><span class="poll-how">Scan, open Room poll and <b>Back</b> the voices you agree with</span></p>
          </div>
        </div>
      </div>
      <div class="projector-foot">
        <section class="projector-voices" aria-labelledby="voices-title"><h2 id="voices-title" class="visually-hidden">Voices from the room</h2>
          <div class="voice-window"><ol class="voice-row" id="voice-row"></ol></div><div class="voice-progress" aria-hidden="true"><i id="voice-bar"></i><span id="voice-position"></span></div></section>
        <aside class="projector-join" aria-label="Add your voice"><img src="${media}join-qr.svg" width="240" height="240" alt="QR code that opens ${joinAddress}">
          <div><strong>Add your voice</strong><span>Scan to join, speak or back a voice</span><small>${joinAddress}</small></div></aside>
      </div>
    </div>`;
  }
  // Every contribution to the Midwood session, newest first: map pins and discussion comments.
  const voices=new Map(), shownVoices=new Set();
  function addVoice(entry){
    if(voices.has(entry?.id)){voices.get(entry.id).likes=Number(entry.likes)||0;return false;}
    if(!entry?.id || !String(entry.text||'').trim())return false;
    const pin=decodePin(entry,midwoodBounds);
    voices.set(entry.id,{id:entry.id,text:String(entry.text).trim(),name:entry.name||'A neighbor',created:entry.created||'',
      kind:pin?'Field note':entry.type==='voice'?'Voice note':'Comment',place:pin?.name||'',category:pin?.category||'',point:pin?.point,sample:Boolean(entry.sample),likes:Number(entry.likes)||0,recorded:/^r_[0-9a-f]{16}$/.test(entry.mediaId||'')});
    return true;
  }
  // Three voices share the screen. Every eight seconds the row slides along by one.
  // Three voices on a room screen, one at a time on a phone.
  const voiceTime=8000, narrowScreen=matchMedia('(max-width:700px)'), shown=()=>narrowScreen.matches?1:3;
  narrowScreen.addEventListener('change',()=>{if(document.getElementById('voice-row'))updateFeed();});
  let feedOrder=[], feedAt=0, feedSample, clockTimer, clockLeft=voiceTime, clockStarted=0, barMotion, freshId='';
  function voiceCard(v,fresh){
    const when=v.created?new Date(v.created).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'}):'';
    const meta=[v.kind,v.place].filter(Boolean).map(escape).join(' · ');
    return '<li class="voice'+(fresh?' fresh':'')+'" style="--voice:'+(topics[v.category]||'var(--red)')+'"><div class="voice-meta"><i aria-hidden="true"></i>'+meta+(fresh?'<b>Just added</b>':'')+(v.recorded?'<em class="voice-recorded">Recorded</em>':'')+(v.sample?'<span>Sample</span>':'')+'</div>'+
      '<p class="voice-text">“'+escape(v.text.length>170?v.text.slice(0,167)+'…':v.text)+'”</p><small><span>'+escape(v.name)+(when?' · '+when:'')+(v.category?' · '+escape(v.category):'')+'</span>'+(v.likes?'<span class="voice-backed" aria-label="'+v.likes+' backing'+(v.likes===1?'':'s')+'">♥ '+v.likes+'</span>':'')+'</small></li>';
  }
  // The live map: journal places plus every located voice. Pins for the notes on screen light up.
  function paintProjectorMap(){
    const host=main.querySelector('#projector-map');
    if(!host)return;
    const located=feedOrder.filter(v=>v.point);
    const key=located.map(v=>v.id).join();
    if(host.dataset.key!==key){
      host.dataset.key=key;
      const stacks=new Map();
      const add=(point,html)=>{const k=point.join(',');if(!stacks.has(k))stacks.set(k,{point,pins:''});stacks.get(k).pins+=html;};
      mapPlaces().forEach((p,i)=>add(sites[p.id],'<span class="map-pin" style="--pin:#a32028" title="'+escape(p.name)+'"><span>'+(i+1)+'</span></span>'));
      located.forEach(v=>add(v.point,'<span class="map-pin voice-pin" data-voice="'+escape(v.id)+'" style="--pin:'+topics[v.category]+'" title="'+escape(v.place)+'"><span></span></span>'));
      host.innerHTML=surface([...stacks.values()].map(s=>'<div class="map-pin-stack" style="'+mapPosition(s.point)+'">'+s.pins+'</div>').join(''));
      host.querySelector('.survey-map').setAttribute('aria-label','Live map of Midwood with '+located.length+' field '+(located.length===1?'note':'notes'));
      host.querySelector('.survey-map').setAttribute('role','group');
    }
    const onScreen=new Set(feedOrder.length?Array.from({length:Math.min(shown(),feedOrder.length)},(_,i)=>feedOrder[(feedAt+i)%feedOrder.length].id):[]);
    host.querySelectorAll('.voice-pin').forEach(pin=>{
      const lit=onScreen.has(pin.dataset.voice);
      pin.classList.toggle('lit',lit);pin.classList.toggle('fresh-pin',lit && pin.dataset.voice===freshId);
    });
    const caption=main.querySelector('#map-caption');
    caption.textContent='Live map · '+places.length+' journal places · '+located.length+' field '+(located.length===1?'note':'notes');
  }
  function paintVoices(){
    const row=main.querySelector('#voice-row');
    if(!row)return;
    const n=feedOrder.length, count=Math.min(shown(),n), extra=n>shown()?1:0;
    row.style.setProperty('--shown',String(Math.max(count,1)));
    // One card waits off to the right, ready to slide in.
    row.innerHTML=Array.from({length:count+extra},(_,i)=>{const v=feedOrder[(feedAt+i)%n];return voiceCard(v,v.id===freshId);}).join('');
    const pos=main.querySelector('#voice-position');
    pos.textContent=n>shown()?(feedAt+1)+(shown()>1?'–'+((feedAt+shown()-1)%n+1):'')+' of '+n:'';
    paintProjectorMap();
  }
  // A pausable clock; the red line underneath shows how long until the next move.
  function stopClock(){clearTimeout(clockTimer);clockTimer=undefined;barMotion?.cancel();barMotion=undefined;}
  function runClock(fresh=true){
    clearTimeout(clockTimer);
    if(feedOrder.length<=shown()){stopClock();return;}
    if(fresh)clockLeft=voiceTime;
    if(fresh || !barMotion){
      barMotion?.cancel();
      const bar=main.querySelector('#voice-bar');
      if(bar && !reducedTravel.matches)barMotion=bar.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:voiceTime,easing:'linear',fill:'forwards'});
    }
    if(!playing){barMotion?.pause();return;}
    barMotion?.play();
    clockStarted=performance.now();
    clockTimer=setTimeout(advanceVoices,clockLeft);
  }
  function feedPlayback(on){
    if(!main.querySelector('#voice-row'))return;
    if(on)runClock(false);
    else if(clockTimer){clearTimeout(clockTimer);clockTimer=undefined;clockLeft=Math.max(0,clockLeft-(performance.now()-clockStarted));barMotion?.pause();}
  }
  function advanceVoices(){
    const row=main.querySelector('#voice-row');
    if(!row || feedOrder.length<=shown())return;
    const done=()=>{feedAt=(feedAt+1)%feedOrder.length;if(freshId && !feedOrder.slice(feedAt,feedAt+shown()).some(v=>v.id===freshId))freshId='';paintVoices();runClock();};
    if(reducedTravel.matches){done();return;}
    const step=row.firstElementChild.getBoundingClientRect().width+parseFloat(getComputedStyle(row).columnGap||0);
    row.animate([{transform:'none'},{transform:'translateX(-'+step+'px)'}],{duration:800,easing:'cubic-bezier(.65,0,.35,1)'}).onfinish=done;
  }
  function updateFeed(){
    const row=main.querySelector('#voice-row');
    if(!row)return;
    wallStatus();
    const list=[...voices.values()].sort((a,b)=>String(b.created).localeCompare(String(a.created)));
    main.querySelector('#feed-count').textContent=list.length?' · '+list.length+(list.length===1?' voice':' voices'):'';
    const first=!feedOrder.length, fresh=first?undefined:list.find(v=>!shownVoices.has(v.id));
    const firstShown=feedOrder[feedAt]?.id;
    list.forEach(v=>shownVoices.add(v.id));
    if(!list.length){feedOrder=[];stopClock();row.innerHTML='<li class="voice voice-first"><p class="voice-text">Be the first voice tonight.</p><small>Scan the code and choose Add your voice.</small></li>';row.style.setProperty('--shown','1');paintProjectorMap();paintPoll();return;}
    feedOrder=list;
    // A new note goes straight to the front; otherwise the row carries on where it was.
    if(fresh){freshId=fresh.id;feedAt=list.indexOf(fresh);}
    else feedAt=Math.max(0,list.findIndex(v=>v.id===firstShown));
    paintVoices();
    if(fresh && !reducedTravel.matches)row.querySelector('.fresh')?.animate([{opacity:0,transform:'translateY(1.2rem) scale(.97)'},{opacity:1,transform:'none'}],{duration:700,easing:'cubic-bezier(.2,.8,.2,1)'});
    if(first || fresh)runClock();
    paintPoll();
  }
  // The room poll: every voice is a choice, and each Appreciate on a phone is a vote for it.
  // The five most backed voices show as bars that grow and change places as backing arrives.
  function paintPoll(){
    const host=main.querySelector('#poll-bars');
    if(!host)return;
    const list=[...voices.values()].sort((a,b)=>b.likes-a.likes||String(b.created).localeCompare(String(a.created))).slice(0,5);
    const total=[...voices.values()].reduce((n,v)=>n+v.likes,0), top=Math.max(1,...list.map(v=>v.likes));
    const before=new Map([...host.children].map(li=>[li.dataset.id,{top:li.getBoundingClientRect().top,likes:Number(li.dataset.likes)}]));
    host.innerHTML=list.map((v,i)=>'<li data-id="'+escape(v.id)+'" data-likes="'+v.likes+'" style="--voice:'+(topics[v.category]||'var(--red)')+';--share:'+(v.likes/top)+'"><span class="poll-rank">'+(i+1)+'</span><span class="poll-text">“'+escape(v.text.length>170?v.text.slice(0,167)+'…':v.text)+'”</span><span class="poll-bar"><i></i></span><b>'+v.likes+'</b></li>').join('');
    main.querySelector('#poll-total').textContent=!voices.size?'The poll starts with the first voice.':total?total+(total===1?' backing':' backings')+' from the room · '+voices.size+(voices.size===1?' voice':' voices'):'No backing yet. Be the first to back a voice.';
    // Whole sentences wrap; if five no longer fit the panel, show fewer rather than cut them.
    const panel=main.querySelector('.poll-card');
    while(host.children.length>2 && panel.scrollHeight>panel.clientHeight+1)host.lastElementChild.remove();
    if(reducedTravel.matches)return;
    // Slide rows from where they were, so a voice can be seen climbing.
    host.querySelectorAll('li').forEach(li=>{
      const was=before.get(li.dataset.id);
      if(!was){li.animate([{opacity:0},{opacity:1}],{duration:500});return;}
      const dy=was.top-li.getBoundingClientRect().top;
      if(dy)li.animate([{transform:'translateY('+dy+'px)'},{transform:'none'}],{duration:700,easing:'cubic-bezier(.2,.8,.2,1)'});
      if(Number(li.dataset.likes)>was.likes)li.querySelector('b').animate([{transform:'scale(1.6)',color:'var(--red)'},{transform:'none'}],{duration:800});
    });
  }
  // Map and poll take turns on the right every twenty seconds; Pause holds the current one.
  const sideTime=20000;
  let sideTimer;
  function showSide(which){
    const side=main.querySelector('.projector-side');
    if(!side)return;
    side.dataset.show=which;
    side.querySelectorAll('[data-side]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.side===which)));
  }
  function bindSides(){
    clearInterval(sideTimer);
    const side=main.querySelector('.projector-side');
    side.querySelectorAll('[data-side]').forEach(b=>b.onclick=()=>{showSide(b.dataset.side);bindSides();});
    sideTimer=setInterval(()=>{
      const now=main.querySelector('.projector-side');
      if(!now){clearInterval(sideTimer);return;}
      if(playing && !document.hidden)showSide(now.dataset.show==='map'?'poll':'map');
    },sideTime);
  }
  let toolsTimer;
  function bindProjector(){
    const view=main.querySelector('.projector'), full=main.querySelector('#projector-full');
    const wake=()=>{view.classList.add('awake');clearTimeout(toolsTimer);toolsTimer=setTimeout(()=>view.classList.remove('awake'),2500);};
    view.addEventListener('pointermove',wake);view.addEventListener('pointerdown',wake);wake();
    const label=()=>{full.textContent=document.fullscreenElement?'Exit full screen':'Full screen';};
    full.onclick=()=>{document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.().catch(()=>{});};
    document.onfullscreenchange=label;label();
    shownVoices.clear();feedOrder=[];feedAt=0;freshId='';stopClock();
    bindSides();
  }
  function startSampleFeed(){
    // Local preview only: shows how notes will move on the screen. Nothing is saved or sent.
    if(!['127.0.0.1','localhost'].includes(location.hostname) || !new URLSearchParams(location.search).has('sample'))return;
    feedSample=true;
    const at=minutes=>new Date(Date.now()-minutes*60000).toISOString();
    const samples=[
      ['The deck over the tracks at Newkirk is where I run into people from my building.','Newkirk Plaza · 40.6351, -73.9628','Gathering',40],
      ['I wait for the B68 here every morning. Somewhere to sit out of the sun would help.','',null,33],
      ['Crossing Flatbush at Hillel feels rushed when the light changes.','Hillel Plaza · 40.63262, -73.94805','Walking & transit',25],
      ['The library plaza on Avenue J is my after-school spot with my kids.','Avenue J · 40.6254, -73.9605','Care & upkeep',18],
      ['Could the next assembly visit Cortelyou Road on a market day?','',null,9],
      ['The benches outside the Kings Highway station are always full by noon.','',null,52],
      ['Wider sidewalks on Avenue M would make room for strollers and shopping carts.','Avenue M · 40.6222, -73.9590','Access',47],
      ['We need more trash cans near the plaza after weekend markets.','Newkirk Plaza · 40.6351, -73.9628','Care & upkeep',4]
    ];
    samples.forEach(([text,location,tag,ago],i)=>addVoice({id:'sample-'+i,type:'text',text,location,tags:tag?[tag]:[],name:'Sample neighbor',created:at(ago),sample:true,likes:[6,4,9,2,0,3,5,1][i]||0}));
    setInterval(()=>{
      if(!onWall() || !playing)return;
      const pool=[...voices.values()].filter(v=>v.sample), pick=pool[Math.floor(Math.random()*pool.length)];
      if(pick){pick.likes++;paintPoll();}
    },2500);
    let next=0;
    const arrivals=['Shade on the benches by the station would make a big difference in July.','I meet my neighbors at the corner store on East 16th more than anywhere else.'];
    const timer=setInterval(()=>{
      if(!onWall() || next>=arrivals.length){clearInterval(timer);return;}
      addVoice({id:'sample-new-'+next,type:'text',text:arrivals[next++],name:'Sample neighbor',created:new Date().toISOString(),sample:true});updateFeed();
    },20000);
  }
  function showBoard(projecting=false) {
    main.innerHTML=projecting?projectorView():board.innerHTML;
    if(!projecting){
      const tab=main.querySelector('.wall-folder-tab');
      const pages=main.querySelector('#home-folder-pages');
      tab.onclick=()=>{
        pages.hidden=!pages.hidden;
        tab.setAttribute('aria-expanded',String(!pages.hidden));
        tab.setAttribute('aria-label',(pages.hidden?'Open':'Close')+' Assembly 001 folder');
        tab.querySelector('span').textContent=pages.hidden?'+':'−';
      };
    }
    if(projecting){
      const pause=main.querySelector('#projector-play');
      const label=()=>{pause.textContent=playing?'Pause':'Play';};
      pause.onclick=()=>{playing=!playing;label();feedPlayback(playing);};
      label();bindProjector();if(!feedSample)startSampleFeed();updateFeed();return;
    }
    const art=main.querySelector('#desk-image'),play=main.querySelector('#poster-play'),playLabel=['Pause rotation','Play rotation'];
    function turn(step){
      posterIndex=(posterIndex+step+posters.length)%posters.length;
      const [file,title,alt]=posters[posterIndex];
      art.src=media+file;art.alt=title+'. '+alt;
      main.querySelector('#poster-original').href=art.src;
      main.querySelector('#desk-caption').textContent=title;
      main.querySelector('#poster-count').textContent=(posterIndex+1)+' / '+posters.length;
    }
    function schedule(){
      clearInterval(posterTimer);
      play.textContent=playing?playLabel[0]:playLabel[1];
      feedPlayback(playing);
      if(playing)posterTimer=setInterval(()=>{if(!document.hidden)turn(1)},7000);
    }
    main.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{turn(Number(b.dataset.step));schedule()});
    play.onclick=()=>{playing=!playing;schedule()};
    turn(0);schedule();
    main.querySelector('.present-board').onclick=()=>{document.documentElement.requestFullscreen?.().catch(()=>{});};
    main.querySelector('#wall-surface').innerHTML=surface('')+sourceLine();
    const filter=main.querySelector('#wall-filter');
    filter.innerHTML=choices([['','All pins'],['Journal','Journal'],...Object.keys(topics).map(t=>[t,t])]);
    const reader=main.querySelector('#wall-reader');
    let chosen;
    const closeReader=()=>{reader.hidden=true;chosen?.focus({preventScroll:true});};
    reader.addEventListener('keydown',e=>{if(e.key==='Escape')closeReader()});
    main.querySelector('#wall-surface').onclick=event=>{
      const pin=event.target.closest('.map-pin');
      if(!pin || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
      const p=items().find(item=>pin.hash===fileHref(item.category==='Journal'?'journal':'fieldnotes',item.category==='Journal'?item.id:'pin-'+item.id));
      if(!p)return;
      event.preventDefault();chosen=pin;
      reader.innerHTML='<button type="button" aria-label="Close map pin">×</button><strong>'+escape(p.name)+'</strong><small>'+escape(p.category)+'</small><p>'+escape(p.body||p.note)+'</p><a class="under" href="'+pin.hash+'" '+(connected()?'target="_blank" rel="noopener"':'')+'>'+ (p.category==='Journal'?'Open journal page':'Open field note')+'</a>';
      reader.hidden=false;reader.querySelector('button').onclick=closeReader;
      reader.focus({preventScroll:true});
    };
    filter.onchange=()=>{reader.hidden=true;updateWall()};
    updateWall();
  }
  function crumbs(inFolder, current) {
    const items = ['<a href="#/home">Home</a>'];
    items.push(inFolder?'<a href="#/sessions">Sessions</a>':'<span aria-current="page">Sessions</span>');
    if(inFolder) items.push(current ? '<a href="'+fileHref()+'">Room to gather</a>' : '<span aria-current="page">Room to gather</span>');
    if(current) items.push('<span aria-current="page">'+current+'</span>');
    return '<nav class="trail" aria-label="Breadcrumb">'+items.join('<span aria-hidden="true">/</span>')+'</nav>';
  }
  function collection() {
    return '<div class="wrap collection">'+crumbs(false,'')+
      intro('B// SESSION COLLECTION','Sessions<em>.</em>','Choose a gathering to open its project folder. Each folder keeps the research, photographs and conversation with the session they belong to.')+
      `<a class="catalog-folder" href="${fileHref()}"><span class="catalog-tab">ASSEMBLY 001</span>
      ${sessionCollage()}<div><span class="tag">Planned gathering</span><h2>Midwood.</h2>
      <p>Room to gather · A neighborhood mixer and public-space conversation.</p><p class="catalog-date">December 15, 2026 · 6:00–7:45 pm ET · Cortelyou Brooklyn Public Library</p>
      <strong class="file-action">Open Midwood folder</strong></div></a>
      <nav class="session-entry-links" aria-label="Ways to participate in Midwood">
        <a class="map-entry-link" href="${fileHref('map')}"><strong>Explore anytime</strong><span>Open the street map →</span></a>
        <a class="map-entry-link" href="${fileHref('assembly')}"><strong>At the session start</strong><span>Open the assembly →</span></a>
      </nav>${nextAssembly}<div id="more-sessions"></div><section class="committee-access" id="committee-access"></section></div>`;
  }
  function folderNavigation(root, tabs, section) {
    const links=tabs.filter(([key])=>key && key!=='assembly')
      .map(([key,title])=>`<a href="${root}/${key}" ${section===key?'aria-current="page"':''}>${title}</a>`).join('');
    const assembly=tabs.some(([key])=>key==='assembly');
    return `<nav class="dossier-tabs" aria-label="Session materials">
      <div class="folder-group anytime" role="group" aria-label="Explore anytime"><strong class="folder-timing" aria-hidden="true">Explore anytime</strong><div class="folder-links">${links}</div></div>
      ${assembly?`<a class="assembly-tab" href="${root}/assembly" ${section==='assembly'?'aria-current="page"':''}>
        <span class="assembly-when">When we meet</span><strong>${section==='assembly'?'Assembly':'Open Assembly'}</strong><span class="assembly-arrow" aria-hidden="true">→</span></a>`:''}</nav>`;
  }
  function folder(section, body) {
    const active = sections.find(([key])=>key===section);
    return `<div class="wrap dossier">${crumbs(true,section ? active[1] : '')}
      <div class="dossier-bar"><div><span>B// Assembly 001</span><strong>Room to gather</strong></div><a href="${fileHref()}" ${section===''?'aria-current="page"':''}>About the session</a></div>
      ${folderNavigation(fileHref(),sections,section)}
      <div class="dossier-sheet">${body}</div></div>`;
  }
  const proposalPath = '/sessions/assembly-002';
  const suggestion = { place:'', reason:'' };
  function proposalFolder(section) {
    const root = '#'+proposalPath;
    const writing = section==='suggest';
    const heading = 'B// Assembly 002';
    const sheet = writing
      ? intro('PLACE SUGGESTION','Suggest a <em>place.</em>','Tell the Urbanism Committee where to look. You can review your suggestion in your email app before sending it.')+
        `<form class="proposal-form"><label for="proposal-place">Place or nearest cross streets</label>
        <input id="proposal-place" name="place" required maxlength="160" autocomplete="off">
        <label for="proposal-reason">What should we notice there? (optional)</label>
        <textarea id="proposal-reason" name="reason" rows="4" maxlength="1200"></textarea>
        <button class="primary" type="submit">Open email draft</button></form>`
      : intro('ABOUT THE NEXT ASSEMBLY','Which place should we <em>explore next?</em>','Think of a corner you cross, a plaza where you linger, or a gathering place more neighbors should know.')+
        `<p>The location and date for Assembly 002 are open. Suggest a place in your neighborhood and tell us what makes it worth a closer look.</p>
        <a class="primary" href="${root}/suggest">Write a place suggestion</a>`;
    const tabs = [['','About this assembly'],['suggest','Place suggestion']];
    main.innerHTML = `<div class="wrap dossier"><nav class="trail" aria-label="Breadcrumb"><a href="#/home">Home</a> / <a href="#/sessions">Sessions</a> / ${writing?'<a href="'+root+'">Assembly 002</a> / <span aria-current="page">Place suggestion</span>':'<span aria-current="page">Assembly 002</span>'}</nav>
      <div class="dossier-bar"><div><span>${heading}</span><strong>Where next?</strong></div></div>
      <nav class="dossier-tabs" aria-label="Assembly 002 materials"><div class="folder-group"><strong class="folder-timing">Explore anytime</strong><div class="folder-links">
      ${tabs.map(([key,label])=>`<a href="${root}${key?'/'+key:''}" ${section===key?'aria-current="page"':''}>${label}</a>`).join('')}
      </div></div></nav><section class="dossier-sheet">${sheet}</section></div>`;
    if (!writing) return;
    const form = main.querySelector('.proposal-form');
    for (const key of Object.keys(suggestion)) form.elements[key].value = suggestion[key];
    form.addEventListener('input', () => {
      suggestion.place = form.elements.place.value;
      suggestion.reason = form.elements.reason.value;
      form.elements.place.setCustomValidity('');
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      const place = form.elements.place.value.trim();
      if (!place) {
        form.elements.place.setCustomValidity('Enter a place or cross streets.');
        form.elements.place.reportValidity();
        return;
      }
      const reason = form.elements.reason.value.trim();
      const body = 'The place I suggest: '+place+(reason?'\n\nWhat I would like us to notice: '+reason:'');
      location.href = 'mailto:'+email+'?subject=Assembly%20002%20place%20suggestion&body='+encodeURIComponent(body);
    });
  }
  function overview() {
    return `<div class="brief"><div>${kicker('ABOUT THE SESSION')}<h1 class="page-title">Room to <em>gather.</em></h1>
      <p class="lede">A neighborhood mixer and public-space conversation. Bring a place you know, mark it on the shared map and tell your neighbors what makes it work.</p>
      <dl class="factlist"><div><dt>Status</dt><dd>Planned assembly</dd></div><div><dt>When</dt><dd>Tuesday, December 15, 2026<br>6:00–7:45 pm, New York time</dd></div>
      <div><dt>Where</dt><dd>Cortelyou Brooklyn Public Library<br><a class="under" target="_blank" rel="noopener" href="https://www.google.com/maps/place/Brooklyn+Public+Library+-+Cortelyou+Branch/@40.6408228,-73.9660138,21z/data=!4m15!1m8!3m7!1s0x89c25b31302f5b9f:0xd624ee91ddc9b973!2s1305+Cortelyou+Rd,+Brooklyn,+NY+11226!3b1!8m2!3d40.6408136!4d-73.9659718!16s%2Fg%2F11bw3zt487!3m5!1s0x89c25b3130a8f089:0x439826a055992076!8m2!3d40.6407953!4d-73.9659493!16s%2Fg%2F1v8gcz8t">1305 Cortelyou Rd. at Argyle Rd., Brooklyn, NY 11226</a></dd></div></dl>
      <div class="actions"><a class="primary" href="${fileHref('assembly')}">Start with the assembly</a><a class="under" href="${fileHref('map')}">Explore the map anytime</a></div></div>
      <div>${sessionCollage(true)}<a class="under" href="${media}event-poster.svg">View the Assembly 001 event poster</a></div></div>
      <section class="file-samples"><h2>Inside this folder</h2><div class="samples-grid">
      ${[['journal','newkirk.webp','Journal','Three illustrated place studies'],['atlas','neighborhood-map.webp','Atlas','Maps and original research walls'],['assembly','hillel.webp','Assembly','Discussion and site photographs']].map(([key,img,title,caption])=>`<a href="${fileHref(key)}"><img loading="lazy" src="${media}${img}" alt=""><div><strong>${title}</strong><span>${caption}</span></div></a>`).join('')}
      </div></section>`;
  }
  function photos(id) {
    const current = places.find(p=>p.id===id) || places[0];
    const at=places.indexOf(current);
    const next=places[(at+1)%places.length], previous=places[(at+places.length-1)%places.length];
    return '<h2 class="feature-head" id="assembly-photos">Site photographs</h2>'+
      `<div class="photo-view"><figure class="plate">${image(current,false)}<figcaption>${current.credit}</figcaption></figure>
      <section><div class="sheet-label">Photograph <span>${at+1} / ${places.length}</span></div><h2>${current.name}</h2>
      <p>${current.summary}</p><a class="under" href="${fileHref('journal',current.id)}">Read the journal page</a>
      <div class="photo-controls"><a href="${fileHref('assembly',previous.id)}">Previous photo</a><a href="${fileHref('assembly',next.id)}">Next photo</a></div>
      <nav class="contact-sheet" aria-label="Choose a site photo">${places.map(p=>`<a href="${fileHref('assembly',p.id)}" ${p===current?'aria-current="page"':''}><img src="${media}${p.image}" alt=""><span>${p.name}</span></a>`).join('')}</nav></section></div>`;
  }
  function guide(id) {
    const p = places.find(place => place.id === id) || places[0];
    const index = places.indexOf(p);
    const tabs = places.map(place => `<a href="${fileHref("journal",place.id)}" ${place===p?'aria-current="page"':''}>${place.name}</a>`).join('');
    const neighbor = (offset,label) => {
      const target=places[index+offset];
      return target ? `<a href="${fileHref("journal",target.id)}">${label}</a>` : '<span></span>';
    };
    return (intro('B// FIELDWORK','Midwood <em>field journal.</em>',
      'Open a place tab, turn through the field pages and keep your own observations in the notepad.')+
      `<div class="journal-cover"><nav class="guide-picker folder-tabs" aria-label="Choose a journal page">${tabs}<a class="pad-tab" href="${fileHref("fieldnotes","notepad")}">My notepad</a></nav>
      <article class="spread"><div class="rings" aria-hidden="true"></div>
      <div class="journal-photo"><div class="sheet-label">Field guide <span>Midwood</span></div>
      <figure class="plate">${image(p,false)}<figcaption>${p.credit}</figcaption></figure>
      <div class="sheet-label bottom-label">B// Fieldwork <span>Brooklyn</span></div></div>
      <section class="journal-text detail"><div class="sheet-label">${p.topic}<span>${String(index+1).padStart(2,'0')} / 03</span></div>
      <h2>${p.name}</h2><p>${p.summary}</p><p>${p.body}</p>
      <div class="prompt"><b>In the margin</b><p>${p.prompt}</p></div>
      <div class="actions"><a class="primary" href="${fileHref("map",p.id)}">Find on session map</a><a class="under" href="${fileHref("fieldnotes",p.id)}">Write about this place</a></div>
      <p class="source-line">Source · <a href="${p.url}">${p.source}</a></p></section></article>
      <nav class="page-turn" aria-label="Turn journal pages">${neighbor(-1,'Previous page')}<span>Page ${index+1} of 3</span>${neighbor(1,'Next page')}</nav></div>
      `);
  }
  const pillars = [
      ['The Right to the City','Henri Lefebvre, 1968','Collective power to shape urban life.','Who gets to decide what happens to the places we share?'],
      ['The Everyday City','Jane Jacobs, 1961','Sidewalks, encounters, local knowledge.','Where do you stop to talk on a walk you make every day?'],
      ['Spatial Justice','Edward Soja, 2010','Who benefits? Who is excluded?','Who can use this space comfortably, and what gets in the way for others?'],
      ['Collective Knowledge','Kevin Lynch, 1960','Mapping how people perceive place.','What landmark would you use to give a neighbor directions?'],
      ['Meaningful Participation','Sherry Arnstein, 1969','Public input must influence decisions.','What decision should residents help make, and how will they hear what happened?']
    ];
  const streetStops = [
    ['The bench',90,'I take my sketchbook out here. The first thing I draw is the bench. Then I trace the patch of shade that makes someone want to sit on it. Who chose to put it here, and who gets a say if it moves?'],
    ['The storefront',285,'Under the shop awning, I pause to greet two neighbors. A brief encounter can tell us something a street plan misses. Our field notes make room for those everyday observations.'],
    ['The crossing',435,'At the curb I watch a neighbor steer a stroller down the ramp. A few inches of level change can shape an entire route. We ask who can cross comfortably and where the street makes that harder.'],
    ['The landmark',642,'I give directions by pointing to the rooftop water tank. On a shared map, neighbors can record the landmarks they use to find their way.'],
    ['The meeting room',838,'I reach a room where neighbors are gathered around a map. Which crossing should the committee study next? Our aim is to record what residents ask for and return to those priorities.']
  ];
  function guideDrawing(){
    return `<svg aria-hidden="true" viewBox="0 -5 44 75"><g stroke="#382d23" stroke-linecap="round" stroke-linejoin="round">
        <g class="walk-leg back"><path fill="#665a4a" d="M17 38l9 1 1 12 7 10-4 3-10-12z"/><path fill="#302d29" d="M30 62l4-2 4 3 3 1-1 2-9-1z"/></g>
        <g class="walk-leg front"><path fill="#484b43" d="M13 37l10 2-4 15-8 10-4-2 7-13z"/><path fill="#322f2b" d="M7 61l5 2 4 2 1 2H4z"/></g>
        <path fill="#6d7460" d="M13 18q5-5 10 0l4 12-1 12q-8 2-16-1l1-14z"/><path fill="none" d="M14 36l6 1m-8 3l10 1"/>
        <path fill="#b27a50" d="M17 8q0-5 7-4 5 1 4 6l3 3-3 1q0 5-6 4l-4-2z"/>
        <path fill="#382d23" d="M17 7l7-1-2 4-3 1 1 4-3-1z"/><g class="walk-cap">
          <path fill="#a62232" d="M12.5 7.4l.5-5.9q.4-4.8 7.9-5.2 6.6-.3 9 4.5l1.1 5.3-9.1 1.8z"/>
          <path fill="none" stroke="#d57272" stroke-width=".6" d="M15.4.7q1-2.2 3.6-2.9"/>
          <path fill="#7c1d2a" stroke-width=".8" d="M12.5 7.4q9.1-2 18.5-2.2l7 .3q2.1.4.3 1.5l-7.1 1.4-4.5-.9-14.2 1.1z"/>
          <text x="21.8" y="4.5" text-anchor="middle" fill="#fff9e9" stroke="none" font-family="Figtree,Arial,sans-serif" font-size="6.3" font-weight="800" textLength="16.1" lengthAdjust="spacingAndGlyphs">AIA BK</text>
        </g>
        <path fill="none" d="M22 10l4-.2m0-.8h3l-.4 2.2h-2.5z"/><path stroke="#cf982f" stroke-width="1.7" d="M17 12l4-4"/>
        <path fill="#ad2527" d="M16 16l8 2-1 3-5-1-8 9-3-2 8-8z"/>
        <path stroke="#4b3929" stroke-width="2" d="M23 20L12 35"/><path fill="#c39c69" d="M6 30l12 2-1 11-12-2z"/><path fill="#d9b887" d="M6 30l12 2-1 5-11-2z"/>
        <g class="walk-arm"><path fill="#dca87e" d="M25 27l7-1 3-2 1 1-2 2 3-1 .4 2-4 2-8 1z"/><path fill="#747b66" d="M18 20q3-2 5 1l3 6-1 5-5-3z"/></g>
      </g></svg>`;
  }
  function walkOpening(){
    return `<section class="about-walk field-book" data-panel aria-label="Midwood field sketchbook"><div class="journal-volume"><svg class="journal-wire" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="binding-metal" x1="0" x2=".35" y1="0" y2="1">
            <stop stop-color="#303331"/><stop offset=".23" stop-color="#95978b"/><stop offset=".36" stop-color="#eee8d4"/><stop offset=".53" stop-color="#73776e"/><stop offset=".8" stop-color="#44473e"/><stop offset="1" stop-color="#a9a798"/>
          </linearGradient>
          <pattern id="journal-coils" width="42" height="33" patternUnits="userSpaceOnUse">
            <ellipse cx="32" cy="22" rx="5.5" ry="5" fill="#ad9b79"/>
            <ellipse cx="32" cy="21.5" rx="4.1" ry="3.7" fill="#322e29"/>
            <path d="M15 6C1 4 1 13 9 18S27 26 33 23" fill="none" stroke="#291f24" stroke-width="5.5" opacity=".40"/>
            <path d="M15 4C2 2 1 11 9 16S27 24 32 21.5" fill="none" stroke="#393b33" stroke-width="5" stroke-linecap="round"/>
            <path d="M15 4C2 2 1 11 9 16S27 24 32 21.5" fill="none" stroke="url(#binding-metal)" stroke-width="3.5" stroke-linecap="round"/>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#journal-coils)"/>
      </svg><header class="book-cover">
      <div class="cover-imprint"><img src="${media}borough.svg" width="80" height="80" alt="B// Borough"><span>AIA Brooklyn<br>Urbanism Committee</span></div>
      <div class="cover-title"><span>Midwood field sketchbook</span><h1>Who gets to linger <em>on this block?</em></h1></div>
      <div class="cover-guide"><img class="cover-art" src="${media}hero.webp" width="986" height="529" alt="Neighbors gather around a red table to mark places on a street map."><div class="cover-voice"><div class="guide-portrait" role="img" aria-label="Your illustrated AIA Brooklyn guide">${guideDrawing()}</div><p>“I drew the bench first. Then I noticed the shade. Which one made me stop?”</p></div></div>
      <div class="cover-actions"><button type="button" class="guide-start" aria-expanded="false" aria-controls="neighborhood-walk">Take the walk <span aria-hidden="true">→</span></button><a href="${fileHref()}">Open the Midwood folder</a></div>
      </header>${streetWalk()}
      <section class="journal-back" hidden aria-labelledby="journal-end-title">
        <div class="back-imprint"><img src="${media}borough.svg" alt="B// Borough" width="64" height="64"><span>AIA Brooklyn<br>Urbanism Committee</span></div>
        <div class="back-invitation"><h2 id="journal-end-title" tabindex="-1">Join a session.</h2>
          <p>Bring a question from the walk to a neighborhood assembly.</p>
          <a class="back-sessions" href="#/sessions">Go to Sessions <span aria-hidden="true">→</span></a></div>
        <div class="back-controls"><button type="button" data-back-previous>← Previous stop</button><button type="button" data-front-cover>Front cover</button></div>
      </section></div></section>`;
  }
  const streetDetails=[
      ['A seat in the shade',12,66,95,198],
      ['The awning edge',265,310,323,157],
      ['Curb to crossing',402,457,477,205],
      ['A shared landmark',631,665,615,31],
      ['A map on the wall',757,813,795,171]
    ];
  const streetCrops=['18 135 115 70','245 143 116 70','359 153 120 73','555 5 108 66','754 127 165 101'];
  function walkLeaves(){
    return streetStops.map(([place,,story],at)=>{
      const [title,credit]=pillars[at];
      const [annotation]=streetDetails[at];
      return `<div class="journal-leaf"${at===0?'':' inert aria-hidden="true"'}><figure class="walk-study"><div class="book-detail-window">${at===0?'<img src="'+media+'bench-field-study.svg" width="460" height="285" alt="Bench study with notes on the shade and cast-iron feet.">':'<svg aria-hidden="true" viewBox="'+streetCrops[at]+'"><image href="'+media+'neighborhood-section.svg?v=39ef25bfa0" width="940" height="240"/></svg>'}</div><figcaption>${annotation}<button type="button" class="guide-zoom" aria-pressed="false">Close-up</button></figcaption></figure><div class="walk-study-text"><div class="sheet-label">Stop ${at+1} of 5 · ${place}<span>${credit}</span></div><h2>${title}</h2><p>${story}</p></div></div>`;
    }).join('');
  }
  function streetWalk(){
    return `<section id="neighborhood-walk" class="street-walk" inert aria-hidden="true" aria-label="Illustrated neighborhood walk">
      <div class="walk-caption"><h1 class="open-book-title" tabindex="-1">Walk with an AIA Brooklyn member</h1><div class="book-tools"><button type="button" class="walk-play"></button><button type="button" class="book-close" title="Close book">Close book</button></div></div>
      <div class="walk-viewport"><div class="walk-canvas"><div class="walk-elevation"><img src="${media}neighborhood-section.svg?v=39ef25bfa0" width="940" height="240" alt="An imagined Brooklyn block in sectional elevation, from a bench and shopfront across a street to a water tank and a cutaway meeting room.">
      <svg class="walk-atmosphere" viewBox="0 0 940 240" aria-hidden="true">
        <g class="walk-birds" fill="none" stroke="#586456" stroke-width="1.3" stroke-linecap="round">
          <path d="M0 0q4-2 6 1 1-4 6-5m8 8q3-2 5 1 2-4 5-4m-17 9q3-2 5 1 1-3 5-4"/>
        </g>
        <g class="walk-falling-leaf"><path d="M-3 0q2-4 7-3-1 5-7 3" fill="#937d4f"/><path d="m-4 1 6-3" stroke="#635e40" stroke-width=".7"/></g>
        <g transform="translate(345 170)"><g class="walk-shop-sign"><path d="M-4 5 0 0l4 5" fill="none" stroke="#645847" stroke-width=".75"/><rect x="-5" y="5" width="10" height="6" rx=".6" fill="#eee1c4" stroke="#695c49" stroke-width=".6"/><path d="M-3 8h6" stroke="#995848"/></g></g>
        <circle class="walk-signal" cx="371.5" cy="149.8" r="1.8" fill="#bdd6a3"/>
        <path class="walk-lamp" d="M849 160h14l13 31h-40z" fill="#f9d38b" opacity=".3"/>
      </svg>
      <svg class="walk-detail-line" viewBox="0 0 940 240" aria-hidden="true"><path/><circle r="2.4"/><text/></svg>
      <div class="walk-person" role="img" aria-label="AIA Brooklyn member wearing a red AIA BK cap">${guideDrawing()}</div>
      </div><div class="walk-stops">${streetStops.map(([place,x],i)=>`<button type="button" style="left:${100*x/940}%" data-stop="${i}" aria-label="Stop ${i+1}, ${place}"><b>${i+1}</b>${place}</button>`).join('')}</div></div></div>
      <div class="welcome-sheet"><div class="welcome-reading" aria-live="polite" aria-atomic="true">${walkLeaves()}</div>
      <div class="welcome-controls"><button type="button" data-turn="-1" aria-label="Previous page">←</button><button type="button" data-turn="1">Next stop →</button><a href="#/sessions">Browse assemblies →</a></div></div></section>`;
  }
  function bindStreetWalk(dialog,saved){
    const canvas=dialog.querySelector('.walk-canvas');
    const leaves=canvas.closest('.street-walk').querySelectorAll('.journal-leaf');
    const walker=canvas.querySelector('.walk-person'), play=dialog.querySelector('.walk-play');
    const stops=dialog.querySelectorAll('.walk-stops button');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const elevation=canvas.querySelector('.walk-elevation');
    let at=-1, timer, strideTimer;
    function pause(){
      clearInterval(timer);timer=undefined;play.textContent='Play walk';play.title='Play walk';canvas.dataset.playing='false';
      dialog.querySelector('.welcome-reading').setAttribute('aria-live','polite');
    }
    function paintStop(at){
      const [,x]=streetStops[at];
      const [annotation,left,elbow,px,py]=streetDetails[at];
      const leader=canvas.querySelector('.walk-detail-line');
      leader.querySelector('path').setAttribute('d',`M${left} 31H${elbow}L${px} ${py}`);
      const dot=leader.querySelector('circle');dot.setAttribute('cx',px);dot.setAttribute('cy',py);
      const label=leader.querySelector('text');label.setAttribute('x',left);label.setAttribute('y',26);label.textContent=annotation;
      canvas.dataset.scene=String(at+1);
      walker.style.left=100*x/940+'%';
      walker.dataset.stop=String(at+1);
      walker.classList.add('walking');clearTimeout(strideTimer);
      strideTimer=setTimeout(()=>walker.classList.remove('walking'),1250);
      stops.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===at)));
      leaves.forEach((leaf,i)=>{
        leaf.inert=i!==at;
        if(i===at)leaf.removeAttribute('aria-hidden');else leaf.setAttribute('aria-hidden','true');
      });

    }
    function start(){
      clearInterval(timer);
      play.textContent='Pause walk';play.title='Pause walk';canvas.dataset.playing='true';
      dialog.querySelector('.welcome-reading').setAttribute('aria-live','off');
      timer=setInterval(()=>{
        if(document.hidden)return;
        turnTo(at+1);
      },7000);
    }
    function chooseStop(index){
      turnTo(index);
      if(timer)start();
    }
    elevation.onclick=event=>{
      const bounds=elevation.getBoundingClientRect();
      const x=(event.clientX-bounds.left)*940/bounds.width;
      // Use the building and curb edges as the boundaries of each scene.
      const selected=[132,365,528,752,Infinity].findIndex(edge=>x<edge);
      chooseStop(selected);
    };
    const cover=dialog.querySelector('.book-cover'), spread=dialog.querySelector('.street-walk');
    const opener=cover.querySelector('.guide-start'), heading=spread.querySelector('.open-book-title');
    const volume=cover.parentElement, back=volume.querySelector('.journal-back');
    const nextButton=spread.querySelector('[data-turn="1"]'), last=streetStops.length;
    const readingPanel=spread.querySelector('.welcome-reading');
    let animation, stage;
    function clearTurn(){
      animation?.cancel();animation=null;stage?.remove();stage=null;
    }
    function pageAt(index){return index<0?cover:index===last?back:spread;}
    function paperCopy(surface){
      const copy=surface.cloneNode(true);
      copy.removeAttribute('id');
      copy.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
      copy.classList.add('journal-paper-copy');
      return copy;
    }
    function turnTo(index,animate=true){
      if(index===at || index< -1 || index>last)return;
      clearTurn();
      const old=pageAt(at),forward=index>at, oldFocus=old.contains(document.activeElement);
      const incoming=pageAt(index);
      const notesOnly=old===spread && incoming===spread;
      const outgoing=!animate || reduced.matches?null:paperCopy(notesOnly?leaves[at]:old);
      at=index;
      const reading=at>=0 && at<last;
      dialog.classList.toggle('book-is-open',at>=0);
      cover.inert=at!==-1;cover.classList.toggle('cover-turned',at!==-1);
      spread.inert=!reading;
      if(reading)spread.removeAttribute('aria-hidden');else spread.setAttribute('aria-hidden','true');
      back.hidden=at!==last;
      opener.setAttribute('aria-expanded',String(at>=0));
      if(reading){
        paintStop(at);
        nextButton.textContent=at===last-1?'Back cover →':'Next stop →';
      }else pause();
      if(oldFocus && (old!==incoming || document.activeElement.closest('[inert]'))){
        (at<0?opener:at===last?back.querySelector('h2'):heading).focus({preventScroll:true});
      }
      if(!outgoing)return;
      stage=document.createElement('div');stage.className='journal-turn-stage';
      stage.inert=true;stage.setAttribute('aria-hidden','true');
      if(index===last){
        const mark=document.createElement('span');mark.className='closing-hourglass';
        mark.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h14M5 21h14M7 3c0 5 2 6 5 9-3 3-5 4-5 9m10-18c0 5-2 6-5 9 3 3 5 4 5 9"/><path d="m9 7 3 3 3-3zm0 12 3-3 3 3z" fill="currentColor" stroke="none"/></svg>';
        stage.append(mark);
      }
      stage.append(outgoing);
      const sheet=forward?outgoing:paperCopy(notesOnly?leaves[index]:incoming);
      if(!forward)stage.append(sheet);
      (notesOnly?readingPanel:volume).append(stage);
      const frames=[
        {transform:'rotateY(0deg)',filter:'brightness(1)'},
        {transform:'rotateY(-38deg)',filter:'brightness(.94)',offset:.43},
        {transform:'rotateY(-92deg)',filter:'brightness(.73)'}
      ];
      animation=sheet.animate(frames,{duration:560,easing:'ease-in-out',direction:forward?'normal':'reverse',fill:'both'});
      animation.onfinish=clearTurn;
    }
    readingPanel.onclick=event=>{
      const zoom=event.target.closest('.guide-zoom');
      if(!zoom)return;
      const enlarged=zoom.getAttribute('aria-pressed')!=='true';
      zoom.setAttribute('aria-pressed',String(enlarged));
      zoom.closest('figure').classList.toggle('enlarged',enlarged);
    };
    opener.onclick=()=>{
      if(at!==-1)return;
      turnTo(0);if(!reduced.matches)start();
      heading.focus({preventScroll:true});
      dialog.scrollIntoView({block:'start'});
    };
    spread.querySelector('.book-close').onclick=()=>{turnTo(-1);opener.focus({preventScroll:true});};
    back.querySelector('[data-back-previous]').onclick=()=>turnTo(last-1);
    back.querySelector('[data-front-cover]').onclick=()=>turnTo(-1);
    play.onclick=()=>timer?pause():start();
    stops.forEach(b=>b.onclick=()=>chooseStop(Number(b.dataset.stop)));
    dialog.querySelectorAll('[data-turn]').forEach(b=>b.onclick=()=>chooseStop(at+Number(b.dataset.turn)));
    pause();
    const motionChanged=()=>{clearTurn();pause();};
    reduced.addEventListener('change',motionChanged);
    if(saved && Number.isInteger(saved.at)){
      turnTo(saved.at,false);
      if(saved.zoom && at>=0 && at<last)leaves[at].querySelector('.guide-zoom')?.click();
      if(saved.playing && !reduced.matches && at>=0 && at<last)start();
    }
    const dispose=()=>{clearTurn();pause();clearTimeout(strideTimer);reduced.removeEventListener('change',motionChanged);};
    dispose.snapshot=()=>({at,playing:Boolean(timer),zoom:leaves[at]?.querySelector('.guide-zoom')?.getAttribute('aria-pressed')==='true'});
    return dispose;
  }
  function home() {
    const formats = [
      {name:'Field Notes', key:'map', title:'A pause at Newkirk Plaza', copy:'Trains pass below the plaza. Above them, neighbors share a pedestrian deck with people heading to the shops or the station. Where is there room to stop?', action:'View field notes', image:places[0].image, alt:places[0].alt, credit:places[0].credit},
      {name:'Urban Index', key:'atlas', title:'Midwood, mapped', copy:'Trace the relationship between subway entrances, bus stops, libraries and open space. The neighborhood atlas brings these layers together on one map.', action:'Open the Midwood atlas', image:'neighborhood-map.webp', alt:'Midwood infrastructure map showing transit and public places inside the study area.', credit:'Neighborhood atlas · Afreen Anjum Khan, October 2026. Map data © OpenStreetMap contributors.'},
      {name:'Conversations', key:'assembly', title:'Room to gather', copy:'Which everyday place would you put on the map? That question opens the planned Midwood assembly. Browse its discussion prompts or bring a place of your own.', action:'Open the assembly discussion', image:'hero.webp', alt:'Committee illustration of neighbors gathered around a table and a neighborhood map.', credit:'Assembly 001 · Detail from the committee’s Room to gather poster.'},
      {name:'City Archive', key:'records', title:'Hillel Place, 2018', copy:'Street barriers mark a moment in Hillel Place’s conversion to a plaza. Photographs like this help readers compare a place across time and put today’s observations in context.', action:'Browse session records', image:places[1].image, alt:places[1].alt, credit:places[1].credit}
    ];
    const framework = `<section class="ethos-sheet" data-panel aria-labelledby="pillars-heading">
      <header><h2 id="pillars-heading">The five pillars</h2><p>These ideas guide our research and gatherings. Each suggests a question you can take into the street.</p></header>
      <ol role="list">${pillars.map(([title,source,principle,question])=>`<li><div><h3>${title}</h3><p class="pillar-principle">${principle}</p><small>${source}</small></div><p class="pillar-question">${question}</p></li>`).join('')}</ol></section>
      <section class="public-formats section-block detail" data-panel aria-labelledby="formats-heading"><h2 id="formats-heading">Research that becomes public.</h2>
      <p>We’re developing four editorial formats. Open a folder to explore the Midwood materials behind it.</p>
      <div class="research-files"><div class="research-tabs" role="tablist" aria-label="Research formats">${formats.map((f,i)=>`<button type="button" role="tab" id="format-${f.key}" aria-selected="${i===0}" tabindex="${i===0?0:-1}" aria-controls="preview-${f.key}">${f.name}</button>`).join('')}</div>
      ${formats.map((f,i)=>`<article class="research-preview" id="preview-${f.key}" role="tabpanel" aria-labelledby="format-${f.key}" ${i?'hidden':''}>
        <figure class="research-print"><img src="${media}${f.image}" loading="lazy" alt="${f.alt}"><figcaption>${f.credit}</figcaption></figure>
        <div class="research-copy"><div class="research-folio">B// &nbsp; Midwood Assembly 001</div><h3>${f.title}</h3><p>${f.copy}</p><a class="primary" href="${fileHref(f.key)}">${f.action} <span aria-hidden="true">→</span></a></div>
      </article>`).join('')}</div></section>`;
    return '<div class="wrap inner home-page">'+walkOpening()+
      '<p class="walk-mission">A seat in the shade can change how someone uses a street. We bring Brooklyn neighbors together to map these everyday details and build a living record of public space.</p>'+
      framework+
      '<section class="living-record section-block detail" data-panel><h2>Why keep a living record?</h2><p>A neighbor might notice a difficult crossing on the way to the train. When they share that observation as a field note, a pin marks the spot on the session map. Someone who missed the gathering can open the pin, read the note and bring their own experience to the next conversation.</p><a class="under" href="'+fileHref('map')+'">Explore the Midwood record</a></section>'+
      '<div class="about-grid"><figure class="plate"><img src="'+media+'neighborhood.webp" width="1085" height="688" alt="Committee campaign illustration of a storefront, tables, pedestrians and a street crossing."><figcaption>Campaign illustration from Your Neighborhood. Your Knowledge.</figcaption></figure><section class="detail"><h2>How we work</h2><dl class="factlist"><div><dt>Assembly</dt><dd>Meet neighbors and add everyday places to a shared map.</dd></div><div><dt>Fieldwork</dt><dd>Observe a place closely. Where do people stop, cross or spend time?</dd></div><div><dt>Lab</dt><dd>Imagine how a place might work differently, starting with what people notice there.</dd></div></dl><a class="under" href="#/sessions">Meet us in Midwood</a></section></div>'+
      '<div class="actions"><a class="under" href="#/committee">Meet the committee →</a></div></div>';
  }
  function bindResearchFiles(){
    const tabs=Array.from(main.querySelectorAll('.research-tabs button'));
    function select(tab){
      tabs.forEach(item=>{
        const active=item===tab;
        item.setAttribute('aria-selected',String(active));item.tabIndex=active?0:-1;
        document.getElementById(item.getAttribute('aria-controls')).hidden=!active;
      });
    }
    const saved=tabs.find(tab=>tab.id===history.state?.researchFormat);
    if(saved)select(saved);
    tabs.forEach((tab,i)=>{
      tab.onclick=()=>{select(tab);history.replaceState({...history.state,researchFormat:tab.id},'');};
      tab.onkeydown=event=>{
        const destinations={ArrowLeft:(i+tabs.length-1)%tabs.length,ArrowRight:(i+1)%tabs.length,Home:0,End:tabs.length-1};
        if(!Object.hasOwn(destinations,event.key))return;
        event.preventDefault();
        const next=tabs[destinations[event.key]];next.focus();next.click();
      };
    });
  }
  function committee() {
    const portraits = {'Catherine Moreno':'catherine-moreno','Casandra Jones':'casandra-jones','Afreen Anjum Khan':'afreen','Tony Powers':'tony-powers','Grace Soliman':'grace-soliman'};
    const roster = people.map(([name,role,title,profile])=>`<article class="profile-card">
      <img loading="lazy" src="${media}${portraits[name]}.webp" width="240" height="240" alt="Portrait of ${name}">
      <div class="profile-body"><span class="tag">${role}</span><h2>${name}</h2>
      <p>${title}</p><a href="https://www.linkedin.com/in/${profile}" aria-label="${name} on LinkedIn">LinkedIn profile</a></div></article>`).join('');
    return page('COMMITTEE',intro('AIA BROOKLYN','The Urbanism <em>Committee.</em>','Meet the co-chairs and board members behind the neighborhood sessions.')+
      '<div class="profile-grid">'+roster+'</div>');
  }
  function atlas(layer) {
    const proximity = layer === 'proximity';
    const file = proximity ? 'public-space-map.webp' : 'neighborhood-map.webp';
    const title = proximity ? 'Distance to open space and transit' : 'Transit and public places';
    const description = proximity
      ? 'The two maps compare straight-line distances across study land. On the left, green to yellow shows increasing distance from open space. On the right, blue to orange shows increasing distance from a subway entrance. These measurements describe land area. Walking routes and access conditions can differ.'
      : 'The red outline marks the study area. Blue marks subway stations and entrances, teal marks bus stops and purple marks libraries. Green shows green spaces. Yellow, orange and beige identify different kinds of playgrounds, fields and plazas.';
    const map = '<nav class="guide-picker" aria-label="Choose a map"><a href="'+fileHref("atlas","infrastructure")+'" '+(!proximity?'aria-current="page"':'')+'>Infrastructure</a><a href="'+fileHref("atlas","proximity")+'" '+(proximity?'aria-current="page"':'')+'>Proximity</a></nav>'+
      '<div class="detail-grid atlas-grid"><figure class="plate"><a href="'+media+file+'" aria-label="Open full-size '+title.toLowerCase()+' map"><img loading="lazy" src="'+media+file+'" width="2880" height="2037" alt="'+title+' in the Midwood study area. See the adjacent map key."></a><figcaption>Map by Afreen Anjum Khan, October 2026. Data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>.</figcaption></figure>'+
      '<section class="detail"><div class="tag">Map key</div><h2>'+title+'</h2><p>'+description+'</p>'+(proximity?'<div class="prompt"><b>Reading the study area</b><p>42.4% of the study land lies 200–400 metres from open space. 12.1% lies more than 800 metres from a subway entrance.</p></div>':'<div class="prompt"><b>Find Avenue J</b><p>Look for the library and subway symbols near Avenue J. How do those two destinations fit into a single daily route?</p></div>')+'<a class="under" href="'+media+file+'">Open full-size map</a></section></div>';
    return (intro('B// RESEARCH','Midwood <em>atlases.</em>','Compare the neighborhood infrastructure and proximity maps. The two original research walls below include photographs, detailed legends and source notes.')+map+
      '<section class="section-block"><h2 class="feature-head">Original research walls</h2></section>'+
      '<div class="record-list"><article class="record"><div><h3>Neighborhood atlas</h3><p>Study outline, transit connections, neighborhood history and everyday destinations.</p></div><span>PDF · 23.8 MB</span><a href="'+media+'neighborhood-atlas.pdf">Open neighborhood atlas</a></article><article class="record"><div><h3>Public-space atlas</h3><p>Plazas, playgrounds, library and campus spaces, with questions about access and use.</p></div><span>PDF · 16.6 MB</span><a href="'+media+'public-space-atlas.pdf">Open public-space atlas</a></article></div><div class="actions"><a class="under" href="'+fileHref("journal")+'">Explore the web field guide</a></div>');
  }
  // Text carried from a field note, and arrivals from the projected QR code, open the composer.
  let pendingContribution='',pendingActivity='';
  function recordIntro(isAssembly) {
    const heading=isAssembly?'Where do you spend time in Midwood?':'Records & archives';
    const summary=isAssembly?'Start with a place you know. Tell a neighbor what brings you there, then add your voice to the conversation or back the ones you agree with.':'The poster, original research walls and session notes are filed here. Contributions and replies stay connected to the gathering.';
    return '<div class="work-intro">'+(isAssembly?kicker('ASSEMBLY · OPENING PROMPT'):'')+'<h1>'+heading+'</h1><p>'+summary+'</p>'+
      '<small class="when-local">Local preview</small>'+'</div>';
  }
  const historyFiles = [
    {
      place:'Newkirk Plaza', location:'Between Newkirk and Foster avenues', date:'1905–1910',
      picture:'newkirk-postcard', alt:'A postcard looking along the plaza with shops above the railroad.', caption:'Newkirk Plaza, circa 1910. Postcard reproduced in the neighborhood atlas, source 20.',
      note:'On the 1905 insurance map, a wooden platform sits beside the Brighton tracks. The Henry Bolte Hotel faces the railroad from Marlborough Road. When the tracks were lowered, concrete decks returned space to street level. By 1910, passengers could walk above the tracks to reach the shops.',
      citation:'Flatbush Development Corporation · What Our Windows Have Seen',
      source:'View the annotated 1905 insurance map', url:'https://www.fdconline.org/what-our-windows-have-seen/newkirk-plaza-cortelyou-road/', journal:'newkirk'
    },
    {
      place:'Midwood Library', location:'Avenue J and East 16th Street', date:'1912–2013',
      picture:'library-reading-room', alt:'Readers and shelves around the curved information desk.', caption:'Later view of the reading room before renovation. Brooklyn Public Library, via the neighborhood atlas. Photograph undated.',
      note:'Midwood’s first library service was a book deposit station inside the Coney Island Drug Store in 1912. The branch moved several times. The city rebuilt it in the 1950s, and in 2013 the library opened an outdoor plaza. The corner on Avenue J lets readers trace how a neighborhood service grew to include a public space outside its doors.',
      citation:'Brooklyn Public Library · Midwood Library, branch history',
      source:'Read the library’s history', url:'https://www.bklynlibrary.org/locations/midwood', journal:'avenue-j'
    },
    {
      place:'The Vitaphone soundstage', location:'1277 East 14th Street, near Avenue M', date:'1920s–1930s',
      picture:'vitaphone-stage', alt:'Eddie Craft and Herman Heller at work on the Brooklyn soundstage.', caption:'Eddie Craft and Herman Heller, 1926. Brooklyn Daily Eagle photographs, Brooklyn Public Library.',
      note:'Eight photographs in the Brooklyn Daily Eagle files document the studios near Avenue M where performers and technicians worked on early sound films. One 1926 image pairs a Bell Labs engineer with a musical director on the soundstage. Another shows the stage building from the street. The library gives no date for that exterior.',
      citation:'Brooklyn Public Library · Brooklyn Daily Eagle photographs · “Brooklyn’s Vitaphone Studios,” 2011',
      source:'See the studio photographs and captions', url:'https://www.bklynlibrary.org/blog/2011/03/10/brooklyns-vitaphone'
    },
    {
      place:'The Brooklyn College campus', location:'Midwood campus, near the Junction', date:'1935',
      picture:'campus-groundbreaking', alt:'People walking across the grounds during the campus groundbreaking.', caption:'Groundbreaking, October 2, 1935. Brooklyn College Archives, via the neighborhood atlas.',
      note:'Before the college arrived, parts of this tract served as a golf course, a football field and a circus staging area. On February 19, the Board of Higher Education named the architect for the new campus. On October 2, Mayor Fiorello La Guardia broke ground. The committee’s neighborhood atlas includes a photograph of students gathering for the occasion.',
      citation:'Brooklyn College Archives and Special Collections · Board of Higher Education proceedings, February 19, 1935',
      source:'Read the board minutes', url:'https://academicworks.cuny.edu/bc_arch_historybc/64/',
      context:['Read the college’s campus history','https://www.brooklyn.edu/about/history/']
    },
    {
      place:'Kings Highway Branch Library', location:'Ocean Parkway and Kings Highway', date:'Circa 1954',
      caption:'Inscription on the cornerstone, transcribed from the catalog. View the ceremony photograph at the Center for Brooklyn History.',
      note:'A man holds scissors beside a newly uncovered cornerstone inscribed “1953.” The library catalog tentatively identifies the occasion as the branch opening on October 11, 1954.',
      citation:'Brooklyn Public Library, Center for Brooklyn History · BPL_0865',
      source:'Inspect the cornerstone photograph', url:'https://www.bklynlibrary.org/digitalcollections/item/6e9dea25-0386-47b1-9d71-29ac46594492'
    },
    {
      place:'The Woolworth sidewalk', location:'Flatbush Avenue at Hillel Place', date:'1960',
      picture:'woolworth-protest', alt:'Demonstrators carry placards along the Woolworth sidewalk.', caption:'Flatbush Avenue, 1960. Brian Merlis Collection, via Brooklyn College Archives and the neighborhood atlas.',
      note:'A photographer looking north from Hillel Place recorded a civil rights demonstration outside Woolworth’s. That camera position gives us a way to read the Junction across time. In the archive photograph, the storefront sidewalk is a place for protest. The committee’s journal returns to this corner to document the street’s later conversion to a plaza.',
      citation:'Brooklyn College Archives and Special Collections · Flatbush & The Junction Collection · Flatbush_029.jpg · Courtesy Brian Merlis Collection',
      source:'View the protest photograph', url:'https://bcarchives1.omeka.net/exhibits/show/flatbush---the-junction-a-pict/item/171', journal:'hillel'
    }
  ];

  function historyFolderLink() {
    return `<a class="history-folder-link" href="${fileHref('records','history')}"><span class="history-tab">History research</span>
      <strong>Midwood streets &amp; places</strong><span>${historyFiles.length} records · Maps, photographs and documents</span>
      <span class="file-action">Open history folder →</span></a>`;
  }

  function historyFolder() {
    const files=historyFiles.map(f=>`<li class="history-file">
      <div class="history-margin"><div class="history-date">${f.date}</div><figure>${f.picture?
        `<a href="${media}${f.picture}.webp"><img src="${media}${f.picture}.webp" loading="lazy" alt="${f.alt}"></a>`:
        `<a href="${f.url}" class="stone-inscription" aria-label="View the Kings Highway cornerstone photograph at the library">1953</a>`}
      <figcaption>${f.caption}</figcaption></figure></div><article><h2>${f.place}</h2><p class="history-location">${f.location}</p>
      <p>${f.note}</p><footer><p>${f.citation}</p><div class="history-links"><a href="${f.url}">${f.source}</a>
      ${f.context?`<a href="${f.context[1]}">${f.context[0]}</a>`:''}
      ${f.journal?`<a href="${fileHref('journal',f.journal)}">Read the ${places.find(p=>p.id===f.journal).name} journal</a>`:''}</div></footer></article></li>`).join('');
    return `<a class="under" href="${fileHref('records')}">← Records &amp; archives</a>
      ${intro('HISTORY RESEARCH','Midwood streets &amp; places','Follow the neighborhood from a wooden railroad platform to a civil rights demonstration on Flatbush Avenue. These six records trace places in Midwood and at the edges of the committee’s study area.')}
      <p class="history-atlas">The local neighborhood atlas places the Newkirk postcard, campus groundbreaking and Woolworth protest side by side in its “Recorded history” strip. <a href="${media}neighborhood-atlas.pdf">Open the neighborhood atlas (PDF)</a></p>
      <ol class="history-files">${files}</ol>`;
  }
  function contact() {
    return page('CONTACT',intro('B// CONTACT','Reach the <em>committee.</em>','Ask about the gathering, accessibility arrangements, or ways for a Midwood community organization to take part.')+
      '<div class="record-list"><div class="record"><h3>Urbanism Committee</h3><span>Event and fieldwork inquiries</span><a href="mailto:'+email+'">'+email+'</a></div><div class="record"><h3>Urbanism WhatsApp group</h3><span>Committee conversations</span><a href="https://chat.whatsapp.com/I2ZeCLIYhHaDBdu539fogK">Join the WhatsApp group</a></div><div class="record"><h3>AIA Brooklyn</h3><span>Committee information</span><a href="https://aiabrooklyn.org/committee/urbanism/">Visit the chapter page</a></div></div>');
  }
  // Keep one key per saved page so independent entries from two tabs can coexist.
  const preference = 'borough-notepad-remember-v1';
  const prefix = 'borough-notepad-page-v1-';
  const savedNotes = new Map();
  const drafts = new Map();
  let remember = false;
  function loadSavedPages() {
    try {
      remember = window.boroughPrivacy.allowed() && localStorage.getItem(preference) === 'yes';
      if (!remember) return;
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(prefix)) continue;
        try {
          const item = JSON.parse(localStorage.getItem(key));
          if (typeof item?.place === 'string' && typeof item?.note === 'string')
            savedNotes.set(key.slice(prefix.length),item);
        } catch { /* Other intact pages can still be opened. */ }
      }
    } catch { remember = false; }
  }
  loadSavedPages();
  function storePage(id,item) {
    savedNotes.set(id,item);
    if (!remember) return true;
    try {
      if (localStorage.getItem(preference) === 'yes')
        localStorage.setItem(prefix+id,JSON.stringify(item));
      return true;
    } catch { return false; }
  }
  function setRemember(on) {
    const choice = document.getElementById('remember-notepad');
    const status = document.getElementById('storage-result');
    if(on && !window.boroughPrivacy.allowed()){
      choice.checked=false;status.textContent='Accept optional storage to remember pages on this device.';
      showConsent(true);return;
    }
    try {
      if (on) {
        for (const [id,item] of savedNotes)
          localStorage.setItem(prefix+id,JSON.stringify(item));
        localStorage.setItem(preference,'yes');
      } else {
        localStorage.removeItem(preference);
        for (const key of Object.keys(localStorage))
          if (key.startsWith(prefix)) localStorage.removeItem(key);
      }
      remember=on;
      status.textContent=on?'Your saved pages will be here on this browser next time.':'Pages stay in this tab. Device copies have been cleared.';
    } catch {
      // Keep the in-tab version if privacy settings or quota block persistence.
      try {
        localStorage.removeItem(preference);
        for (const key of Object.keys(localStorage))
          if (key.startsWith(prefix)) localStorage.removeItem(key);
      } catch {}
      remember=false;choice.checked=false;
      status.textContent='Device storage is unavailable. Download your notes to keep them.';
    }
  }
  window.addEventListener('storage',event=>{
    if (event.key===preference || event.key===null || event.key?.startsWith(prefix)) {
      loadSavedPages();
      if ('#'+route()===fileHref('fieldnotes','notepad')) render();
    }
  });
  function savedPad() {
    return (intro('B// FIELD NOTES','My <em>notepad.</em>',
      'Keep the places and observations you want to bring to the Midwood conversation.')+
      `<div class="pad-surface"><div class="sheet-label">Midwood field notes <span>${savedNotes.size} saved ${savedNotes.size===1?'page':'pages'}</span></div>
      <div id="saved-pages"></div>
      <div class="actions"><a class="primary" href="${fileHref("fieldnotes")}">Write a new page</a><a class="under" href="${fileHref("journal")}">Back to the journal</a></div>
      <div class="remember"><label><input id="remember-notepad" type="checkbox" ${remember?'checked':''}> Remember my saved pages on this device</label>
      <p class="fine">Without this choice, saved pages are kept for this visit. Turning it off clears this browser’s copies.</p>
      <output id="storage-result" aria-live="polite"></output></div></div>`);
  }
  function fillSavedPad() {
    const list = document.getElementById('saved-pages');
    if (!savedNotes.size) {
      const text=document.createElement('p');
      text.textContent='Your first page starts with one place and one observation.';
      list.append(text);
    }
    for (const [id,item] of [...savedNotes].reverse()) {
      const article=document.createElement('article');
      const heading=document.createElement('h2');
      const link=document.createElement('a');
      link.href=fileHref('fieldnotes','edit-'+id);
      link.textContent=item.place;
      heading.append(link);
      const note=document.createElement('p');
      note.textContent=item.note;
      article.append(heading,note);
      if(item.point){ const locate=document.createElement('a'); locate.href=fileHref('map','at-'+item.point.join(','));locate.textContent='See draft location on map';article.append(locate); }
      list.append(article);
    }
    document.getElementById('remember-notepad').addEventListener('change',e=>setRemember(e.target.checked));
  }
  function notebook(id) {
    const prompt=(places.find(p=>p.id===id)||{}).prompt || 'Where do you spend time in Midwood? Think about the way in, a place to sit and what makes you feel welcome.';
    return (intro('B// FIELD NOTES','What do <em>you notice?</em>','Mark the spot, say what it is about and write what you saw. Share it on the map, or keep it to yourself.')+
      `<div class="note-grid">${noteSheet(true)}<aside class="note-margin"><h2 class="subhead">In the margin</h2><p>${prompt}</p>
      <nav aria-label="Related pages"><a href="${fileHref('map')}">Browse map pins</a><a href="${fileHref('journal')}">Open the field journal</a><a href="${fileHref('records')}">Read the session observations</a></nav></aside></div>`);
  }
  // The field-note form, shared by every session. Midwood also has the private notepad and its extras.
  function noteSheet(full){
    const step=(n,title,body)=>'<fieldset class="note-step"><legend><span class="step-num">'+n+'</span>'+title+'</legend>'+body+'</fieldset>';
    const action=(value,label,hint,cls)=>'<button class="'+cls+'" type="submit" value="'+value+'"><span>'+label+'<small>'+hint+'</small></span></button>';
    return '<form class="pad-surface note-sheet" id="field-note"><div class="sheet-label">New field note'+(full?' <a href="'+fileHref('fieldnotes','notepad')+'">My saved pages</a>':'')+'</div>'+
      step(1,'Where is it?','<label for="place">Place or nearest intersection</label><input id="place" name="place" maxlength="85" required autocomplete="off">'+locationFields())+
      step(2,'What is it about?','<div class="topic-tiles">'+Object.entries(topics).map(([t,color])=>'<label style="--topic:'+color+'"><input type="radio" name="topic" value="'+escape(t)+'"><span><svg class="icon" viewBox="0 0 24 24" aria-hidden="true">'+iconArt[topicIcons[t]]+'</svg>'+escape(t)+'</span></label>').join('')+'</div>')+
      step(3,'What did you notice?','<label for="note" class="visually-hidden">Your observation</label><textarea id="note" name="note" maxlength="1200" required aria-describedby="note-help" placeholder="Something you saw, heard or experienced"></textarea><div class="note-foot"><p id="note-help" class="fine">Please leave out names and other identifying details.</p><span id="note-count" class="fine" aria-hidden="true"></span></div>')+
      '<div class="note-save">'+action('pin','Add to session map','<span class="when-connected">Public · no name needed</span><span class="when-local">Local preview · this visit only</span>','primary')+(full?action('keep','Keep in my notepad','Private · only you see it','outline'):'')+'</div><output class="note-status" aria-live="polite"></output>'+
      (full?'<div class="note-more"><span>Or use it another way</span><button type="submit" value="file">Share in the Assembly</button><button type="submit" value="download">Download</button><button type="submit" value="email">Email the committee</button></div>':'')+'</form>';
  }
  function bindForm(id) {
    const form = document.getElementById('field-note');
    const place = form.elements.place, note = form.elements.note;
    const selected = mapPlaces().find(p=>p.id===id);
    const key = mapCode+'/'+(id || 'new');
    const editing = id?.startsWith('edit-') ? id.slice(5) : '';
    const draft = drafts.get(key) || savedNotes.get(editing) || {place:selected?.name || '',note:''};
    place.value = draft.place; note.value = draft.note;
    const locator=bindLocation(form, draft, selected);
    const status=form.querySelector('.note-status'),count=()=>{form.querySelector('#note-count').textContent=note.value.length+' / '+note.maxLength;};
    count();
    form.addEventListener('input', () => {
      drafts.set(key,{place:place.value,note:note.value,...locator.read()});
      place.setCustomValidity(''); note.setCustomValidity(''); form.elements.topic[0].setCustomValidity('');
      status.textContent = ''; count();
    });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      for (const input of [place,note]) {
        input.setCustomValidity(input.value.trim() ? '' : 'Please enter a place or observation.');
      }
      // A map pin needs a category; a private page does not.
      form.elements.topic[0].setCustomValidity(e.submitter?.value==='pin' && !locator.read().category ? 'Choose what your note is about.' : '');
      if (!form.reportValidity()) return;
      const body = 'Midwood field note\n\nPlace: '+place.value.trim()+'\n\n'+note.value.trim();
      const output = status;
      if(e.submitter?.value==='pin') {
        await submitPin(form,locator,key);
      } else if (e.submitter?.value === 'file') {
        pendingContribution=place.value.trim()+' — '+note.value.trim();
        location.hash=fileHref('assembly');
      } else if (e.submitter?.value === 'keep') {
        const pageId = editing && savedNotes.has(editing) ? editing : crypto.randomUUID();
        const kept = storePage(pageId,{place:place.value.trim(),note:note.value.trim(),...locator.read()});
        drafts.delete(key);
        location.hash=fileHref('fieldnotes','notepad');
        if (!kept) window.setTimeout(()=>{
          const msg=document.getElementById('storage-result');
          if(msg) msg.textContent='Page kept for this visit. Device storage is full. Download the note to keep a copy.';
        },0);
      } else if (e.submitter?.value === 'email') {
        location.href='mailto:'+email+'?subject=Midwood%20field%20note&body='+encodeURIComponent(body);
        output.textContent='Continue in your email app. You can also download the note and email it to '+email+'.';
      } else {
        const url = URL.createObjectURL(new Blob([body+'\n'],{type:'text/plain;charset=utf-8'}));
        const a = document.createElement('a'); a.href=url; a.download='midwood-field-note.txt';
        document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
        output.textContent='Field note prepared for download.';
      }
    });
  }
  const registry = new Map();
  let articles=[];
  let mapCode=sessionCode;
  const pinsBySession=new Map();
  const pinsFor=code=>{
    if(!pinsBySession.has(code))pinsBySession.set(code,new Map());
    return pinsBySession.get(code);
  };
  const mapHref=(section,detail='')=>'#/sessions/'+encodeURIComponent(mapCode)+'/'+section+(detail?'/'+encodeURIComponent(detail):'');
  const mapName=()=>mapCode===sessionCode?'Midwood':registry.get(mapCode)?.neighborhood||'Session';
  const mapPlaces=()=>mapCode===sessionCode?places:[];
  const midwoodBounds = {west:-73.969, east:-73.942, north:40.640, south:40.621};
  let geo=midwoodBounds;
  const sites = {newkirk:[40.6351,-73.9628],hillel:[40.63262,-73.94805],'avenue-j':[40.6254,-73.96050]};
  const topics = {'Access':'#04676a','Walking & transit':'#864017','Gathering':'#744789','Care & upkeep':'#315e99'};
  const escape = value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const midpoint=()=>[(geo.north+geo.south)/2,(geo.west+geo.east)/2];
  const isPoint = p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=geo.south&&p[0]<=geo.north&&p[1]>=geo.west&&p[1]<=geo.east;
  const mapPosition = p=>'--lat:'+p[0]+';--lon:'+p[1]+';left:'+100*(p[1]-geo.west)/(geo.east-geo.west)+'%;top:'+100*(geo.north-p[0])/(geo.north-geo.south)+'%';
  const choices = list=>list.map(([value,label])=>'<option value="'+escape(value)+'">'+escape(label)+'</option>').join('');
  function sourceLine(){
    return '<small class="map-source">Drag to move · scroll, pinch or +/− to zoom · Map © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a></small>';
  }
  function basemap(){
    return '<div class="map-tiles" role="img" aria-label="Street map of '+escape(mapName())+'"></div>';
  }
  function surface(contents,edit=false){
    return '<div class="survey-map'+(edit?' editing':'')+'">'+basemap()+'<span class="north" aria-hidden="true">↑ N</span>'+contents+'</div>';
  }
  function items(){
    return [...mapPlaces().map(p=>({...p,point:sites[p.id],category:'Journal',color:'#a32028'})),...Array.from(pinsFor(mapCode).values(),p=>({...p,color:topics[p.category]}))];
  }
  let feedState='connecting';
  function wallStatus(){
    const badge=main.querySelector('#wall-status');
    if(!badge)return;
    const state=feedSample?'sample':connected()?feedState:'offline';
    const label={live:'Live · every 5 sec',connecting:'Connecting…',retry:'Connection lost · retrying',offline:'Local view · this tab only',sample:'Preview · sample notes'}[state];
    if(badge.textContent!==label)badge.textContent=label;
    badge.dataset.state=state;
    main.querySelectorAll('.wall-actions a').forEach(a=>{a.target=connected()?'_blank':'_self'});
    if(state==='sample')return;
  }
  function marker(p,index,href,selected=false){
    const label=(p.category==='Journal'?'Open journal page for ':p.category+' · ')+p.name;
    return '<a class="map-pin" data-kind="'+escape(p.category)+'" style="--pin:'+p.color+'" href="'+href+'" aria-label="'+escape(label)+'" title="'+escape(label)+'" '+(selected?'aria-current="location"':'')+'><span>'+index+'</span></a>';
  }
  function updateWall(){
    const surface=main.querySelector('#wall-surface .survey-map');
    if(!surface)return;
    wallStatus();
    const category=main.querySelector('#wall-filter').value;
    const stacks=new Map(Array.from(surface.querySelectorAll('.map-pin-stack'),el=>[el.dataset.point,el]));
    const seen=new Set(Array.from(surface.querySelectorAll('.map-pin'),a=>a.hash));
    let visible=0;
    const all=items();
    for(const [index,p] of all.entries()){
      const key=p.point.join(',');
      const journal=p.category==='Journal';
      const href=fileHref(journal?'journal':'fieldnotes',journal?p.id:'pin-'+p.id);
      if(!seen.has(href)){
        let stack=stacks.get(key);
        if(!stack){
          stack=document.createElement('div');stack.className='map-pin-stack';stack.dataset.point=key;
          stack.style.cssText=mapPosition(p.point);surface.append(stack);stacks.set(key,stack);
        }
        stack.insertAdjacentHTML('beforeend',marker(p,index+1,href));
      }
      if(!category || p.category===category)visible++;
    }
    for(const pin of surface.querySelectorAll('.map-pin'))pin.hidden=Boolean(category && category!==pin.dataset.kind);
    const total=pinsFor(sessionCode).size;
    const count=category?visible+' visible · '+category:places.length+' journal places · '+total+' field '+(total===1?'note':'notes');
    const caption=main.querySelector('#wall-count');
    if(caption.textContent!==count)caption.textContent=count;
  }
  function relatedJournal(pin){
    const name=pin.name.trim().toLowerCase();
    const place=mapPlaces().find(p=>p.name.toLowerCase()===name) ||
      mapPlaces().find(p=>sites[p.id][0]===pin.point[0] && sites[p.id][1]===pin.point[1]);
    return place?'<a class="under" href="'+mapHref('journal',place.id)+'">Read the '+escape(place.name)+' journal page</a>':'';
  }
  function mapPage(detail){
    const all=items();
    const draftPoint=detail.startsWith('at-')?detail.slice(3).split(',').map(Number):null;
    if(isPoint(draftPoint))all.push({id:detail,name:'Selected location',point:draftPoint,category:'Draft location',color:'#333'});
    const selected=all.find(p=>p.id===detail)||all[0];
    if(!selected)return intro('B// MAPPED FIELDWORK',escape(mapName())+' <em>on the map.</em>','Add the first observation to this session’s map.')+'<div class="map-plate">'+surface('')+sourceLine()+'</div><div class="actions"><a class="primary" href="'+mapHref('fieldnotes')+'">Add a field note</a></div>';
    const destination=p=>mapHref(p.category==='Journal'?'journal':'map',p.id);
    const stacks=new Map();
    all.forEach((p,i)=>{
      const position=mapPosition(p.point);
      if(!stacks.has(position))stacks.set(position,[]);
      stacks.get(position).push(marker(p,i+1,destination(p),p===selected));
    });
    const markers=Array.from(stacks,([position,pins])=>'<div class="map-pin-stack" style="'+position+'">'+pins.join('')+'</div>').join('');
    const links=all.map((p,i)=>'<a class="pin-row" data-kind="'+escape(p.category)+'" href="'+destination(p)+'" '+(p===selected?'aria-current="location"':'')+'><i style="--pin:'+p.color+'">'+(i+1)+'</i><span>'+escape(p.name)+'<small>'+escape(p.category==='Journal'?'Open journal page':p.category)+'</small></span></a>').join('');
    const isJournal=selected.category==='Journal', isDraft=selected.category==='Draft location';
    return intro('B// MAPPED FIELDWORK',escape(mapName())+' <em>on the map.</em>',mapPlaces().length?'Select a red pin or its place in the index to open the journal page. Other colors mark neighbors’ observations.':'Select a pin or its place in the index to explore a field note.')+
      '<div class="map-board"><div class="map-plate"><div class="sheet-label">Street index <span>' +escape(mapName())+ ' &amp; nearby places</span></div>'+surface(markers)+sourceLine()+'</div>'+
      '<aside class="pin-index"><div class="sheet-label">Map index <span>'+all.length+' pins</span></div><label for="pin-filter">Show pins</label><select id="pin-filter">'+choices([['','All categories'],['Journal','Journal locations'],...Object.keys(topics).map(t=>[t,t])])+'</select>'+
      '<nav class="pin-list" aria-label="Map locations">'+links+'</nav><p class="fine" id="filter-status" role="status"></p><div class="pin-detail" id="pin-detail" tabindex="-1"><span class="tag">'+escape(selected.category)+'</span><h2>'+escape(selected.name)+'</h2><p>'+escape(selected.summary||selected.note||'Location of your private notepad page.')+'</p>'+
      (isDraft?'':'<a class="under" href="'+mapHref(isJournal?'journal':'fieldnotes',isJournal?selected.id:'pin-'+selected.id)+'">'+(isJournal?'Open journal page':'Read field note')+'</a>')+
      (isJournal || isDraft?'':relatedJournal(selected))+
      '</div><a class="primary" href="'+mapHref('fieldnotes',isJournal?selected.id:'at-'+selected.point.join(','))+'">Add a field note here</a></aside></div>';
  }
  let activeFilter='';
  function bindMap(detail){
    const filter=main.querySelector('#pin-filter');
    if(!filter)return;
    const selectedKind=main.querySelector('.pin-row[aria-current]')?.dataset.kind;
    // A link from a journal or note always reveals the pin it targets.
    if(detail && activeFilter && selectedKind!==activeFilter)activeFilter='';
    filter.value=activeFilter;
    function applyFilter(){
      let n=0;
      main.querySelectorAll('[data-kind]').forEach(el=>{
        el.hidden=Boolean(filter.value && el.dataset.kind!==filter.value);
        if(!el.hidden && el.classList.contains('pin-row'))n++;
      });
      const hideDetail=Boolean(filter.value && selectedKind!==filter.value);
      main.querySelector('#pin-detail').hidden=hideDetail;
      const add=main.querySelector('#pin-detail + a');
      if(!add.dataset.placeHref)add.dataset.placeHref=add.href;
      add.href=hideDetail?mapHref('fieldnotes'):add.dataset.placeHref;
      add.textContent=hideDetail?'Add a field note':'Add a field note here';
      main.querySelector('#filter-status').textContent=n?'Showing '+n+' of '+main.querySelectorAll('.pin-row').length+' pins.':'No observations in this category yet.';
    }
    applyFilter();filter.onchange=()=>{activeFilter=filter.value;applyFilter()};
  }
  const topicIcons = {'Access':'access','Walking & transit':'walk','Gathering':'users','Care & upkeep':'wrench'};
  function locationFields(){
    const known=mapPlaces();
    return (known.length?'<div class="place-chips" role="group" aria-label="Use a place from the journal"><span>From the journal:</span>'+known.map(p=>'<button type="button" data-site="'+escape(p.id)+'" aria-pressed="false">'+escape(p.name)+'</button>').join('')+'</div>':'')+
      '<div class="note-map">'+surface('<button class="point-target" type="button" aria-label="Observation pin. Arrow keys place and move it." aria-describedby="point-help"><span class="cross-pin" aria-hidden="true" hidden><svg viewBox="0 0 24 24"><path d="M12 22s-7-6.4-7-12a7 7 0 0 1 14 0c0 5.6-7 12-7 12z"/><circle cx="12" cy="10" r="2.6"/></svg></span></button>',true)+
      '<p id="point-help" role="status"></p>'+sourceLine()+'</div>';
  }
  function bindLocation(form,draft,selected){
    const target=form.querySelector('.point-target'),pin=target.firstElementChild,help=form.querySelector('#point-help'),chips=[...form.querySelectorAll('[data-site]')];
    const custom=route().split('/').pop().replace('%2C',',');
    const linkPoint=custom.startsWith('at-')?custom.slice(3).split(',').map(Number):null;
    let point=isPoint(draft.point)?draft.point:selected?sites[selected.id]:isPoint(linkPoint)?linkPoint:null;
    let site=draft.site||selected?.id||(point?'custom':'');
    for(const radio of form.elements.topic)radio.checked=radio.value===draft.category;
    const live=liveSurvey(form.querySelector('.survey-map'));
    live.onTap=(lat,lon)=>setPoint(lat,lon);
    function paint(){
      pin.hidden=!point;
      if(point){pin.style.cssText=mapPosition(point);live.reveal(point);live.draw();}
      for(const chip of chips)chip.setAttribute('aria-pressed',String(chip.dataset.site===site));
      help.className=point?'placed':'';
      help.textContent=point?'Pin placed. Tap somewhere else to move it.':'Tap the map to drop a pin.';
    }
    function changed(){paint();form.dispatchEvent(new Event('input',{bubbles:true}));}
    function setPoint(lat,lon){
      site='custom';
      point=[Math.max(geo.south,Math.min(geo.north,lat)),Math.max(geo.west,Math.min(geo.east,lon))].map(n=>Number(n.toFixed(5)));
      changed();
    }
    for(const chip of chips)chip.onclick=()=>{
      const p=mapPlaces().find(v=>v.id===chip.dataset.site);
      site=p.id;point=sites[p.id];form.elements.place.value=p.name;changed();
    };
    target.onkeydown=e=>{
      const move={ArrowLeft:[0,-.00015],ArrowRight:[0,.00015],ArrowUp:[.0001,0],ArrowDown:[-.0001,0]}[e.key];
      if(move){e.preventDefault();const from=point||midpoint();setPoint(from[0]+move[0],from[1]+move[1]);}
    };
    paint();return {read:()=>({site,point,category:form.elements.topic.value}),missing(){help.className='missing';help.textContent='Drop a pin first: tap the spot on the map.';target.focus({preventScroll:true});form.querySelector('.note-map').scrollIntoView({block:'center'});}};
  }
  function decodePin(entry,bounds){
    const match=/^(.*?) · (-?[\d.]+), (-?[\d.]+)$/.exec(entry.location||'');
    if(!match || !entry.tags?.some(tag=>Object.hasOwn(topics,tag)))return;
    const point=[Number(match[2]),Number(match[3])];
    if(point.every(Number.isFinite) && point[0]>=bounds.south && point[0]<=bounds.north && point[1]>=bounds.west && point[1]<=bounds.east)return {id:entry.id,name:match[1],note:entry.text,point,category:entry.tags.find(t=>Object.hasOwn(topics,t))};
  }
  async function submitPin(form,locator,key){
    const locationInfo=locator.read();
    if(!isPoint(locationInfo.point)){
      locator.missing();return;
    }
    const name=form.elements.place.value.trim(),note=form.elements.note.value.trim();
    const pin={id:crypto.randomUUID(),name,note,...locationInfo};
    const submit=form.querySelector('[value="pin"]'); submit.disabled=true;
    try{
      const targetCode=mapCode;
      if(connected()){
        const session=registry.get(targetCode);
        if(!session)throw new Error('The shared session folder is unavailable. Keep this page in your notepad and try again later.');
        await window.boroughAPI.addNote({id:pin.id,sessionId:session.id,type:'text',text:note,location:name+' · '+pin.point.join(', '),tags:[pin.category],hood:mapName(),name:'Anonymous neighbor',created:new Date().toISOString()});
      }
      pinsFor(targetCode).set(pin.id,pin);drafts.delete(key);
      if(form.isConnected)location.hash=mapHref('map',pin.id);
    }catch(error){form.querySelector('.note-status').textContent=error.message;}finally{submit.disabled=false;}
  }
  function pinPage(id){
    const pin=pinsFor(mapCode).get(id);
    if(!pin)return intro('B// FIELD NOTES','Field note unavailable.','Local preview pins last for the current visit.')+'<a class="under" href="'+mapHref('map')+'">Return to session map</a>';
    return intro('B// FIELD NOTES',escape(pin.name),escape(pin.category))+'<article class="pad-surface shared-note"><p>'+escape(pin.note)+'</p><div class="actions"><a class="primary" href="'+mapHref('map',pin.id)+'">Locate this pin on the map</a>'+relatedJournal(pin)+'<a class="under" href="'+mapHref('records')+'">Session records</a></div></article>';
  }
  function mappedRecordList(){
    if(!pinsFor(mapCode).size)return '';
    return '<section class="mapped-records"><h2>Mapped field notes</h2>'+Array.from(pinsFor(mapCode).values(),p=>'<p><a href="'+mapHref('fieldnotes','pin-'+p.id)+'">'+escape(p.name)+'</a> · '+escape(p.category)+'</p>').join('')+'</section>';
  }

  let boardMember=null, archiveReady=false;
  function canCreate(){return boardMember?.active && ['board','super_admin'].includes(boardMember.role);}
  // Session dates are calendar days (YYYY-MM-DD, New York); shown without a time zone shift.
  function sessionDay(date){
    const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date||''));
    if(!m)return {short:'',long:String(date||'')};
    const d=new Date(+m[1],+m[2]-1,+m[3]);
    return {short:d.toLocaleDateString('en-US',{month:'short',day:'numeric'}),long:d.toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'})};
  }
  function sessionStatus(date){
    const t=new Date(),today=t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0');
    return !date?'Session':date>today?'Upcoming session':date===today?'Happening today':'Past session';
  }
  function fillCollection(){
    const list=document.getElementById('more-sessions');
    if(!list)return;
    // New sessions use the same folder card as Assembly 002 (tab, B// cover, status, title, purpose, date and place).
    list.innerHTML=Array.from(registry.values()).filter(s=>s.code!==sessionCode).map(s=>{
      const day=sessionDay(s.date),status=sessionStatus(s.date);
      const purpose=String(s.desc||'').trim(),short=purpose.length>160?purpose.slice(0,157).replace(/\s+\S*$/,'')+'…':purpose;
      return '<a class="catalog-folder session-folder" href="#/sessions/'+encodeURIComponent(s.code)+'" aria-labelledby="sf-'+escape(s.code)+'-title sf-'+escape(s.code)+'-action">'+
        '<span class="catalog-tab">'+escape(s.neighborhood||'Session')+'</span>'+
        '<span class="proposal-cover" aria-hidden="true"><b>B//</b><i>'+escape(day.short)+'</i></span>'+
        '<div><span class="tag">'+escape(status)+'</span><h2 id="sf-'+escape(s.code)+'-title">'+escape(s.title)+'</h2>'+
        (short?'<p>'+escape(short)+'</p>':'')+
        '<p class="catalog-date">'+escape([day.long,s.place].filter(Boolean).join(' · '))+'</p>'+
        '<strong class="file-action" id="sf-'+escape(s.code)+'-action">Open session folder</strong></div></a>';
    }).join('');
    const panel=document.getElementById('committee-access');
    panel.innerHTML='<div><h2>Committee desk</h2><p>'+ (canCreate()?'Signed in as '+escape(boardMember.email):'Everyone can browse. Admitted committee members can sign in to create a session folder.')+'</p></div><div class="actions">'+(canCreate()?'<button type="button" class="primary" id="new-session">Create New Session</button><button class="under" id="board-logout">Sign out</button>':'<button type="button" class="outline" id="board-login">Committee sign-in</button>')+'</div>';
    panel.querySelector('#board-login')?.addEventListener('click',()=>committeeDialog(false));
    panel.querySelector('#new-session')?.addEventListener('click',()=>committeeDialog(true));
    panel.querySelector('#board-logout')?.addEventListener('click',()=>{window.boroughAPI.logout();boardMember=null;fillCollection()});
    if(boardMember?.active&&boardMember.role==='super_admin')showRequestNotice(panel);
  }
  // Board access requests (spec 007 US8). People ask; the super admin is told here and decides.
  // Names, emails and notes are typed by strangers, so they are only ever set as text.
  function el(tag,text,cls){const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;}
  async function showRequestNotice(panel){
    let list=[];try{list=await window.boroughAPI.accessRequests();}catch{return;}
    panel.querySelector('.request-notice')?.remove();
    const box=el('div',null,'request-notice');box.setAttribute('role','status');
    box.append(el('p',list.length?list.length+(list.length===1?' board access request is':' board access requests are')+' waiting for you.':'Super admin: manage the board, requests and the security log.'));
    const b=el('button','Administration'+(list.length?' ('+list.length+')':''),'primary');b.type='button';b.onclick=()=>adminDialog(list.length?'requests':'members');box.append(b);
    panel.append(box);
  }
  let deskSeq=0;
  function deskDialog(title){
    // Each dialog gets its own heading id, so stacked dialogs (Administration, then Edit session) keep their names.
    const hid='desk-heading-'+(++deskSeq);
    const dlg=el('dialog',null,'desk-dialog');dlg.setAttribute('aria-labelledby',hid);
    const close=el('button','×','dialog-close');close.setAttribute('aria-label','Close committee desk');close.onclick=()=>dlg.close();
    const h=el('h2',title);h.id=hid;
    dlg.append(close,el('div','B// COMMITTEE DESK','kicker'),h);dlg.onclose=()=>dlg.remove();document.body.append(dlg);dlg.showModal();return dlg;
  }
  function requestAccessDialog(){
    const dlg=deskDialog('Request committee access');
    dlg.append(el('p','Ask to join the committee desk. The super admin reviews each request, and you can sign in with the password you choose here once it is accepted.'));
    const form=el('form'),out=el('output');out.setAttribute('aria-live','polite');
    const field=(name,label,type,max,auto)=>{const l=el('label',label),i=el(type==='textarea'?'textarea':'input');if(type!=='textarea')i.type=type;i.name=name;i.maxLength=max;i.required=name!=='note';if(auto)i.autocomplete=auto;l.append(i);form.append(l);return i;};
    field('name','Your name','text',80,'name');field('email','Email','email',254,'email');
    const pw=field('password','Choose a password (12 to 128 characters)','password',128,'new-password');pw.minLength=12;
    field('note','How are you connected to the committee? (optional)','textarea',300);
    const submit=el('button','Send request','primary');form.append(submit,out);dlg.append(form);
    form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;
      try{const r=await window.boroughAPI.requestAccess(Object.fromEntries(new FormData(form)));form.replaceChildren(el('p',r?.message||'Request received.'));}
      catch(error){out.textContent=error.message;submit.disabled=false;}};
  }
  // Super-admin administration (spec 007 US2, US8): one place for the board, invitations,
  // access requests and the security log. Everything from the server is set as text.
  function adminDialog(start='members'){
    const dlg=deskDialog('Administration');dlg.classList.add('wide');
    const tabs=el('div',null,'admin-tabs');tabs.setAttribute('role','tablist');
    const body=el('div',null,'admin-body');body.setAttribute('role','tabpanel');
    const views={members:['Members',renderMembers],invite:['Invite',renderInvite],requests:['Requests',renderRequests],moderation:['Moderation',renderModeration],log:['Security log',renderLog]};
    const show=async key=>{
      tabs.querySelectorAll('button').forEach(t=>t.setAttribute('aria-selected',String(t.dataset.tab===key)));
      body.replaceChildren(el('p','Loading…'));
      const content=el('div');try{await views[key][1](content,show);}catch(error){content.replaceChildren(el('p',error.message));}
      body.replaceChildren(content);
    };
    for(const [key,[label]] of Object.entries(views)){const t=el('button',label);t.type='button';t.dataset.tab=key;t.setAttribute('role','tab');t.onclick=()=>show(key);tabs.append(t);}
    dlg.append(tabs,body);show(start);
  }
  async function renderMembers(c,show){
    const members=await window.boroughAPI.members();
    c.append(el('p','Everyone with a board account. Revoking access takes effect on their next action; they can be invited again later.'));
    const table=el('table',null,'security-log'),head=el('tr');
    for(const h of ['Email','Role','Status',''])head.append(el('th',h));table.append(head);
    for(const m of members){
      const tr=el('tr'),act=el('td');
      for(const v of [m.email,m.role==='super_admin'?'Super admin':'Board member',m.active?'Active':'Invited or revoked'])tr.append(el('td',v));
      if(m.role!=='super_admin'&&m.active){const b=el('button','Revoke access','outline');b.type='button';
        b.onclick=async()=>{if(!confirm('Revoke board access for '+m.email+'?'))return;b.disabled=true;
          try{await window.boroughAPI.revoke(m.id);show('members');}catch(error){act.replaceChildren(el('span',error.message));}};act.append(b);}
      tr.append(act);table.append(tr);
    }
    c.append(table);
    const invite=el('button','Invite a board member','primary');invite.type='button';invite.onclick=()=>show('invite');c.append(invite);
  }
  async function renderInvite(c){
    c.append(el('p','Creates a one-time code for one email address. Share the code privately (in person, by phone or a direct message). It expires in 24 hours. The person then uses "Activate an invited account" with that email, the code and a password they choose.'));
    const form=el('form'),label=el('label','Board member email'),input=el('input');input.type='email';input.name='email';input.required=true;input.maxLength=254;input.autocomplete='off';
    label.append(input);const submit=el('button','Create invitation','primary');form.append(label,submit);
    const out=el('div',null,'invite-result');out.setAttribute('aria-live','polite');
    form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;out.replaceChildren();
      try{const r=await window.boroughAPI.invite({email:input.value});
        const code=el('code',r.invitation),copy=el('button','Copy code','outline');copy.type='button';
        copy.onclick=async()=>{try{await navigator.clipboard.writeText(r.invitation);copy.textContent='Copied';}catch{copy.textContent='Select and copy the code';}};
        out.append(el('p','Invitation for '+input.value+' (expires in 24 hours):'),code,copy);form.reset();}
      catch(error){out.replaceChildren(el('p',error.message));}finally{submit.disabled=false;}};
    c.append(form,out);
  }
  async function renderRequests(c,show){
    const requests=await window.boroughAPI.accessRequests();
    c.append(el('p','Emails are not confirmed: anyone can type any address. Check with the person, for example by phone or in person, before you accept.'));
    if(!requests.length){c.append(el('p','No requests waiting.'));return;}
    for(const r of requests){
      const row=el('article',null,'request-row');
      row.append(el('h3',r.name),el('p',r.email+' · unconfirmed email · asked '+new Date(r.requestedAt).toLocaleString()));
      if(r.note)row.append(el('blockquote',r.note));
      if(r.sameEmail>0)row.append(el('p',r.sameEmail+' other '+(r.sameEmail===1?'request uses':'requests use')+' this address. Accepting one declines the others.','request-warning'));
      const actions=el('div',null,'actions'),status=el('p');status.setAttribute('role','status');
      for(const [label,value,cls] of [['Accept','approved','primary'],['Decline','declined','outline']]){
        const b=el('button',label,cls);b.type='button';
        b.onclick=async()=>{actions.querySelectorAll('button').forEach(x=>x.disabled=true);
          try{await window.boroughAPI.decideRequest(r.id,value);status.textContent=value==='approved'?'Accepted. '+r.email+' can now sign in.':'Declined.';
            if(value==='approved')c.querySelectorAll('.request-row').forEach(other=>{if(other!==row&&other.dataset.email===r.email)other.remove();});}
          catch(error){status.textContent=error.message;actions.querySelectorAll('button').forEach(x=>x.disabled=false);}
          const panel=document.getElementById('committee-access');if(panel)showRequestNotice(panel);};
        actions.append(b);
      }
      row.dataset.email=r.email;row.append(actions,status);c.append(row);
    }
  }
  // Moderation (spec 008): the super admin sees everything posted and can remove (hide) or restore
  // it, and edit session details. Original text is shown here only; the public sees a notice.
  const kindLabels={session:'Session',entry:'Comment',reply:'Reply',material:'Upload'};
  const removalReasons=['Hateful, harassing or threatening','Spam or advertising','Shares personal information','Unsafe, illegal or explicit','Off-topic or duplicate','Other'];
  const when=t=>{const d=new Date(t);return isNaN(d)?'':d.toLocaleString();};
  async function renderModeration(c){
    c.append(el('p','Everything neighbors and the board have posted. Removing hides it from the public site at once: a short notice replaces a comment or reply, and sessions and uploads disappear. You can restore anything here. Voice-note audio is erased for good when its comment is removed. Nobody can edit what a neighbor wrote.','mod-intro'));
    const bar=el('div',null,'mod-toolbar');
    const pick=(label,opts)=>{const l=el('label',null,'mod-filter'),sel=el('select');l.append(el('span',label),sel);for(const [v,t] of opts){const o=el('option',t);o.value=v;sel.append(o);}return [l,sel];};
    const [kindBox,kind]=pick('Show',[['all','Everything'],['entry','Comments'],['reply','Replies'],['material','Uploads'],['session','Sessions']]);
    const [stateBox,state]=pick('Status',[['all','On the site and removed'],['shown','On the site'],['removed','Removed']]);
    const searchBox=el('label',null,'mod-filter mod-search'),search=el('input');search.type='search';search.placeholder='Text, names or sessions';searchBox.append(el('span','Search'),search);
    bar.append(kindBox,stateBox,searchBox);
    const count=el('p',null,'mod-count');count.setAttribute('aria-live','polite');
    const list=el('div',null,'mod-list');
    const logBox=el('details',null,'mod-log'),logList=el('ol');logBox.append(el('summary','Moderation log'),logList);
    c.append(bar,count,list,logBox);
    let items=[],limit=60;
    const load=async()=>{items=await window.boroughAPI.moderationItems();items.sort((a,b)=>String(b.created).localeCompare(String(a.created)));draw();};
    const loadLog=async()=>{
      const actions=await window.boroughAPI.moderationActions(100).catch(()=>[]);
      logList.replaceChildren(...(actions.length?actions.map(a=>{const li=el('li');
        li.append(el('time',when(a.at)),el('strong',{remove:'Removed',restore:'Restored',edit:'Edited'}[a.action]||a.action),el('span',(kindLabels[a.kind]||a.kind).toLowerCase()+' '+a.targetId),el('span',a.actor,'mod-actor'));
        if(a.reason)li.append(el('span','Reason: '+a.reason,'mod-reason'));if(a.detail)li.append(el('span',a.detail,'mod-reason'));return li;}):[el('li','No moderation yet.')]));
    };
    const afterChange=async(it,removed)=>{
      try{if(it.kind==='session'){if(removed)registry.delete(it.sessionCode);}else if(it.kind==='entry'&&removed)pinsFor(it.sessionCode)?.delete?.(it.id);}catch{}
      await load();await loadLog();
    };
    function row(it){
      const art=el('article',null,'mod-row');art.dataset.kind=it.kind;if(it.removed)art.dataset.removed='true';
      const head=el('div',null,'mod-head');
      const badge=el('span',kindLabels[it.kind]||it.kind,'mod-kind');
      const where=el('a',it.sessionTitle||it.sessionCode,'mod-session');where.href='#/sessions/'+encodeURIComponent(it.sessionCode);
      head.append(badge,where,el('time',when(it.created)));
      art.append(head);
      if(it.author)art.append(el('p',it.author,'mod-author'));
      art.append(el('p',it.text||'(no text)','mod-text'));
      if(it.extra)art.append(el('p',it.extra,'mod-extra'));
      if(it.removed){const r=el('p',null,'mod-removed');r.append(uiIcon('info'),el('span','Removed'+(it.removedBy?' by '+it.removedBy:'')+' on '+when(it.removedAt)+(it.reason?'. Reason: '+it.reason:'')));art.append(r);}
      const actions=el('div',null,'mod-actions'),status=el('p',null,'mod-status');status.setAttribute('role','status');
      const btn=(label,cls,fn)=>{const b=el('button',label,cls);b.type='button';b.onclick=fn;actions.append(b);return b;};
      if(it.removed){
        btn('Restore','outline',async e=>{e.currentTarget.disabled=true;try{await window.boroughAPI.restoreContent(it.kind,it.id);await afterChange(it,false);}catch(error){status.textContent=error.message;e.currentTarget.disabled=false;}});
      }else{
        if(it.kind==='session')btn('Edit session','outline',async()=>{
          let s=registry.get(it.sessionCode);
          if(!s||s.id!==it.id){try{s=(await window.boroughAPI.read()).sessions.find(x=>x.id===it.id);}catch{}}
          if(!s){status.textContent='This session could not be loaded. Refresh and try again.';return;}
          createSessionDialog(s,()=>afterChange(it,false));
        });
        const remove=btn('Remove','danger',()=>{
          remove.hidden=true;
          const form=el('form',null,'mod-remove');
          const reasonBox=el('label',null,'mod-filter'),reason=el('select');reasonBox.append(el('span','Reason'),reason);
          for(const r of removalReasons){const o=el('option',r);o.value=r;reason.append(o);}
          const noteBox=el('label',null,'mod-filter'),note=el('input');note.maxLength=200;note.placeholder='Optional note for the log';noteBox.append(el('span','Note'),note);
          reason.onchange=()=>{note.required=reason.value==='Other';note.placeholder=note.required?'Say why (required)':'Optional note for the log';};
          const go=el('button','Remove from the site','danger');const cancel=el('button','Cancel','outline');cancel.type='button';
          cancel.onclick=()=>{form.remove();remove.hidden=false;};
          form.append(reasonBox,noteBox,go,cancel);
          form.onsubmit=async e=>{e.preventDefault();go.disabled=true;
            const why=reason.value==='Other'?note.value.trim():reason.value+(note.value.trim()?': '+note.value.trim():'');
            try{await window.boroughAPI.removeContent(it.kind,it.id,why);await afterChange(it,true);}
            catch(error){status.textContent=error.message;go.disabled=false;}};
          actions.after(form);reason.focus();
        });
      }
      art.append(actions,status);return art;
    }
    function draw(){
      const q=search.value.trim().toLowerCase();
      const shown=items.filter(it=>(kind.value==='all'||it.kind===kind.value)&&(state.value==='all'||(state.value==='removed')===!!it.removed)&&
        (!q||[it.text,it.author,it.sessionTitle,it.sessionCode,it.extra,it.reason].some(v=>String(v||'').toLowerCase().includes(q))));
      const removedCount=items.filter(it=>it.removed).length;
      count.textContent=shown.length+' of '+items.length+' items'+(removedCount?' · '+removedCount+' removed':'');
      list.replaceChildren(...shown.slice(0,limit).map(row));
      if(shown.length>limit){const more=el('button','Show more','outline mod-more');more.type='button';more.onclick=()=>{limit+=60;draw();};list.append(more);}
      if(!shown.length)list.append(el('p','Nothing matches.','mod-empty'));
    }
    kind.onchange=state.onchange=()=>{limit=60;draw();};search.oninput=()=>{limit=60;draw();};
    await load();loadLog();
  }
  // Latest security events (spec 007 T057). Addresses are never stored, only daily network tokens.
  const eventLabels={moderate:'Moderation',material_upload:'File upload',login:'Signed in',login_failed:'Failed sign-in',logout:'Signed out',activate:'Account activation',invite:'Invitation',revoke:'Access revoked',rate_limited:'Rate limit',access_request:'Access request',approve:'Request accepted',decline:'Request declined',role_change:'Role change',csp_violation:'Browser policy report',origin_denied:'Foreign site blocked'};
  async function renderLog(c){
    const events=await window.boroughAPI.securityEvents(100);
    c.append(el('p','The latest 100 security events, newest first. Network codes change daily and cannot be turned back into an address.'));
    if(events.length){
      const table=el('table',null,'security-log'),head=el('tr');
      for(const h of ['When','Event','Result','Who','Network','Device'])head.append(el('th',h));table.append(head);
      for(const e of events){const tr=el('tr');if(e.outcome!=='ok')tr.className='denied';
        for(const v of [new Date(e.at).toLocaleString(),(eventLabels[e.action]||e.action)+(e.detail?' · '+e.detail:''),e.outcome,e.actor,e.netToken||'—',e.device||'—'])tr.append(el('td',v));
        table.append(tr);}
      const wrap=el('div',null,'security-log-wrap');wrap.append(table);c.append(wrap);
    }else c.append(el('p','No events yet.'));
    // Daily anonymous visits (totals only) for committee reporting.
    let days=[];try{days=await window.boroughAPI.visitSummaries(30);}catch{}
    if(days.length){const t=el('table',null,'security-log'),h=el('tr');for(const x of ['Day','Visit sessions (networks)','Devices','Requests'])h.append(el('th',x));t.append(h);
      for(const d of days){const tr=el('tr');for(const v of [d.day,String(d.visitSessions),String(d.devices),String(d.requests)])tr.append(el('td',v));t.append(tr);}
      const w2=el('div',null,'security-log-wrap');w2.append(el('h3','Anonymous visits, last 30 days'),t);c.append(w2);}
  }
  // Session creation (spec 002): where, what and when, with neighborhood geo tags and a pin map
  // instead of typed coordinates. Built with DOM calls; tiles come from the OpenStreetMap server the
  // CSP already allows.
  const iconPaths={pin:'M12 21s-6.5-6-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 15 12 21 12 21zM12 12.4a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8z',search:'M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4.5-4.5',title:'M5 6h14M12 6v13M9 19h6',calendar:'M4 6.5h16V20H4zM4 10.5h16M8 3.5v5M16 3.5v5',venue:'M3.5 20V9.5L12 4l8.5 5.5V20M9.5 20v-5.5h5V20M2 20h20',purpose:'M4 5h16v11H10l-6 4.5z',folder:'M3 6.5h6.5l2 2.5H21v10.5H3z',tag:'M3.5 12.5V3.5h9l8.5 8.5-9 9zM8 8h.01',plus:'M12 5v14M5 12h14',minus:'M5 12h14',info:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5h.01',target:'M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22M12 13.2a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4z',home:'M3.5 11.5 12 4l8.5 7.5M6 9.8V20h12V9.8',upload:'M12 16V4M7 9l5-5 5 5M4 20h16',download:'M12 4v12M7 11l5 5 5-5M4 20h16',file:'M6 3h8l5 5v13H6zM14 3v5h5'};
  function uiIcon(name,cls='ui-icon'){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('class',cls);
    p.setAttribute('d',iconPaths[name]);svg.append(p);return svg;
  }
  // Approximate neighborhood centres; the pin can be moved on the map afterwards.
  const brooklynTags=[['Bay Ridge',40.6262,-74.0300],['Bedford-Stuyvesant',40.6872,-73.9418],['Bensonhurst',40.6047,-73.9937],['Boerum Hill',40.6848,-73.9840],['Borough Park',40.6331,-73.9969],['Brighton Beach',40.5776,-73.9614],['Brooklyn Heights',40.6959,-73.9936],['Brownsville',40.6618,-73.9118],['Bushwick',40.6944,-73.9213],['Canarsie',40.6402,-73.9060],['Carroll Gardens',40.6795,-73.9991],['Clinton Hill',40.6897,-73.9661],['Cobble Hill',40.6865,-73.9962],['Coney Island',40.5755,-73.9707],['Crown Heights',40.6694,-73.9422],['Cypress Hills',40.6826,-73.8738],['Ditmas Park',40.6409,-73.9614],['Downtown Brooklyn',40.6928,-73.9857],['DUMBO',40.7033,-73.9881],['Dyker Heights',40.6215,-74.0095],['East Flatbush',40.6531,-73.9300],['East New York',40.6663,-73.8826],['Flatbush',40.6409,-73.9575],['Flatlands',40.6232,-73.9324],['Fort Greene',40.6888,-73.9764],['Gowanus',40.6733,-73.9903],['Gravesend',40.5976,-73.9750],['Greenpoint',40.7300,-73.9540],['Kensington',40.6393,-73.9727],['Marine Park',40.6096,-73.9289],['Midwood',40.6204,-73.9600],['Mill Basin',40.6085,-73.9110],['Park Slope',40.6710,-73.9814],['Prospect Heights',40.6775,-73.9692],['Prospect Lefferts Gardens',40.6590,-73.9518],['Red Hook',40.6755,-74.0100],['Sheepshead Bay',40.5865,-73.9440],['Sunset Park',40.6455,-74.0124],['Williamsburg',40.7081,-73.9571],['Windsor Terrace',40.6538,-73.9757]];
  function pinMap(onChange){
    const T=256,MINZ=10,MAXZ=18,clampZ=z=>Math.max(MINZ,Math.min(MAXZ,z));
    const tx=(lon,n)=>(lon+180)/360*n,ty=(lat,n)=>(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*n;
    const lonOf=(x,n)=>x/n*360-180,latOf=(y,n)=>Math.atan(Math.sinh(Math.PI*(1-2*y/n)))*180/Math.PI;
    const home={lat:40.6501,lon:-73.9496,zoom:12},view={...home},state={pin:null};
    const wrap=el('div',null,'pin-map-wrap'),box=el('div',null,'pin-map'),tiles=el('div',null,'pin-map-tiles'),marker=el('div',null,'pin-map-marker');
    box.tabIndex=0;box.setAttribute('role','application');
    box.setAttribute('aria-label','Session map. Drag to move, scroll or pinch to zoom, click to place the pin. Keyboard: arrow keys move the pin, plus and minus zoom.');
    marker.append(uiIcon('pin','pin-map-icon'));marker.hidden=true;
    const size=()=>[box.clientWidth||560,box.clientHeight||300];
    // Map controls: zoom in, current level, zoom out, then centre on the pin and show all of Brooklyn.
    const controls=el('div',null,'pin-map-controls'),level=el('span',null,'pin-map-level');level.setAttribute('aria-hidden','true');
    const control=(name,label,fn)=>{const b=el('button');b.type='button';b.title=label;b.setAttribute('aria-label',label);b.append(uiIcon(name));b.onclick=e=>{e.stopPropagation();fn();};return b;};
    const zoomIn=control('plus','Zoom in',()=>zoomBy(1)),zoomOut=control('minus','Zoom out',()=>zoomBy(-1));
    const toPin=control('target','Centre the map on the pin',()=>{if(state.pin){view.lat=state.pin[0];view.lon=state.pin[1];view.zoom=Math.max(view.zoom,15);draw();}});
    const toHome=control('home','Show all of Brooklyn',()=>{Object.assign(view,home);draw();});
    const zoomGroup=el('div',null,'pin-map-zoom');zoomGroup.append(zoomIn,level,zoomOut);
    controls.append(zoomGroup,toPin,toHome);
    const credit=el('small',null,'pin-map-credit'),a=el('a','OpenStreetMap contributors');a.href='https://www.openstreetmap.org/copyright';a.target='_blank';a.rel='noopener';credit.append('© ',a);
    box.append(tiles,marker,controls,credit);
    const hint=el('p',null,'pin-map-hint');hint.append(el('span','Drag to move'),el('span','Scroll, pinch or +/− to zoom'),el('span','Click to place the pin'));
    wrap.append(box,hint);
    const cache=new Map();
    function draw(){
      const [W,H]=size(),n=2**view.zoom,fx=tx(view.lon,n),fy=ty(view.lat,n),keep=new Set();
      for(let x=Math.floor(fx-W/2/T);x<=Math.floor(fx+W/2/T);x++)for(let y=Math.floor(fy-H/2/T);y<=Math.floor(fy+H/2/T);y++){
        if(y<0||y>=n)continue;const key=view.zoom+'/'+(((x%n)+n)%n)+'/'+y;
        let img=cache.get(key);
        if(!img){img=document.createElement('img');img.alt='';img.draggable=false;img.src='https://tile.openstreetmap.org/'+key+'.png';cache.set(key,img);}
        img.style.left=(W/2+(x-fx)*T)+'px';img.style.top=(H/2+(y-fy)*T)+'px';keep.add(img);
        if(img.parentNode!==tiles)tiles.append(img);
      }
      for(const img of [...tiles.children])if(!keep.has(img))img.remove();
      if(cache.size>400)for(const [k,img] of cache)if(!keep.has(img))cache.delete(k);
      marker.hidden=!state.pin;
      if(state.pin){marker.style.left=(W/2+(tx(state.pin[1],n)-fx)*T)+'px';marker.style.top=(H/2+(ty(state.pin[0],n)-fy)*T)+'px';}
      level.textContent=String(view.zoom);zoomIn.disabled=view.zoom>=MAXZ;zoomOut.disabled=view.zoom<=MINZ;toPin.disabled=!state.pin;
    }
    const fromPixel=(px,py)=>{const [W,H]=size(),n=2**view.zoom;return [latOf(ty(view.lat,n)+(py-H/2)/T,n),lonOf(tx(view.lon,n)+(px-W/2)/T,n)];};
    const setCentre=(cx,cy)=>{const n=2**view.zoom;view.lon=lonOf(cx,n);view.lat=Math.max(-85,Math.min(85,latOf(Math.max(0,Math.min(n,cy)),n)));};
    // Zoom so that the point under (px,py) stays under the cursor or fingers.
    function zoomAt(z,px,py){
      z=clampZ(z);if(z===view.zoom)return;const [W,H]=size();
      if(px===undefined){px=W/2;py=H/2;}
      const [lat,lon]=fromPixel(px,py);view.zoom=z;const n=2**z;setCentre(tx(lon,n)-(px-W/2)/T,ty(lat,n)-(py-H/2)/T);draw();
    }
    const zoomBy=d=>zoomAt(view.zoom+d);
    const place=(lat,lon,recentre,zoomTo,source='map')=>{state.pin=[+lat.toFixed(6),+lon.toFixed(6)];if(zoomTo)view.zoom=clampZ(zoomTo);if(recentre){view.lat=lat;view.lon=lon;}draw();onChange(state.pin,source);};
    const local=e=>{const r=box.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];};
    // Pointer gestures: one finger or the mouse drags, two fingers pinch, a tap or click places the pin.
    const pointers=new Map();let drag=null,pinch=null;
    box.addEventListener('pointerdown',e=>{
      if(e.target.closest('button,a'))return;
      box.setPointerCapture(e.pointerId);pointers.set(e.pointerId,local(e));
      const n=2**view.zoom;
      if(pointers.size===1)drag={start:local(e),cx:tx(view.lon,n),cy:ty(view.lat,n),moved:false};
      if(pointers.size===2){const [p,q]=[...pointers.values()];pinch={dist:Math.hypot(p[0]-q[0],p[1]-q[1])||1,zoom:view.zoom};if(drag)drag.moved=true;}
    });
    box.addEventListener('pointermove',e=>{
      if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,local(e));
      if(pinch&&pointers.size>=2){const [p,q]=[...pointers.values()];const z=Math.round(pinch.zoom+Math.log2(Math.hypot(p[0]-q[0],p[1]-q[1])/pinch.dist));if(z!==view.zoom)zoomAt(z,(p[0]+q[0])/2,(p[1]+q[1])/2);return;}
      if(!drag)return;const [x,y]=local(e),dx=x-drag.start[0],dy=y-drag.start[1];
      if(!drag.moved&&Math.hypot(dx,dy)<5)return;
      if(!drag.moved){drag.moved=true;box.classList.add('dragging');}
      setCentre(drag.cx-dx/T,drag.cy-dy/T);draw();
    });
    const end=e=>{
      if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);
      if(pointers.size<2)pinch=null;
      if(pointers.size===0){
        if(drag&&!drag.moved&&e.type==='pointerup'){const [x,y]=local(e),[lat,lon]=fromPixel(x,y);place(lat,lon,false);}
        drag=null;box.classList.remove('dragging');
      }else if(drag){drag.moved=true;const n=2**view.zoom;const [p]=[...pointers.values()];drag.start=p;drag.cx=tx(view.lon,n);drag.cy=ty(view.lat,n);}
    };
    box.addEventListener('pointerup',end);box.addEventListener('pointercancel',end);
    let lastWheel=0;
    box.addEventListener('wheel',e=>{e.preventDefault();const now=Date.now();if(now-lastWheel<220||Math.abs(e.deltaY)<2)return;lastWheel=now;const [x,y]=local(e);zoomAt(view.zoom+(e.deltaY<0?1:-1),x,y);},{passive:false});
    box.addEventListener('dblclick',e=>{if(e.target.closest('button,a'))return;e.preventDefault();const [x,y]=local(e);zoomAt(view.zoom+1,x,y);});
    box.addEventListener('keydown',e=>{
      if(e.key==='+'||e.key==='='){e.preventDefault();zoomBy(1);return;}
      if(e.key==='-'||e.key==='_'){e.preventDefault();zoomBy(-1);return;}
      const d={ArrowUp:[0,-12],ArrowDown:[0,12],ArrowLeft:[-12,0],ArrowRight:[12,0]}[e.key];if(!d)return;e.preventDefault();
      const [W,H]=size(),n=2**view.zoom;
      if(!state.pin){setCentre(tx(view.lon,n)+d[0]*4/T,ty(view.lat,n)+d[1]*4/T);draw();return;}
      const px=W/2+(tx(state.pin[1],n)-tx(view.lon,n))*T+d[0],py=H/2+(ty(state.pin[0],n)-ty(view.lat,n))*T+d[1];const [lat,lon]=fromPixel(px,py);place(lat,lon,false);
    });
    return {box:wrap,map:box,draw,place,get pin(){return state.pin;},get centre(){return [view.lat,view.lon];}};
  }
  // Session maps (Midwood and every new session): live street tiles that zoom and pan like the
  // Create Session map, but held to the session's own area. Pins carry --lat/--lon and are projected.
  const liveMaps=new WeakMap(),liveViews=new Map();
  function liveSurvey(box){
    if(liveMaps.has(box))return liveMaps.get(box);
    const MAXZ=18,PAD=.06,b=geo,projected=Boolean(box.closest('#projector-map')),key='projector|'+mapCode;
    const wx=(lon,z)=>(lon+180)/360*256*2**z,wy=(lat,z)=>(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*256*2**z;
    const lonOf=(x,z)=>x/(256*2**z)*360-180,latOf=(y,z)=>Math.atan(Math.sinh(Math.PI*(1-2*y/(256*2**z))))*180/Math.PI;
    const padLon=(b.east-b.west)*PAD,padLat=(b.north-b.south)*PAD,area={west:b.west-padLon,east:b.east+padLon,north:b.north+padLat,south:b.south-padLat};
    const size=()=>[box.clientWidth,box.clientHeight];
    const fitZ=()=>{const [W,H]=size();if(!W||!H)return 14;return Math.min(Math.log2(W/(wx(area.east,0)-wx(area.west,0))),Math.log2(H/(wy(area.south,0)-wy(area.north,0))));};
    const saved=projected?liveViews.get(key):null;
    const view=saved?{...saved}:{lat:(b.north+b.south)/2,lon:(b.west+b.east)/2,zoom:null};
    const tiles=box.querySelector('.map-tiles')||box.insertAdjacentElement('afterbegin',el('div',null,'map-tiles'));
    box.classList.add('live');
    const editing=box.classList.contains('editing');
    if(!editing&&!box.hasAttribute('role')){box.tabIndex=0;box.setAttribute('role','application');box.setAttribute('aria-label','Map of '+mapName()+'. Drag to move, scroll or pinch to zoom. Keyboard: arrow keys move the map, plus and minus zoom.');}
    const controls=el('div',null,'pin-map-controls'),level=el('span',null,'pin-map-level');level.setAttribute('aria-hidden','true');
    const control=(name,label,fn)=>{const c=el('button');c.type='button';c.title=label;c.setAttribute('aria-label',label);c.append(uiIcon(name));c.onclick=e=>{e.preventDefault();e.stopPropagation();fn();};return c;};
    const zoomIn=control('plus','Zoom in',()=>zoomAt(view.zoom+1)),zoomOut=control('minus','Zoom out',()=>zoomAt(view.zoom-1));
    const toHome=control('home','Show all of '+mapName(),()=>{view.lat=(b.north+b.south)/2;view.lon=(b.west+b.east)/2;view.zoom=fitZ();draw();});
    const group=el('div',null,'pin-map-zoom');group.append(zoomIn,level,zoomOut);controls.append(group,toHome);
    box.append(controls);
    if(projected){const credit=el('small',null,'pin-map-credit');credit.append('© OpenStreetMap contributors');box.append(credit);}
    const cache=new Map();
    const api={draw,onTap:null,reveal(p){const z=view.zoom??fitZ(),[W,H]=size(),x=wx(p[1],z)-wx(view.lon,z),y=wy(p[0],z)-wy(view.lat,z);if(Math.abs(x)>W/2-30||Math.abs(y)>H/2-30){view.lat=p[0];view.lon=p[1];draw();}}};
    function clampView(){
      const min=fitZ();if(view.zoom===null||view.zoom<min)view.zoom=min;view.zoom=Math.min(MAXZ,view.zoom);
      const z=view.zoom,[W,H]=size(),L=wx(area.west,z),R=wx(area.east,z),T=wy(area.north,z),B=wy(area.south,z);
      let cx=wx(view.lon,z),cy=wy(view.lat,z);
      cx=R-L<=W?(L+R)/2:Math.max(L+W/2,Math.min(R-W/2,cx));cy=B-T<=H?(T+B)/2:Math.max(T+H/2,Math.min(B-H/2,cy));
      view.lon=lonOf(cx,z);view.lat=latOf(cy,z);
    }
    function draw(){
      const [W,H]=size();if(!W||!H)return;
      clampView();
      const z=view.zoom,tz=Math.max(0,Math.min(MAXZ,Math.round(z))),k=2**(z-tz),T=256*k,n=2**tz;
      const fx=wx(view.lon,tz)/256,fy=wy(view.lat,tz)/256,seen=new Set();
      for(let x=Math.floor(fx-W/2/T);x<=Math.floor(fx+W/2/T);x++)for(let y=Math.floor(fy-H/2/T);y<=Math.floor(fy+H/2/T);y++){
        if(y<0||y>=n||x<0||x>=n)continue;const id=tz+'/'+x+'/'+y;
        let img=cache.get(id);
        if(!img){img=document.createElement('img');img.alt='';img.draggable=false;img.src='https://tile.openstreetmap.org/'+id+'.png';cache.set(id,img);}
        img.style.cssText='left:'+(W/2+(x-fx)*T)+'px;top:'+(H/2+(y-fy)*T)+'px;width:'+(T+.5)+'px;height:'+(T+.5)+'px';seen.add(img);
        if(img.parentNode!==tiles)tiles.append(img);
      }
      for(const img of [...tiles.children])if(!seen.has(img))img.remove();
      if(cache.size>300)for(const [id,img] of cache)if(!seen.has(img))cache.delete(id);
      const cx=wx(view.lon,z),cy=wy(view.lat,z);
      for(const m of box.querySelectorAll('.map-pin-stack,.cross-pin')){
        const lat=parseFloat(m.style.getPropertyValue('--lat')),lon=parseFloat(m.style.getPropertyValue('--lon'));
        if(!Number.isFinite(lat)||!Number.isFinite(lon))continue;
        m.style.left=(W/2+wx(lon,z)-cx)+'px';m.style.top=(H/2+wy(lat,z)-cy)+'px';
      }
      const min=fitZ(),times=Math.round(2**(z-min));
      level.textContent=times+'×';zoomIn.disabled=z>=MAXZ-1e-6;zoomOut.disabled=z<=min+1e-6;toHome.disabled=z<=min+1e-6;
      if(projected)liveViews.set(key,{...view});
    }
    const fromPixel=(px,py)=>{const [W,H]=size(),z=view.zoom;return [latOf(wy(view.lat,z)+py-H/2,z),lonOf(wx(view.lon,z)+px-W/2,z)];};
    function zoomAt(z,px,py){
      const [W,H]=size();if(px===undefined){px=W/2;py=H/2;}
      z=Math.max(fitZ(),Math.min(MAXZ,z));if(Math.abs(z-view.zoom)<1e-6)return;
      const [lat,lon]=fromPixel(px,py);view.zoom=z;view.lon=lonOf(wx(lon,z)-(px-W/2),z);view.lat=latOf(wy(lat,z)-(py-H/2),z);draw();
    }
    const local=e=>{const r=box.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];};
    const pointers=new Map();let drag=null,pinch=null;
    box.addEventListener('pointerdown',e=>{
      if(e.target.closest('.pin-map-controls,.map-pin,a'))return;
      pointers.set(e.pointerId,local(e));
      if(pointers.size===1)drag={id:e.pointerId,start:local(e),cx:wx(view.lon,view.zoom),cy:wy(view.lat,view.zoom),moved:false};
      if(pointers.size===2){const [p,q]=[...pointers.values()];pinch={dist:Math.hypot(p[0]-q[0],p[1]-q[1])||1,zoom:view.zoom};if(drag)drag.moved=true;}
    });
    box.addEventListener('pointermove',e=>{
      if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,local(e));
      if(pinch&&pointers.size>=2){const [p,q]=[...pointers.values()];zoomAt(pinch.zoom+Math.log2(Math.hypot(p[0]-q[0],p[1]-q[1])/pinch.dist),(p[0]+q[0])/2,(p[1]+q[1])/2);return;}
      if(!drag)return;const [x,y]=local(e),dx=x-drag.start[0],dy=y-drag.start[1];
      if(!drag.moved&&Math.hypot(dx,dy)<5)return;
      if(!drag.moved){drag.moved=true;box.classList.add('dragging');try{box.setPointerCapture(e.pointerId);}catch{}}
      const z=view.zoom;view.lon=lonOf(drag.cx-dx,z);view.lat=latOf(drag.cy-dy,z);draw();
    });
    const end=e=>{
      if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);
      if(pointers.size<2)pinch=null;
      if(pointers.size===0){
        if(drag&&!drag.moved&&e.type==='pointerup'&&api.onTap){const [x,y]=local(e),[lat,lon]=fromPixel(x,y);api.onTap(lat,lon);}
        drag=null;box.classList.remove('dragging');
      }else if(drag){drag.moved=true;const [p]=[...pointers.values()];drag.start=p;drag.cx=wx(view.lon,view.zoom);drag.cy=wy(view.lat,view.zoom);}
    };
    box.addEventListener('pointerup',end);box.addEventListener('pointercancel',end);
    let lastWheel=0;
    box.addEventListener('wheel',e=>{e.preventDefault();const now=Date.now();if(now-lastWheel<220||Math.abs(e.deltaY)<2)return;lastWheel=now;const [x,y]=local(e);zoomAt(view.zoom+(e.deltaY<0?1:-1),x,y);},{passive:false});
    box.addEventListener('dblclick',e=>{if(e.target.closest('.pin-map-controls,.map-pin,a'))return;e.preventDefault();const [x,y]=local(e);zoomAt(view.zoom+1,x,y);});
    box.addEventListener('keydown',e=>{
      if(e.target!==box)return;
      if(e.key==='+'||e.key==='='){e.preventDefault();zoomAt(view.zoom+1);return;}
      if(e.key==='-'||e.key==='_'){e.preventDefault();zoomAt(view.zoom-1);return;}
      const d={ArrowUp:[0,-60],ArrowDown:[0,60],ArrowLeft:[-60,0],ArrowRight:[60,0]}[e.key];if(!d)return;e.preventDefault();
      const z=view.zoom;view.lon=lonOf(wx(view.lon,z)+d[0],z);view.lat=latOf(wy(view.lat,z)+d[1],z);draw();
    });
    new ResizeObserver(()=>draw()).observe(box);
    liveMaps.set(box,api);draw();return api;
  }
  // Any session map that appears on the page goes live; pins added later are projected on the next frame.
  const pendingMaps=new Set();let mapFrame=0;
  new MutationObserver(list=>{
    for(const m of list)for(const node of m.addedNodes){
      if(node.nodeType!==1||node.parentElement?.classList.contains('map-tiles'))continue;
      const own=node.closest?.('.survey-map');
      if(own)pendingMaps.add(own);
      node.querySelectorAll?.('.survey-map').forEach(x=>pendingMaps.add(x));
    }
    if(pendingMaps.size&&!mapFrame)mapFrame=requestAnimationFrame(()=>{mapFrame=0;for(const box of pendingMaps){if(box.isConnected){const live=liveMaps.get(box);live?live.draw():liveSurvey(box);}}pendingMaps.clear();});
  }).observe(document.body,{childList:true,subtree:true});
  let fieldSeq=0;
  function field(labelText,iconName,control,hint){
    const box=el('div',null,'field'),target=control.matches('input,textarea,select')?control:control.querySelector('input,textarea,select');
    target.id=target.id||'create-field-'+(++fieldSeq);
    const label=el('label',null,'field-label');label.htmlFor=target.id;label.append(uiIcon(iconName),labelText);box.append(label);
    if(hint){const h=el('span',hint,'field-hint');h.id=target.id+'-hint';target.setAttribute('aria-describedby',h.id);box.append(h);}
    box.append(control);return box;
  }
  function section(num,title,iconName){
    const fs=el('fieldset',null,'create-step'),lg=el('legend');lg.append(el('span',String(num),'step-num'),uiIcon(iconName),title);fs.append(lg);return fs;
  }
  // Address lookup (NYC Planning GeoSearch, no key, CORS-enabled). Only board members creating a
  // session use it; it receives what they type and where they drop the pin. Results are validated
  // and shown as text only.
  const geoSearchURL='https://geosearch.planninglabs.nyc/v2/';
  const titleCase=t=>t.toLowerCase().replace(/(^|[\s\-\/(])([a-z])/g,(m,p,c)=>p+c.toUpperCase());
  function geoLabel(p){const name=typeof p.name==='string'?titleCase(p.name):'',borough=typeof p.borough==='string'?p.borough:'';return (name+(borough&&!name.includes(borough)?', '+borough:'')).slice(0,120);}
  async function geoLookup(path,params,signal){
    const r=await fetch(geoSearchURL+path+'?'+new URLSearchParams(params),{signal,credentials:'omit',referrerPolicy:'no-referrer'});
    if(!r.ok)throw new Error('Address lookup failed ('+r.status+')');
    const j=await r.json();
    return (Array.isArray(j?.features)?j.features:[]).map(ft=>{
      const c=ft?.geometry?.coordinates,p=ft?.properties||{};
      if(!Array.isArray(c)||c.length<2||!Number.isFinite(c[0])||!Number.isFinite(c[1]))return null;
      const label=geoLabel(p);if(!label)return null;
      return {lat:c[1],lon:c[0],label,hood:typeof p.neighbourhood==='string'?p.neighbourhood.slice(0,80):''};
    }).filter(x=>x&&x.lat>40.45&&x.lat<40.95&&x.lon>-74.3&&x.lon<-73.65);
  }
  function createSessionDialog(existing=null,onSaved=null){
    const dlg=deskDialog(existing?'Edit session':'Create New Session');dlg.classList.add('create-dialog');
    dlg.append(el('p',existing?'Change the details of '+existing.title+'. Comments, replies and uploads stay as they are. The change is logged.':'Open a folder for a gathering. Say where it happens, what it is about, and when.','create-intro'));
    const form=el('form');
    const input=(name,type='text',max=120,placeholder='')=>{const i=el('input');i.name=name;i.type=type;i.required=true;if(type!=='date')i.maxLength=max;if(placeholder)i.placeholder=placeholder;return i;};

    const where=section(1,'Where is it?','pin');
    const hood=input('neighborhood','text',120,'Search neighborhoods or type one');hood.autocomplete='off';
    const searchWrap=el('div',null,'input-with-icon');searchWrap.append(uiIcon('search'),hood);
    const chips=el('div',null,'geo-tags');chips.setAttribute('role','group');chips.setAttribute('aria-label','Brooklyn neighborhood tags');
    // Meeting place or address: linked to the pin both ways.
    const place=input('place','text',120,'Type an address or place, e.g. 975 East 16th Street');
    place.autocomplete='off';place.setAttribute('role','combobox');place.setAttribute('aria-autocomplete','list');place.setAttribute('aria-expanded','false');
    const list=el('ul',null,'geo-suggest');list.id='geo-suggest-list';list.setAttribute('role','listbox');list.setAttribute('aria-label','Address suggestions');list.hidden=true;place.setAttribute('aria-controls',list.id);
    const placeWrap=el('div',null,'input-with-icon combo');placeWrap.append(uiIcon('venue'),place,list);
    const nearest=el('div',null,'geo-nearest');nearest.hidden=true;
    const status=el('p',null,'pin-status');status.setAttribute('aria-live','polite');
    const say=(iconName,text,set=true)=>{status.replaceChildren(uiIcon(iconName),el('span',text));status.classList.toggle('set',set);};
    let chosen=null,hoodAuto=true,placeAuto=true,suggestAbort=null,reverseAbort=null,suggestTimer=0,reverseTimer=0,options=[],active=-1;
    const markChip=name=>{chosen=null;for(const x of chipButtons){const on=!!name&&x.dataset.name===name.toLowerCase();x.setAttribute('aria-pressed',String(on));if(on)chosen=x.dataset.label;}};
    const fillHood=h=>{if(!h||!(hoodAuto||!hood.value.trim()))return;const tag=brooklynTags.find(([n])=>n.toLowerCase()===h.toLowerCase());hood.value=tag?tag[0]:h;hoodAuto=true;markChip(hood.value);};
    const map=pinMap((pin,source)=>{
      nearest.hidden=true;
      if(source==='tag'){say('pin','Pin at the centre of '+chosen+'. Drop it on the exact spot, or type the address below.');return;}
      if(source==='address')return;
      if(source==='existing'){say('pin','Current pin. Drop it somewhere else or type an address to move it.');return;}
      say('pin','Pin dropped. Looking up the nearest address…');
      clearTimeout(reverseTimer);reverseAbort?.abort();
      reverseTimer=setTimeout(async()=>{
        reverseAbort=new AbortController();
        try{
          const [hit]=await geoLookup('reverse',{'point.lat':pin[0],'point.lon':pin[1],size:1},reverseAbort.signal);
          if(!hit){say('pin','Pin dropped. No address nearby; type the meeting place yourself.');return;}
          fillHood(hit.hood);
          if(placeAuto||!place.value.trim()){place.value=hit.label;placeAuto=true;say('pin','Pin dropped near '+hit.label+'.');}
          else{
            say('pin','Pin dropped. Your meeting place text is kept.');
            const use=el('button','Use this address','outline');use.type='button';use.onclick=()=>{place.value=hit.label;placeAuto=true;nearest.hidden=true;say('pin','Pin dropped near '+hit.label+'.');};
            const t=el('span');t.append(uiIcon('pin'),el('span','Nearest address: '+hit.label));nearest.replaceChildren(t,use);nearest.hidden=false;
          }
        }catch(error){if(error.name!=='AbortError')say('info','Pin dropped. Address lookup is unavailable right now; type the meeting place yourself.');}
      },350);
    });
    say('info','No pin yet. Choose a tag, type an address, or click the map.',false);
    const chipButtons=brooklynTags.map(([name,lat,lon])=>{const b=el('button',null,'geo-tag');b.type='button';b.setAttribute('aria-pressed','false');b.append(uiIcon('pin'),name);
      b.dataset.name=name.toLowerCase();b.dataset.label=name;
      b.onclick=()=>{markChip(name);hood.value=name;hoodAuto=true;map.place(lat,lon,true,15,'tag');};return b;});
    chips.append(...chipButtons);
    hood.addEventListener('input',()=>{hoodAuto=false;const q=hood.value.trim().toLowerCase();let shown=0;
      for(const b of chipButtons){const show=!q||b.dataset.name.includes(q)||b.getAttribute('aria-pressed')==='true';b.hidden=!show;if(show)shown++;}
      if(chosen&&hood.value!==chosen)markChip(null);
      chips.dataset.empty=shown?'':'No matching tag. Keep your neighborhood name and place the pin with an address or the map.';});
    // Suggestions as you type: pick one and the pin moves there.
    const closeList=()=>{list.hidden=true;place.setAttribute('aria-expanded','false');place.removeAttribute('aria-activedescendant');active=-1;};
    const highlight=i=>{active=i;[...list.children].forEach((li,k)=>li.setAttribute('aria-selected',String(k===i)));if(i>=0)place.setAttribute('aria-activedescendant',list.children[i].id);};
    const choose=hit=>{place.value=hit.label;placeAuto=true;closeList();nearest.hidden=true;fillHood(hit.hood);map.place(hit.lat,hit.lon,true,17,'address');say('pin','Pin set at '+hit.label+'.');};
    place.addEventListener('input',()=>{
      placeAuto=!place.value.trim();nearest.hidden=true;
      clearTimeout(suggestTimer);suggestAbort?.abort();
      const q=place.value.trim();if(q.length<3){closeList();return;}
      suggestTimer=setTimeout(async()=>{
        suggestAbort=new AbortController();const [lat,lon]=map.pin||map.centre;
        try{
          options=(await geoLookup('autocomplete',{text:q,'focus.point.lat':lat,'focus.point.lon':lon,size:6},suggestAbort.signal)).slice(0,6);
          if(document.activeElement!==place)return;
          list.replaceChildren(...options.map((hit,k)=>{const li=el('li');li.id='geo-suggest-'+k;li.setAttribute('role','option');li.append(uiIcon('pin'),el('span',hit.label));
            if(hit.hood)li.append(el('small',hit.hood));li.addEventListener('mousedown',e=>{e.preventDefault();choose(hit);});return li;}));
          if(!options.length){const li=el('li','No matching address. Keep your text and drop the pin on the map.','geo-suggest-empty');list.replaceChildren(li);}
          list.hidden=false;place.setAttribute('aria-expanded','true');highlight(-1);
        }catch(error){if(error.name!=='AbortError'){list.replaceChildren(el('li','Address lookup is unavailable right now. Drop the pin on the map instead.','geo-suggest-empty'));list.hidden=false;}}
      },250);
    });
    place.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!list.hidden){e.preventDefault();e.stopPropagation();closeList();return;}
      if(list.hidden||!options.length)return;
      if(e.key==='ArrowDown'){e.preventDefault();highlight((active+1)%options.length);}
      else if(e.key==='ArrowUp'){e.preventDefault();highlight((active-1+options.length)%options.length);}
      else if(e.key==='Enter'&&active>=0){e.preventDefault();choose(options[active]);}
    });
    place.addEventListener('blur',()=>setTimeout(closeList,120));
    const credit=el('small',null,'geo-credit');const ca=el('a','NYC Planning GeoSearch');ca.href='https://geosearch.planninglabs.nyc/';ca.target='_blank';ca.rel='noopener';credit.append('Address suggestions: ',ca);
    where.append(field('Neighborhood','tag',searchWrap,'Pick a geo tag, or type a neighborhood name.'),chips,
      field('Meeting place or address','venue',placeWrap,'Type an address or place and pick a suggestion to move the pin. Drop the pin and the nearest address fills in.'),nearest,map.box,status,credit);

    const what=section(2,'What is it about?','title');
    const desc=el('textarea');desc.name='desc';desc.maxLength=2000;desc.required=true;desc.rows=4;desc.placeholder='The question or place the session explores, and what neighbors can bring.';
    const count=el('span','0 / 2000','char-count');desc.addEventListener('input',()=>{count.textContent=desc.value.length+' / 2000';});
    const descField=field('Session purpose','purpose',desc);descField.append(count);
    what.append(field('Session title','title',input('title','text',120,'e.g. Avenue J at street level')),descField);

    const when=section(3,'When is it?','calendar');
    when.append(field('Session date','calendar',input('date','date')));

    const submit=el('button',null,'primary create-submit');submit.append(uiIcon('folder'),existing?'Save changes':'Create session folder');
    const out=el('output');out.setAttribute('role','status');
    form.append(where,what,when,submit);dlg.append(form,out);
    if(existing){
      const set=(name,v)=>{const x=form.elements[name];if(x)x.value=v??'';};
      set('neighborhood',existing.neighborhood);set('place',existing.place);set('title',existing.title);set('desc',existing.desc);set('date',existing.date);
      count.textContent=desc.value.length+' / 2000';hoodAuto=false;placeAuto=false;markChip(existing.neighborhood);
    }
    requestAnimationFrame(()=>{map.draw();if(existing&&Number.isFinite(existing.mapLatitude)&&Number.isFinite(existing.mapLongitude))map.place(existing.mapLatitude,existing.mapLongitude,true,16,'existing');});
    form.onsubmit=async e=>{
      e.preventDefault();out.textContent='';
      if(!map.pin){out.textContent='Place the session on the map: choose a tag, pick an address suggestion, or click the map.';map.map.focus();return;}
      submit.disabled=true;
      const data=Object.fromEntries(new FormData(form));
      try{
        boardMember=await window.boroughAPI.me();
        if(!canCreate())throw new Error('Your committee access has expired. Sign in again.');
        if(existing){
          const updated=await window.boroughAPI.editSession(existing.id,{title:data.title,date:data.date,place:data.place,neighborhood:data.neighborhood,desc:data.desc,mapLatitude:map.pin[0],mapLongitude:map.pin[1]});
          registry.set(updated.code,updated);dlg.close();if(onSaved)onSaved(updated);return;
        }
        const id=crypto.randomUUID();
        const session=await window.boroughAPI.createSession({...data,mapLatitude:map.pin[0],mapLongitude:map.pin[1],id,code:'FN'+id.slice(0,8).toUpperCase(),endDate:data.date,tags:[],notes:[],options:[],art:'blocks',poll:''});
        registry.set(session.code,session);dlg.close();location.hash='/sessions/'+encodeURIComponent(session.code);
      }catch(error){out.textContent=error.message;}finally{submit.disabled=false;}
    };
  }
  // next runs after a successful sign-in; without it the dialog returns to the Sessions page.
  function committeeDialog(create,activate=false,next=null){
    if(create)return createSessionDialog();
    const dlg=document.createElement('dialog');dlg.className='desk-dialog';dlg.setAttribute('aria-labelledby','desk-heading');
    const input=(name,label,type='text',max=120)=>'<label>'+label+'<input name="'+name+'" type="'+type+'" required maxlength="'+max+'" '+(type==='email'?'autocomplete="username"':type==='password'?'autocomplete="current-password"':'')+'></label>';
    dlg.innerHTML='<button class="dialog-close" aria-label="Close committee desk">×</button><div class="kicker">B// COMMITTEE DESK</div><h2 id="desk-heading">'+(activate?'Activate committee account':'Committee sign-in')+'</h2>'+
      '<p>Use your activated committee account. A board invitation is required for access.</p>'+(connected()?'<form>'+input('email','Committee email','email')+(activate?input('token','Private invitation or owner setup code','password',160):'')+input('password',activate?'Choose a password (at least 12 characters)':'Password','password',128)+'<button class="primary">'+(activate?'Activate account':'Sign in')+'</button></form>'+(activate?'':'<div class="desk-alt"><p class="desk-alt-title">New to the committee desk?</p><button class="desk-alt-link activation-link" type="button"><strong>Activate an invited account</strong><span>You have a code from the super admin</span><b aria-hidden="true">→</b></button><button class="desk-alt-link request-link" type="button"><strong>Request committee access</strong><span>Ask the super admin to add you to the board</span><b aria-hidden="true">→</b></button></div>'):'<p class="offline-message">This local preview has no committee account service connected. Sign-in and session creation require the committee API.</p>')+'<output role="status"></output>';
    document.body.append(dlg);dlg.querySelector('.dialog-close').onclick=()=>dlg.close();dlg.onclose=()=>dlg.remove();dlg.showModal();
    dlg.querySelector('.activation-link')?.addEventListener('click',()=>{dlg.close();committeeDialog(false,true,next)});
    dlg.querySelector('.request-link')?.addEventListener('click',()=>{dlg.close();requestAccessDialog()});
    const form=dlg.querySelector('form');
    if(activate && form){form.elements.password.minLength=12;form.elements.password.autocomplete='new-password';form.elements.token.autocomplete='off';}
    if(!form)return;
    form.onsubmit=async e=>{
      e.preventDefault();const submit=form.querySelector('button');submit.disabled=true;
      const data=Object.fromEntries(new FormData(form));const status=dlg.querySelector('output');
      try{
        {
          if(activate)await window.boroughAPI.activate(data);
          boardMember=await window.boroughAPI.login({email:data.email,password:data.password});
          if(!canCreate())throw new Error('An active committee membership is required.');
          dlg.close();fillCollection();if(next)next();else document.getElementById('new-session')?.focus();
        }
      }catch(error){status.textContent=error.message;}finally{submit.disabled=false;}
    };
  }
  function boundsFor(s){
    if(s?.code===sessionCode)return midwoodBounds;
    if(!Number.isFinite(s?.mapLatitude)||!Number.isFinite(s?.mapLongitude))return null;
    const lat=s.mapLatitude,lon=s.mapLongitude,dx=.01/Math.cos(lat*Math.PI/180);
    return {west:lon-dx,east:lon+dx,south:lat-.01,north:lat+.01};
  }
  // Records & materials (spec 009): a page of this site, not a framed copy of another one.
  // Everything people typed is set as text. Files are kept on the server; board members upload.
  let archive=null,recordFilter='all',recordLimit=12;
  const materialKinds=[['panel','Panel or poster'],['slides','Presentation'],['handout','Handout'],['report','Report or document'],['other','Photo or other']];
  const uploadTypes=['pdf','jpg','jpeg','png','webp','ppt','pptx','doc','docx','xls','xlsx','txt','csv','zip'];
  const maxUpload=25*1024*1024,maxFiles=10;
  const extOf=name=>(/\.([a-z0-9]+)$/i.exec(name||'')?.[1]||'').toLowerCase();
  const isPicture=name=>['jpg','jpeg','png','webp'].includes(extOf(name));
  const fileSize=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
  const committeeOriginals=code=>code!==sessionCode?[]:[
    ['Event poster','Poster · Image','event-poster.svg','event-poster.svg'],
    ['Neighborhood atlas','Research wall · PDF · 23.8 MB','neighborhood-atlas.pdf','neighborhood-map.webp'],
    ['Public-space atlas','Research wall · PDF · 16.6 MB','public-space-atlas.pdf','public-space-map.webp']];
  function fileCard(cover,kind,title,text,credit,actions){
    const card=el('article',null,'file-card'),body=el('div',null,'file-card-body'),row=el('div',null,'file-card-actions');
    body.append(el('span',kind,'tag'),el('h3',title));
    if(text)body.append(el('p',text));
    if(credit)body.append(el('small',credit));
    row.append(...actions);body.append(row);card.append(cover,body);return card;
  }
  function fileCover(src,name){
    const cover=el('div',null,'file-cover');
    const plain=()=>cover.replaceChildren(uiIcon('file','file-cover-icon'),el('b',extOf(name).toUpperCase()||'FILE'));
    if(!src){plain();return cover;}
    const img=el('img');img.loading='lazy';img.alt='';img.onerror=plain;img.src=src;cover.append(img);return cover;
  }
  function fileLink(text,label,href,tab){const a=el('a',text,'under');a.href=href;if(tab){a.target='_blank';a.rel='noopener';}a.setAttribute('aria-label',label);return a;}
  function showPicture(m){
    const dlg=deskDialog(m.title);dlg.classList.add('picture-dialog');
    const img=el('img');img.alt=m.description||m.title;img.src=window.boroughAPI.fileURL(m.id);
    dlg.append(img);if(m.description)dlg.append(el('p',m.description));
    if(m.creditedTo)dlg.append(el('small','Prepared by '+m.creditedTo));
  }
  function materialCard(m){
    const url=window.boroughAPI.fileURL(m.id),picture=isPicture(m.fileName),actions=[];
    if(picture){const view=el('button',null,'under');view.type='button';view.append(uiIcon('search'),'View');view.setAttribute('aria-label','View '+m.title);view.onclick=()=>showPicture(m);actions.push(view);}
    else actions.push(fileLink('Open','Open '+m.title,url,true));
    const kind=[materialKinds.find(([k])=>k===m.category)?.[1]||'File',extOf(m.fileName).toUpperCase(),fileSize(m.size)].join(' · ');
    // Very large pictures open on request instead of loading in the list.
    let cover=fileCover(picture&&m.size<=6291456?url:'',m.fileName);
    if(picture){const open=el('button',null,'file-view');open.type='button';open.tabIndex=-1;open.setAttribute('aria-hidden','true');open.onclick=()=>showPicture(m);open.append(cover);cover=open;}
    return fileCard(cover,kind,m.title,m.description,m.creditedTo?'Prepared by '+m.creditedTo:'',actions);
  }
  function recordVoice(entry,replies){
    const art=el('article',null,'record-voice'),head=el('header'),day=new Date(entry.created);
    head.append(el('strong',entry.name||'Anonymous neighbor'),el('span',[{voice:'Voice note',photo:'Photo'}[entry.type]||'Comment',isNaN(day)?'':day.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})].filter(Boolean).join(' · ')));
    art.append(head,el('p',entry.text));
    const sound=window.boroughAPI?.recordingURL(entry.mediaId);
    if(sound){const a=el('audio');a.controls=true;a.preload='none';a.src=sound;a.setAttribute('aria-label','Voice note by '+(entry.name||'a neighbor'));art.append(a);}
    for(const r of replies){const q=el('blockquote');q.append(el('strong',r.name),el('p',r.text));art.append(q);}
    return art;
  }
  function downloadNotes(s,entries){
    const lines=['# '+s.title,'',[sessionDay(s.date).long,s.place].filter(Boolean).join(' · '),'',s.desc||''];
    if(s.notes?.length)lines.push('','## Session notes','',s.notes.join('\n\n'));
    lines.push('','## Voices and observations');
    for(const e of entries){
      lines.push('','### '+(e.name||'Anonymous neighbor')+' · '+String(e.created).slice(0,10),'',e.text);
      for(const r of archive.replies.filter(r=>r.entryId===e.id))lines.push('','> **'+r.name+':** '+String(r.text).replace(/\n/g,'\n> '));
    }
    const files=[...committeeOriginals(s.code).map(([t,,f])=>[t,new URL(media+f,document.baseURI).href]),...archive.materials.filter(m=>m.sessionId===s.id).map(m=>[m.title,window.boroughAPI.fileURL(m.id)])];
    if(files.length)lines.push('','## Materials','',...files.map(([t,u])=>'- ['+t+']('+u+')'));
    const a=el('a');a.href=URL.createObjectURL(new Blob([lines.join('\n')+'\n'],{type:'text/markdown;charset=utf-8'}));
    a.download='session-'+s.code+'-record.md';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
  }
  const recordShell=()=>'<div id="session-record"></div>';
  function fillRecord(){
    const host=main.querySelector('#session-record');if(!host)return;
    const code=route().split('/')[2],s=registry.get(code);
    const newest=(a,b)=>String(b.created).localeCompare(String(a.created));
    const data=archive||{materials:[],entries:[],replies:[]};
    // Files uploaded together stay in title order (Collage 01, 02, …).
    const files=s?data.materials.filter(m=>m.sessionId===s.id).sort((a,b)=>String(b.created).slice(0,16).localeCompare(String(a.created).slice(0,16))||a.title.localeCompare(b.title,'en',{numeric:true})):[];
    const entries=s?data.entries.filter(e=>e.sessionId===s.id).sort(newest):[];
    const ids=new Set(entries.map(e=>e.id)),replies=data.replies.filter(r=>ids.has(r.entryId));
    // Refreshes arrive every half minute: redraw only when something changed, never over playback.
    const key=JSON.stringify([code,Boolean(archive),recordFilter,recordLimit,files,entries,replies]);
    if(host.dataset.key===key||[...host.querySelectorAll('audio')].some(a=>!a.paused))return;
    host.dataset.key=key;
    const section=(title,id,cls='')=>{const box=el('section',null,'record-section '+cls),head=el('div',null,'record-head'),h=el('h2',title);h.id=id;box.setAttribute('aria-labelledby',id);head.append(h);box.append(head);return [box,head];};

    const [shelf,shelfHead]=section('Session materials','record-files');
    if(connected()&&s){
      const box=el('div',null,'record-upload'),b=el('button',null,'primary');b.type='button';b.id='upload-materials';
      b.append(uiIcon('upload'),'Upload materials');b.onclick=()=>requireBoard(()=>uploadDialog(s));
      box.append(b,el('small','For committee members'));shelfHead.append(box);
    }
    const grid=el('div',null,'file-grid');
    for(const [name,kind,file,preview] of committeeOriginals(code))grid.append(fileCard(fileCover(media+preview,file),kind,name,'','',[fileLink('Open','Open '+name,media+file,true)]));
    for(const m of files)grid.append(materialCard(m));
    shelf.append(grid);
    if(!grid.children.length)shelf.append(el('p',connected()&&!archive?'Loading the record…':'Nothing has been filed yet. Panels, slides, photographs and handouts from this session will appear here.','record-empty'));

    const [talk,talkHead]=section('Voices & observations','record-voices-title');
    const join=el('a','Join the conversation','outline');join.href='#/sessions/'+encodeURIComponent(code)+'/assembly';talkHead.append(join);
    const kinds=[['all','All'],['text','Comments'],['photo','Photos'],['voice','Voice notes']].map(([k,l])=>[k,l,entries.filter(e=>k==='all'||e.type===k).length]).filter(([k,,n])=>k==='all'||n||k===recordFilter);
    if(kinds.length>2){
      const bar=el('div',null,'record-filter');bar.setAttribute('role','group');bar.setAttribute('aria-label','Show');
      for(const [k,l,n] of kinds){
        const b=el('button',l+' '+n);b.type='button';b.setAttribute('aria-pressed',String(k===recordFilter));
        b.onclick=()=>{recordFilter=k;recordLimit=12;fillRecord();main.querySelector('.record-filter [aria-pressed=true]')?.focus();};bar.append(b);
      }
      talk.append(bar);
    }
    const shown=entries.filter(e=>recordFilter==='all'||e.type===recordFilter),list=el('div',null,'record-voices');
    for(const e of shown.slice(0,recordLimit))list.append(recordVoice(e,replies.filter(r=>r.entryId===e.id)));
    talk.append(list);
    if(!shown.length)talk.append(el('p',connected()&&!archive?'Loading the voices…':'No voices here yet. Join the conversation to add the first one.','record-empty'));
    if(shown.length>recordLimit){const more=el('button','Show more voices','outline');more.type='button';more.onclick=()=>{recordLimit+=24;fillRecord();};talk.append(more);}
    host.replaceChildren(shelf,talk);

    if(s&&archive){
      const [notes]=section(s.notes?.length?'Session notes':'Keep a copy','record-notes-title','record-notes');
      for(const n of s.notes||[])notes.append(el('p',n));
      const b=el('button',null,'outline');b.type='button';b.textContent='Download this record';b.onclick=()=>downloadNotes(s,entries);
      notes.append(el('p','Notes, voices and links to every file, in one text document.'),b);host.append(notes);
    }
  }
  async function requireBoard(next){
    try{boardMember=await window.boroughAPI.me();}catch{boardMember=null;}
    if(canCreate())next();else committeeDialog(false,false,next);
  }
  function uploadDialog(s){
    const dlg=deskDialog('Upload materials');dlg.classList.add('upload-dialog');
    dlg.append(el('p','Add photographs, panels, slides or documents to '+s.title+'. Everyone who visits the record can open them.'));
    const form=el('form'),zone=el('label',null,'upload-zone'),pick=el('input');
    pick.type='file';pick.multiple=true;pick.accept=uploadTypes.map(x=>'.'+x).join(',');
    zone.append(uiIcon('upload','upload-icon'),el('strong','Choose files or drop them here'),el('small','JPG, PNG, WebP, PDF, Office, TXT, CSV or ZIP · up to 25 MB each · '+maxFiles+' files at a time'),pick);
    const list=el('ul',null,'upload-list'),status=el('p',null,'upload-status');status.setAttribute('role','alert');
    const credit=el('input');credit.required=true;credit.maxLength=80;credit.value='AIA Urbanism Committee';
    const about=el('textarea');about.maxLength=1000;about.rows=2;
    const submit=el('button','Upload','primary');submit.disabled=true;
    form.append(zone,list,field('Prepared by','tag',credit),field('What is this, or how was it shared? (optional)','purpose',about),status,submit);dlg.append(form);
    let files=[],busy=false,added=0;
    const count=()=>{submit.disabled=busy||!files.length;submit.textContent=busy?'Uploading…':files.length>1?'Upload '+files.length+' files':files.length?'Upload 1 file':'Upload';};
    function add(chosen){
      const problems=[];
      for(const f of chosen){
        const ext=extOf(f.name);
        if(['heic','heif'].includes(ext))problems.push(f.name+': iPhone HEIC photos are not supported. Save it as JPG first.');
        else if(!uploadTypes.includes(ext))problems.push(f.name+': this type of file is not accepted.');
        else if(!f.size)problems.push(f.name+': this file is empty.');
        else if(f.size>maxUpload)problems.push(f.name+': larger than 25 MB.');
        else if(files.some(x=>x.file.name===f.name&&x.file.size===f.size))continue;
        else if(files.length>=maxFiles){problems.push('Upload up to '+maxFiles+' files at a time.');break;}
        else addRow(f);
      }
      status.textContent=problems.join(' ');count();
    }
    function addRow(file){
      const item={id:crypto.randomUUID(),file},li=el('li'),pic=isPicture(file.name)?URL.createObjectURL(file):'',ext=extOf(file.name);
      const info=el('div',null,'upload-info'),title=el('input'),kind=el('select'),state=el('span',fileSize(file.size),'upload-state'),drop=el('button','×','upload-drop');
      title.value=file.name.replace(/\.[^.]+$/,'').replaceAll('_',' ').slice(0,120);title.maxLength=120;title.required=true;title.setAttribute('aria-label','Title of '+file.name);
      for(const [v,l] of materialKinds){const o=el('option',l);o.value=v;kind.append(o);}
      kind.value=['ppt','pptx'].includes(ext)?'slides':['doc','docx','xls','xlsx','csv','txt'].includes(ext)?'report':ext==='pdf'?'panel':'other';kind.setAttribute('aria-label','Kind of '+file.name);
      const remove=()=>{if(pic)URL.revokeObjectURL(pic);li.remove();files=files.filter(x=>x!==item);count();};
      drop.type='button';drop.setAttribute('aria-label','Remove '+file.name);drop.onclick=()=>{remove();pick.focus();};
      info.append(title,kind,state);li.append(fileCover(pic,file.name),info,drop);list.append(li);
      Object.assign(item,{title,kind,state,li,remove});files.push(item);
    }
    pick.onchange=()=>{add([...pick.files]);pick.value='';};
    for(const t of ['dragover','dragenter'])zone.addEventListener(t,e=>{e.preventDefault();zone.classList.add('over');});
    zone.addEventListener('dragleave',()=>zone.classList.remove('over'));
    zone.addEventListener('drop',e=>{e.preventDefault();zone.classList.remove('over');if(!busy)add([...e.dataTransfer.files]);});
    // Closing mid-upload would hide whether the files arrived.
    dlg.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
    form.onsubmit=async e=>{
      e.preventDefault();if(busy||!files.length)return;
      busy=true;count();status.textContent='';
      const controls=[...dlg.querySelectorAll('input,select,textarea,.upload-drop,.dialog-close')];controls.forEach(x=>{x.disabled=true;});
      let signIn=false;const problems=[];
      for(const item of [...files]){
        item.state.textContent='Uploading…';item.li.classList.remove('failed');
        try{
          const saved=await window.boroughAPI.uploadMaterial(s.id,{id:item.id,title:item.title.value.trim(),category:item.kind.value,description:about.value.trim(),creditedTo:credit.value.trim(),fileName:item.file.name},item.file);
          if(archive&&!archive.materials.some(m=>m.id===saved.id))archive.materials.push(saved);
          added++;item.remove();fillRecord();
        }catch(error){
          item.state.textContent='Not uploaded';item.li.classList.add('failed');
          if(error.status===401){signIn=true;break;}
          problems.push(item.file.name+': '+error.message);
        }
      }
      busy=false;controls.forEach(x=>{x.disabled=false;});count();
      if(!files.length){
        dlg.close();main.querySelector('#upload-materials')?.focus();
        const note=el('p',added===1?'1 file added to the record.':added+' files added to the record.','record-done');note.setAttribute('role','status');
        main.querySelector('.file-grid')?.before(note);setTimeout(()=>note.remove(),8000);return;
      }
      status.textContent=signIn?'Your sign-in has ended. Sign in again, then press Upload. Your files are still here.':problems.join(' ');
      if(signIn){boardMember=null;committeeDialog(false,false,()=>submit.focus());}
    };
  }
  function showOtherSession(s,section,detail){
    const root='#/sessions/'+encodeURIComponent(s.code);
    const writing=articles.filter(a=>a.sessionCode===s.code);
    const tabs=[['','About the session'],...(writing.length?[['journal','Journal']]:[]),...(boundsFor(s)?[['map','Session map'],['fieldnotes','Field notes']]:[]),['assembly','Assembly'],['records','Records & materials']];
    if(!tabs.some(([k])=>k===section)){location.hash=root;return}
    let inside='';
    if(section==='map')inside=mapPage(detail);
    if(section==='journal'){
      const article=writing.find(a=>a.id===detail)||writing[0];
      inside='<nav class="guide-picker" aria-label="Session journal pages">'+writing.map(a=>'<a href="'+mapHref('journal',a.id)+'">'+escape(a.title)+'</a>').join('')+'</nav><article class="pad-surface"><h2>'+escape(article.title)+'</h2><p>'+escape(article.author)+'</p>'+article.body.map(para=>'<p>'+escape(para)+'</p>').join('')+'</article>';
    }
    if(section==='assembly')inside=assemblyShell();
    if(section==='records')inside=recordShell()+mappedRecordList();
    if(section==='fieldnotes')inside=detail.startsWith('pin-')?pinPage(detail.slice(4)):noteSheet(false);
    const h=section?tabs.find(([k])=>k===section)[1]:escape(s.title);
    main.innerHTML='<div class="wrap dossier"><nav class="trail" aria-label="Breadcrumb"><a href="#/home">Home</a> / <a href="#/sessions">Sessions</a> / <a href="'+root+'">'+escape(s.neighborhood)+'</a></nav>'+
      '<div class="dossier-bar"><div><span>'+escape(s.neighborhood)+'</span><strong>'+escape(s.title)+'</strong></div><a href="'+root+'" '+(section===''?'aria-current="page"':'')+'>About the session</a></div>'+folderNavigation(root,tabs,section)+'<div class="dossier-sheet"><h1 class="page-title">'+h+'</h1>'+
      (section?inside:'<p class="lede">'+escape(s.desc)+'</p><dl class="factlist"><div><dt>Neighborhood</dt><dd>'+escape(s.neighborhood)+'</dd></div><div><dt>When</dt><dd>'+escape(sessionDay(s.date).long||s.date)+'</dd></div><div><dt>Where</dt><dd>'+escape(s.place)+'</dd></div></dl>')+'</div></div>';
    if(section==='records')fillRecord();
    if(section==='assembly')fillAssembly();
    if(section==='map')bindMap(detail);
    if(section==='fieldnotes' && !detail.startsWith('pin-'))bindForm(detail);
  }
  // Open Assembly (spec 010): the conversation, room poll and composer are part of the page.
  // What people typed is set as text. A refresh redraws only the cards that changed.
  const themes=['Streets','Housing','Transit','Safety','Green space','Flooding','Small business','Accessibility','Heat','Noise'];
  const voiceDraft={mode:'text',text:'',name:'',hood:'',tags:[],audio:null,seconds:0};
  let changes=0,voiceFilter='all',voiceLimit=20,pollAll=false,pollOrder={ids:'',rank:[]},stopRecorder=null;
  const assemblyShell=()=>'<div id="session-assembly"></div>';
  const assemblySession=()=>registry.get(route().split('/')[2]);
  const sendProblem=error=>/429/.test(error?.message)?'You have sent several in a short time. Please wait a minute and try again.':'That could not be sent. Check your connection and try again. Nothing you wrote is lost.';
  const initials=name=>String(name||'A').trim().split(/\s+/).slice(0,2).map(w=>[...w][0]).join('').toUpperCase();
  const shortDay=value=>{const d=new Date(value);return isNaN(d)?'':d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});};
  // Keeps existing cards in place so audio, typing and focus survive a refresh.
  function syncCards(list,items,make){
    const old=new Map([...list.children].map(n=>[n.dataset.id,n]));let spot=list.firstElementChild;
    for(const [id,data] of items){
      const key=JSON.stringify(data);let node=old.get(id);old.delete(id);
      const busy=node&&([...node.querySelectorAll('audio')].some(a=>!a.paused)||node.querySelector('form'));
      if(!node||(node.dataset.key!==key&&!busy)){
        const fresh=make(...data);fresh.dataset.id=id;fresh.dataset.key=key;
        if(node){
          const act=node.contains(document.activeElement)?document.activeElement.dataset.act:'';
          if(spot===node)spot=fresh;
          node.replaceWith(fresh);if(act)fresh.querySelector('[data-act="'+act+'"]')?.focus({preventScroll:true});
        }
        node=fresh;
      }
      if(node===spot)spot=spot.nextElementSibling;else list.insertBefore(node,spot);
    }
    for(const gone of old.values())gone.remove();
  }
  async function backVoice(id){
    const entry=archive.entries.find(e=>e.id===id);if(!entry)return;
    const on=!archive.liked.includes(id);
    const mark=yes=>{archive.liked=yes?[...archive.liked,id]:archive.liked.filter(x=>x!==id);entry.likes=Math.max(0,(entry.likes||0)+(yes?1:-1));changes++;fillAssembly();};
    mark(on);
    try{await window.boroughAPI.like(id,on);changes++;say(on?'Backed. It counts on the room screen.':'Backing withdrawn.');}
    catch(error){mark(!on);say(sendProblem(error));}
  }
  function say(text){const out=main.querySelector('#assembly-status');if(out)out.textContent=text;}
  function backButton(entry,on,cls){
    const b=el('button',null,cls);b.type='button';b.dataset.act='back';b.setAttribute('aria-pressed',String(on));
    b.onclick=()=>backVoice(entry.id);return b;
  }
  function assemblyCard(entry,replies,on){
    const card=el('article',null,'voice-card');
    const head=el('header'),who=el('div'),pin=decodePin(entry,geo);
    const face=el('span',initials(entry.name),'voice-face');face.setAttribute('aria-hidden','true');
    who.append(el('strong',entry.name||'Anonymous neighbor'),el('small',[entry.hood,shortDay(entry.created)].filter(Boolean).join(' · ')));
    head.append(face,who);
    const kind=entry.type==='voice'?'Voice note':pin?'Field note':entry.type==='photo'?'Photo note':'';
    if(kind)head.append(el('span',kind,'voice-kind'));
    card.append(head,el('p',entry.text,'card-text'));
    if(entry.removed){card.classList.add('removed');}
    const sound=window.boroughAPI?.recordingURL(entry.mediaId);
    if(sound){const a=el('audio');a.controls=true;a.preload='none';a.src=sound;a.setAttribute('aria-label','Voice note by '+(entry.name||'a neighbor'));card.append(a);}
    const place=pin?.name||entry.location;
    if(place||entry.tags?.length){
      const tags=el('p',null,'voice-tags');
      if(place)tags.append(pin?Object.assign(el('a',place),{href:mapHref('map',entry.id)}):el('span',place));
      for(const t of entry.tags||[])tags.append(el('span',t));
      card.append(tags);
    }
    if(!entry.removed){
      const row=el('div',null,'voice-actions'),back=backButton(entry,on,'voice-back'),reply=el('button',null,'voice-reply');
      back.append(icon('heart'),on?'Backed':'Back this',el('b',String(entry.likes||0)));
      back.setAttribute('aria-label',(on?'Withdraw your backing from ':'Back ')+(entry.name||'this neighbor')+'’s voice. '+(entry.likes||0)+' so far.');
      reply.type='button';reply.dataset.act='reply';reply.append(icon('chat'),'Reply');reply.onclick=()=>replyForm(card,entry);
      row.append(back,reply);card.append(row);
    }
    for(const r of replies){
      const box=el('div',null,'voice-answer'),line=el('div');line.append(el('strong',r.name||'Anonymous neighbor'),el('small',shortDay(r.created)));
      box.append(line,el('p',r.text));card.append(box);
    }
    return card;
  }
  function replyForm(card,entry){
    const open=card.querySelector('form');if(open){open.elements.text.focus();return;}
    const form=el('form',null,'reply-form'),text=el('textarea'),name=el('input'),send=el('button','Send reply','primary'),cancel=el('button','Cancel','reply-cancel'),error=el('p',null,'form-problem');
    text.name='text';text.required=true;text.maxLength=2000;text.rows=2;text.placeholder='Write a kind, useful reply';text.setAttribute('aria-label','Your reply to '+(entry.name||'this neighbor'));
    name.name='name';name.maxLength=60;name.placeholder='Your name (optional)';name.setAttribute('aria-label','Your name (optional)');name.value=voiceDraft.name;
    cancel.type='button';error.setAttribute('role','alert');
    const close=()=>{form.remove();card.dataset.key='';fillAssembly();main.querySelector('[data-id="'+entry.id+'"] [data-act=reply]')?.focus({preventScroll:true});};
    cancel.onclick=close;
    form.onsubmit=async e=>{
      e.preventDefault();if(!text.value.trim()){text.value='';text.reportValidity();return;}
      send.disabled=true;error.textContent='';
      const reply={id:crypto.randomUUID(),entryId:entry.id,name:name.value.trim()||'Anonymous neighbor',text:text.value.trim(),created:new Date().toISOString()};
      try{changes++;const saved=await window.boroughAPI.addReply(reply);changes++;archive.replies.push(saved||reply);close();say('Your reply is in the conversation.');}
      catch(problem){error.textContent=sendProblem(problem);send.disabled=false;}
    };
    const row=el('div');row.append(send,cancel);form.append(text,name,error,row);
    card.querySelector('.voice-actions').after(form);text.focus();
  }
  function composer(s){
    const form=el('form',null,'voice-composer');form.id='voice-composer';
    const title=el('h2','Add your voice');title.id='composer-title';form.setAttribute('aria-labelledby',title.id);
    const modes=el('div',null,'voice-modes');modes.setAttribute('role','group');modes.setAttribute('aria-label','How would you like to share?');
    const text=el('textarea'),textLabel=el('label');text.id='voice-text';textLabel.htmlFor=text.id;text.maxLength=3000;text.required=true;text.value=voiceDraft.text;
    const recorder=el('div',null,'voice-recorder'),rec=el('button',null,'record-button'),clock=el('span','0:00','record-clock'),play=el('audio'),hint=el('small','Up to 3 minutes. Your browser will ask to use the microphone.');
    rec.type='button';play.controls=true;play.setAttribute('aria-label','Listen to your voice note');
    recorder.append(rec,clock,play,hint);
    const more=el('div',null,'voice-more'),names=el('div',null,'voice-names');
    const input=(key,label,max,placeholder)=>{const l=el('label',label),i=el('input');i.maxLength=max;i.value=voiceDraft[key];i.placeholder=placeholder;i.oninput=()=>{voiceDraft[key]=i.value;};l.append(i);names.append(l);return i;};
    const name=input('name','Your name (optional)',60,'Anonymous neighbor'),hood=input('hood','Neighborhood (optional)',80,s?.neighborhood||'');
    const tagBox=el('fieldset',null,'voice-themes');tagBox.append(el('legend','Themes (optional)'));
    for(const t of themes){
      const b=el('button',t);b.type='button';b.setAttribute('aria-pressed',String(voiceDraft.tags.includes(t)));
      b.onclick=()=>{const on=!voiceDraft.tags.includes(t);if(on&&voiceDraft.tags.length>=8)return;voiceDraft.tags=on?[...voiceDraft.tags,t]:voiceDraft.tags.filter(x=>x!==t);b.setAttribute('aria-pressed',String(on));};
      tagBox.append(b);
    }
    const agree=el('label',null,'voice-agree'),tick=el('input');tick.type='checkbox';tick.required=true;agree.append(tick,el('span'));
    const foot=el('div',null,'voice-send'),send=el('button','Add to the conversation','primary'),problem=el('p',null,'form-problem');problem.setAttribute('role','alert');foot.append(send,el('small','No account needed.'));
    more.append(names,tagBox,agree);form.append(title,modes,recorder,textLabel,text,more,problem,foot);
    let live=null,timer=0,url='';
    const time=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
    function paint(){
      const voice=voiceDraft.mode==='voice',on=Boolean(live);
      recorder.hidden=!voice;textLabel.textContent=voice?'A short summary, for people who read':'What have you noticed?';
      text.rows=voice?2:3;text.placeholder=voice?'What is your voice note about?':'A place, a moment, something you would change…';
      agree.lastChild.textContent=voice?'I agree that my words and recording join the public record of this assembly.':'I agree that my words join the public record of this assembly.';
      for(const b of modes.children){b.setAttribute('aria-pressed',String(b.dataset.mode===voiceDraft.mode));b.disabled=on;}
      rec.replaceChildren(icon(on?'stop':'mic'),on?'Stop recording':voiceDraft.audio?'Record again':'Start recording');rec.classList.toggle('live',on);
      clock.textContent=time(voiceDraft.seconds);clock.hidden=!on&&!voiceDraft.audio;
      if(url){URL.revokeObjectURL(url);url='';}
      play.hidden=!voiceDraft.audio||on;if(!play.hidden){url=URL.createObjectURL(voiceDraft.audio);play.src=url;}
      send.disabled=on;
    }
    for(const [mode,label,art] of [['text','Write','pen'],['voice','Record','mic']]){const b=el('button');b.type='button';b.dataset.mode=mode;b.append(icon(art),label);b.onclick=()=>{voiceDraft.mode=mode;problem.textContent='';paint();(mode==='voice'?rec:text).focus();};modes.append(b);}
    text.oninput=()=>{voiceDraft.text=text.value;};
    rec.onclick=async()=>{
      if(live){live.stop();return;}
      problem.textContent='';
      if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined'){problem.textContent='This browser cannot record. You can write your thought instead.';return;}
      let stream;
      try{
        stream=await navigator.mediaDevices.getUserMedia({audio:true});
        if(!form.isConnected){stream.getTracks().forEach(t=>t.stop());return;}
        const recording=new MediaRecorder(stream),parts=[],began=Date.now();let kept=true;
        recording.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
        const finish=ok=>{clearInterval(timer);stream.getTracks().forEach(t=>t.stop());live=null;stopRecorder=null;if(ok&&kept){voiceDraft.seconds=Math.max(1,Math.round((Date.now()-began)/1000));voiceDraft.audio=new Blob(parts,{type:recording.mimeType});}paint();};
        recording.onstop=()=>finish(true);
        recording.onerror=()=>{kept=false;problem.textContent='The recording stopped. Please try again.';finish(false);};
        voiceDraft.audio=null;voiceDraft.seconds=0;live=recording;recording.start();
        // Leaving the page always releases the microphone.
        stopRecorder=()=>{if(recording.state==='recording')recording.stop();};
        timer=setInterval(()=>{voiceDraft.seconds=Math.floor((Date.now()-began)/1000);clock.textContent=time(voiceDraft.seconds);if(voiceDraft.seconds>=180||!form.isConnected)stopRecorder?.();},250);
        paint();
      }catch{stream?.getTracks().forEach(t=>t.stop());problem.textContent='The microphone is not available. Allow it in your browser, or write your thought instead.';}
    };
    let sentAudio=null;
    form.onsubmit=async e=>{
      e.preventDefault();problem.textContent='';
      const session=assemblySession(),voice=voiceDraft.mode==='voice';
      if(!text.value.trim()){text.value='';text.reportValidity();return;}
      if(voice&&!voiceDraft.audio){problem.textContent='Record your voice note first.';rec.focus();return;}
      if(!connected()){problem.textContent='Local preview. Contributions open on the connected website.';return;}
      if(!session){problem.textContent='The session is still loading. Please try again in a moment.';return;}
      send.disabled=true;send.textContent='Sending…';
      try{
        changes++;
        if(voice&&sentAudio?.blob!==voiceDraft.audio)sentAudio={blob:voiceDraft.audio,id:await window.boroughAPI.uploadRecording(voiceDraft.audio)};
        const entry={id:crypto.randomUUID(),sessionId:session.id,type:voice?'voice':'text',name:name.value.trim()||'Anonymous neighbor',hood:hood.value.trim()||session.neighborhood,text:text.value.trim(),tags:voiceDraft.tags,created:new Date().toISOString(),...(voice?{mediaId:sentAudio.id,duration:voiceDraft.seconds}:{})};
        const saved=await window.boroughAPI.addNote(entry);changes++;
        archive?.entries.push(saved||entry);
        Object.assign(voiceDraft,{mode:'text',text:'',tags:[],audio:null,seconds:0});voiceFilter='all';
        const fresh=composer(session);form.replaceWith(fresh);fillAssembly();
        say('Thank you. Your voice is in the conversation.');
        const card=main.querySelector('#voice-list [data-id="'+entry.id+'"]');
        if(card){card.classList.add('just-added');card.tabIndex=-1;card.focus({preventScroll:true});card.scrollIntoView({block:'center'});}
      }catch(error){problem.textContent=sendProblem(error);send.textContent='Add to the conversation';send.disabled=false;}
    };
    paint();return form;
  }
  function buildAssembly(host,s){
    const poll=el('section',null,'room-poll');
    const grid=el('div',null,'assembly-grid'),talk=el('div',null,'assembly-talk'),side=el('aside',null,'assembly-side');
    const status=el('p',null,'assembly-status');status.id='assembly-status';status.setAttribute('role','status');
    const head=el('div',null,'record-head'),title=el('h2');title.id='voice-title';title.append('What we’re hearing ',el('sup'));
    const bar=el('div',null,'record-filter');bar.id='voice-filter';bar.setAttribute('role','group');bar.setAttribute('aria-label','Show');
    head.append(title,bar);
    const list=el('div');list.id='voice-list';const empty=el('p',null,'record-empty');empty.id='voice-empty';
    const more=el('button','Show more voices','outline');more.type='button';more.id='voice-more';more.onclick=()=>{voiceLimit+=20;fillAssembly();};
    const jump=el('button','See the room poll','outline poll-jump');jump.type='button';jump.onclick=()=>{poll.focus({preventScroll:true});poll.scrollIntoView({block:'start'});};
    talk.append(composer(s),status,jump,head,list,empty,more);
    poll.id='room-poll';poll.tabIndex=-1;poll.setAttribute('aria-labelledby','room-poll-title');
    const q=el('h2','Which voices does the room back?');q.id='room-poll-title';
    const ol=el('ol');ol.id='poll-list';const all=el('button',null,'poll-all');all.type='button';all.id='poll-all';all.onclick=()=>{pollAll=!pollAll;fillAssembly();};
    const total=el('p',null,'poll-sum');total.id='poll-sum';
    poll.append(el('p','Room poll','tag'),q,el('p','Tap the voices you agree with. Each one counts on the room screen.'),ol,all,total);
    const themesBox=el('section',null,'room-themes');themesBox.id='room-themes';
    const links=el('nav',null,'assembly-links');links.setAttribute('aria-label','More from this session');
    const records=el('a');records.href='#/sessions/'+encodeURIComponent(route().split('/')[2])+'/records';records.append(icon('archive','lead'),'View the session records');
    const copy=el('button');copy.type='button';copy.append(icon('link','lead'),'Copy the link to this page');
    copy.onclick=async()=>{const address=location.origin+location.pathname+'#/sessions/'+encodeURIComponent(route().split('/')[2])+'/assembly';try{await navigator.clipboard.writeText(address);copy.lastChild.textContent='Link copied';}catch{copy.lastChild.textContent=address;}};
    links.append(records,copy);side.append(poll,themesBox,links);grid.append(talk,side);host.append(grid);
  }
  function fillAssembly(){
    const host=main.querySelector('#session-assembly');if(!host)return;
    const s=assemblySession();
    if(!host.firstChild)buildAssembly(host,s);
    const $=id=>host.querySelector('#'+id),newest=(a,b)=>String(b.created).localeCompare(String(a.created));
    const entries=archive&&s?archive.entries.filter(e=>e.sessionId===s.id).sort(newest):[],liked=new Set(archive?.liked||[]);
    host.querySelector('#voice-title sup').textContent=entries.length||'';
    const kinds=[['all','All'],['text','Written'],['voice','Voice notes'],['photo','Photo notes']].map(([k,l])=>[k,l,entries.filter(e=>k==='all'||e.type===k).length]).filter(([k,,n])=>k==='all'||n);
    if(!kinds.some(([k])=>k===voiceFilter))voiceFilter='all';
    const bar=$('voice-filter'),barKey=JSON.stringify([kinds,voiceFilter]);
    if(bar.dataset.key!==barKey){
      const had=bar.contains(document.activeElement);bar.dataset.key=barKey;
      bar.replaceChildren(...(kinds.length>2?kinds.map(([k,l])=>{const b=el('button',l);b.type='button';b.setAttribute('aria-pressed',String(k===voiceFilter));b.onclick=()=>{voiceFilter=k;voiceLimit=20;fillAssembly();};return b;}):[]));
      if(had)bar.querySelector('[aria-pressed=true]')?.focus();
    }
    const shown=entries.filter(e=>voiceFilter==='all'||e.type===voiceFilter);
    syncCards($('voice-list'),shown.slice(0,voiceLimit).map(e=>[e.id,[e,archive.replies.filter(r=>r.entryId===e.id).sort((a,b)=>newest(b,a)),liked.has(e.id)]]),assemblyCard);
    $('voice-empty').hidden=Boolean(shown.length);
    $('voice-empty').textContent=!connected()?'Local preview. The conversation opens on the connected website.':!archive?(feedState==='retry'?'The conversation could not load. It will try again by itself.':'Loading the conversation…'):'No voices yet. Yours can be the first.';
    $('voice-more').hidden=shown.length<=voiceLimit;
    // The order settles when the page opens or a voice arrives, so a tap never moves the button away.
    const ballots=entries.filter(e=>!e.removed&&String(e.text||'').trim()),ids=ballots.map(e=>e.id).sort().join();
    if(pollOrder.ids!==ids)pollOrder={ids,rank:[...ballots].sort((a,b)=>(b.likes||0)-(a.likes||0)||newest(a,b)).map(e=>e.id)};
    ballots.sort((a,b)=>pollOrder.rank.indexOf(a.id)-pollOrder.rank.indexOf(b.id));
    const top=Math.max(1,...ballots.map(e=>e.likes||0)),sum=ballots.reduce((n,e)=>n+(e.likes||0),0);
    syncCards($('poll-list'),(pollAll?ballots:ballots.slice(0,5)).map(e=>[e.id,[e,liked.has(e.id),top]]),(e,on,most)=>{
      const li=el('li'),b=backButton(e,on,'ballot'),words=el('span',null,'ballot-words'),count=el('span',null,'ballot-count');
      b.style.setProperty('--share',(e.likes||0)/most);
      words.append(el('span',e.text,'ballot-text'),el('small',e.name||'Anonymous neighbor'));
      count.append(icon('heart'),el('b',String(e.likes||0)));b.append(words,count);li.append(b);return li;
    });
    $('poll-all').hidden=ballots.length<=5;$('poll-all').textContent=pollAll?'Show the top five':'Show all '+ballots.length+' voices';
    $('poll-sum').textContent=ballots.length?sum+(sum===1?' backing':' backings')+' from '+ballots.length+(ballots.length===1?' voice':' voices'):'The poll starts with the first voice.';
    const counts=new Map();for(const e of ballots)for(const t of e.tags||[])counts.set(t,(counts.get(t)||0)+1);
    const common=[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,6),box=$('room-themes');box.hidden=!common.length;
    if(box.dataset.key!==JSON.stringify(common)){
      box.dataset.key=JSON.stringify(common);const ul=el('ul');
      for(const [t,n] of common){const li=el('li');li.append(el('span',t),el('b',String(n)));ul.append(li);}
      box.replaceChildren(el('h3','Themes coming through'),ul);
    }
    if(pendingContribution||pendingActivity){
      const form=$('voice-composer'),input=$('voice-text');
      if(pendingContribution){voiceDraft.mode='text';input.value=voiceDraft.text=pendingContribution.slice(0,3000);}
      else{form.classList.add('invited');form.addEventListener('focusout',()=>form.classList.remove('invited'),{once:true});}
      pendingContribution=pendingActivity='';
      requestAnimationFrame(()=>{input.focus({preventScroll:true});form.scrollIntoView({block:'center'});});
    }
  }
  let refreshing=false;
  const onWall=()=>['/board','/project'].includes(route());
  async function refreshArchive(){
    if(!window.boroughAPI || refreshing)return;
    refreshing=true;
    try{
      const midwood=registry.get(sessionCode);
      if(onWall() && midwood && archiveReady){
        const entries=await window.boroughAPI.entries(midwood.id);
        let added=false;
        for(const entry of entries){
          if(entry.sessionId===midwood.id && addVoice(entry))added=true;
          if(entry.sessionId!==midwood.id || pinsFor(sessionCode).has(entry.id))continue;
          const pin=decodePin(entry,midwoodBounds);
          if(pin){pinsFor(sessionCode).set(pin.id,pin);added=true;}
        }
        feedState='live';
        if(onWall())updateFeed();
        else if(onWall()){if(added)updateWall();else wallStatus();}
        else if(added && mapCode===sessionCode && /\/(map|records)(\/|$)/.test(route()))render();
        return;
      }
      const before=changes,state=await window.boroughAPI.read();
      // Something was sent while this was loading: keep what the neighbor sees until the next refresh.
      if(before===changes||!archive)archive=state;
      const beforeCount=registry.size;
      if(!archiveReady)articles=await window.boroughAPI.journal().catch(()=>[]);
      let pinsChanged=false;
      for(const s of state.sessions)if((!s.sample || s.code===sessionCode) && /^[a-z0-9]{3,12}$/i.test(s.code))registry.set(s.code,s);
      const byId=new Map([...registry.values()].map(s=>[s.id,s]));
      for(const entry of state.entries){
        const matched=byId.get(entry.sessionId);
        if(matched?.code===sessionCode)addVoice(entry);
        const bounds=boundsFor(matched);if(!bounds)continue;
        const p=decodePin(entry,bounds);if(p && !pinsFor(matched.code).has(p.id)){pinsFor(matched.code).set(p.id,p);if(matched.code===mapCode)pinsChanged=true;}
      }
      const initial=!archiveReady;archiveReady=true;
      feedState=registry.has(sessionCode)?'live':'retry';
      fillRecord();fillAssembly();
      if(onWall())updateFeed();
      else if(onWall()) updateWall();
      else if(route()==='/sessions' && (initial || beforeCount!==registry.size))fillCollection();
      else if((initial && route().startsWith('/sessions/') && !document.querySelector('#field-note,#session-assembly')) || (pinsChanged && (route().includes('/map') || route().includes('/records'))))render();
    }catch{feedState='retry';fillAssembly();if(onWall())wallStatus();else if(route()==='/sessions')fillCollection();else if(!archiveReady && document.querySelector('.inner [role=status]')) main.innerHTML=page('SESSIONS','<p>The session service is unavailable. Reopen this folder to try again.</p><a href="#/sessions">Return to Sessions</a>');}finally{refreshing=false;}
  }

  function closeMenu() { nav.classList.remove('open'); menu.setAttribute('aria-expanded','false'); }
  menu.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));});
  const outsideMenu=target=>target instanceof Node && !nav.contains(target) && !menu.contains(target);
  document.addEventListener('pointerdown',event=>{if(outsideMenu(event.target))closeMenu();});
  document.addEventListener('focusin',event=>{if(outsideMenu(event.target))closeMenu();});
  // Focus inside the session frame does not reach this document.
  window.addEventListener('blur',closeMenu);
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&nav.classList.contains('open')){closeMenu();menu.focus();}});
  document.querySelector('.skip').addEventListener('click',event=>{event.preventDefault();main.focus();});
  nav.addEventListener('click',event=>{if(event.target.closest('a')) closeMenu();});
  // Old bookmarks open the corresponding material inside its session folder.
  function canonical(path) {
    if(path==='/sessions/midwood-002' || path==='/sessions/midwood-002/suggest')return path.replace('/sessions/midwood-002',proposalPath);
    if(path==='/' || path==='/about' || path==='/about/')return '/home';
    // The short address on the projected QR code opens the assembly with Add your voice highlighted.
    if(path==='/project')return '/board';
    if(path==='/join'){pendingActivity='voice';return fileHref('assembly').slice(1);}
    const [,key,id,oldTab,photo] = path.split('/');
    if(key==='sessions' && id===sessionCode && oldTab==='photos') return fileHref('assembly',photo).slice(1);
    const material = {journal:'journal',atlas:'atlas','field-note':'fieldnotes',notepad:'fieldnotes',records:'records',archives:'records',session:'assembly'};
    if (!Object.hasOwn(material,key)) return path;
    if (['session','records','archives'].includes(key) && id && id!==sessionCode) return '/sessions';
    if(key==='records' && !id) return folderPath;
    const detail=key==='notepad'?'notepad':(['journal','atlas','field-note'].includes(key)?id:'');
    return fileHref(material[key],detail).slice(1);
  }
  const notice=document.querySelector('.cookie-notice'),settings=document.getElementById('cookie-settings');
  let consentReturn;
  function showConsent(focus=false){
    notice.hidden=false;
    if(focus){consentReturn=document.activeElement;notice.querySelector('button').focus({preventScroll:true});}
  }
  settings.onclick=()=>showConsent(true);
  notice.onclick=event=>{
    const choice=event.target.closest('[data-consent]');
    if(!choice)return;
    window.boroughPrivacy.set(choice.dataset.consent==='accept');
    if(consentReturn?.isConnected)consentReturn.focus({preventScroll:true});
    else main.focus({preventScroll:true});
    consentReturn=null;
  };
  window.addEventListener('borough:privacy',()=>{
    notice.hidden=Boolean(window.boroughPrivacy.choice());
    loadSavedPages();
    const rememberBox=main.querySelector('#remember-notepad');
    if(rememberBox)rememberBox.checked=remember;
  });
  if(!window.boroughPrivacy.choice())showConsent();
  let stopAboutWalk;
  // Keep each browser history entry independent, including repeated visits to a route.
  const views = new Map(), recentViews = new Map();
  let activeEntry, activePath, activeDepth, lastY = window.scrollY;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.addEventListener('scroll', () => {
    if (activePath === canonical(route())) lastY = window.scrollY;
  }, {passive:true});

  function captureView() {
    if (!activeEntry) return;
    const boardTab=main.querySelector('.wall-folder-tab');
    const view={
      focusId:main.contains(document.activeElement)?document.activeElement.id:'',
      focusHref:main.contains(document.activeElement)?document.activeElement.closest('a')?.getAttribute('href'):null,
      y:lastY, filter:main.querySelector('#pin-filter')?.value,
      research:main.querySelector('.research-tabs [aria-selected="true"]')?.id,
      details:[...main.querySelectorAll('details')].map(el=>el.open),
      walk:stopAboutWalk?.snapshot(),
      board:main.querySelector('#wall-filter') ? {
        filter:main.querySelector('#wall-filter').value, open:boardTab?.getAttribute('aria-expanded')==='true',
        poster:posterIndex,playing, pin:main.querySelector('#wall-reader:not([hidden]) a.under')?.hash
      } : null
    };
    views.set(activeEntry,view);
    recentViews.set(activePath,view);
    return view;
  }
  window.addEventListener('pagehide',()=>{
    lastY=window.scrollY;
    const view=captureView();
    if(view)history.replaceState({...history.state,boroughView:view},'');
  });
  function beginView(path) {
    const stored=history.state;
    const id=stored?.boroughPath===path ? stored.boroughEntry : null;
    activeEntry=id || crypto.randomUUID();
    activePath=path;
    // Depth counts the pages visited on this site before this history entry.
    activeDepth=stored?.boroughDepth ?? (activeDepth===undefined ? 0 : activeDepth+1);
    if(!id || stored.boroughDepth===undefined)history.replaceState({...stored,boroughPath:path,boroughEntry:activeEntry,boroughDepth:activeDepth},'');
    return (id && (views.get(id) || stored.boroughView)) || recentViews.get(path);
  }
  function restoreView(view,restoreFocus) {
    main.querySelectorAll('details').forEach((el,i)=>{ if(i<view.details.length)el.open=view.details[i]; });
    if(view.research)main.querySelector('.research-tabs')?.querySelector('#'+CSS.escape(view.research))?.click();
    if(view.board){
      const filter=main.querySelector('#wall-filter'), folder=main.querySelector('.wall-folder-tab');
      if(filter){filter.value=view.board.filter;filter.dispatchEvent(new Event('change'));}
      if(folder && (folder.getAttribute('aria-expanded')==='true')!==view.board.open)folder.click();
      if(view.board.pin)[...main.querySelectorAll('#wall-surface a')].find(a=>a.hash===view.board.pin)?.click();
    }
    if(restoreFocus){
      const target=(view.focusId && document.getElementById(view.focusId)) ||
        (view.focusHref && [...main.querySelectorAll('a[href]')].find(a=>a.getAttribute('href')===view.focusHref && a.getClientRects().length));
      if(target)target.focus({preventScroll:true});
    }
    lastY=view.y;
    window.scrollTo({top:lastY,behavior:'instant'});
  }

  const backRow=document.querySelector('.back-row');
  backRow.querySelector('button').onclick=()=>{
    if(activeDepth>0){history.back();return;}
    // Opened from a shared link or a new tab: go up one level.
    const parent=activePath.split('/').slice(0,-1).join('/');
    location.hash=parent || '/home';
  };

  const reducedTravel=matchMedia('(prefers-reduced-motion: reduce)');
  let previousScroll=window.scrollY;
  const reveal=new IntersectionObserver(entries=>{
    const delta=window.scrollY-previousScroll;
    previousScroll=window.scrollY;
    if(reducedTravel.matches || Math.abs(delta)<3)return;
    for(const entry of entries){
      if(!entry.isIntersecting || entry.target.contains(document.activeElement))continue;
      entry.target.animate([{translate:'0 '+(delta>0?5:-5)+'px',opacity:.94},{translate:'0 0',opacity:1}],{duration:190,easing:'ease-out'});
    }
  });
  function observeSections(){
    reveal.disconnect();previousScroll=window.scrollY;
    main.querySelectorAll('section.section-block,.profile-card,.journal-text,.record,.file-samples,.ethos-sheet').forEach(el=>reveal.observe(el));
  }

  // Home moves one section at a time. Scrolling stays native: once a gesture ends between two
  // sections, the page finishes the move in that direction. New input always takes over.
  const mast=document.querySelector('.mast');
  let travelFrame, settleTimer, gesture=false, touching=false, heading=0, travelY=window.scrollY;
  function stopTravel(){cancelAnimationFrame(travelFrame);travelFrame=undefined;clearTimeout(settleTimer);}
  function travelTo(top){
    const from=window.scrollY, began=performance.now(), time=Math.min(800,420+Math.abs(top-from)*.45);
    const step=now=>{
      const t=Math.min(1,Math.max(0,(now-began)/time)), eased=t<.5?4*t**3:1-(-2*t+2)**3/2;
      window.scrollTo({top:from+(top-from)*eased,behavior:'instant'});
      travelFrame=t<1?requestAnimationFrame(step):undefined;
    };
    travelFrame=requestAnimationFrame(step);
  }
  function settle(){
    if(!gesture || touching || travelFrame)return;
    gesture=false;
    if(main.dataset.section!=='home' || reducedTravel.matches || window.visualViewport?.scale>1.05)return;
    const y=window.scrollY, view=window.innerHeight, top=mast.offsetHeight+16;
    const end=document.documentElement.scrollHeight-view;
    const starts=[...main.querySelectorAll('[data-panel]')].map((el,i)=>i?el.getBoundingClientRect().top+y-top:0);
    const next=starts.find(start=>start>y+4);
    if(next===undefined || y>=end-2)return;
    const edge=next-y+top;
    // The boundary must be on screen, with a clear part of the destination already showing.
    if(heading>0 && edge<view*.84)travelTo(Math.min(next,end));
    else if(heading<0 && edge<view && edge>top+(view-top)*.16){
      const previous=starts.filter(start=>start<=y+4).pop();
      // A section taller than the screen is entered from its end, so nothing is skipped.
      const target=Math.max(previous,next+top-view);
      if(target<y-4)travelTo(target);
    }
  }
  function waitToSettle(){clearTimeout(settleTimer);if(gesture && !touching)settleTimer=setTimeout(settle,130);}
  window.addEventListener('scroll',()=>{
    const moved=window.scrollY-travelY;travelY=window.scrollY;
    if(travelFrame)return;
    if(moved)heading=Math.sign(moved);
    waitToSettle();
  },{passive:true});
  window.addEventListener('wheel',event=>{stopTravel();gesture=!event.ctrlKey;waitToSettle();},{passive:true});
  window.addEventListener('touchstart',()=>{stopTravel();touching=true;gesture=false;},{passive:true});
  window.addEventListener('touchmove',()=>{gesture=true;},{passive:true});
  for(const type of ['touchend','touchcancel'])window.addEventListener(type,event=>{touching=event.touches.length>0;waitToSettle();},{passive:true});
  window.addEventListener('pointerdown',stopTravel);
  window.addEventListener('keydown',event=>{
    stopTravel();
    gesture=['ArrowDown','ArrowUp','PageDown','PageUp',' '].includes(event.key) && !event.target.closest?.('a,button,input,select,textarea,summary');
  });

  // Pictures and videos shimmer in their own space until there is something to show.
  const mediaSelector='img:not(.archive-lockup):not([src$="borough.svg"]),video';
  function markLoading(el){
    el.classList.remove('media-failed');
    const waiting=el.tagName==='VIDEO' ? el.networkState===el.NETWORK_LOADING && el.readyState<2 : !el.complete;
    el.classList.toggle('media-loading',waiting);
  }
  function mediaReady(event){
    const el=event.target;
    if(!el.matches?.(mediaSelector) || !el.classList.contains('media-loading'))return;
    el.classList.remove('media-loading');
    if(!reducedTravel.matches)el.animate([{opacity:.2},{opacity:1}],{duration:280,easing:'ease-out'});
  }
  for(const type of ['load','loadeddata'])main.addEventListener(type,mediaReady,true);
  // A video stops downloading by itself when it only preloads its details.
  main.addEventListener('suspend',event=>event.target.classList.remove('media-loading'),true);
  for(const type of ['loadstart','waiting'])main.addEventListener(type,event=>markLoading(event.target),true);
  main.addEventListener('error',event=>{
    const el=event.target.tagName==='SOURCE' ? event.target.closest('video') : event.target;
    if(!el?.matches?.(mediaSelector) || (el!==event.target && el.networkState!==el.NETWORK_NO_SOURCE))return;
    el.classList.remove('media-loading');el.classList.add('media-failed');
  },true);
  new MutationObserver(changes=>{
    for(const change of changes){
      if(change.type==='attributes'){if(change.target.matches(mediaSelector))markLoading(change.target);continue;}
      for(const node of change.addedNodes){
        if(node.nodeType!==1)continue;
        if(node.matches(mediaSelector))markLoading(node);
        node.querySelectorAll(mediaSelector).forEach(markLoading);
      }
    }
  }).observe(main,{childList:true,subtree:true,attributes:true,attributeFilter:['src']});

  // One line-icon family for the whole site: Lucide (ISC License, © Lucide Icons and Contributors),
  // the set already used inside the session workspace. Icons are decorative; the words stay.
  const iconArt = {
    right: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    left: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    out: '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
    close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    minus: '<path d="M5 12h14"/>',
    home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    folder: '<path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"/>',
    map: '<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>',
    pin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>',
    mail: '<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/>',
    note: '<path d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4"/><path d="M2 6h4"/><path d="M2 10h4"/><path d="M2 14h4"/><path d="M2 18h4"/><path d="M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z"/>',
    book: '<path d="M12 5v16"/><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"/>',
    atlas: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
    archive: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
    chat: '<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/>',
    poll: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    calendar: '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M8 13h.01"/><path d="M12 13h.01"/><path d="M16 13h.01"/><path d="M8 17h.01"/><path d="M12 17h.01"/><path d="M16 17h.01"/>',
    play: '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/>',
    pause: '<rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/>',
    zoom: '<circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/><line x1="11" x2="11" y1="8" y2="14"/><line x1="8" x2="14" y1="11" y2="11"/>',
    screen: '<path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/>',
    download: '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
    file: '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    image: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
    lock: '<path d="m10 17 5-5-5-5"/><path d="M15 12H3"/><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    cookie: '<path d="M11 17h.01"/><path d="M11.496 2c.324-.016.558.292.529.615a4 4 0 0 0 4.235 4.368.713.713 0 0 1 .758.757 4 4 0 0 0 4.366 4.237c.323-.03.63.204.614.527a10 10 0 0 1-2.915 6.566A1 1 0 1 1 4.93 4.918 10 10 0 0 1 11.496 2"/><path d="M12 12h.01"/><path d="M16 16h.01"/><path d="M16 3h.01"/><path d="M21 4h.01"/><path d="M21 8h.01"/><path d="M7 14h.01"/><path d="M9 8h.01"/>',
    list: '<path d="M8 5h13"/><path d="M13 12h8"/><path d="M13 19h8"/><path d="M3 10a2 2 0 0 0 2 2h3"/><path d="M3 5v12a2 2 0 0 0 2 2h3"/>',
    landmark: '<path d="M10 18v-7"/><path d="M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M3 22h18"/><path d="M6 18v-7"/>',
    status: '<circle cx="12" cy="12" r="1"/><circle cx="12" cy="12" r="10"/>',
    walk: '<path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0"/><path d="M16 17h4"/><path d="M4 13h4"/>',
    heart: '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>',
    mic: '<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="1"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    access: '<circle cx="16" cy="4" r="1"/><path d="m18 19 1-7-6 1"/><path d="m5 8 3-3 5.5 3-2.36 3.5"/><path d="M4.24 14.5a5 5 0 0 0 6.88 6"/><path d="M13.76 17.5a5 5 0 0 0-6.88-6"/>',
    wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    idea: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
    pen: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
    save: '<path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"/>',
    logout: '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>'
  };
  function icon(name,place=''){
    const holder=document.createElement('template');
    holder.innerHTML='<svg class="icon '+place+'" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+iconArt[name]+'</svg>';
    return holder.content.firstChild;
  }
  const leadIcons = [
    ['#site-nav a[href="#/home"],.trail a[href="#/home"],.projector-home','home'],
    ['#site-nav a[href="#/sessions"],.footer-links a[href="#/sessions"],.desk-cta','folder'],
    ['#site-nav a[href="#/board"]','map'],['#site-nav a[href="#/committee"]','users'],
    ['#site-nav a[href="#/contact"],.footer-links a[href="#/contact"],.record a[href^="mailto:"]','mail'],
    ['.footer-links a[href$="sitemap.xml"]','list'],['#cookie-settings','cookie'],
    ['[data-consent=accept]','check'],['[data-consent=decline]','close'],
    ['.folder-links a[href$="/map"],.pin-index .primary','pin'],['.folder-links a[href$="/fieldnotes"],.pad-tab,.sheet-label a[href$="/notepad"],#format-map','note'],
    ['.folder-links a[href$="/journal"]','book'],['.folder-links a[href$="/atlas"],#format-atlas','atlas'],
    ['.folder-links a[href$="/records"],#format-records','archive'],['.folder-links a[href$="/suggest"],a.primary[href$="/suggest"]','idea'],
    ['.folder-links a[href$="/assembly-002"],.dossier-bar>a','info'],['.assembly-when,.catalog-date,.gathering-label','calendar'],
    ['#format-assembly,[data-activity=discussion],.record a[href*="whatsapp"]','chat'],['[data-activity=poll]','poll'],
    ['.record a[href*="aiabrooklyn.org"]','landmark'],['.book-close','close'],['.guide-zoom','zoom'],
    ['.assembly-album>summary,a.under[href$="event-poster.svg"]','image'],['#board-login','lock'],['#board-logout','logout'],['#new-session','plus'],
    ['.wall-mode[href="#/project"],.present-board','screen'],['.projector-exit','close'],['#content a[href$=".pdf"]','file'],
    ['.walk-play,#poster-play','play',/^Play/],['.walk-play,#poster-play','pause',/^Pause/],
    ['#content button','pin',/^Add to session map/],['#content button','save',/^Keep in my notepad/],['#content button','chat',/^Share in the/],
    ['#content button','download',/^Download/],['#content button','mail',/^Email the/],
    ['.note-margin a','pin',/^Browse/],['.note-margin a','book',/^Open the field/],['.note-margin a','archive',/^Read the session/],
    ['.photo-controls a,.page-turn a','left',/^Previous/],
    ['.factlist dt','status',/^Status$/],['.factlist dt','calendar',/^When$/],['.factlist dt','pin',/^Where$/],['.factlist dt','map',/^Neighborhood$/],
    ['.factlist dt','users',/^Assembly$/],['.factlist dt','walk',/^Fieldwork$/],['.factlist dt','idea',/^Lab$/]
  ];
  const endIcons = [
    ['.photo-controls a,.page-turn a','right',/^Next/],
    ['#content a.primary:not(.desk-cta),.catalog-folder .file-action','right'],
    ['.profile-body a,.history-links a[href^="http"],#content a.under[href^="http"]','out']
  ];
  const glyphs = {'→':'right','←':'left','↗':'out','×':'close','−':'minus','+':'plus'};
  function addIcons(root){
    // Arrows typed in the copy become the matching drawn icon.
    root.querySelectorAll('a,button').forEach(control=>{
      if(!/[→←↗×−+]/.test(control.textContent))return;
      const texts=[], walker=document.createTreeWalker(control,NodeFilter.SHOW_TEXT);
      while(walker.nextNode())texts.push(walker.currentNode);
      for(const text of texts){
        const found=text.data.match(/^(\s*)([→←↗×−+])(\s|$)|(^|\s)([→←↗×−+])\s*$/);
        if(!found)continue;
        const glyph=found[2] || found[5], at=text.data.indexOf(glyph,found.index);
        const rest=text.splitText(at);rest.data=rest.data.slice(1);
        rest.before(icon(glyphs[glyph]));
      }
    });
    for(const [rules,place] of [[leadIcons,'lead'],[endIcons,'end']])for(const [selector,name,words] of rules)
      root.querySelectorAll(selector).forEach(el=>{
        if(el.querySelector(':scope .icon') || (words && !words.test(el.textContent.trim())))return;
        el[place==='lead'?'prepend':'append'](icon(name,place));
      });
  }
  let iconsDue=false;
  new MutationObserver(()=>{
    if(iconsDue)return;
    iconsDue=true;
    queueMicrotask(()=>{iconsDue=false;addIcons(document);});
  }).observe(document.body,{childList:true,subtree:true});
  addIcons(document);

  const canonicalLink=document.head.appendChild(Object.assign(document.createElement('link'),{rel:'canonical'}));
  const robots=document.head.appendChild(Object.assign(document.createElement('meta'),{name:'robots'}));
  function describeForSearch(path,found){
    const address=path.startsWith('/home')?'/':path==='/project'?'/board':path;
    canonicalLink.href='https://www.aiabrooklynurbanism.com'+address;
    robots.content=found?'index,follow':'noindex';
  }

  function render(moveFocus = false) {
    captureView();
    stopTravel();gesture=false;
    stopAboutWalk?.();stopAboutWalk=undefined;
    clearInterval(posterTimer);
    const fromPin=Boolean(document.activeElement?.closest('.map-pin,.pin-row'));
    const fromJournalMapLink=Boolean(document.activeElement?.closest('.journal-text a[href*="/map/"]'));
    const action=document.activeElement?.closest('.photo-controls a, .page-turn a')?.textContent;
    const path=canonical(route());
    // Once a visitor moves on from a plain path, keep the familiar #/ address.
    if(path!==route() || (hosted && location.hash && pathRoute()!=='/')) history.replaceState(history.state,'',(hosted?'/':'')+'#'+path);
    const view=beginView(path);
    if(view?.filter!==undefined)activeFilter=view.filter;
    if(view?.board){posterIndex=view.board.poster;playing=view.board.playing;}
    const [,root,code,section='',rawDetail='']=path.split('/');
    document.body.classList.toggle('projecting',path==='/board');
    let detail; try{detail=decodeURIComponent(rawDetail)}catch{detail=''}
    mapCode=root==='sessions' && registry.has(code)?code:sessionCode;
    geo=boundsFor(registry.get(mapCode))||midwoodBounds;
    const inFolder=root==='sessions' && code===sessionCode && sections.some(([key])=>key===section);
    const readingHistory=inFolder && section==='records' && detail==='history';
    let title;
    if(inFolder){
      const pages={
        '':overview, journal:()=>guide(detail), atlas:()=>atlas(detail),
        map:()=>mapPage(detail), fieldnotes:()=>detail==='notepad'?savedPad():detail.startsWith('pin-')?pinPage(detail.slice(4)):notebook(detail),
        assembly:()=>recordIntro(true)+assemblyShell()+'<details class="assembly-album" '+(detail?'open':'')+'><summary>Browse site photographs</summary>'+photos(detail)+'</details>', records:()=>readingHistory?historyFolder():recordIntro(false)+recordShell()+historyFolderLink()+mappedRecordList()
      };
      main.innerHTML=folder(section,pages[section]());
      if(section==='assembly') fillAssembly();
      title=(readingHistory?'Midwood streets & places':sections.find(([key])=>key===section)[1])+' · Room to gather';
      if(section==='records') fillRecord();
      if(section==='map') bindMap(detail);
      if(section==='fieldnotes' && !detail.startsWith('pin-')) {
        if(detail==='notepad') fillSavedPad(); else bindForm(detail);
      }
    } else if(path===proposalPath || path===proposalPath+'/suggest'){ proposalFolder(section);title=section?'Place suggestion · Assembly 002':'Assembly 002'; }
    else if(root==='sessions' && registry.has(code)){ showOtherSession(registry.get(code),section,detail);title=registry.get(code).title; }
    else if(onWall()){showBoard(true);title='Midwood live board';if(moveFocus)refreshArchive();}
    else if(root==='sessions' && code && connected() && !archiveReady){ main.innerHTML=page('SESSIONS','<p role="status">Loading the session folder…</p>');title='Sessions'; }
    else if(root==='sessions' && !code){ main.innerHTML=collection();fillCollection();title='Sessions'; }
    else if(root==='home' && (!code || path==='/home/research' || path==='/home/pillars')){ main.innerHTML=home();title='Home';stopAboutWalk=bindStreetWalk(main.querySelector('.about-walk'),view?.walk);bindResearchFiles(); }
    else if(root==='committee' && !code){ main.innerHTML=committee();title='Committee'; }
    else if(root==='contact' && !code){ main.innerHTML=contact();title='Contact'; }
    else {
      main.innerHTML=page('PAGE NOT FOUND',intro('B// BOROUGH','Page not found.','Choose a gathering from the Midwood collection.')+'<a class="primary" href="#/sessions">Sessions</a>');
      title='Page not found';
    }
    document.title=title+' — B// Borough';
    describeForSearch(path,title!=='Page not found');
    backRow.hidden=root==='home' || root==='project';
    nav.querySelectorAll('a').forEach(a=>{
      if(a.hash==='#/'+root)a.setAttribute('aria-current',inFolder?'location':'page');
      else a.removeAttribute('aria-current');
    });
    closeMenu();
    const withinMaterial=inFolder && detail && main.dataset.section===section;
    main.dataset.section=inFolder?section:root;
    observeSections();
    if(view){
      if(moveFocus)main.focus({preventScroll:true});
      restoreView(view,moveFocus);return;
    }
    lastY=window.scrollY;
    if(path==='/home/research' || path==='/home/pillars'){
      const heading=main.querySelector(path==='/home/pillars'?'#pillars-heading':'#formats-heading');heading.tabIndex=-1;
      heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'});return;
    }
    if(moveFocus) {
      if(readingHistory){
        const heading=main.querySelector('h1');
        heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'});return;
      }
      if(section==='journal' && fromPin){
        const heading=main.querySelector('.journal-text h2');
        if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView({block:'nearest'});return;}
      }
      if(section==='map' && fromJournalMapLink){
        const pin=main.querySelector('.map-pin[aria-current]');
        if(pin){pin.focus({preventScroll:true});pin.scrollIntoView({block:'nearest'});return;}
      }
      if(fromPin && section==='map' && detail){const panel=main.querySelector('#pin-detail');if(panel){panel.focus({preventScroll:true});panel.scrollIntoView({block:'nearest'});return;}}
      const pick=withinMaterial && main.querySelector('.guide-picker [aria-current],.contact-sheet [aria-current]');
      const turn=withinMaterial && action && [...main.querySelectorAll('.photo-controls a,.page-turn a')].find(a=>a.textContent===action);
      if(turn || pick) (turn || pick).focus({preventScroll:true});
      else { main.focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'}); }
    }
  }
  window.addEventListener('hashchange',()=>render(true));
  window.addEventListener('borough:connected',refreshArchive);
  render();
})();
