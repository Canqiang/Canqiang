// Regenerate the profile artwork with "node scripts/profile.mjs".
import {writeFileSync} from 'node:fs';

const green = '#3ad65d', white = '#d4dce6', pale = '#98a4b2';
const mono = "ui-monospace, 'SFMono-Regular', Menlo, Consolas, 'Liberation Mono', monospace";
const repeat = (n, f) => Array.from({length:n}, (_, i) => f(i)).join('');
const label = (x,y,s,c,t,props='') =>
  '<text x="'+x+'" y="'+y+'" font-size="'+s+'" fill="'+c+'" '+props+'>'+t+'</text>';
const group = (x,y,k,body) => '<g transform="translate('+x+' '+y+') scale('+k+')">'+body+'</g>';

function svg(name, w, h, title, body) {
  if(name.endsWith('-still')) body=body.replace(/<style>[\s\S]*?<\/style>/,'');
  const file = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'" font-family="'+mono+'" role="img">\n<title>'+title+'</title>\n'+body+'\n</svg>\n';
  writeFileSync(new URL('../assets/'+name+'.svg',import.meta.url), file);
}

// Sample two opposite strands around a vertical axis. Quantize only after
// projection, sorting the near strand last where the strands cross.
const frames = 48;
function helixFrame(frame) {
  const shades = ['#196d32','#22863e','#58cf69','#7ee787'];
  const pixels = shades.map(() => []);
  const dot = (x,y,color) => pixels[color].push('M'+(16*x)+' '+(16*y)+'h14.7v14.7h-14.7Z');
  const project = y => {
    const phase = Math.PI * (y / 6.5 + frame / frames + .011);
    return [5.5 * Math.cos(phase),Math.sin(phase)];
  };
  for(let row=0; row<19; row++) {
    const [mid,z]=project(row);
    const edge=Math.round(5.5 + Math.abs(mid));
    if(row%3===0){
      for(let x=12-edge;x<edge;x++) dot(x,row,(x+row)%4===0?0:1);
    }
    for(const depth of [-1,1]){
      const side=depth*(z<0?-1:1);
      const points=[-.49,0,.49].map(dy=>Math.round(5.5+side*project(row+dy)[0]));
      for(let x=Math.min(...points);x<=Math.max(...points);x++){
        dot(x,row,depth>0||Math.abs(z)<.5?3:2);
      }
    }
  }
  return pixels.map((p,i)=>p.length?'<path fill="'+shades[i]+'" d="'+p.join('')+'"/>':'').join('');
}

