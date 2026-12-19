
const STORE='myTraining_v1';
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const fresh=()=>({workouts:{A:[],B:[],C:[]},sessions:[],settings:{supabaseUrl:'',supabaseKey:''}});
let db=load(), current=null, startedAt=null, elapsedTimer=null, elapsedSec=0, restTimer=null, restRemaining=90, toastTimer=null;

function load(){try{return {...fresh(),...JSON.parse(localStorage.getItem(STORE)||'{}')}}catch{return fresh()}}
function save(){localStorage.setItem(STORE,JSON.stringify(db));}
function uid(){return crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random()}
function fmtDate(v){return new Date(v).toLocaleDateString('pt-BR',{day:'2-digit',month:'short'})}
function fmtDuration(s){return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`}
function toast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2200)}

function showView(id){
 $$('.view').forEach(v=>v.classList.toggle('active',v.id===id));
 $$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===id));
 window.scrollTo(0,0);
 if(id==='homeView')renderHome();
 if(id==='historyView')renderHistory();
 if(id==='reportsView')renderReports();
}

function lastSession(letter){return db.sessions.filter(s=>s.letter===letter).sort((a,b)=>new Date(b.date)-new Date(a.date))[0]}

function renderHome(){
 const now=new Date(), start=new Date(now);
 start.setDate(now.getDate()-((now.getDay()+6)%7));
 start.setHours(0,0,0,0);
 const week=db.sessions.filter(s=>new Date(s.date)>=start);
 $('#weekCount').textContent=week.length;
 $('#totalCount').textContent=db.sessions.length;
 const vol=week.reduce((sum,s)=>sum+s.exercises.reduce((a,e)=>a+e.sets.reduce((b,x)=>b+(Number(x.reps)||0)*(Number(x.weight)||0),0),0),0);
 $('#weekVolume').textContent=Math.round(vol).toLocaleString('pt-BR');
 const last=[...db.sessions].sort((a,b)=>new Date(b.date)-new Date(a.date))[0];
 $('#lastDate').textContent=last?fmtDate(last.date):'—';
 $('#lastWorkout').textContent=last?`Treino ${last.letter}`:'Nenhum treino ainda';
 $('#workoutCards').innerHTML=['A','B','C'].map(letter=>{
  const count=db.workouts[letter].length,prev=lastSession(letter);
  return `<button class="workout-card" data-start="${letter}"><span class="arrow">↗</span><div class="workout-letter">${letter}</div><strong>Treino ${letter}</strong><small>${count} exercício(s) · ${prev?'Último: '+fmtDate(prev.date):'Ainda não iniciado'}</small></button>`
 }).join('');
 $('#weeklySummary').innerHTML=week.length
 ?`<p><strong>${week.length} sessão(ões)</strong> concluída(s) nesta semana. ${week.length>=3?'Boa consistência. Continue respeitando sua recuperação.':'Registre as próximas sessões para formar um panorama mais completo.'}</p>`
 :'<p class="muted">Finalize seus primeiros treinos para começar a visualizar sua evolução. Seus dados serão comparados com as semanas anteriores.</p>';
}

function startWorkout(letter){
 current={
  id:uid(),letter,date:new Date().toISOString(),
  exercises:db.workouts[letter].map(e=>{
   const prev=lastSession(letter)?.exercises.find(x=>x.exerciseId===e.id);
   return {
    exerciseId:e.id,name:e.name,unit:e.unit,rest:e.rest,
    targetSets:e.sets,targetReps:e.reps,
    sets:Array.from({length:e.sets},(_,i)=>({
     reps:'',weight:e.unit==='bodyweight'?'0':'',
     rest:e.rest,previous:prev?.sets?.[i]||null
    }))
   }
  }),
  notes:''
 };
 startedAt=Date.now();
 elapsedSec=0;
 clearInterval(elapsedTimer);
 elapsedTimer=setInterval(()=>{
  $('#elapsed').textContent=fmtDuration(Math.floor((Date.now()-startedAt)/1000))
 },1000);
 $('#workoutTitle').textContent='Treino '+letter;
 $('#workoutEyebrow').textContent='SESSÃO '+letter;
 $('#sessionDate').textContent=new Date().toLocaleString('pt-BR',{weekday:'short',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
 $('#elapsed').textContent='00:00';
 $('#sessionNotes').value='';
 const prev=lastSession(letter);
 $('#previousSession').textContent=prev?`Último treino: ${fmtDate(prev.date)} · ${prev.exercises.length} exercício(s)`:'Primeira sessão deste treino';
 renderExercises();
 showView('workoutView');
}

function renderExercises(){
 const list=$('#exerciseList');
 if(!current.exercises.length){
  list.innerHTML='<div class="no-exercises">Nenhum exercício cadastrado neste treino.<br>Toque em <b>＋ Exercício</b> para montar seu Treino '+current.letter+'.</div>';
  return;
 }
 list.innerHTML=current.exercises.map((e,idx)=>`
  <article class="exercise-card" data-ex="${idx}">
   <div class="exercise-title-row">
    <div>
     <div class="exercise-title">${esc(e.name)}</div>
     <div class="exercise-meta">${e.targetSets} séries planejadas · alvo ${esc(e.targetReps||'livre')} · descanso ${e.rest}s</div>
    </div>
    <div class="exercise-actions">
     <button class="tiny-btn" data-edit="${idx}" title="Editar">✎</button>
     <button class="tiny-btn" data-remove="${idx}" title="Remover">×</button>
    </div>
   </div>
   ${e.sets.map((s,i)=>`<div class="history-chip">Série ${i+1} · anterior: ${s.previous?`${s.previous.reps||'—'} reps / ${s.previous.weight||0} kg`:'sem registro anterior'}</div>`).join('').replaceAll('class="history-chip"','class="history-chip" style="margin-right:4px"')}
   <div class="set-head"><span>#</span><span>REPS</span><span>${e.unit==='kg'?'CARGA KG':'CARGA KG'}</span><span>DESC. SEG.</span></div>
   ${e.sets.map((s,i)=>`
    <div class="set-row">
     <span class="set-num">${i+1}</span>
     <input type="number" min="0" inputmode="decimal" placeholder="${s.previous?.reps??'reps'}" value="${esc(s.reps)}" data-field="reps" data-i="${i}" aria-label="Repetições série ${i+1}">
     <input type="number" min="0" step=".25" inputmode="decimal" placeholder="${s.previous?.weight??'kg'}" value="${esc(s.weight)}" data-field="weight" data-i="${i}" aria-label="Carga série ${i+1}">
     <input type="number" min="0" inputmode="numeric" value="${esc(s.rest)}" data-field="rest" data-i="${i}" aria-label="Descanso série ${i+1}">
    </div>
   `).join('')}
   <button class="add-set" data-addset="${idx}">＋ Adicionar série</button>
  </article>
 `).join('');
}

function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}

function openExercise(ex=null){
 $('#exerciseForm').reset();
 $('#exerciseId').value=ex?.id||'';
 $('#exerciseName').value=ex?.name||'';
 $('#targetSets').value=ex?.sets||3;
 $('#targetReps').value=ex?.reps||'8–12';
 $('#targetRest').value=ex?.rest??90;
 $('#exerciseUnit').value=ex?.unit||'kg';
 $('#exerciseDialogTitle').textContent=ex?'Editar exercício':'Adicionar exercício';
 $('#exerciseDialog').showModal();
}

function addOrUpdateExercise(ev){
 ev.preventDefault();
 const id=$('#exerciseId').value;
 const ex={
  id:id||uid(),
  name:$('#exerciseName').value.trim(),
  sets:Math.max(1,Number($('#targetSets').value)||3),
  reps:$('#targetReps').value.trim(),
  rest:Math.max(0,Number($('#targetRest').value)||0),
  unit:$('#exerciseUnit').value
 };
 if(!ex.name)return;
 const arr=db.workouts[current.letter],found=arr.findIndex(x=>x.id===id);
 if(found>=0)arr[found]=ex;
 else arr.push(ex);
 save();
 const active=current.exercises.findIndex(x=>x.exerciseId===id);
 if(active>=0){
  current.exercises[active]={...current.exercises[active],name:ex.name,unit:ex.unit,rest:ex.rest,targetSets:ex.sets,targetReps:ex.reps};
 }else{
  current.exercises.push({
   exerciseId:ex.id,name:ex.name,unit:ex.unit,rest:ex.rest,
   targetSets:ex.sets,targetReps:ex.reps,
   sets:Array.from({length:ex.sets},()=>({reps:'',weight:ex.unit==='bodyweight'?'0':'',rest:ex.rest,previous:null}))
  });
 }
 $('#exerciseDialog').close();
 renderExercises();
 toast('Exercício salvo');
}

function finishWorkout(){
 if(!current)return;
 current.notes=$('#sessionNotes').value.trim();
 current.duration=Math.floor((Date.now()-startedAt)/1000);
 current.exercises=current.exercises.map(e=>({
  ...e,
  sets:e.sets.map(s=>({reps:s.reps,weight:s.weight,rest:s.rest})).filter(s=>s.reps!==''||s.weight!=='')
 })).filter(e=>e.sets.length);
 if(!current.exercises.length){
  if(!confirm('Nenhuma série foi registrada. Salvar esta sessão mesmo assim?'))return;
 }
 db.sessions.push(current);
 save();
 clearInterval(elapsedTimer);
 clearInterval(restTimer);
 const letter=current.letter;
 current=null;
 showView('homeView');
 toast('Treino '+letter+' salvo com sucesso!');
}

/* HISTÓRICO: EXIBE A LIXEIRA EM CADA SESSÃO */
function renderHistory(){
 const list=[...db.sessions].sort((a,b)=>new Date(b.date)-new Date(a.date));
 $('#historyList').innerHTML=list.length
 ?list.map(s=>`
  <article class="history-card">
   <div>
    <strong>Treino ${s.letter}</strong>
    <small>${new Date(s.date).toLocaleString('pt-BR')} · ${s.exercises.length} exercício(s) · ${fmtDuration(s.duration||0)}</small>
   </div>
   <div class="history-actions">
    <b>${s.exercises.reduce((n,e)=>n+e.sets.length,0)} séries</b>
    <button class="tiny-btn danger-outline"
     data-delete-session="${esc(s.id)}"
     aria-label="Excluir sessão"
     title="Excluir sessão">🗑</button>
   </div>
  </article>
 `).join('')
 :'<div class="empty">Ainda não há sessões salvas.<br>Seu histórico aparecerá aqui depois do primeiro treino.</div>';
}

function renderReports(){
 const sessions=[...db.sessions].sort((a,b)=>new Date(a.date)-new Date(b.date));
 if(!sessions.length){
  $('#reportContent').innerHTML='<div class="empty">Seus relatórios serão montados conforme você registrar os treinos.<br>Compare repetições, cargas e volume ao longo das semanas.</div>';
  return;
 }
 const totals={};
 sessions.forEach(s=>s.exercises.forEach(e=>{
  const x=totals[e.name]||(totals[e.name]={sessions:[],bestReps:0,bestWeight:0,totalSets:0});
  const reps=e.sets.reduce((a,z)=>a+(Number(z.reps)||0),0);
  const weight=Math.max(0,...e.sets.map(z=>Number(z.weight)||0));
  x.sessions.push({date:s.date,reps,weight});
  x.bestReps=Math.max(x.bestReps,reps);
  x.bestWeight=Math.max(x.bestWeight,weight);
  x.totalSets+=e.sets.length;
 }));
 const rows=Object.entries(totals).map(([name,x])=>{
  const a=x.sessions[0],b=x.sessions.at(-1);
  const diff=a.reps?Math.round((b.reps-a.reps)/a.reps*100):null;
  return `<div class="progress-row">
   <div class="progress-top"><strong>${esc(name)}</strong><span>${diff===null?'Dados em formação':(diff>0?'+':'')+diff+'% reps'}</span></div>
   <div class="bar"><i style="width:${Math.min(100,Math.max(4,x.bestReps/Math.max(1,x.bestReps)*100))}%"></i></div>
   <div class="exercise-meta">${x.totalSets} séries registradas · recorde ${x.bestReps} reps totais por sessão · maior carga ${x.bestWeight} kg</div>
  </div>`;
 }).join('');
 $('#reportContent').innerHTML=`<article class="report-card"><h3>Exercícios acompanhados</h3>${rows}</article><article class="report-card"><h3>Leitura dos dados</h3><p class="muted">A comparação usa a primeira e a última sessão registrada de cada exercício. Para conclusões semanais mais confiáveis, registre todas as séries, cargas e repetições. Em exercícios com peso corporal, a carga adicional pode permanecer em zero.</p></article>`;
}

/* EVENTO DA LIXEIRA: EXCLUI SOMENTE A SESSÃO ESCOLHIDA */
$('#historyList').addEventListener('click',e=>{
 const b=e.target.closest('[data-delete-session]');
 if(!b)return;

 const id=b.dataset.deleteSession;
 const session=db.sessions.find(x=>String(x.id)===String(id));
 if(!session)return;

 const label=`Treino ${session.letter} de ${new Date(session.date).toLocaleString('pt-BR')}`;

 if(!confirm(`Excluir ${label}? Esta ação não pode ser desfeita. Os exercícios cadastrados no plano serão mantidos.`))return;

 db.sessions=db.sessions.filter(x=>String(x.id)!==String(id));
 save();

 renderHistory();
 renderHome();
 renderReports();

 toast('Sessão excluída do histórico');
});

function startRest(){
 clearInterval(restTimer);
 restRemaining=Math.max(0,restRemaining);
 $('#timerHint').textContent='Descanso em andamento';
 $('#timerStart').textContent='Pausar';
 let running=true;
 restTimer=setInterval(()=>{
  if(!running)return;
  restRemaining--;
  $('#timerDisplay').textContent=fmtDuration(restRemaining);
  if(restRemaining<=0){
   clearInterval(restTimer);
   $('#timerHint').textContent='Descanso concluído';
   $('#timerStart').textContent='Iniciar';
   if(navigator.vibrate)navigator.vibrate([150,80,150]);
  }
 },1000);
 $('#timerStart').onclick=()=>{
  running=!running;
  $('#timerStart').textContent=running?'Pausar':'Continuar';
  $('#timerHint').textContent=running?'Descanso em andamento':'Cronômetro pausado';
 };
}

function resetRest(){
 clearInterval(restTimer);
 restRemaining=90;
 $('#timerDisplay').textContent='01:30';
 $('#timerHint').textContent='Pronto quando você estiver.';
 $('#timerStart').textContent='Iniciar';
 $('#timerStart').onclick=startRest;
}

function exportData(){
 const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob);
 const a=document.createElement('a');
 a.href=url;
 a.download='my-training-backup-'+new Date().toISOString().slice(0,10)+'.json';
 a.click();
 URL.revokeObjectURL(url);
 toast('Backup exportado');
}

async function cloudSync(){
 const {supabaseUrl,url,supabaseKey}= {...db.settings};
 const key=supabaseKey;
 if(!supabaseUrl||!key){
  $('#syncStatus').textContent='Preencha a URL e a chave anon para ativar a nuvem.';
  return;
 }
 const endpoint=supabaseUrl.replace(/\/$/,'')+'/rest/v1/training_backups?id=eq.main';
 const headers={
  'apikey':key,
  'Authorization':'Bearer '+key,
  'Content-Type':'application/json',
  'Prefer':'resolution=merge-duplicates,return=minimal'
 };
 try{
  const get=await fetch(endpoint,{headers:{apikey:key,Authorization:'Bearer '+key}});
  if(!get.ok)throw new Error('Falha ao consultar a nuvem ('+get.status+').');
  const remote=await get.json();
  if(remote.length&&remote[0].data){
   const remoteDb=remote[0].data;
   const localTime=Math.max(0,...db.sessions.map(s=>new Date(s.date).getTime()));
   const remoteTime=Math.max(0,...(remoteDb.sessions||[]).map(s=>new Date(s.date).getTime()));
   if(remoteTime>localTime){
    db=remoteDb;
    save();
    renderHome();
   }
  }
  const put=await fetch(supabaseUrl.replace(/\/$/,'')+'/rest/v1/training_backups',{
   method:'POST',
   headers,
   body:JSON.stringify({id:'main',data:db,updated_at:new Date().toISOString()})
  });
  if(!put.ok)throw new Error('Falha ao gravar na nuvem ('+put.status+').');
  $('#syncStatus').textContent='Sincronização concluída. Este aparelho está conectado.';
  toast('Dados sincronizados');
 }catch(e){
  $('#syncStatus').textContent=e.message+' Confira a tabela e as políticas no guia.';
 }
}

$('#workoutCards').addEventListener('click',e=>{
 const b=e.target.closest('[data-start]');
 if(b)startWorkout(b.dataset.start);
});

$$('.nav-item').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));

$('#backHome').onclick=()=>{
 clearInterval(elapsedTimer);
 showView('homeView');
};

$('#addExerciseBtn').onclick=()=>openExercise();
$('#exerciseForm').addEventListener('submit',addOrUpdateExercise);

$('#exerciseList').addEventListener('click',e=>{
 const edit=e.target.closest('[data-edit]');
 if(edit){
  const idx=Number(edit.dataset.edit),x=current.exercises[idx],def=db.workouts[current.letter].find(z=>z.id===x.exerciseId);
  openExercise(def);
  return;
 }
 const rem=e.target.closest('[data-remove]');
 if(rem){
  const idx=Number(rem.dataset.remove),x=current.exercises[idx];
  if(confirm('Remover '+x.name+' deste treino e do plano?')){
   db.workouts[current.letter]=db.workouts[current.letter].filter(z=>z.id!==x.exerciseId);
   current.exercises.splice(idx,1);
   save();
   renderExercises();
  }
  return;
 }
 const add=e.target.closest('[data-addset]');
 if(add){
  const ex=current.exercises[Number(add.dataset.addset)];
  ex.sets.push({reps:'',weight:ex.unit==='bodyweight'?'0':'',rest:ex.rest,previous:null});
  renderExercises();
 }
});

$('#exerciseList').addEventListener('input',e=>{
 const row=e.target.closest('.exercise-card');
 if(!row||!e.target.dataset.field)return;
 const ex=current.exercises[Number(row.dataset.ex)],set=ex.sets[Number(e.target.dataset.i)];
 set[e.target.dataset.field]=e.target.value;
});

$('#finishWorkout').onclick=finishWorkout;
$('#timerStart').onclick=startRest;
$('#timerReset').onclick=resetRest;

$('#settingsBtn').onclick=()=>{
 $('#supabaseUrl').value=db.settings.supabaseUrl||'';
 $('#supabaseKey').value=db.settings.supabaseKey||'';
 $('#settingsDialog').showModal();
};

$$('.close-dialog').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));

$('#exportBtn').onclick=exportData;

$('#importFile').onchange=async e=>{
 const f=e.target.files[0];
 if(!f)return;
 try{
  const obj=JSON.parse(await f.text());
  if(!obj.workouts||!obj.sessions)throw Error();
  db=obj;
  save();
  renderHome();
  toast('Backup restaurado');
 }catch{
  toast('Arquivo de backup inválido');
 }
 e.target.value='';
};

$('#saveCloud').onclick=()=>{
 db.settings.supabaseUrl=$('#supabaseUrl').value.trim();
 db.settings.supabaseKey=$('#supabaseKey').value.trim();
 save();
 cloudSync();
};

$('#clearData').onclick=()=>{
 if(confirm('Tem certeza? Isso apagará os treinos e históricos salvos neste aparelho. Exporte um backup antes, se desejar.')){
  db=fresh();
  save();
  renderHome();
  $('#settingsDialog').close();
  toast('Dados locais apagados');
 }
};

renderHome();
resetRest();

if('serviceWorker' in navigator){
 window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
}
