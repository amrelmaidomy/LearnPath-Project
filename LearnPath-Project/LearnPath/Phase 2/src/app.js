/* LearnPath offline app. The learner episode, evaluation experiments and
 * exploration of a past decision all read the same trained Q-tables. */
(() => {
  'use strict';
  const app = document.getElementById('app');
  const modal = document.getElementById('modal');
  const defaults = {...CONFIG, runs: CONFIG.episodes===5000 ? 1 : 5};
  const keys = ['q','sarsa','random'];
  let config = {...defaults}, models, benchmark, evalProfile = 'all';
  let lang = document.documentElement.lang, screen = 'simulation', algorithm = 'q', metric='reward';
  let start = RL.PRESETS[1], sessionSeed = CONFIG.sessionSeed;
  let state, random, log, timer = null, inspect = 0, focusAgent='topic';
  let statusTimer, observer, lesson, busy = false;
  const asset = name => window.ARTWORK?.[name] || 'assets/'+name+'.svg';
  const t = (en, ar) => lang==='ar' ? ar : en;
  const number = n => n.toLocaleString('en-US');
  const fixed = n => n.toFixed(2);
  const sign = n => (n>0?'+':'')+n.toFixed(1);
  const pct = p => (100*p).toFixed(2)+'%';
  const bdi = val => `<bdi dir="ltr">${val}</bdi>`;
  const algo = name => ({q:'Q-learning',sarsa:'SARSA',random:t('Random','عشوائي')})[name];
  const topic = i => t([...RL.TOPICS,'Fatigue'],['الحساب','الكسور','المعادلات','الإرهاق'])[i];
  const format = i => t(RL.FORMATS,['مثال محلول','تدريب موجّه','تحدٍّ'])[i];
  const profile = name => t(name, {Starter:'مبتدئ',Builder:'متوسط',Finisher:'متقدّم',Custom:'مخصّص'}[name]);
  const energy = tired => tired?t('Tired','مرهق'):t('Rested','مرتاح');
  const labelAgent = a => a==='topic'? t('Topic agent','وكيل الموضوع'):t('Format agent','وكيل التمرين');
  const metricName = key => ({
    reward:t('Average reward','متوسط المكافأة'),success:t('Success rate','نسبة النجاح'),
    length:t('Average steps','متوسط الخطوات'),accuracy:t('Accuracy','دقة الإجابات')
  })[key];
  const btn = (action, content, cls='btn', attrs='') => `<button type="button" class="${cls}" data-action="${action}" ${attrs}>${content}</button>`;
  const title = (name,text) => `<h2>${icon(name,21)}${text}</h2>`;
  const opt = (value,text,current) => `<option value="${value}" ${value==current?'selected':''}>${text}</option>`;
  const metrics = ['reward','success','length','accuracy'];
  const sum = list => list.reduce((s,n)=>s+n,0);
  const mean = list => sum(list)/list.length;
  const isOver = () => !!log.at(-1)?.result.done || log.length>=RL.LIMIT;
  const lastIndex = () => log.length-Number(isOver());
  const current = () => models[algorithm];
  const decision = () => RL.decide(current(),state);
  const nextLesson = d => Lessons.build(d.topic,d.format,state.levels[d.topic],sessionSeed+log.length,lang);
  const record = index => log[index]||{state,decision:decision(),explanation:RL.explain(current(),state)};

  function trainPair(seed) {
    const opts={episodes:config.episodes,seed};
    return {q:RL.train('q',opts), sarsa:RL.train('sarsa',opts), random:null};
  }
  function stop(){ clearInterval(timer); timer=null; }
  function reset(){
    stop();
    state={levels:start.levels.slice(),tired:start.tired};
    random=RL.rng(sessionSeed);
    log=[]; inspect=0; focusAgent='topic';
  }
  function advance(manual=null){
    if (isOver()) return stop();
    const d=decision(), result=RL.step(state,d,random,manual);
    log.push({step:log.length+1,state,decision:d,explanation:RL.explain(current(),state),
      result,source:manual===null?'simulation':'practice',totalReward:(log.at(-1)?.totalReward||0)+result.reward});
    state=result.next;
    if(isOver()) stop();
    inspect=lastIndex();
    render();
  }
  function run(){
    if(timer){stop(); render(); return;}
    if(isOver()) reset();
    timer=setInterval(()=>advance(),1450);
    advance();
  }
  function go(tab, index=lastIndex(), agent='topic'){
    stop();
    document.getElementById('status').textContent='';
    inspect=index; focusAgent=agent;
    screen=tab;
    render();
    window.scrollTo(0,0);
    if (tab==='experiments' && !benchmark) runBenchmark();
  }
  function notify(message){
    const status=document.getElementById('status');
    status.innerHTML=message;
    clearTimeout(statusTimer);
    statusTimer=setTimeout(()=>status.textContent='',2800);
  }
  function header(){
    const tabs={simulation:t('Simulation','المحاكاة'),experiments:t('Experiments','التجارب'),explain:t('Explainability','تفسير القرارات')};
    return `<header><div class="wrap top">
      <div class="brand" dir="ltr"><img src="${asset('mark')}" alt="" width="37" height="37">LearnPath</div>
      <nav aria-label="${t('Main','التنقل الرئيسي')}">${Object.keys(tabs).map(k=>btn('nav:'+k,icon(k,18)+tabs[k],screen===k?'selected':'',screen===k?'aria-current="page"':'')).join('')}</nav>
      <div class="tools">${btn('guide',icon('guide',18)+t('Guide','الدليل'),'bare')}
        ${btn('lang',icon('lang',17)+t('العربية','English'),'bare lang')}</div>
    </div></header>`;
  }
  function heading(name,subtitle,controls){
    return `<div class="heading"><div><h1>${name}</h1><p>${subtitle}</p></div>
    <div class="controls">${controls}</div></div>`;
  }
  function learner(){
    const colors=['blue','orange','purple'];
    return `<section class="card learner">
      <div class="row">${title('user',t('Learner profile','ملف المتعلّم'))}
      ${btn('custom',icon('sliders',17)+t('Edit','تعديل'),'bare edit')}</div>
      <div class="profile"><img src="${asset('learner')}" width="48" height="48" alt="">
        <div><b>${profile(start.name)}</b><small class="${state.tired?'tired':''}">${icon('bolt',13)}${energy(state.tired)}</small></div>${icon('down')}
        <select id="profiles" aria-label="${t('Starting profile','ملف البداية')}">
          ${RL.PRESETS.map((s,i)=>opt(i,profile(s.name),start.name===s.name?i:-1)).join('')}
          ${opt('custom',t('Custom…','مخصّص…'),start.name==='Custom'?'custom':'')}
        </select></div>
      <h3>${t('Skill mastery','إتقان المهارات')}</h3>
      <div class="skills">${state.levels.map((value,i)=>`<div class="skill ${colors[i]}">
        <span class="tile">${icon(['arithmetic','fractions','equations'][i],19)}</span>
        <div><div class="row"><strong>${topic(i)}</strong><span dir="ltr"><b>${value}</b> / 3</span></div>
        <div class="bars">${[1,2,3].map(n=>`<i class="${n<=value?'fill':''}"></i>`).join('')}</div></div>
      </div>`).join('')}</div>
    </section>`;
  }
  function agentCard(name,item){
    const isTopic=name==='topic';
    return btn('agent:'+name,`<img class="mascot" src="${asset(name)}" alt="">
      <span class="description"><span class="agent-name">${labelAgent(name)}</span><strong>${item}</strong>
      <span class="why">${t('Why this choice?','لماذا هذا الاختيار؟')} ${icon('expand',14)}</span></span>`,'agent '+name);
  }
  function simControls(){
    const label=t('Reset episode','إعادة الحلقة');
    return btn('reset',icon('reset',19),'btn square',`aria-label="${label}" title="${label}"`)+
      btn('step',icon('step')+t('Step','خطوة'),'btn',timer||isOver()?'disabled':'')+
      btn('run',icon(timer?'pause':'play',17)+(timer?t('Pause','إيقاف مؤقت'):isOver()?t('Run again','تشغيل مجددًا'):t('Run episode','تشغيل الحلقة')),'btn primary');
  }
  function decisionPanel(r){
    const d=r.decision, ended=isOver(), ok=log.at(-1)?.result.done;
    const previous=log.at(-1)?.result;
    const stats=[
      ['steps',t('Step','الخطوة'),log.length+' <em>/ '+RL.LIMIT+'</em>'],
      ['reward',t('Total reward','المكافأة الكلية'),(log.at(-1)?.totalReward||0).toFixed(1)],
      ['accuracy',t('Accuracy','دقة الإجابات'),log.length?Math.round(log.filter(x=>x.result.correct).length/log.length*100)+'%':'—']
    ];
    return `<section class="card decisions"><div class="row">
      ${title('agents',ended?t('Last decisions','آخر القرارات'):t('Agent decisions','قرارات الوكلاء'))}
      <div class="switch" dir="ltr">${keys.slice(0,2).map(k=>btn('algo:'+k,algo(k),k===algorithm?'active':'',`aria-pressed="${k===algorithm}"`)).join('')}</div>
      </div><div class="agents">${agentCard('topic',topic(d.topic))}<i class="connector">${icon('arrow',21)}</i>${agentCard('format',format(d.format))}</div>
      <div class="exercise"><span class="exercise-icon">${icon(ended?(ok?'check':'history'):'notebook',21)}</span>
      <div><small>${ended?t('Episode complete','انتهت الحلقة'):t('Next exercise','التمرين التالي')}</small>
      <strong>${ended?(ok?t('All three skills mastered','تم إتقان المهارات الثلاث'):t('Step limit reached','وصلت للحد الأقصى للخطوات')):bdi(nextLesson(d).expression)}</strong></div>
      ${previous?`<span class="feedback ${previous.correct?'good':'bad'}">${icon(previous.correct?'check':'close',16)}
        ${previous.correct?t('Correct','صحيحة'):t('Incorrect','خاطئة')} ${bdi(sign(previous.reward))}</span>`:''}
      ${ended?btn('history',t('View log','عرض السجل')+icon('arrow',16),'btn small'):
        btn('practice',t('Try exercise','حل التمرين')+icon('arrow',16),'btn small')}</div>
      <div class="stats">${stats.map(([k,l,v])=>`<div>${icon(k,19)}<span>${l}</span><b dir="ltr">${v}</b></div>`).join('')}</div>
      </section>`;
  }
  function trainingPanel(){
    return `<section class="card training"><div class="row">
      ${title('chart',t('Training performance','أداء التدريب'))}
      <select id="metric" class="select" aria-label="${t('Chart metric','مقياس الرسم')}">${metrics.map(k=>opt(k,metricName(k),metric)).join('')}</select>
      </div><div class="legend" dir="ltr"><span class="q">Q-learning</span><span class="sarsa">SARSA</span></div>
      <div id="plot" dir="ltr" tabindex="0"></div>
      <div class="axis">${t('Training episodes','حلقات التدريب')}</div></section>`;
  }
  function cfText(x, name){
    const cf = x.counterfactual;
    if (!cf) return t('No valid alternative state changes this choice.','لا توجد حالة بديلة صالحة تُغيّر القرار.');
    const changes = cf.changes.map(c=>c.feature===3 ?
      t('the learner were '+energy(c.to).toLowerCase(),'كان المتعلّم '+energy(c.to)) :
      t(`${topic(c.feature)} changed from ${c.from} to ${c.to}`,`تغيّر مستوى ${topic(c.feature)} من ${c.from} إلى ${c.to}`)).join(t(' and ',' و'));
    const alt = name==='topic'?topic(cf.action):format(cf.action);
    return t(`If ${changes}, the agent would choose <b>${alt}</b>.`,`لو ${changes}، لاختار الوكيل <b>${alt}</b>.`);
  }
  function insights(r){
    const x = r.explanation.topic;
    const leading=x.importance.reduce((a,b)=>a.score>=b.score?a:b);
    const best=topic(x.action);
    return `<section class="card insights">
      <div class="row">${title('spark',t('Decision insights','تفسير القرار'))}${btn('nav:explain',t('View details','التفاصيل')+icon('arrow',16),'link')}</div>
      <div class="insight"><h3>${t('Feature importance','أهمية الخصائص')}</h3>
      <p>${t(`Changing <b>${topic(leading.feature)}</b> shifts the Q-value for <b>${best}</b> by ${fixed(leading.score)} on average, more than any other input.`,
      `تغيير <b>${topic(leading.feature)}</b> يؤثر أكثر من أي خاصية أخرى على قيمة Q لاختيار <b>${best}</b>، بمتوسط تغيّر ${fixed(leading.score)}.`)}</p></div>
      <div class="insight"><h3>${t('Counterfactual','ماذا لو؟')}</h3><p>${cfText(x,'topic')}</p></div></section>`;
  }
  function history(){
    const headers=[t('Step','الخطوة'),t('Topic','الموضوع'),t('Format','التمرين'),t('Source','المصدر'),t('Result','النتيجة'),t('Reward','المكافأة'),t('Levels after','المستويات بعد الإجابة'),''];
    return `<section class="card history" id="log"><div class="row">${title('history',t('Episode log','سجل الحلقة'))}
      ${btn('trace',icon('download',16)+t('Export JSON','تصدير JSON'),'link',log.length?'':'disabled')}</div>
      ${!log.length?`<p class="muted">${t('Take a step or answer an exercise to record your first decision.','نفّذ خطوة أو أجب عن تمرين لتسجيل القرار الأول.')}</p>`:
      `<div class="scroll"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>
      ${log.map((r,i)=>`<tr><td>${r.step}</td><td>${topic(r.decision.topic)}</td><td>${format(r.decision.format)}</td>
      <td>${r.source==='simulation'?t('Simulation','محاكاة'):t('Practice','تطبيق')}</td>
      <td class="${r.result.correct?'good':'bad'}">${r.result.correct?t('Correct','صحيحة'):t('Incorrect','خاطئة')}</td>
      <td>${bdi(sign(r.result.reward))}</td><td>${bdi(r.result.next.levels.join(' / '))}</td>
      <td>${btn('inspect:'+i,t('Explain','تفسير')+icon('expand',14),'link')}</td></tr>`).join('')}</tbody></table></div>`}</section>`;
  }
  function simulation(){
    const r=record(lastIndex());
    return heading(t('Learning simulator','محاكاة التعلّم'),t('Watch two agents personalize a math lesson, one step at a time.','شاهد كيف يختار وكيلان تمرين الرياضيات المناسب للمتعلّم في كل خطوة.'),simControls())+
      `<div class="sim-grid">${learner()}${decisionPanel(r)}</div>
       <div class="bottom-grid">${trainingPanel()}${insights(r)}</div>`+history();
  }

  // Reproduce the same paired design as scripts/experiment.js, yielding
  // between seeds so that training does not block unrelated tab navigation.
  async function runBenchmark(){
    if (busy) return;
    busy=true;
    const blocks=[];
    for(let i=0; i<config.runs; i++){
      await new Promise(r=>setTimeout(r,10));
      const pair=i===0?models:trainPair(config.seed+i);
      for (const key of keys) {
        const result=RL.evaluate(pair[key],{episodes:config.trials,seed:config.testSeed+i*10000,details:true});
        blocks.push({algorithm:key,trainSeed:key==='random'?null:config.seed+i,...result});
      }
    }
    benchmark=blocks;
    busy=false;
    if(screen==='experiments') render();
  }
  function aggregate(key){
    const blocks=benchmark.filter(b=>b.algorithm===key);
    const batch=blocks.map(b=>b.rows.filter(r=>evalProfile==='all'||r.profile===evalProfile));
    const stats={};
    for(const metric of metrics){
      const sample=batch.map(rows=>mean(rows.map(row=>row[metric])));
      const avg=mean(sample);
      const sd=sample.length>1?Math.sqrt(sum(sample.map(v=>(v-avg)**2))/(sample.length-1)):null;
      stats[metric]={avg,sd};
    }
    return stats;
  }
  function metricValue(key,v){return key==='success'||key==='accuracy'?pct(v):fixed(v);}
  function comparison(){
    if(!benchmark) return `<section class="card pending">${t('Running paired evaluations…','جارٍ تشغيل تجارب المقارنة…')}</section>`;
    const stats=keys.map(aggregate);
    const n=number(config.trials*config.runs/(evalProfile==='all'?1:3));
    return `<section class="card comparison">
      <div class="row">${title('accuracy',t('Policy comparison','مقارنة السياسات'))}
      <select id="evalProfile" class="select" aria-label="${t('Test profiles','حالات الاختبار')}">${opt('all',t('All profiles','كل الملفات'),evalProfile)}
      ${RL.PRESETS.map(s=>opt(s.name,profile(s.name),evalProfile)).join('')}</select></div>
      <div class="scroll"><table><thead><tr><th>${t('Policy','السياسة')}</th>
        ${metrics.map(m=>`<th>${metricName(m)} ${m==='length'?'↓':'↑'}</th>`).join('')}</tr></thead><tbody>
      ${keys.map((k,i)=>`<tr><td><span class="alg ${k}">${algo(k)}</span></td>${metrics.map(m=>{
        const {avg,sd}=stats[i][m];
        return `<td data-label="${metricName(m)}"><bdi dir="ltr"><b>${metricValue(m,avg)}</b>${sd===null?'':`<small> ± ${metricValue(m,sd)}</small>`}</bdi></td>`;
      }).join('')}</tr>`).join('')}</tbody></table></div>
      <p class="muted">${t(`${n} simulated episodes per policy. ${config.runs>1?'Mean ± sample SD across '+config.runs+' seed pairs.':'One seed pair. No between-run SD.'} Success requires mastery of all skills within 12 attempts.`,
       `لكل سياسة ${n} حلقة محاكاة. ${config.runs>1?'القيم هي المتوسط ± الانحراف المعياري للعينة عبر '+config.runs+' أزواج من البذور.':'استُخدم زوج واحد من البذور فلا يمكن حساب الانحراف بين التجارب.'} النجاح يعني إتقان كل المهارات خلال 12 محاولة.`)}</p></section>`;
  }
  function experimentScreen(){
    const disabled=busy||!benchmark?'disabled':'';
    return heading(t('Experiments','التجارب'),t('Compare trained policies on the same simulated learners and response draws.','قارن السياسات على نفس حالات المتعلّمين ونفس الأرقام العشوائية للاستجابة.'),
      btn('export',icon('download')+t('Export CSV','تصدير CSV'),'btn',disabled)+
      btn('train',icon('sliders')+t('Train models','تدريب النماذج'),'btn primary',disabled))+
      `<div class="card config-line">${[
        [t('Training episodes per run','حلقات التدريب لكل تشغيل'),number(config.episodes)],
        [t('Training seeds','بذور التدريب'),config.runs===1?config.seed:config.seed+'–'+(config.seed+config.runs-1)],
        [t('Test episodes per run','حلقات الاختبار لكل تشغيل'),number(config.trials)],
        [t('First test seed','أول بذرة اختبار'),config.testSeed]
      ].map(([k,v])=>`<div><span>${k}</span><b dir="ltr">${v}</b></div>`).join('')}</div>
      ${comparison()}<div class="bottom-grid">${trainingPanel()}
      <section class="card notes">${title('guide',t('Reading the results','قراءة النتائج'))}
      <p>${t('Q-learning uses the best next action in its update. SARSA uses the action actually sampled. Random selects a legal topic and format uniformly.','يستخدم Q-learning أفضل فعل تالٍ عند التحديث، ويستخدم SARSA الفعل التالي المختار بالفعل. تختار السياسة العشوائية موضوعًا متاحًا ونمطًا باحتمالات متساوية.')}</p>
      <p>${t(`The chart shows training with exploration, seed ${config.seed}. The table uses frozen policies. Accuracy averages the fraction of correct answers per episode. Timeouts count toward average steps.`,
      `يعرض الرسم التدريب مع الاستكشاف بالبذرة ${config.seed}. يستخدم الجدول سياسات ثابتة. الدقة هي متوسط نسبة الإجابات الصحيحة في كل حلقة، وتشمل الخطوات الحلقات غير المكتملة.`)}</p></section></div>`;
  }

  function explanationCard(name,r){
    const x=r.explanation[name], label=name==='topic'?topic:format;
    const max=Math.max(...x.importance.map(k=>k.score),0.001);
    return `<section class="card explanation ${name} ${focusAgent===name?'highlight':''}" id="${name}-explanation">
      <div class="agent-head"><img src="${asset(name)}" alt="" width="74" height="74"><div>
      <div class="agent-name">${labelAgent(name)}</div><h2>${label(x.action)}</h2></div></div>
      <h3>${t('Learned action values','قيم الأفعال المتعلَّمة')}</h3>
      <div class="values">${x.values.map((v,i)=>`<div class="row ${i===x.action?'chosen':''}"><span>${label(i)} ${i===x.action?icon('check',15):''}</span>
        <b dir="auto">${v===null?t('Mastered','تم الإتقان'):v.toFixed(3)}</b></div>`).join('')}</div>
      <p class="muted">${x.margin===null?t('Only one topic is still available.','تَبقّى موضوع واحد فقط.'):
        t('Lead over the next choice in Q units','فارق قيمة Q عن الخيار الثاني')+' '+bdi(x.margin.toFixed(3))}</p>
      <h3>${t('Feature importance','أهمية الخصائص')}</h3>
      ${x.importance.map(item=>`<div class="impact"><span>${topic(item.feature)}</span>
        <div><i style="width:${100*item.score/max}%"></i></div><b dir="ltr">${item.score.toFixed(3)}</b></div>`).join('')}
      <div class="counter"><h3>${t('Counterfactual','ماذا لو؟')}</h3><p>${cfText(x,name)}</p>
      ${x.counterfactual?`<small>${t('Distance','المسافة')} ${x.counterfactual.distance} · ${t('New best Q','قيمة Q الأفضل بعد التغيير')} ${bdi(x.counterfactual.values[x.counterfactual.action].toFixed(3))}</small>`:''}</div></section>`;
  }
  function explainScreen(){
    const r=record(inspect), s=r.state;
    const select=`<select id="inspect" class="select" aria-label="${t('Choose a decision','اختر قرارًا')}">${Array.from({length:lastIndex()+1},(_,i)=>opt(i,
     t('Step ','الخطوة ')+(i+1)+(i===log.length?t(' · Next',' · التالية'):''),inspect)).join('')}</select>`;
    return heading(t('Explainability','تفسير القرارات'),t('Inspect the two choices made for the same learner state.','راجع قرار كل وكيل في نفس حالة المتعلّم.'),
      select+btn('nav:simulation',t('Back to simulation','العودة للمحاكاة')+icon('arrow'),'btn'))+
      `<div class="card config-line x-state"><div><span>${t('Algorithm','الخوارزمية')}</span><b>${algo(algorithm)}</b></div>
      ${s.levels.map((v,i)=>`<div><span>${topic(i)}</span><b dir="ltr">${v} / 3</b></div>`).join('')}
      <div><span>${t('Energy','الحالة')}</span><b>${energy(s.tired)}</b></div>
      <div><span>${t('Simulated pass probability','احتمال الصواب في المحاكاة')}</span><b dir="ltr">${Math.round(RL.probability(s,r.decision)*100)}%</b></div></div>
      <div class="x-grid">${explanationCard('topic',r)}${explanationCard('format',r)}</div>
      <section class="card notes">${title('info',t('How explanations work','كيف يعمل التفسير'))}
      <p>${t('Each agent chooses the highest valid Q-value, an estimate of future discounted reward including the next reward. Feature importance measures how much the chosen action’s value changes on average when only one input varies. Each chart is scaled to its largest effect.',
      'يختار كل وكيل أعلى قيمة Q متاحة، وهي تقدير للمكافآت المخصومة بدءًا بالمكافأة القادمة. نقيس أهمية الخاصية بمتوسط التغيّر المطلق لقيمة الفعل المختار عند تغيير خاصية واحدة. تُقاس أشرطة كل رسم بالنسبة إلى أكبر تأثير فيه.')}</p>
      <p>${t('The counterfactual searches all valid states for the fewest unit changes that switch the choice. The original topic must remain available. The format agent always receives that original topic. These are comparisons inside a model, not causal effects on students.',
      'نبحث بين الحالات الصالحة عن أقل مجموع تغيّرات في المستويات والإرهاق لتبديل القرار، بشرط بقاء الموضوع الأصلي متاحًا. يتلقى وكيل التمرين نفس الموضوع الأصلي في المقارنة. التفسير يصف سلوك النموذج ولا يثبت أثرًا سببيًا على متعلّمين حقيقيين.')}</p></section>`;
  }

  function render(){
    observer?.disconnect();
    document.documentElement.dir=lang==='ar'?'rtl':'ltr';
    document.documentElement.lang=lang;
    app.innerHTML=header()+`<main class="wrap">${({simulation,experiments:experimentScreen,explain:explainScreen})[screen]()}</main>
      <footer class="wrap">LearnPath · ${t('Simulated learner environment','بيئة محاكاة للتعلّم')} · ${t('Seed','بذرة التدريب')} ${config.seed}</footer>`;
    const fields = [...app.querySelectorAll('#log th')];
    for (const row of app.querySelectorAll('#log tbody tr')) {
      [...row.cells].forEach((cell,i)=>cell.dataset.label=fields[i].textContent);
    }
    const plot=document.getElementById('plot');
    if(plot){
      const draw=()=>TrainingPlot.draw(plot,models,metric,metricName(metric),t('Episodes','الحلقات'),t('Training curve','منحنى التدريب'));
      draw();
      observer=new ResizeObserver(draw);
      observer.observe(plot);
    }
  }

  function open(name, body){
    stop();
    modal.innerHTML=`<div class="row"><h2>${name}</h2>${btn('close',icon('close',21),'bare',`aria-label="${t('Close','إغلاق')}"`)}</div>${body}`;
    if(!modal.open) modal.showModal();
  }
  function guide(){
    const lines=[
      [t('Choose a learner','اختر متعلّمًا'),t('Select a profile or edit starting levels. Reach level 3 in Arithmetic, Fractions and Equations in at most 12 attempts. Changing a profile, algorithm or training setup starts a fresh episode.',
        'اختر ملف البداية أو عدّل المستويات. الهدف الوصول إلى المستوى الثالث في الحساب والكسور والمعادلات خلال 12 محاولة على الأكثر. تغيير الملف أو الخوارزمية أو إعدادات التدريب يبدأ حلقة جديدة.')],
      [t('Follow the agents','تابع الوكيلين'),t('The first agent sends a topic to the second, which selects a lesson format. Step samples a simulated answer. Run episode repeats until paused or finished. Try exercise uses your own answer for one step. Reset replays the same seed.',
        'يرسل الوكيل الأول الموضوع للثاني ليختار نوع التمرين. زر خطوة يحاكي إجابة واحدة، وتشغيل الحلقة يكرّر المحاولات حتى الإيقاف أو النهاية. حلّ التمرين بنفسك لاستخدام إجابتك. إعادة الحلقة تستخدم نفس البذرة.')],
      [t('Read the shared reward','افهم المكافأة المشتركة'),t('Each attempt costs 0.5. A pass adds 2 and one skill level. A miss deducts 1. Each mastered skill adds 1 and finishing all three adds 4. Challenges cause fatigue. A worked example clears it.',
        'تكلفة كل محاولة نصف نقطة. تضيف الإجابة الصحيحة نقطتين ومستوى للمهارة، وتخصم الخاطئة نقطة. الإتقان يضيف نقطة لكل مهارة وأربع نقاط لإتمام الثلاث. التحدّي يسبّب الإرهاق والمثال المحلول يزيله.')],
      [t('Compare and explain','قارن وفسّر'),t('Compare Q-learning and SARSA with a random baseline in Experiments. Open either agent or select an episode log entry to inspect Q-values, feature importance and counterfactuals. No answers are uploaded. Results describe simulated learners only.',
        'قارن الخوارزميتين بالاختيار العشوائي في التجارب. اضغط على الوكيل أو أي قرار في السجل لعرض قيم Q وأهمية الخصائص وتفسير ماذا لو. الإجابات محليّة والنتائج تصف المحاكاة فقط.')]
    ];
    open(t('Quick guide','دليل سريع'),lines.map(([a,b])=>`<h3>${a}</h3><p>${b}</p>`).join(''));
  }
  const numInput=(name,value,max=999999)=>`<input type="number" name="${name}" required min="0" max="${max}" step="1" value="${value}">`;
  const field=(name,html)=>`<label><span>${name}</span>${html}</label>`;
  const submit=label=>`<button type="submit" class="btn primary">${label}</button>`;
  function editProfile(){
    open(t('Starting state','حالة البداية'),`<form id="custom">
      ${start.levels.map((v,i)=>field(topic(i),`<select name="lvl${i}">${[0,1,2,3].map(l=>opt(l,l+' / 3',v)).join('')}</select>`)).join('')}
      ${field(t('Energy','الحالة'),`<select name="tired">${[false,true].map(v=>opt(String(v),energy(v),String(start.tired))).join('')}</select>`)}
      ${field(t('Episode seed','بذرة الحلقة'),numInput('seed',sessionSeed))}
      <p class="muted">${t('Saving starts a new episode using the selected levels.','الحفظ يبدأ حلقة جديدة بالمستويات المحددة.')}</p><p class="bad" id="error"></p>
      ${submit(t('Save and restart','حفظ وبدء حلقة'))}</form>`);
  }
  function trainOptions(){
    open(t('Train both policies','تدريب السياستين'),`<form id="train">
      ${[['episodes',t('Episodes per model','حلقات كل نموذج'),[1000,5000,10000,20000,50000]],
        ['trials',t('Test episodes per run','حلقات الاختبار لكل تشغيل'),[150,300,600,1200]],
        ['runs',t('Seed pairs','أزواج البذور'),[1,3,5]]].map(([key,label,list])=>
        field(label,`<select name="${key}">${list.map(v=>opt(v,number(v),config[key])).join('')}</select>`)).join('')}
      ${field(t('First training seed','أول بذرة تدريب'),numInput('seed',config.seed,999995))}
      ${field(t('First test seed','أول بذرة اختبار'),numInput('testSeed',config.testSeed))}
      <p class="muted">${t('Retraining resets the episode. The simulator and chart use the first training seed. Each additional run adds 1 to the training seed and 10,000 to the test seed.','التدريب يبدأ حلقة جديدة. تستخدم المحاكاة والرسم أول بذرة تدريب. كل تشغيل إضافي يزيد بذرة التدريب بمقدار 1 وبذرة الاختبار بمقدار 10,000.')}</p>
      <div class="row">${btn('defaults',t('Use defaults','الإعدادات الأصلية'),'link')}${submit(t('Train and evaluate','تدريب وتقييم'))}</div></form>`);
  }
  function practice(){
    const d=decision();
    lesson=nextLesson(d);
    open(topic(d.topic)+' · '+format(d.format),`<div class="practice">
      ${lesson.support?`<div class="help"><b>${d.format===0?t('Worked example','مثال محلول'):t('Hint','تلميح')}</b><p>${lesson.support}</p></div>`:''}
      <p>${lesson.question}</p><h1 dir="ltr">${lesson.expression}</h1>
      <div class="choices">${lesson.choices.map((c,i)=>btn('answer:'+i,bdi(c))).join('')}</div>
      <p class="muted">${t('Your answer will count as one step.','ستُحسب إجابتك كخطوة واحدة.')}</p></div>`);
  }
  function answer(i){
    const ok=lesson.correct===i;
    advance(ok);
    open(ok?t('Correct answer','إجابة صحيحة'):t('Incorrect answer','إجابة خاطئة'),
      `<div class="practice"><p>${t('Correct answer','الإجابة الصحيحة')} <b>${bdi(lesson.choices[lesson.correct])}</b></p>
      <div class="help">${lesson.explanation}</div>
      <p>${t('Reward','المكافأة')} <b>${bdi(sign(log.at(-1).result.reward))}</b></p>
      ${btn('close',t('Continue','متابعة'),'btn primary')}</div>`);
  }
  function download(name,mime,text){
    const url=URL.createObjectURL(new Blob([text],{type:mime}));
    const a=document.createElement('a');
    a.href=url; a.download='LearnPath-'+name; a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function exportResults(){
    const rows=['algorithm,trainingEpisodes,trainSeed,evalSeed,episode,profile,reward,success,steps,accuracy'];
    for(const b of benchmark) for(const r of b.rows)
      if(evalProfile==='all'||r.profile===evalProfile)
        rows.push([b.algorithm,b.trainSeed===null?'':config.episodes,b.trainSeed,b.seed,r.episode,r.profile,r.reward,r.success,r.length,r.accuracy].join(','));
    download('evaluation.csv','text/csv',rows.join('\n'));
  }

  document.addEventListener('click',e=>{
    const control=e.target.closest('button[data-action]');
    if(!control||control.disabled) return;
    const [action,arg]=control.dataset.action.split(':');
    switch(action){
      case 'nav': go(arg); break;
      case 'guide': case 'custom': case 'practice':
        if(timer){stop();render();}
        ({guide,custom:editProfile,practice})[action](); break;
      case 'lang': lang=lang==='en'?'ar':'en'; render(); break;
      case 'algo':
        if(algorithm!==arg){
          algorithm=arg; reset(); render();
          notify(algo(arg)+' · '+t('New episode','حلقة جديدة'));
        }
        break;
      case 'reset': reset(); render(); notify(t('Episode reset','أُعيدت الحلقة')); break;
      case 'step': advance(); break;
      case 'run': run(); break;
      case 'history': document.querySelector('#log').scrollIntoView({behavior:'smooth'}); break;
      case 'inspect': go('explain',Number(arg)); break;
      case 'agent':
        go('explain',lastIndex(),arg);
        if(innerWidth<800) document.getElementById(arg+'-explanation').scrollIntoView();
        break;
      case 'close': modal.close(); break;
      case 'answer': answer(Number(arg)); break;
      case 'train': trainOptions(); break;
      case 'defaults':
        for(const el of modal.querySelectorAll('[name]')) el.value=defaults[el.name];
        break;
      case 'trace':
        download('trace.json','application/json',JSON.stringify({algorithm,config,start,sessionSeed,log},null,2)); break;
      case 'export': exportResults(); break;
    }
  });
  document.addEventListener('change',e=>{
    const {id,value}=e.target;
    switch(id){
      case 'profiles':
        if(value==='custom'){stop();render();editProfile();}
        else {start=RL.PRESETS[+value];reset();render();}
        break;
      case 'metric': metric=value; render(); break;
      case 'evalProfile': evalProfile=value; render(); break;
      case 'inspect': inspect=+value; render(); break;
    }
  });
  modal.addEventListener('submit',e=>{
    e.preventDefault();
    const f=new FormData(e.target);
    if(e.target.id==='custom'){
      const levels=[0,1,2].map(i=>Number(f.get('lvl'+i)));
      if(sum(levels)===9){
        document.getElementById('error').textContent=t('Leave at least one skill below 3.','اختر مهارة واحدة على الأقل أقل من 3.');
        return;
      }
      start={name:'Custom',levels,tired:f.get('tired')==='true'};
      sessionSeed=+f.get('seed');
      reset();modal.close();render();
    }else{
      modal.close();
      for(const [k,v] of f) config[k]=Number(v);
      models=trainPair(config.seed);
      benchmark=null; evalProfile='all'; reset();render();runBenchmark();
    }
  });
  models=trainPair(config.seed);
  reset(); render();
})();