function consoleArt(small, still) {
  const w=small?540:1000, h=small?495:614;
  const left=small?19:36, info=small?179:390;
  const font=small?19:21, step=small?26:33, top=small?99:126;
  const fields=[
    ['Name','Xander Xu'],
    ['Role','AI Systems Engineer'],
    ['Focus','Agent Infrastructure'],
    ['Team','ChanceTop'],
    ['Stack','Python, Java, Frontend'],
    ['Kaggle','Notebooks Master'],
    ['Location','Xiamen, China']
  ];
  const text=(x,y,c,t)=>label(x,y,font,c,t,'font-weight="500"');
  const rows=fields.map(([key,value],i)=>text(info,top+(i+1.62)*step,white,
    '<tspan font-weight="700" fill="'+green+'">'+key+':</tspan> '+value)).join('\n');
  const prompt=(y,cmd)=>text(left,y,white,
    '<tspan font-weight="700" fill="'+green+'">canqiang@github</tspan><tspan fill="'+pale+'">:~$ </tspan>'+cmd);
  const swatches=['#ff7b72','#ffa657','#e3b341','#3fb950','#56d4dd','#79c0ff','#d2a8ff','#c9d1d9'];
  const cycle=4.8;
  // Advance one cropped layer, keeping all pixel coordinates integral.
  const stride=304;
  const strands=still ? helixFrame(frames/4) : `
    <svg width="192" height="${stride}" overflow="hidden">
      <g class="reel">${repeat(frames, i => group(0, i*stride, 1, helixFrame(i))+'\n')}</g>
    </svg>`;
  svg('console'+(small?'-mobile':'')+(still?'-still':''),w,h,'Xander Xu · AI Systems Engineer · Xiamen, China',`
<style>
@media(prefers-reduced-motion:no-preference){
 .reel{animation:helix ${cycle}s steps(${frames},end) infinite}
 .cursor{animation:blink 1.15s step-end infinite}
 @keyframes helix{to{transform:translateY(-${frames*stride}px)}}
 @keyframes blink{50%{opacity:0}}
}
</style>
<rect width="100%" height="100%" rx="14" fill="#0d1117"/>
<path fill="#161b22" d="M0 14Q0 0 14 0H${w-14}Q${w} 0 ${w} 14V${small?39:46}H0Z"/>
${['#ff5f57','#febc2e','#28c840'].map((color,i)=>'<circle cx="'+(left+21*i)+'" cy="'+(small?20:23)+'" r="6.7" fill="'+color+'"/>').join('')}
${label(w/2,small?25:29,small?15:17,pale,'canqiang@github: ~ — zsh','text-anchor="middle"')}
${prompt(small?69:85,'neofetch')}
${group(small?18:86,small?103:114,small ? .76 : 1.01,strands)}
${text(info,top,green,'canqiang@github')}
${label(info,top+step*.69,font,pale,'---------------')}
${rows}
${swatches.map((color,i)=>'<rect x="'+(info+i*(small?34:46))+'" y="'+(small?319:400)+'" width="'+(small?34:46)+'" height="'+(small?19:25)+'" fill="'+color+'"/>').join('')}
${prompt(small?372:462,'cat ~/.motto')}
${text(left,small?399:493,white,'Talk is cheap. Show me the code.')}
${prompt(small?426:524,'echo $VIBE_CODING')}
${text(left,small?453:555,white,'I bring the vibes. AI brings the genius.')}
${prompt(small?480:587,'ls ~/projects')}
<rect class="cursor" fill="${green}" x="${small?391:451}" y="${small?465:570}" width="${small?10:12}" height="${small?17:21}"/>`);
}
const projects = [
  {
    slug:'core', name:'Core AI', accent:green, tag:'AGENT INFRASTRUCTURE',
    lines:['I co-design Core AI’s architecture and implement model routing,', 'sandbox isolation and cross-node recovery.'],
    compact:['I co-design and build the runtime, from model', 'routing to sandboxing and cross-node recovery.'],
    icon:'<path d="M0-31 27-15V15L0 31-27 15V-15ZM-27-15 0 0 27-15M0 0V31M0-31V-16L14-8M0-16-14-8M-14 9V-8L0 0 14-8V9L0 17Z"/>'
  },
  {
    slug:'wars', name:'Orbit Wars', accent:'#79c0ff', tag:'KAGGLE SILVER',
    lines:['I trained a self-play agent that switches strategies between', 'two-player duels and four-player matches.'],
    compact:['My self-play agent switches policies between', 'two-player duels and four-player matches.'],
    icon:'<circle r="22"/><ellipse rx="38" ry="11" transform="rotate(-32)"/><circle cx="25" cy="-22" r="3" fill="#79c0ff"/>'
  },
  {
    slug:'m4', name:'MiniMax M4', accent:'#d2a8ff', tag:'MODEL EVALUATION',
    lines:['I tested M4 on seven coding tasks, from simulating planetary gears', 'to tracing light around a black hole.'],
    compact:['Seven coding tests, from planetary gears', 'to tracing light around a black hole.'],
    icon:'<path d="M0-31 27-16V16L0 31-27 16V-16ZM0-31-12-8-27 16M0-31 12-8 27 16M-27-16-12-8H12L27-16M0 31-12-8M0 31 12-8M-27 16H27"/>'
  }
];
function projectArt(p,i,small) {
  const w=small?540:1024, h=small?142:148;
  const x=small?83:142, y=small?83:93;
  const tag='0'+(i+1)+' / '+p.tag;
  svg('work-'+p.slug+(small?'-mobile':''),w,h,p.name+' · '+p.tag,`
<rect width="${w}" height="${h}" rx="14" fill="#0d1117"/>
${group(small?43:65,small?39:74,small ? .67 : 1.05,
  '<g stroke="'+p.accent+'" stroke-width="2.1" fill="none" stroke-linejoin="round">'+p.icon+'</g>')}
${small?'':'<path stroke="#30363d" d="M119 23V125"/>'}
${label(x,small?27:33,small?15:16,p.accent,tag,'letter-spacing="1.6"')}
${label(x,small?59:69,small?28:31,white,p.name,'font-family="Arial, Helvetica, sans-serif" font-weight="bold"')}
${(small?p.compact:p.lines).map((line,j)=>label(small?24:x,y+j*(small?26:27)+(small?10:6),small?19:21,'#c4ced9',line,'font-family="Arial, Helvetica, sans-serif"')).join('\n')}
${group(w-(small?40:60),small?39:74,small ? .85 : 1,
  '<g fill="none" stroke="'+p.accent+'"><circle r="24" stroke-opacity=".32"/><path stroke-width="2.4" d="M-8 8 8-8M-6-8H8V6"/></g>')}
`);
}
for(const small of [false,true]){
  consoleArt(small,false);
  consoleArt(small,true);
  projects.forEach((p,i)=>projectArt(p,i,small));
}
