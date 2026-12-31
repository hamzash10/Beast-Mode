/* Ascend • Every layer uses the same screen coordinates as the walking path.
   All positions are in reading order until projection, including the faces of
   the peaks. In Arabic the light, the route and the trees turn together. */
'use strict';
function summitTerrain({width:w,height:h,top,seed,night,twilight,season,rtl,id,haze,sky}) {
 const number=v=>Math.round(v*10)/10;
 const noise=i=>{const n=Math.sin(seed*0.721+i*57.837)*43942.12;return n-Math.floor(n)};
 const x=u=>number((rtl?1-u:u)*w);
 const y=v=>number(top+(h-top)*v);
 const point=([u,v])=>[x(u),y(v)];
 const path=points=>'M'+points.map(p=>p.join(' ')).join('L');
 const gradient=(k,stops)=>`<linearGradient id="${id+k}" x1="0" x2="0" y1="0" y2="1">`+
   stops.map(([t,c,a=1])=>`<stop offset="${t}" stop-color="${c}" stop-opacity="${a}"/>`).join('')+'</linearGradient>';
 const fill=k=>'url(#'+id+k+')';
 const poly=(d,c,a=1)=>`<path fill="${c}" opacity="${a}" d="${d}Z"/>`;
 const line=(d,c,r,a)=>`<path stroke="${c}" stroke-width="${r}" opacity="${a}" d="${d}" fill="none" stroke-linejoin="round"/>`;
 const edge=points=>path(points)+'V'+h+'H'+points[0][0]+'Z';
 const p=night?{
  crest:'#b0bcff',snow:'#f5e6ff',shade:'#8087df',face:'#5c60b0',rock:'#363c85',wall:'#1d2159',
  front:'#101635',trees:'#0c1126',mist:'#c794ed',far:'#908bd7',mid:'#4d51a1',glow:'#ffadb1'
 }:twilight?{
  crest:'#fff4de',snow:'#fff8df',shade:'#b4b9ef',face:'#a787b6',rock:'#545d9c',wall:'#303b73',
  front:'#282952',trees:'#131931',mist:'#ffb598',far:'#e99b95',mid:'#9479a1',glow:'#ff9d5b'
 }:{
  crest:'#fcfcff',snow:'#ffffff',shade:'#b1d8f6',face:'#659fd2',rock:'#3371ac',wall:'#134179',
  front:'#103157',trees:'#0a2039',mist:'#fcf3df',far:'#9fc1e4',mid:'#5f90bc',glow:'#ffe1af'
 };
 // Jagged spurs are kept off the trail, so points do not jump when their
 // corresponding task is selected. Use few enough segments for small phones.
 function breakLine(points,level,rough,offset){
  const out=[points[0]];
  function split(a,b,n,amount,k){
   if(n===0||Math.abs(a[0]-b[0])<3){out.push(b);return}
   const f=.3+.4*noise(k),m=[number(a[0]+(b[0]-a[0])*f),number(a[1]+(b[1]-a[1])*f+(noise(k+1)-.5)*amount)];
   split(a,m,n-1,amount*.54,k+7);split(m,b,n-1,amount*.54,k+41)
  }
  for(let i=1;i<points.length;i++)split(points[i-1],points[i],level,rough,offset+91*i);
  return out
 }
 const large=w>=730;
 const snow=.26+season*.06;
 const defs=gradient('air',[[0,sky[0],0],[.48,p.far,.14],[.70,p.mist,night?.57:.87],[1,p.far,.8]])+
  gradient('far',[[0,p.far],[.78,sky[2]],[1,p.mist]])+
  gradient('mid',[[0,p.mid],[1,p.mist]])+
  gradient('slope',[[0,p.face],[.32,p.rock],[.72,p.wall],[1,p.front]])+
  gradient('ice',[[0,p.snow],[.75,p.shade],[1,p.face]])+
  gradient('wood',[[0,p.front],[1,p.trees]])+
  gradient('veil',[[0,p.wall,0],[1,p.trees]]);
 const peaks=(count,base,depth,idx)=>{
  const b=[];
  for(let j=0;j<count;j++){
   const u=(j+.28+noise(j+idx)*.42)/count,v=base-depth*(.32+noise(idx+j*7)*.68);
   b.push([u-.46/count,base-.05*noise(13+j)],[u-.22/count,v+.074],[u,v],[u+.24/count,v+.12]);
  }
  return [[-.08,base-.13],...b,[1.07,base-.13]].map(point)
 };
 function skyline(n,base,depth,first,colour){
  const pts=peaks(n,base,depth,first),ridge=breakLine(pts,4,11,first);
  let faces='',caps='';
  for(let j=0;j<n;j++){
   const [a,b,c,d]=pts.slice(1+j*4,5+j*4),D=y(base+.13)-c[1],dir=(rtl?-1:1)*w/n;
   const vertex=(u,t)=>[number(c[0]+dir*u),number(c[1]+t*D)];
   faces+=path([c,d,vertex(.45,1),vertex(.18,.8),vertex(.05,.63),vertex(.11,.6),vertex(.04,.29)])+'Z';
   caps+=path([b,c,vertex(.07,.33),vertex(.01,.24),vertex(-.2,.56),vertex(-.13,.31),vertex(-.32,.48)])+'Z'
  }
  const clip=id+colour+'Clip';
  return `<defs><clipPath id="${clip}"><path d="${edge(ridge)}"/></clipPath></defs>`+poly(edge(ridge),fill(colour))+
   `<g clip-path="url(#${clip})">`+poly(faces,p.wall,.17)+poly(caps,p.snow,night?.3:.55)+'</g>'
 }
 let distant='<defs>'+defs+'</defs>'+poly('M0 0H'+w+'V'+h+'H0',fill('air'),1-haze*.35);
 if(night){
  let stars='';
  for(let i=0;i<Math.min(w/6,118);i++){
   const a=x(noise(i*3)),b=number(noise(i*11+1)*y(.56));
   stars+=`<circle cx="${a}" cy="${b}" r="${number(.24+noise(i*8)*.65)}" opacity="${number(.3+.65*noise(i))}" fill="#fff"/>`
  }
  distant+=`<g opacity="${1-haze}">${stars}</g>`;
 }else if(haze<.55){
  // Broad, thin cloud banks, an opening and a little light along their tops.
  for(let i=0;i<7;i++){
   const u=noise(322+i),v=.2+noise(123+i)*.32,span=(.09+.14*noise(64+i))*(large?.75:1);
   const pts=[[u-span,v],[u-span*.58,v-.017],[u-span*.24,v-.018],[u,v-.048],[u+.24*span,v-.021],[u+span,v-.01],[u+span*.8,v]];
   distant+=poly(path(breakLine(pts.map(point),3,3,i*5)),p.mist,.14+noise(534+i)*.21)
  }
 }
 distant+=skyline(large?13:6,.63,.32,27,'far');
 const middle=skyline(large?10:5,.82,.32,303,'mid');
 // World-space route. The summit moves a little with the selected day.
 const dx=(noise(38)-.5)*.04,dy=(noise(12)-.5)*.04;
 const U=large?.775+dx:.823+dx, V=Math.max(.12,Math.min(.24,36/(h-top)))+dy;
 const knots=[[0,.91],[.055,.857],[.118,.81],[.197,.805],[.25,.728],[.295,.73],[.37,.675],[.408,.6],[.494,.57],[.548,.512],[.605,.504],[.666,.39],[.705,.372],[.746,.276],[.776,.274],[.825,0],[.876,.24],[.903,.248],[.944,.384],[1.014,.45]];
 const rim=knots.map(([a,b],i)=>{
  const u=a<=.825?a*U/.825:U+(a-.825)*(1-U)/.175;
  const v=i===15?V:i>=13?b+V-.13:b+.028*(noise(i+5)-.5);
  return [u,v]
 });
 const face=breakLine(rim.map(point),4,large?10:6,74),outline=edge(face);
 const topOfRidge=point([U,V]);
 const rock=(u,v)=>point([U+u*(large?Math.min(1,940/w):1),V+v]);
 const clip=id+'cliff';
 let terrain=`<defs><clipPath id="${clip}"><path d="${outline}"/></clipPath></defs>`+poly(outline,fill('slope'))+`<g clip-path="url(#${clip})">`;
 const facet=(pts,c,a)=>poly(path(pts.map(([u,v])=>rock(u,v))),c,a);
 // Contrasting faces and broken snow patches follow the same ridge as the flag.
 terrain+=facet([[0,-.1],[.4,-.03],[.4,1],[.072,.66],[.094,.55],[.032,.31],[.048,.27],[.006,.088]],p.wall,.72);
 terrain+=facet([[0,0],[-.09,.44],[-.08,.29],[-.164,.56],[-.142,.38],[-.26,.60],[-.29,.37],[-.32,.12]],p.shade,.42);
 terrain+=facet([[-.5,.21],[-.24,.16],[-.343,.59],[-.301,.39],[-.41,.56],[-.366,.45],[-.5,.59]],p.face,.6);
 terrain+=facet([[-.36,-.05],[.22,-.06],[.22,.43],[.135,.24],[.16,.35],[.085,.19],[.081,.29],[.012,.084],[-.013,snow],[-.039,.182],[-.078,.319],[-.067,.206],[-.158,.364],[-.14,.287],[-.198,.347],[-.239,.366]],fill('ice'),.98);
 terrain+=facet([[0,-.015],[.033,.22],[.025,.175],[.052,.41],[.014,.31],[-.022,.355],[-.002,.134],[-.09,.338],[-.061,.18],[-.197,.345],[-.35,.45],[-.25,.07]],p.snow,.8);
 terrain+=facet([[0,-.025],[.21,.031],[.23,.32],[.108,.191],[.153,.355],[.084,.231],[.067,.158],[.079,.28],[.035,.122],[.006,.071]],p.shade,.9);
 for(let i=0;i<34;i++){
  const a=-.31+.52*noise(192+i),b=Math.abs(a)*(a<0?.98:1.37)+.075+.21*noise(95+i);
  const span=.023+.13*noise(19+i),lean=(a<0?-1:1)*(.012+.074*noise(18+i)),s=.008+noise(32+i)*.015;
  terrain+=facet([[a,b],[a+s,b+span*.42],[a+lean*.45,b+span*.48],[a+lean,b+span],[a+lean*.35-s,b+span*.41]],i%3===0?p.wall:p.crest,.08+.3*noise(35+i))
 }
 terrain+=line(path(face),p.glow,2,.58)+'</g>';
 // Spruce silhouettes. A handful of reusable symbols span all three depths.
 function fir(k){
  const branches=[];
  for(let j=0;j<11;j++){
   const y=-96+7.3*j,d=(3.5+j*1.85)*(.78+noise(k*13+j)*.36);
   branches.push('M0 '+number(y-5)+'l'+number(d)+' '+number(10+j*.45)+' -'+number(d*.62)+' -3 '+number(d*.31)+' 4L0 '+number(y+8)+'L-'+number(d*.88)+' '+number(y+15)+'l'+number(d*.27)+' -5 -'+number(d*.45)+' 2Z')
  }
  return `<path id="${id}pine${k}" d="M0-100L4 0H-4Z${branches.join('')}"/>`
 }
 const steps=Math.min(126,Math.floor(w/5));
 let forest='<defs>'+[1,2,3].map(fir).join('')+'</defs>';
 for(let k=0;k<2;k++){
  let trees='',base=[];
  for(let i=0;i<=steps;i++){
   const u=i/steps,flank=Math.pow(Math.abs(2*u-1),3.7);
   const b=y(1.015+k*.069-.17*flank-.17*Math.pow(u,6)-.04*noise(i+9*k));
   base.push([x(u),b]);
   const scale=(.08+noise(74+i+3*k)*.23+.27*flank)*(large?1.45:1)*(k?1.26:.92);
   trees+=`<use href="#${id}pine${i%3+1}" transform="translate(${x(u)} ${b}) scale(${scale.toFixed(3)})"/>`
  }
  forest+=`<g fill="${k?p.trees:p.front}">${trees}${poly(edge(base),k?p.trees:p.front)}</g>`
 }
 forest+=poly('M0 '+y(.8)+'H'+w+'V'+h+'H0',fill('veil'),.8);
 const trail=rim.slice(1,16).map(([a,b],i)=>point([a,b+(i===14?0:.04+.045*noise(99+i))]));
 trail[trail.length-1]=topOfRidge;
 // The path is long enough for a few kinks without the sharp crags of the rim.
 return {distant,middle,foreground:terrain+forest,trail,peak:topOfRidge};
}
