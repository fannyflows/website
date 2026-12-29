(function(){const a=document.createElement("link").relList;if(a&&a.supports&&a.supports("modulepreload"))return;for(const l of document.querySelectorAll('link[rel="modulepreload"]'))i(l);new MutationObserver(l=>{for(const c of l)if(c.type==="childList")for(const u of c.addedNodes)u.tagName==="LINK"&&u.rel==="modulepreload"&&i(u)}).observe(document,{childList:!0,subtree:!0});function s(l){const c={};return l.integrity&&(c.integrity=l.integrity),l.referrerPolicy&&(c.referrerPolicy=l.referrerPolicy),l.crossOrigin==="use-credentials"?c.credentials="include":l.crossOrigin==="anonymous"?c.credentials="omit":c.credentials="same-origin",c}function i(l){if(l.ep)return;l.ep=!0;const c=s(l);fetch(l.href,c)}})();const Tt="modulepreload",Ht=function(t,a){return new URL(t,a).href},gt={},Rt=function(a,s,i){let l=Promise.resolve();if(s&&s.length>0){const u=document.getElementsByTagName("link"),h=document.querySelector("meta[property=csp-nonce]"),m=(h==null?void 0:h.nonce)||(h==null?void 0:h.getAttribute("nonce"));l=Promise.allSettled(s.map(y=>{if(y=Ht(y,i),y in gt)return;gt[y]=!0;const k=y.endsWith(".css"),A=k?'[rel="stylesheet"]':"";if(!!i)for(let w=u.length-1;w>=0;w--){const S=u[w];if(S.href===y&&(!k||S.rel==="stylesheet"))return}else if(document.querySelector(`link[href="${y}"]${A}`))return;const v=document.createElement("link");if(v.rel=k?"stylesheet":Tt,k||(v.as="script"),v.crossOrigin="",v.href=y,m&&v.setAttribute("nonce",m),document.head.appendChild(v),k)return new Promise((w,S)=>{v.addEventListener("load",w),v.addEventListener("error",()=>S(new Error(`Unable to preload CSS for ${y}`)))})}))}function c(u){const h=new Event("vite:preloadError",{cancelable:!0});if(h.payload=u,window.dispatchEvent(h),!h.defaultPrevented)throw u}return l.then(u=>{for(const h of u||[])h.status==="rejected"&&c(h.reason);return a().catch(c)})},Lt="ada@field.test",Et="field-note",Pt=["Oak St","Mill Lane","Workshop"],Mt=["Morning","Afternoon","Evening"],M=[{id:"pump",title:"Pump check",subtitle:"2 Pier",dueInDays:0,priority:"normal"},{id:"wiring",title:"Wiring",subtitle:"Unit B",dueInDays:1,priority:"normal"},{id:"filter",title:"Filter swap",subtitle:"Bay 3",dueInDays:2,priority:"normal"},{id:"lock",title:"Lockset",subtitle:"19 Grove",dueInDays:-1,priority:"high"},{id:"boiler",title:"Boiler",subtitle:"14 Oak St",dueInDays:0,priority:"high"},{id:"gutters",title:"Gutters",subtitle:"8 Mill Lane",dueInDays:3,priority:"normal"},{id:"panel",title:"Panel label",subtitle:"Shed",dueInDays:-2,priority:"low"},{id:"valve",title:"Valve seat",subtitle:"Yard",dueInDays:5,priority:"normal"}],F=[{id:"parts",title:"Parts delivery",body:"Pump seal kit arrives at the depot tomorrow."},{id:"sla",title:"SLA warning",body:"Lockset at 19 Grove is one day past its due date."},{id:"assigned",title:"New job assigned",body:"Boiler at 14 Oak St was moved to your round."},{id:"invoice",title:"Invoice approved",body:"Invoice 4471 for Mill Lane was approved by finance."}];function _t(t){return`job${t.id[0].toUpperCase()}${t.id.slice(1)}`}function At(t){const a=String(t.getMonth()+1).padStart(2,"0"),s=String(t.getDate()).padStart(2,"0");return`${t.getFullYear()}-${a}-${s}`}const ye={flows:[{id:"smoke",name:"Smoke · host",layer:"ui",domain:"general",tags:["smoke","p0"],description:"Host copy of the asset smoke flow. Same id, so it replaces the bundled one and shows the Host badge.",steps:[{id:"reset",name:"Reset board",action:"app.resetBoard"},{id:"sign_in",name:"Sign in",action:"ui.runFlow",params:{flowId:"sign_in"}},{id:"open_dashboard",name:"Open Dashboard",action:"ui.tap",params:{key:"navDashboard"}},{id:"read_open",name:"Read open count",action:"ui.readText",params:{key:"metricOpen"},extract:{open:"text"},expect:[{path:"text",notEmpty:!0}]},{id:"stamp",name:"Stamp the host run",action:"app.stamp",params:{label:"host-smoke"},expect:[{path:"stamp",contains:"host-smoke"}]}]},{id:"host_smoke",name:"Host only smoke",layer:"ui",domain:"general",tags:["smoke"],description:"Only exists in the host catalog: counts jobs, then opens Inbox.",steps:[{id:"metrics",name:"Read metrics",action:"app.metrics",expect:[{path:"open",min:1}]},{id:"open_inbox",name:"Open Inbox",action:"ui.tap",params:{key:"navInbox"}},{id:"wait_count",name:"Wait for the inbox count",action:"ui.waitFor",params:{key:"inboxCount",visible:!0}}]}]};function W(t=typeof location>"u"?"":location.search,a=!1,s=!0){const i=new URLSearchParams(t).get("fanny");return i==="0"?!1:i==="1"?!0:a||s}function Nt(t="demo"){return t==="demo"}const q=new Set,e={signedIn:!1,darkMode:!0,locale:"en",pace:"follow",tab:0,catalog:M.map(t=>({...t})),done:[],starred:new Set,inbox:F.map(t=>({...t})),bookedVisit:null,search:"",site:"Oak St",note:"",doneLine:null,visitDate:"",visitSlot:"Morning",visitRef:"",contacts:[],route:{name:"login"},demoAvailable:!0,breakOpen:!1,labBrokenLayout:!1,labFlakySync:!1,labOffline:!1,labHostCatalog:!0,syncAttempts:0,resetTick:0};function Ft(t){return q.add(t),()=>q.delete(t)}function d(){for(const t of q)t()}function jt(){e.signedIn=!1,e.tab=0,e.catalog=M.map(t=>({...t})),e.done=[],e.starred=new Set,e.inbox=F.map(t=>({...t})),e.bookedVisit=null,e.search="",e.site="Oak St",e.note="",e.doneLine=null,e.visitDate="",e.visitSlot="Morning",e.visitRef="",e.contacts=[],e.route={name:"login"},e.breakOpen=!1,e.labBrokenLayout=!1,e.labFlakySync=!1,e.labOffline=!1,e.labHostCatalog=!0,e.syncAttempts=0,e.resetTick+=1,history.replaceState({route:"login"},"",location.pathname+location.search),d()}function me(){e.tab=0,e.route=e.signedIn?{name:"shell"}:{name:"login"},e.breakOpen=!1,history.replaceState({route:e.route.name},"",location.pathname+location.search),d()}function Vt(t){e.catalog=e.catalog.filter(a=>a.id!==t.id),e.done=[...e.done.filter(a=>a.id!==t.id),t],d()}function vt(t){const a=new Set(e.starred);a.delete(t)||a.add(t),e.starred=a,d()}function qt(t){e.inbox=e.inbox.filter(a=>a.id!==t),d()}function xt(t){return new Promise(a=>setTimeout(a,t))}function Ut(t,a,s){const i=[`curl -X ${t} '${a}'`];return s!=null&&(i.push("-H 'content-type: application/json'"),i.push(`-d '${JSON.stringify(s)}'`)),i.join(" ")}async function Wt(t){const a=String(t.url??""),s=String(t.method??"GET").toUpperCase(),i=t.body,l=await fetch(a,{method:s,headers:i!=null?{"content-type":"application/json"}:void 0,body:i!=null?JSON.stringify(i):void 0}),c=await l.text();let u=c;try{u=JSON.parse(c)}catch{u=c}const h=u&&typeof u=="object"&&!Array.isArray(u)?u:{};return{statusCode:l.status,ok:l.ok,body:u,curl:Ut(s,a,i),...Array.isArray(u)?{items:u}:{},...h}}async function zt(){try{const t=await fetch("https://dummyjson.com/products?limit=8",{signal:AbortSignal.timeout(8e3)});if(!t.ok)throw new Error(`HTTP ${t.status}`);const a=await t.json(),s=[];for(const[i,l]of(a.products??[]).entries()){const c=String(l.title??`Job ${i+1}`),u=l.brand?String(l.brand):"",h=String(l.category??"catalog");s.push({id:`item${i+1}`,title:c,subtitle:u||h,dueInDays:0,priority:"normal"})}if(s.length===0)throw new Error("Empty catalog");return e.catalog=s,d(),kt(s,"network")}catch{const t=M.map(a=>({...a}));return e.catalog=t,d(),kt(t,"fallback")}}function kt(t,a){var s;return{count:t.length,firstTitle:((s=t[0])==null?void 0:s.title)??"",source:a,tracks:t.map(i=>({id:i.id,title:i.title,subtitle:i.subtitle}))}}async function Dt(){if(await xt(450),e.labOffline)throw new Error("Offline: sync unavailable");if(e.labFlakySync&&(e.syncAttempts+=1,e.syncAttempts<3))throw new Error(`Sync failed (attempt ${e.syncAttempts} of 3)`);return e.syncAttempts=0,{status:"ok",open:e.catalog.length,done:e.done.length,overdue:e.catalog.filter(t=>t.dueInDays<0).length}}function ge(t,a){t.registerAction("app.stamp",async s=>{const i=s.label!=null?String(s.label):"ok";return{stamp:`${i}-${Date.now()}`,label:i}}),t.registerAction("app.suggest",async()=>({title:"Boiler follow-up"})),t.registerAction("app.loadCatalog",async()=>zt()),t.registerAction("app.http",async s=>Wt(s)),t.registerAction("app.resetBoard",async()=>(jt(),await xt(0),{status:"ok",count:M.length})),t.registerAction("app.metrics",async()=>({status:"ok",open:e.catalog.length,done:e.done.length,overdue:e.catalog.filter(s=>s.dueInDays<0).length,starred:e.starred.size,inbox:e.inbox.length})),t.registerAction("app.flakySync",async()=>({...await Dt(),action:"flakySync"})),t.registerAction("app.setLab",async s=>{const i=String(s.flag??""),l=s.value===!0||s.value==="true";if(i==="brokenLayout")e.labBrokenLayout=l;else if(i==="flakySync")e.labFlakySync=l;else if(i==="offline")e.labOffline=l;else if(i==="hostCatalog")e.labHostCatalog=l;else throw new Error(`Unknown lab flag "${i}"`);return d(),{status:"ok",flag:i,value:l}}),t.registerAction("app.seedInbox",async s=>{const i=typeof s.count=="number"?s.count:F.length,l=Math.min(Math.max(i,1),F.length);return e.inbox=F.slice(0,l).map(c=>({...c})),d(),{status:"ok",count:e.inbox.length}}),t.registerAction("app.setLocale",async s=>{const i=String(s.code??"en");if(i!=="en"&&i!=="es")throw new Error(`Unsupported locale "${i}"`);return e.locale=i,d(),{status:"ok",locale:i}}),t.registerAction("app.setTheme",async s=>{const i=s.dark===!0||s.dark==="true";return e.darkMode=i,d(),{status:"ok",dark:i}}),t.registerAction("app.goTo",async s=>{const i=String(s.tab??"dashboard"),l=["dashboard","board","schedule","inbox","settings"].indexOf(i);if(l<0)throw new Error(`Unknown tab "${i}"`);return a.resetToHome(),e.tab=l,d(),{status:"ok",tab:i,index:l}})}const $t={"app.title":"Field desk","app.subtitle":"Field service operations","nav.dashboard":"Dashboard","nav.board":"Board","nav.schedule":"Schedule","nav.inbox":"Inbox","nav.settings":"Settings","action.runAutomations":"Run automations","action.runAutomationsShort":"Automations","action.breakApp":"Break the app","action.breakAppShort":"Break","demo.watchTitle":"Watch Fanny work","demo.watchSubtitle":"Runs the demo flows live on this app — real taps, drags, and captions, no setup.","demo.watchAction":"Start demo","demo.allFlows":"All flows","demo.notNow":"Not now","break.title":"Break the app","break.subtitle":"Pick a real failure mode. Fanny runs it in Follow pace so you can watch the diagnosis.","break.brokenLayout":"Broken layout","break.brokenLayoutHint":"Overflow the Settings screen and catch it with a layout audit.","break.flakySync":"Flaky sync","break.flakySyncHint":"Fail sync twice, then recover — retry reports the step as flaky.","break.offline":"Offline","break.offlineHint":"Fail job detail on purpose, then clear offline and retry.","break.reset":"Reset lab switches","break.footer":"Same switches as Settings → Automation lab. Reset clears them.","login.fannyLine":"Fanny drives this app end to end: taps, drags, dialogs, HTTP and audits.","login.signInHint":"Explore the board yourself.","action.signIn":"Sign in","action.signOut":"Sign out","action.markDone":"Mark done","action.confirm":"Confirm","action.cancel":"Cancel","action.refresh":"Refresh","action.retry":"Retry","action.complete":"Complete job","action.addContact":"Add contact","action.bookVisit":"Book visit","action.archive":"Archive","action.archiveAll":"Archive all","action.site":"Site","action.star":"Star job","field.email":"Email","field.password":"Password","field.search":"Search","field.searchHint":"Filter open jobs","field.note":"Note","field.site":"Site","field.contactName":"Contact name","field.visitDate":"Visit date","field.slot":"Slot","field.reference":"Reference","dashboard.today":"Today","dashboard.open":"Open","dashboard.done":"Done","dashboard.overdue":"Overdue","dashboard.recent":"Recent jobs","dashboard.sync":"Sync","dashboard.synced":"All changes synced","dashboard.syncing":"Syncing…","dashboard.syncFailed":"Sync failed","dashboard.week":"This week","dashboard.onTrack":"On track","dashboard.needsAttention":"Needs attention","board.open":"Open","board.done":"Done","board.empty":"No open jobs","board.doneEmpty":"Empty","board.nothingDone":"Nothing marked done yet","board.confirmTitle":"Mark done?","job.overview":"Overview","job.parts":"Parts","job.history":"History","job.checklist":"Checklist","job.photos":"Photos","job.loading":"Loading job…","job.completed":"Job completed","job.offline":"No connection","schedule.title":"Schedule a visit","schedule.days":"Next days","schedule.booked":"Visit booked","schedule.none":"No visit booked yet","inbox.title":"Inbox","inbox.empty":"Inbox zero","inbox.emptyHint":"Nothing waiting. Swipe a row or archive all when messages arrive.","site.title":"Site","site.noContacts":"No contacts","site.lead":"Lead","settings.language":"Language","settings.appearance":"Appearance","settings.darkMode":"Dark mode","settings.pace":"Flow pace","settings.lab":"Automation lab","settings.labIntro":"Failure and edge-case switches the demo flows flip on purpose.","settings.labHint":"Leave these off unless a flow asks — each one is a scenario, not a preference.","settings.brokenLayout":"Broken layout","settings.brokenLayoutHint":"Forces a RenderFlex overflow so ui.auditScreen can catch it.","settings.flakySync":"Flaky sync","settings.flakySyncHint":"app.flakySync fails twice, then succeeds — retry reports flaky.","settings.offline":"Simulate offline","settings.offlineHint":"Job detail and sync throw until you clear the switch.","settings.hostCatalog":"Host catalog","settings.hostCatalogHint":"Injects host-owned flows (Host badge) beside the bundled catalog.","common.signedInAs":"Signed in as"},Jt={"app.title":"Mesa de campo","app.subtitle":"Operaciones de servicio en campo","nav.dashboard":"Panel","nav.board":"Tablero","nav.schedule":"Agenda","nav.inbox":"Bandeja","nav.settings":"Ajustes","action.runAutomations":"Ejecutar automatizaciones","action.runAutomationsShort":"Automatizar","action.breakApp":"Rompe la app","action.breakAppShort":"Romper","demo.watchTitle":"Mira a Fanny trabajar","demo.watchSubtitle":"Ejecuta los flujos demo en vivo en esta app — toques, arrastres y subtítulos reales, sin configuración.","demo.watchAction":"Iniciar demo","demo.allFlows":"Todos los flujos","demo.notNow":"Ahora no","break.title":"Rompe la app","break.subtitle":"Elige un fallo real. Fanny lo ejecuta en ritmo Follow para que veas el diagnóstico.","break.brokenLayout":"Layout roto","break.brokenLayoutHint":"Desborda Ajustes y lo captura con una auditoría de layout.","break.flakySync":"Sync inestable","break.flakySyncHint":"Falla el sync dos veces y se recupera — retry lo marca flaky.","break.offline":"Sin conexión","break.offlineHint":"Falla el detalle a propósito, quita offline y reintenta.","break.reset":"Restaurar laboratorio","login.fannyLine":"Fanny conduce esta app de punta a punta: toques, arrastres, diálogos, HTTP y auditorías.","login.signInHint":"Explora el tablero tú mismo.","action.signIn":"Entrar","action.signOut":"Salir","action.markDone":"Marcar hecho","action.confirm":"Confirmar","action.cancel":"Cancelar","action.refresh":"Actualizar","action.retry":"Reintentar","action.complete":"Completar trabajo","action.addContact":"Añadir contacto","action.bookVisit":"Reservar visita","action.archive":"Archivar","action.archiveAll":"Archivar todo","action.site":"Sitio","action.star":"Destacar trabajo","field.email":"Correo","field.password":"Contraseña","field.search":"Buscar","field.searchHint":"Filtrar trabajos abiertos","field.note":"Nota","field.site":"Sitio","field.contactName":"Nombre del contacto","field.visitDate":"Fecha de visita","field.slot":"Franja","field.reference":"Referencia","dashboard.today":"Hoy","dashboard.open":"Abiertos","dashboard.done":"Hechos","dashboard.overdue":"Vencidos","dashboard.recent":"Trabajos recientes","dashboard.sync":"Sincronizar","dashboard.synced":"Todo sincronizado","dashboard.syncing":"Sincronizando…","dashboard.syncFailed":"Fallo al sincronizar","dashboard.week":"Esta semana","dashboard.onTrack":"Al día","dashboard.needsAttention":"Requiere atención","board.open":"Abiertos","board.done":"Hechos","board.empty":"Sin trabajos abiertos","board.doneEmpty":"Vacío","board.nothingDone":"Nada marcado como hecho","board.confirmTitle":"¿Marcar como hecho?","job.overview":"Resumen","job.parts":"Piezas","job.history":"Historial","job.checklist":"Lista de control","job.photos":"Fotos","job.loading":"Cargando trabajo…","job.completed":"Trabajo completado","job.offline":"Sin conexión","schedule.title":"Programar una visita","schedule.days":"Próximos días","schedule.booked":"Visita reservada","schedule.none":"Aún no hay visita reservada","inbox.title":"Bandeja","inbox.empty":"Bandeja a cero","site.title":"Sitio","site.noContacts":"Sin contactos","site.lead":"Responsable","settings.language":"Idioma","settings.appearance":"Apariencia","settings.darkMode":"Modo oscuro","settings.pace":"Ritmo de los flujos","settings.lab":"Laboratorio","settings.brokenLayout":"Layout roto","settings.flakySync":"Sync inestable","settings.offline":"Simular sin conexión","settings.hostCatalog":"Catálogo del host","common.signedInAs":"Sesión de"};function Ot(t,a){return(t==="es"?Jt:$t)[a]??$t[a]}const Bt=[{key:"navDashboard",label:"nav.dashboard",tab:0},{key:"navBoard",label:"nav.board",tab:1},{key:"navSchedule",label:"nav.schedule",tab:2},{key:"navInbox",label:"nav.inbox",tab:3},{key:"navSettings",label:"nav.settings",tab:4}],Gt=["Gauge","Valve","Panel","Seal","Pressure","Bracket","Filter","Sign-off"];let b,E=null,N=!1,f,j="",R=!1,B=!1,P=null,I=null,C,L,T;function o(t){return Ot(e.locale,t)??t}function n(t){return t.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function It(){document.documentElement.dataset.theme=e.darkMode?"dark":"light",document.documentElement.lang=e.locale}function Yt(t){C=t}function Kt(t){L=t}function Xt(t){T=t}function ve(t){return Ot(e.locale,t)}async function Ct(t){if(f={id:t.id,loading:!0,error:null,summary:"",checklist:[],parts:[],history:[],checked:new Set,completed:!1,ordered:null,tab:0},d(),await new Promise(a=>setTimeout(a,700)),!(!f||f.id!==t.id)){if(e.labOffline){f.loading=!1,f.error=`Offline: job ${t.id} could not be loaded`,d();return}f.loading=!1,f.summary=`${t.title} at ${t.subtitle}. Access through the yard gate, keys at reception.`,f.checklist=["Isolate supply","Replace seal","Pressure test"],f.parts=["Seal kit 24mm",'Gasket 3/4"',"Thread tape"],f.history=["Visit logged · parts ordered","Call with site lead","Job created from inbox"],d()}}function Qt(t){history.pushState({route:"job",jobId:t.id},""),e.route={name:"job",jobId:t.id},Ct(t)}function Zt(){history.pushState({route:"site"},""),e.route={name:"site"},d()}function te(){e.route=e.signedIn?{name:"shell"}:{name:"login"},d()}function ee(){const t=e.search.trim().toLowerCase();return t?e.catalog.filter(a=>a.id.toLowerCase().includes(t)||a.title.toLowerCase().includes(t)||a.subtitle.toLowerCase().includes(t)):e.catalog}function U(t,a){const s=a?`${a}${t.id}`:_t(t),i=e.starred.has(t.id)?'<span data-icon="starFilled" aria-hidden="true">★</span>':"",l=t.dueInDays<0?`<span class="chip warn">${n(o("dashboard.overdue"))}</span>`:"";return`
    <button type="button" class="job-row" data-testid="${s}" data-job="${t.id}" ${a?"":'draggable="true"'}>
      <span class="job-id">${n(t.id.toUpperCase())}</span>
      <span class="job-title">${n(t.title)}</span>
      ${i}
      <span class="job-sub">${n(t.subtitle)}</span>
      ${l}
    </button>`}function ae(){const t=W()&&e.demoAvailable&&e.pace!=="fast";return`
    <section class="login">
      <h1>${n(o("app.title"))}</h1>
      <p class="lead">${n(o("login.fannyLine"))}</p>
      <h2>${n(o("action.signIn"))}</h2>
      <p class="hint">${n(o("login.signInHint"))}</p>
      <label>${n(o("field.email"))}
        <input data-testid="emailField" type="email" autocomplete="username" />
      </label>
      <label>${n(o("field.password"))}
        <input data-testid="passwordField" type="password" autocomplete="current-password" />
      </label>
      ${j?`<p class="error" data-testid="loginError">${n(j)}</p>`:""}
      <button data-testid="signInButton" type="button" ${R?"disabled":""}>${n(o("action.signIn"))}</button>
      <p class="creds">${Lt} / ${Et}</p>
    </section>
    ${t?`<aside class="demo-card" data-testid="demoStartCard">
            <div class="demo-card-head">
              <div>
                <strong>${n(o("demo.watchTitle"))}</strong>
                <p>${n(o("demo.watchSubtitle"))}</p>
              </div>
              <button type="button" class="icon" data-testid="demoStartDismiss" aria-label="${n(o("demo.notNow"))}">×</button>
            </div>
            <button type="button" data-testid="demoStartWatch">${n(o("demo.watchAction"))}</button>
            <div class="row">
              <button type="button" class="secondary" data-testid="demoStartAllFlows">${n(o("demo.allFlows"))}</button>
              <button type="button" class="secondary" data-testid="demoStartBreak">${n(o("action.breakApp"))}</button>
            </div>
          </aside>`:""}`}function V(t,a,s,i){return`<article class="metric">
    <p>${n(a)}</p>
    <strong data-testid="${t}">${s}</strong>
    ${i?`<span>${n(i)}</span>`:""}
  </article>`}function ne(){const t=e.catalog.filter(s=>s.dueInDays<0).length,a=B?o("dashboard.syncing"):P?`${o("dashboard.syncFailed")}: ${P}`:I?`${o("dashboard.synced")} · ${String(I.getHours()).padStart(2,"0")}:${String(I.getMinutes()).padStart(2,"0")}`:o("dashboard.synced");return`
    <section class="page">
      <div class="page-head">
        <div>
          <h2>${n(o("dashboard.today"))}</h2>
          <p class="mono" data-testid="todayLabel">${At(new Date)}</p>
        </div>
        <button type="button" class="secondary" data-testid="refreshButton">${n(o("action.refresh"))}</button>
      </div>
      <div class="metrics">
        ${V("metricOpen",o("dashboard.open"),e.catalog.length)}
        ${V("metricDone",o("dashboard.done"),e.done.length)}
        ${V("metricOverdue",o("dashboard.overdue"),t,o(t===0?"dashboard.onTrack":"dashboard.needsAttention"))}
      </div>
      <article class="card">
        <h3>${n(o("dashboard.sync"))}</h3>
        <p data-testid="syncStatus">${n(a)}</p>
      </article>
      <h3>${n(o("dashboard.recent"))}</h3>
      <div class="card list">
        ${e.catalog.length===0?`<p>${n(o("board.empty"))}</p>`:e.catalog.slice(0,5).map(s=>U(s,"todayRow_")).join("")}
      </div>
    </section>`}function oe(){const t=ee();return`
    <section class="page board">
      <div class="search-row">
        <label>${n(o("field.search"))}
          <input data-testid="searchField" value="${n(e.search)}" placeholder="${n(o("field.searchHint"))}" />
        </label>
        <button type="button" class="secondary" data-testid="siteButton">${n(o("action.site"))}</button>
      </div>
      <div class="lanes">
        <div class="lane">
          <h3>${n(o("board.open"))} <span>${t.length}</span></h3>
          <div class="lane-list" data-testid="laneOpen">
            ${t.length?t.map(a=>U(a)).join(""):`<p>${n(o("board.empty"))}</p>`}
          </div>
        </div>
        <div class="lane done" data-testid="laneDone">
          <h3>${n(o("board.done"))} <span>${e.done.length}</span></h3>
          <div class="lane-list">
            ${e.done.length?e.done.map(a=>U(a)).join(""):`<p>${n(o("board.doneEmpty"))}</p>`}
          </div>
        </div>
      </div>
      <article class="card form">
        <label>${n(o("field.site"))}
          <select data-testid="siteField">${Pt.map(a=>`<option ${a===e.site?"selected":""}>${n(a)}</option>`).join("")}</select>
        </label>
        <label>${n(o("field.note"))}
          <input data-testid="noteField" value="${n(e.note)}" />
        </label>
        <button type="button" data-testid="doneButton" ${e.done.length===0?"disabled":""}>${n(o("action.markDone"))}</button>
        ${e.doneLine?`<p class="done-line" data-testid="doneLabel">${n(e.doneLine)}</p>`:`<p data-testid="nothingDone">${n(o("board.nothingDone"))}</p>`}
      </article>
    </section>`}function se(){const t=new Date,a=Array.from({length:8},(s,i)=>{const l=new Date(t);l.setDate(t.getDate()+i);const c=At(l);return`<button type="button" class="day" data-testid="day_${i}" data-iso="${c}">
      <span>${l.toLocaleDateString(e.locale,{weekday:"short"})}</span>
      <span class="mono">${c}</span>
    </button>`}).join("");return`
    <section class="page">
      <h2>${n(o("schedule.days"))}</h2>
      <div class="day-strip" data-testid="dayStrip">${a}</div>
      ${e.bookedVisit?`<p class="card" data-testid="visitLabel">${n(e.bookedVisit)}</p>`:`<p class="hint">${n(o("schedule.none"))}</p>`}
      <article class="card form">
        <h3>${n(o("schedule.title"))}</h3>
        <label>${n(o("field.visitDate"))}
          <input data-testid="visitDateField" value="${n(e.visitDate)}" placeholder="YYYY-MM-DD" />
        </label>
        <label>${n(o("field.slot"))}
          <select data-testid="visitSlotField">${Mt.map(s=>`<option ${s===e.visitSlot?"selected":""}>${n(s)}</option>`).join("")}</select>
        </label>
        <label>${n(o("field.reference"))}
          <input data-testid="visitRefField" value="${n(e.visitRef)}" placeholder="FD-0000" />
        </label>
        <button type="button" data-testid="bookVisitButton">${n(o("action.bookVisit"))}</button>
      </article>
    </section>`}function ie(){return`
    <section class="page">
      <div class="page-head">
        <h2>${n(o("inbox.title"))} <span data-testid="inboxCount">${e.inbox.length}</span></h2>
        <button type="button" class="secondary" data-testid="archiveAllButton" ${e.inbox.length?"":"disabled"}>${n(o("action.archiveAll"))}</button>
      </div>
      ${e.inbox.length===0?`<div data-testid="inboxEmpty"><h3>${n(o("inbox.empty"))}</h3><p>${n(o("inbox.emptyHint"))}</p></div>`:`<div class="card list">${e.inbox.map(t=>`<div class="inbox-row" data-testid="inboxRow_${t.id}" aria-label="inboxMessage">
                  <div>
                    <strong>${n(t.title)}</strong>
                    <p>${n(t.body)}</p>
                  </div>
                  <button type="button" data-testid="archiveRow_${t.id}" aria-label="archiveMessage">${n(o("action.archive"))}</button>
                </div>`).join("")}</div>`}
    </section>`}function re(){return`
    <section class="page">
      <h3>${n(o("settings.language"))}</h3>
      <div class="card row">
        <button type="button" data-testid="localeEnglish" class="${e.locale==="en"?"":"secondary"}">English</button>
        <button type="button" data-testid="localeSpanish" class="${e.locale==="es"?"":"secondary"}">Español</button>
      </div>
      <h3>${n(o("settings.appearance"))}</h3>
      <div class="card">
        <label class="switch">
          <span>${n(o("settings.darkMode"))}</span>
          <input data-testid="darkModeSwitch" type="checkbox" ${e.darkMode?"checked":""} />
        </label>
        <div class="row">
          <span>${n(o("settings.pace"))}</span>
          <button type="button" data-testid="paceFollow" class="${e.pace==="follow"?"":"secondary"}">Follow</button>
          <button type="button" data-testid="paceFast" class="${e.pace==="fast"?"":"secondary"}">Fast</button>
        </div>
      </div>
      <h3>${n(o("settings.lab"))}</h3>
      <p class="hint">${n(o("settings.labIntro"))}</p>
      <div class="card">
        ${D("brokenLayoutSwitch",o("settings.brokenLayout"),o("settings.brokenLayoutHint"),e.labBrokenLayout)}
        ${D("flakySyncSwitch",o("settings.flakySync"),o("settings.flakySyncHint"),e.labFlakySync)}
        ${D("offlineSwitch",o("settings.offline"),o("settings.offlineHint"),e.labOffline)}
        ${D("hostCatalogSwitch",o("settings.hostCatalog"),o("settings.hostCatalogHint"),e.labHostCatalog)}
      </div>
      <p class="hint">${n(o("settings.labHint"))}</p>
      ${e.labBrokenLayout?`<div class="broken-row" data-testid="brokenRow">${[1,2,3,4,5].map(t=>`<div class="broken-card">Overflowing card ${t}</div>`).join("")}</div>`:""}
      <button type="button" class="secondary" data-testid="signOutButton">${n(o("action.signOut"))}</button>
    </section>`}function D(t,a,s,i){return`<label class="switch">
    <span><strong>${n(a)}</strong><small>${n(s)}</small></span>
    <input data-testid="${t}" type="checkbox" ${i?"checked":""} />
  </label>`}function wt(){const t=[ne,oe,se,ie,re],a=window.innerWidth>=900,s=Bt.map(i=>`<button type="button" class="nav-btn ${e.tab===i.tab?"active":""}" data-testid="${i.key}">
      ${n(o(i.label))}${i.key==="navInbox"&&e.inbox.length?`<span class="badge">${e.inbox.length}</span>`:""}
    </button>`).join("");return`
    <div class="shell">
      <header class="appbar">
        <div class="brand"><span class="mark">Fd</span><strong>${n(o("app.title"))}</strong>${a?`<span class="sub">${n(o("app.subtitle"))}</span>`:""}</div>
        <div class="appbar-actions">
          ${W()?`<button type="button" class="secondary" data-testid="breakTheAppButton">${n(o(a?"action.breakApp":"action.breakAppShort"))}</button>
                 <button type="button" class="ghost" data-testid="flowsButton">${n(o(a?"action.runAutomations":"action.runAutomationsShort"))}</button>`:""}
        </div>
      </header>
      <div class="shell-body ${a?"wide":""}">
        ${a?`<nav class="rail">${s}<p class="signed">${n(o("common.signedInAs"))} ${Lt}</p></nav>`:""}
        <main class="shell-main">${t[e.tab]()}</main>
      </div>
      ${a?"":`<nav class="bottom">${s}</nav>`}
    </div>`}function le(t){const a=f,s=e.starred.has(t.id);let i="";if(!a||a.loading)i=`<p data-testid="jobLoader">${n(o("job.loading"))}</p>`;else if(a.error)i=`<div class="card">
      <h3>${n(o("job.offline"))}</h3>
      <p data-testid="jobError">${n(a.error)}</p>
      <button type="button" data-testid="retryButton">${n(o("action.retry"))}</button>
    </div>`;else{const l=a.checked.size===a.checklist.length,c=`
      <article class="card">
        <div class="row"><span data-testid="checklistProgress">${a.checked.size} / ${a.checklist.length}</span></div>
        ${a.checklist.map((m,y)=>`<p data-testid="checkItem_${y}" class="${a.checked.has(y)?"checked":""}">${n(m)}</p>`).join("")}
        <div class="row">
          <button type="button" class="secondary" data-testid="nextStepButton" ${l?"disabled":""}>Check next step</button>
          <button type="button" data-testid="completeButton" ${l&&!a.completed?"":"disabled"}>${n(o("action.complete"))}</button>
        </div>
        ${a.completed?`<p data-testid="jobStatus">${n(o("job.completed"))}</p>`:""}
      </article>`,u=`<article class="card">${a.parts.map(m=>`<div class="part-row"><span>${n(m)}</span><button type="button" class="ghost" data-order="${n(m)}">Order</button></div>`).join("")}${a.ordered?`<p data-testid="orderStatus">Ordered: ${n(a.ordered)}</p>`:""}</article>`,h=`<article class="card">${a.history.map(m=>`<p>${n(m)}</p>`).join("")}</article>`;i=`
      <article class="card"><p data-testid="jobSummary">${n(a.summary)}</p></article>
      <div class="row">
        <button type="button" data-testid="tabOverview" class="${a.tab===0?"":"secondary"}">${n(o("job.overview"))}</button>
        <button type="button" data-testid="tabParts" class="${a.tab===1?"":"secondary"}">${n(o("job.parts"))}</button>
        <button type="button" data-testid="tabHistory" class="${a.tab===2?"":"secondary"}">${n(o("job.history"))}</button>
      </div>
      ${a.tab===1?u:a.tab===2?h:c}
      <h3>${n(o("job.photos"))}</h3>
      <div class="photos" data-testid="photoStrip">${Gt.map((m,y)=>`<div class="photo"><strong>${n(m)}</strong><span>Step ${y+1}</span></div>`).join("")}</div>`}return`
    <div class="shell">
      <header class="appbar">
        <button type="button" class="ghost" data-back>←</button>
        <strong data-testid="jobTitle">${n(t.title)}</strong>
        <button type="button" class="icon" data-testid="starButton" data-icon="${s?"starFilled":"star"}" aria-label="${n(o("action.star"))}">${s?"★":"☆"}</button>
      </header>
      <main class="shell-main">${i}</main>
    </div>`}function de(){return`
    <div class="shell">
      <header class="appbar">
        <button type="button" class="ghost" data-back>←</button>
        <strong data-testid="siteTitle">${n(o("site.title"))}</strong>
      </header>
      <main class="shell-main">
        <article class="card form">
          <label>${n(o("field.contactName"))}
            <input data-testid="contactNameField" />
          </label>
          <button type="button" data-testid="addContactButton">${n(o("action.addContact"))}</button>
        </article>
        <div class="card list">
          ${e.contacts.length===0?`<p>${n(o("site.noContacts"))}</p>`:e.contacts.map(t=>{const a=t.name.toLowerCase().replace(/\s+/g,"_");return`<div class="contact" data-testid="contactRow_${a}">
                      <span data-testid="contactName_${a}">${n(t.name)}</span>
                      ${t.isLead?`<span data-testid="leadBadge_${a}">${n(o("site.lead"))}</span>`:""}
                    </div>`}).join("")}
        </div>
      </main>
    </div>`}function ce(){return e.breakOpen?`<div class="sheet-backdrop">
    <div class="sheet" data-testid="breakTheAppSheet" role="dialog">
      <h2>${n(o("break.title"))}</h2>
      <p>${n(o("break.subtitle"))}</p>
      <button type="button" data-testid="breakFaultBrokenLayout">${n(o("break.brokenLayout"))}</button>
      <button type="button" data-testid="breakFaultFlakySync">${n(o("break.flakySync"))}</button>
      <button type="button" data-testid="breakFaultOffline">${n(o("break.offline"))}</button>
      <button type="button" class="secondary" data-testid="breakLabReset">${n(o("break.reset"))}</button>
      <button type="button" class="ghost" data-close-break>Close</button>
    </div>
  </div>`:""}let H="";function St(){if(!b)return;It(),e.signedIn||(R=!1);const t=e.route;let a="";if(!e.signedIn||t.name==="login")a=ae();else if(t.name==="job"){const s=[...e.catalog,...e.done].find(i=>i.id===t.jobId)??ue(t.jobId);a=s?le(s):wt()}else t.name==="site"?a=de():a=wt();b.innerHTML=a+ce()+H,be()}function ue(t){return{id:t,title:t,subtitle:"",dueInDays:0,priority:"normal"}}function be(){var _,v,w,S,J,G,Y,K,X,Q,Z,tt,et,at,nt,ot,st,it,rt,lt,dt,ct,ut,bt,pt,ht,ft,yt;if(!b)return;const t=r=>b.querySelector(`[data-testid="${r}"]`);(_=t("signInButton"))==null||_.addEventListener("click",()=>{pe()}),(v=t("demoStartDismiss"))==null||v.addEventListener("click",()=>{e.demoAvailable=!1,d()}),(w=t("demoStartWatch"))==null||w.addEventListener("click",()=>{e.demoAvailable=!1,d(),C==null||C()}),(S=t("demoStartAllFlows"))==null||S.addEventListener("click",()=>{e.demoAvailable=!1,d(),L==null||L()}),(J=t("demoStartBreak"))==null||J.addEventListener("click",()=>{e.demoAvailable=!1,e.breakOpen=!0,d()}),(G=t("breakTheAppButton"))==null||G.addEventListener("click",()=>{e.breakOpen=!0,d()}),(Y=t("flowsButton"))==null||Y.addEventListener("click",()=>L==null?void 0:L()),(K=b.querySelector("[data-close-break]"))==null||K.addEventListener("click",()=>{e.breakOpen=!1,d()}),(X=t("breakLabReset"))==null||X.addEventListener("click",()=>{e.labBrokenLayout=!1,e.labFlakySync=!1,e.labOffline=!1,d()});const a=(r,p,g)=>{var $;($=t(r))==null||$.addEventListener("click",()=>{g==="broken"&&(e.labBrokenLayout=!0),g==="flaky"&&(e.labFlakySync=!0),g==="offline"&&(e.labOffline=!0),e.breakOpen=!1,d(),T==null||T(p)})};a("breakFaultBrokenLayout","audit_overflow","broken"),a("breakFaultFlakySync","flaky_sync","flaky"),a("breakFaultOffline","offline_recovery","offline");for(const r of Bt)for(const p of b.querySelectorAll(`[data-testid="${r.key}"]`))p.addEventListener("click",()=>{e.tab=r.tab,d()});const s=t("searchField");s==null||s.addEventListener("input",()=>{e.search=s.value,d()}),(Q=t("siteButton"))==null||Q.addEventListener("click",()=>Zt());const i=t("siteField");i==null||i.addEventListener("change",()=>{e.site=i.value});const l=t("noteField");l==null||l.addEventListener("input",()=>{e.note=l.value}),(Z=t("doneButton"))==null||Z.addEventListener("click",()=>{if(e.done.length===0)return;const p=e.note.trim()||e.done[0].title;H=`<div class="sheet-backdrop"><div class="sheet" role="dialog">
      <h2>${n(o("board.confirmTitle"))}</h2>
      <p>Finish “${n(p)}” at ${n(e.site)} with ${e.done.length} job${e.done.length===1?"":"s"}?</p>
      <button type="button" class="secondary" data-dialog-button="secondary">${n(o("action.cancel"))}</button>
      <button type="button" data-dialog-button="primary">${n(o("action.confirm"))}</button>
    </div></div>`,d(),queueMicrotask(()=>{var g,$;(g=b==null?void 0:b.querySelector('[data-dialog-button="secondary"]'))==null||g.addEventListener("click",()=>{H="",d()}),($=b==null?void 0:b.querySelector('[data-dialog-button="primary"]'))==null||$.addEventListener("click",()=>{e.doneLine=`Done: ${p} · ${e.site}`,H="",d()})})});for(const r of b.querySelectorAll(".job-row"))r.addEventListener("click",()=>{if(N){N=!1;return}const p=[...e.catalog,...e.done].find(g=>g.id===r.dataset.job);p&&Qt(p)}),r.addEventListener("dblclick",()=>{r.dataset.job&&vt(r.dataset.job)}),r.addEventListener("pointerdown",()=>{E=r.dataset.job??null}),r.addEventListener("dragstart",p=>{var g;E=r.dataset.job??null,(g=p.dataTransfer)==null||g.setData("text/plain",E??"")});const c=t("laneDone"),u=r=>{const p=e.catalog.find(g=>g.id===r);p&&(N=!0,Vt(p)),E=null};c==null||c.addEventListener("pointerup",()=>u(E)),c==null||c.addEventListener("dragover",r=>r.preventDefault()),c==null||c.addEventListener("drop",r=>{var p;r.preventDefault(),u(((p=r.dataTransfer)==null?void 0:p.getData("text/plain"))||E)}),(tt=t("refreshButton"))==null||tt.addEventListener("click",()=>{(async()=>{B=!0,P=null,d();try{await Dt(),B=!1,I=new Date}catch(r){B=!1,P=r instanceof Error?r.message:String(r)}d()})()}),(et=t("localeEnglish"))==null||et.addEventListener("click",()=>{e.locale="en",d()}),(at=t("localeSpanish"))==null||at.addEventListener("click",()=>{e.locale="es",d()});const h=t("darkModeSwitch");h==null||h.addEventListener("change",()=>{e.darkMode=h.checked,d()}),(nt=t("paceFollow"))==null||nt.addEventListener("click",()=>{e.pace="follow",d()}),(ot=t("paceFast"))==null||ot.addEventListener("click",()=>{e.pace="fast",d()}),O("brokenLayoutSwitch",r=>{e.labBrokenLayout=r}),O("flakySyncSwitch",r=>{e.labFlakySync=r}),O("offlineSwitch",r=>{e.labOffline=r}),O("hostCatalogSwitch",r=>{e.labHostCatalog=r}),(st=t("signOutButton"))==null||st.addEventListener("click",()=>jt());for(const r of b.querySelectorAll(".day"))r.addEventListener("click",()=>{e.visitDate=r.dataset.iso??"",d()});const m=t("visitDateField");m==null||m.addEventListener("input",()=>{e.visitDate=m.value});const y=t("visitSlotField");y==null||y.addEventListener("change",()=>{e.visitSlot=y.value});const k=t("visitRefField");k==null||k.addEventListener("input",()=>{e.visitRef=k.value}),(it=t("bookVisitButton"))==null||it.addEventListener("click",()=>{e.visitDate.trim()&&(e.bookedVisit=[o("schedule.booked"),e.visitDate.trim(),e.visitSlot,e.visitRef.trim()].filter(Boolean).join(" · "),d())}),(rt=t("archiveAllButton"))==null||rt.addEventListener("click",()=>{e.inbox=[],d()});for(const r of b.querySelectorAll('[aria-label="archiveMessage"]'))r.addEventListener("click",()=>{var g;const p=(g=r.dataset.testid)==null?void 0:g.replace("archiveRow_","");p&&qt(p)});(lt=b.querySelector("[data-back]"))==null||lt.addEventListener("click",()=>history.back()),(dt=t("starButton"))==null||dt.addEventListener("click",()=>{e.route.name==="job"&&vt(e.route.jobId)}),(ct=t("retryButton"))==null||ct.addEventListener("click",()=>{const r=[...e.catalog,...e.done].find(p=>e.route.name==="job"&&p.id===e.route.jobId);r&&Ct(r)}),(ut=t("nextStepButton"))==null||ut.addEventListener("click",()=>{if(f){for(let r=0;r<f.checklist.length;r++)if(!f.checked.has(r)){f.checked.add(r);break}d()}}),(bt=t("completeButton"))==null||bt.addEventListener("click",()=>{f&&(f.completed=!0,d())}),(pt=t("tabOverview"))==null||pt.addEventListener("click",()=>{f&&(f.tab=0,d())}),(ht=t("tabParts"))==null||ht.addEventListener("click",()=>{f&&(f.tab=1,d())}),(ft=t("tabHistory"))==null||ft.addEventListener("click",()=>{f&&(f.tab=2,d())});for(const r of b.querySelectorAll("[data-order]"))r.addEventListener("click",()=>{f&&(f.ordered=r.dataset.order??null,d())});const A=t("contactNameField");(yt=t("addContactButton"))==null||yt.addEventListener("click",()=>{const r=(A==null?void 0:A.value.trim())??"";r&&(e.contacts=[...e.contacts,{name:r,isLead:!1}],d())});for(const r of b.querySelectorAll(".contact")){let p=0;const g=()=>{var mt;const $=(mt=r.dataset.testid)==null?void 0:mt.replace("contactRow_","");e.contacts=e.contacts.map(x=>x.name.toLowerCase().replace(/\s+/g,"_")===$?{...x,isLead:!x.isLead}:x),d()};r.addEventListener("pointerdown",()=>{p=Date.now()}),r.addEventListener("pointerup",()=>{p&&Date.now()-p>=450&&g(),p=0}),r.addEventListener("contextmenu",$=>{$.preventDefault()})}}function O(t,a){const s=b==null?void 0:b.querySelector(`[data-testid="${t}"]`);s==null||s.addEventListener("change",()=>{a(s.checked),d()})}async function pe(){var s,i;const t=(s=b==null?void 0:b.querySelector('[data-testid="emailField"]'))==null?void 0:s.value.trim(),a=(i=b==null?void 0:b.querySelector('[data-testid="passwordField"]'))==null?void 0:i.value;if(!t||!a){j="Enter your email and password.",d();return}if(a!==Et){j="Wrong password.",d();return}j="",R=!0,d(),await new Promise(l=>setTimeout(l,220)),R=!1,e.signedIn=!0,e.route={name:"shell"},e.tab=0,d()}function he(t){b=t,It(),Ft(St),window.addEventListener("popstate",()=>{(e.route.name==="job"||e.route.name==="site")&&te()}),St()}const z=document.getElementById("app");if(!z)throw new Error("Missing #app");he(z);if(Nt()&&(document.title="Fanny Web demo – run UI flows in the browser",!document.querySelector('[data-testid="demo-intro"]'))){const t=document.createElement("section");t.className="demo-intro",t.dataset.testid="demo-intro";const a=document.createElement("h1");a.textContent="Fanny Web demo";const s=document.createElement("p");s.textContent="This page runs Fanny Flow Format sample flows in the browser, with the run HUD turned on.";const i=document.createElement("p");i.textContent="Field desk opens in dark mode and Follow pace. Use Watch Fanny work, or add ?fanny=0 to view the page with Fanny off.",t.append(a,s,i),z.before(t)}W()&&(async()=>{const{runSampleFlows:a,runOneFlow:s,pauseExampleHud:i,setExamplePace:l}=await Rt(async()=>{const{runSampleFlows:u,runOneFlow:h,pauseExampleHud:m,setExamplePace:y}=await import("./run-flows-D_31mdFJ.js");return{runSampleFlows:u,runOneFlow:h,pauseExampleHud:m,setExamplePace:y}},[],import.meta.url);window.fannyExample={runAll:a,runFlow:s,pause:i,setPace:l},Yt(()=>{l("follow"),a()}),Kt(()=>{a()}),Xt(u=>{l("follow"),s(u)});let c=e.pace;Ft(()=>{e.pace!==c&&(c=e.pace,l(e.pace))})})();export{ye as H,me as a,ve as b,Nt as i,ge as r,e as s};
