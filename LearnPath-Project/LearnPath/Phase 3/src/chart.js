// SVG plot of real, non-overlapping training block means. No charting framework.
const TrainingPlot = (() => {
  const algorithms = ['q', 'sarsa'];
  const colors = ['#395df2', '#09ae95'];

  function draw(container, models, metric, label, episodeLabel, blockLabel) {
    const width = Math.round(container.clientWidth);
    if (!width) return;
    const height = container.clientHeight;
    const pct = ['accuracy','success'].includes(metric);
    const read = d => d[metric] * (pct ? 100 : 1);
    const all = algorithms.flatMap(k => models[k].curve.map(read));
    const min = Math.min(...all), max = Math.max(...all);
    const unit = [0.25,0.5,1,2,2.5,5,10,15,20,25].find(n => (max-min)/n <= 5) || 25;
    const low = Math.floor(min/unit)*unit;
    const high = Math.max(low + unit, Math.ceil(max/unit)*unit);
    const left = pct ? 43 : 32, top = 11, right = width-18, bottom = height-26;
    const last = models.q.episodes;
    const x = ep => left + ep/last*(right-left);
    const y = value => bottom - (value-low)/(high-low)*(bottom-top);
    const suffix = pct ? '%' : '';
    let html = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}" width="100%" height="100%">`;
    for (let i=low; i<=high+0.0001; i+=unit) {
      html += `<text x="${left-11}" text-anchor="end" y="${y(i)+4}">${+i.toFixed(2)}${suffix}</text>
        <path d="M${left} ${y(i)}H${right}" stroke="#e0e6f0" stroke-dasharray="4 4"/>`;
    }
    const n = width < 440 ? 4 : 5;
    for (let i=0; i<=n; i++){
      const v = last*i/n;
      html += `<text x="${x(v)}" text-anchor="middle" y="${height-4}">${v>=1000 ? v/1000+'k' : v}</text>`;
    }
    algorithms.forEach((name,k) => {
      const curve = models[name].curve, color=colors[k];
      const line = curve.map(d => x(d.episode).toFixed(1)+','+y(read(d)).toFixed(1)).join(' L');
      html += `<defs><linearGradient id="g${k}" x1="0" x2="0" y1="0" y2="1">
        <stop stop-color="${color}" stop-opacity=".11"/><stop offset="1" stop-color="${color}" stop-opacity=".005"/>
        </linearGradient></defs>
        <path d="M${line}V${bottom}H${x(curve[0].episode)}Z" fill="url(#g${k})"/>
        <path d="M${line}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="${right}" cy="${y(read(curve.at(-1)))}" r="3.5" stroke="white" stroke-width="1.4" fill="${color}"/>`;
    });
    container.innerHTML = html+'<g class="guide-line"></g></svg><div hidden class="tip"></div>';
    const guide=container.querySelector('.guide-line'), tip=container.querySelector('.tip');
    let index=models.q.curve.length-1;
    function show(i){
      index = Math.max(0, Math.min(i,models.q.curve.length-1));
      const point = models.q.curve[index];
      const pos = x(point.episode);
      guide.innerHTML = `<path stroke="#97a6bd" stroke-dasharray="4 2" d="M${pos} ${top}V${bottom}"/>`+
        algorithms.map((name,k)=>`<circle cx="${pos}" cy="${y(read(models[name].curve[index]))}" r="4" stroke="white" stroke-width="1.4" fill="${colors[k]}"/>`).join('');
      tip.innerHTML = `<b>${episodeLabel} ${(models.q.curve[index-1]?.episode||0)+1}–${point.episode}</b>`+
        algorithms.map((name,k)=>`<div><span>${k?'SARSA':'Q-learning'}</span><b>${read(models[name].curve[index]).toFixed(2)}${suffix}</b></div>`).join('');
      tip.hidden=false;
      tip.style.left=Math.max(0,Math.min(width-tip.offsetWidth,pos+12+tip.offsetWidth<=width?pos+12:pos-tip.offsetWidth-12))+'px';
    }
    function hide(){ tip.hidden=true; guide.innerHTML=''; }
    container.onpointermove = e => show(Math.round((e.clientX-container.getBoundingClientRect().left-left)/(right-left)*models.q.curve.length)-1);
    container.onpointerleave = hide;
    container.onfocus = () => show(index);
    container.onblur = hide;
    container.onkeydown = e => {
      if (e.key==='Escape') hide();
      if (['ArrowLeft','ArrowRight'].includes(e.key)) {
        e.preventDefault(); show(index+(e.key==='ArrowLeft'?-1:1));
      }
    };
    container.setAttribute('aria-label',label+' · '+blockLabel);
  }
  return {draw};
})();
