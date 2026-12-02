import { CYCLE, IMAGE_SIZE } from './paths.js';

const tau = Math.PI * 2;
const wrap = value => value - Math.floor(value);
const mix = (a, b, p) => a + (b - a) * p;
const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const ramp = (a, b, value) => {
  const t = clamp((value - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const light = [
  { disc: [754, 343, 151], rays: [
    [[714,209],[695,147],[682,122],[664,105]], [[766,212],[778,158],[807,105]],
    [[830,237],[882,179],[937,132]], [[622,255],[574,207],[497,167],[407,149],[307,170],[240,161]],
    [[747,580],[792,640],[809,697],[777,773],[750,860],[774,938]],
  ] },
  { disc: [674, 320, 163], rays: [
    [[451,284],[469,216],[524,165],[598,126],[672,111],[742,122],[805,153]],
    [[496,377],[509,430],[542,458],[617,470],[685,465],[742,440]],
    [[533,463],[606,505],[701,524],[773,556],[822,615],[823,690],[783,752]],
  ] },
  { disc: [594, 394, 85], rays: [
    [[567,314],[562,279],[556,242],[549,199]], [[618,314],[626,271],[621,229],[620,195]],
    [[663,342],[696,313],[718,283],[737,240]], [[677,395],[729,398],[785,395],[824,364],[870,362]],
    [[669,449],[701,488],[760,514],[835,519],[884,537]],
    [[625,477],[648,529],[709,555],[786,577],[819,604],[840,624]],
    [[526,351],[483,329],[452,304],[423,267]],
  ] },
];

const rainWells = [
  [[291,744,22],[178,830,27],[75,912,26]],
  [[314,594,21],[239,1053,25],[58,1187,36]],
  [[67,987,31],[694,1081,27],[872,1123,28]],
];

function stroke(points) {
  const lengths = [0];
  for (let i=1; i<points.length; i++) {
    lengths.push(lengths[i-1] + Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
  }
  return {points,lengths,length:lengths.at(-1)};
}

function at(line, distance) {
  const d = clamp(distance, 0, line.length);
  const i = Math.max(1,line.lengths.findIndex(end => end>=d));
  const p = clamp((d-line.lengths[i-1]) / (line.lengths[i]-line.lengths[i-1] || 1));
  const a=line.points[i-1];
  const b=line.points[i];
  return [mix(a[0],b[0],p),mix(a[1],b[1],p)];
}

function segment(ctx,line,from,to,width,color,alpha) {
  if (to <= from || alpha <= .003) return;
  ctx.beginPath();
  ctx.moveTo(...at(line,from));
  line.lengths.forEach((length,i) => { if (length>from && length<to) ctx.lineTo(...line.points[i]); });
  ctx.lineTo(...at(line,to));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.globalAlpha = alpha;
  ctx.stroke();
}

const rays = light.map(({disc,rays: paths}) => ({disc,rays:paths.map(stroke)}));

function solar(ctx,time,mode,cover) {
  const {disc: [x,y,r],rays: lines} = rays[mode];
  const pulse = .5+.5*Math.sin(tau*(time-.14));
  const glow=ctx.createRadialGradient(x-r*.19,y-r*.22,0,x,y,r*1.52);
  glow.addColorStop(0,mode===1?'#ffe3a2':'#fff4c3');
  glow.addColorStop(.49,'#ffc86a7d');
  glow.addColorStop(1,'#ffc86a00');
  ctx.globalCompositeOperation='screen';
  ctx.globalAlpha = (.12+pulse*.22)*cover;
  ctx.fillStyle=glow;
  ctx.fillRect(x-r*1.6,y-r*1.6,r*3.2,r*3.2);
  lines.forEach((line,i) => {
    const phase=wrap(time+i*.118);
    const alpha=Math.sin(phase*Math.PI)**1.5*cover;
    const tip=phase*line.length;
    if (mode===0) {
      // Sweep across the existing courses in groups, lighting individual stone faces.
      for (let chip=0; chip<4; chip++) {
        const end=tip-chip*15;
        segment(ctx,line,end-9,end,8-i*.68,'#ffe79f',alpha*(.56-chip*.085));
      }
    } else {
      segment(ctx,line,tip-65,tip,mode===1?10:6,'#ffc462',alpha*.29);
      segment(ctx,line,tip-44,tip,mode===1?3.6:2.4,'#fff0ae',alpha*.78);
      const [px,py]=at(line,tip);
      ctx.globalAlpha=alpha*.74;
      ctx.fillStyle='#fff1ba';
      ctx.beginPath();
      ctx.ellipse(px,py,mode===1?3.2:2.4,1.5,phase*3,0,tau);
      ctx.fill();
    }
  });
  ctx.globalCompositeOperation='source-over';
}

function moon(ctx,time,mode,[x,y,r]) {
  const glow=ctx.createRadialGradient(x-r*.16,y-r*.13,r*.19,x,y,r*2.65);
  glow.addColorStop(0,mode===2?'#ffe2a45c':'#e0eef55c');
  glow.addColorStop(1,'#e6d9ad00');
  ctx.globalAlpha=.46+.29*Math.sin(tau*time);
  ctx.fillStyle=glow;
  ctx.fillRect(x-r*3,y-r*3,r*6,r*6);
}

function airTexture(ctx, mode, { kind, frost }) {
  const tint = kind === 'dust' ? [210, 166, 109] : kind === 'smoke' ? [170, 164, 170]
    : frost ? [223, 237, 245] : [[211, 216, 207], [223, 228, 217], [227, 233, 223]][mode];
  // Rasterize the mist once. Safari intermittently paints the animated gradient path opaque white.
  const texture = ctx.canvas.ownerDocument.createElement('canvas');
  texture.width = 404;
  texture.height = 36;
  const textureContext = texture.getContext('2d');
  const pixels = textureContext.createImageData(texture.width, texture.height);
  for (let x = 0; x < texture.width; x++) {
    const along = (x + .5) / texture.width;
    const center = .53 + .13 * Math.sin(tau * (along - .32));
    const taper = Math.sin(Math.PI * along);
    const radius = .31 * taper ** .45;
    for (let y = 0; y < texture.height; y++) {
      const across = Math.abs((y + .5) / texture.height - center) / radius;
      const index = (y * texture.width + x) * 4;
      pixels.data[index] = tint[0];
      pixels.data[index + 1] = tint[1];
      pixels.data[index + 2] = tint[2];
      pixels.data[index + 3] = 196 * taper ** .35 * (1 - ramp(0, 1, across));
    }
  }
  textureContext.putImageData(pixels, 0, 0);
  return texture;
}

function air(ctx,time,texture,amount=1) {
  for (let i=0;i<5;i++) {
    const p=wrap(time+i*.173);
    const y=372+i*94+16*Math.sin(tau*(time+i*.19));
    const x=mix(-382,450,p);
    ctx.globalAlpha=clamp(amount*.54,0,.78)*Math.sin(p*Math.PI)**1.7;
    ctx.drawImage(texture, x-160, y-36, 1210, 72);
  }
}

function snow(ctx,x,y,r,turn,mode,color,alpha,grain) {
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(turn);
  ctx.globalAlpha=alpha;
  ctx.fillStyle=ctx.strokeStyle=color;
  const count=grain?3:6;
  for(let branch=0;branch<count;branch++) {
    ctx.rotate(tau/count);
    if (mode===0 || grain) {
      ctx.fillRect(r*.50,-r*.11,r*.37,r*.23);
      ctx.fillRect(r*.16,-r*.15,r*.29,r*.31);
    } else {
      ctx.lineWidth=mode===1?.88:1.18;
      ctx.beginPath();
      ctx.moveTo(0,0);ctx.lineTo(r,0);
      ctx.moveTo(r*.53,-r*.25);ctx.lineTo(r*.75,0);ctx.lineTo(r*.53,r*.25);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function particles(seed,count) {
  const random = () => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
  return Array.from({length: count},()=>Array.from({length:5},random));
}

function fall(ctx,time,mode,emitter,profile,seeds) {
  const {kinds,amount=1,wind=0,passing=false,frost=false}=profile;
  const [x1,y1,x2,y2] = emitter?.origin ?? [88,446,910,518];
  const density = passing ? .52+.48*(.5+.5*Math.sin(tau*(time-.08)))**2 : 1;
  const plume = emitter?.lean ?? -137;
  const soft = kinds.every(kind => kind==='flake' || kind==='snow-grain');
  seeds.forEach(([a,b,offset,size,variant],index) => {
    const kind=kinds[index%kinds.length];
    const drifting=kind==='flake'||kind==='snow-grain'||kind==='dust'||kind==='ash';
    const drizzle=kind==='drizzle';
    const pellet=kind==='ice'||kind==='hail';
    const rate=drifting?1+Math.round(variant*1.1):drizzle?2+Math.round(variant):3+Math.round(variant*2+amount*.26);
    const p=wrap(time*rate+offset);
    const startY=mix(y1,y2,b);
    const reach=Math.min((emitter?.endY??1100)-startY,mix(238,510,b)*(soft?1.05:.83+amount*.17));
    const lean=plume*(drifting?.85:drizzle?.57:1)+wind*(drifting?-86:-53);
    const sway=drifting ? Math.sin((p+variant)*tau)*(9+size*17) : Math.sin(Math.PI*p)*(2+size*9);
    const x=mix(x1,x2,a)+lean*p+sway;
    const y=startY+reach*p;
    const opacity=Math.sin(p*Math.PI)**.78*density*(.45+size*.52);
    const ice=frost||pellet;
    const color=ice?'#d8f0f8':drifting?(mode===2?'#fff1ce':'#f7f8f2'):(emitter?.accent??'#6e8b88');
    if (kind==='flake'||kind==='snow-grain') {
      snow(ctx,x,y,(3.1+size*6.6)*(kind==='snow-grain'?.52:1),offset*tau+p*.89,mode,color,opacity*.88,kind==='snow-grain');
    } else if (pellet||drifting) {
      ctx.globalAlpha=opacity;
      ctx.fillStyle=kind==='dust'?'#d9a372':kind==='ash'?'#aaa5a3':color;
      const r = pellet ? 1.45+size*2.9 : 1.1+size*2.1;
      ctx.beginPath();ctx.moveTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r,y);ctx.fill();
    } else {
      const length=(drizzle?7:18)+size*(drizzle?9:29+amount*7);
      const vx=lean/reach*length;
      ctx.strokeStyle=color;
      ctx.fillStyle=color;
      ctx.lineWidth=drizzle?1.12:1.1+size*1.65;
      ctx.globalAlpha=opacity*(ice?.95:.74);
      if (mode===0) {
        for(let chip=0;chip<3;chip++) {
          const start=chip*.32;
          ctx.beginPath();ctx.moveTo(x-vx*start,y-length*start);
          ctx.lineTo(x-vx*(start+.18),y-length*(start+.18));ctx.stroke();
        }
      } else {
        ctx.beginPath();ctx.moveTo(x-vx,y-length);ctx.quadraticCurveTo(x-vx*.46+1.6,y-length*.49,x,y);ctx.stroke();
        if (mode===2 && size>.76) {
          ctx.globalAlpha=opacity*.52;ctx.fillStyle='#edca83';ctx.fillRect(x-1,y-2,2,3.5);
        }
      }
    }
  });
  if (soft||frost||!kinds.includes('rain')||!emitter) return;
  rainWells[mode].forEach(([x,y,r],i)=>{
    for(let ring=0;ring<2;ring++) {
      const p=wrap(time*(i===1?3:2)+i*.27+ring*.17);
      const radius=r*(.18+p*.94);
      ctx.globalAlpha=Math.sin(Math.PI*p)**1.55*.48*density;
      ctx.lineWidth=mode===0?2.45:1.65;
      ctx.strokeStyle=mode===2?'#f4d59d':'#d8e7d8';
      ctx.beginPath();ctx.ellipse(x,y,radius,radius*.26,0,0,tau);ctx.stroke();
    }
  });
}

function lightning(ctx,time,bolt,mode) {
  if (!bolt) return;
  // The leader travels down the painted fork before the warm light recedes.
  const local=time-.47;
  if(local<0||local>.32) return;
  const leading=ramp(0,.080,local);
  const glow=(1-ramp(.105,.245,local))*.84;
  const second=ramp(.123,.155,local)*(1-ramp(.17,.29,local))*.49;
  ctx.globalCompositeOperation='screen';
  segment(ctx,bolt,0,bolt.length*leading,mode===0?24:17,'#ed9d38',(glow+second)*.31);
  segment(ctx,bolt,0,bolt.length*leading,mode===0?8:5.7,'#ffd66f',(glow+second)*.69);
  segment(ctx,bolt,0,bolt.length*leading,mode===0?4.4:2.9,'#fff3b9',clamp(glow+second));
  segment(ctx,bolt,bolt.length*Math.max(0,leading-.22),bolt.length*leading,mode===0?8:6,'#fff7c8',glow*.69);
  ctx.globalCompositeOperation='source-over';
}

export function createAtmosphere(canvas) {
  const ctx=canvas.getContext('2d');
  if (!ctx) return { setScene() {}, draw() {} };
  let current;
  return {
    setScene(mode,spec,emitter,nightLight) {
      const bolt=spec.thunder&&emitter?.bolt ? stroke(emitter.bolt) : null;
      const amount=spec.fall?.amount??0;
      const count=spec.fall?.kinds.length ? Math.round(clamp((emitter?.count??24)*(.68+amount*.78),13,100)) : 0;
      const mist=spec.air ? airTexture(ctx,mode,spec.air) : null;
      current={ mode,spec,emitter,bolt,nightLight,mist,seeds:particles(3317+mode*17,count) };
    },
    draw(view,seconds,original=false) {
      ctx.setTransform(1,0,0,1,0,0);
      ctx.clearRect(0,0,canvas.width,canvas.height);
      if (original||!current) return;
      const [x,y,w,h]=view??[0,0,...IMAGE_SIZE];
      const sx=canvas.width/w, sy=canvas.height/h;
      const phase=wrap(seconds/CYCLE);
      const {mode,spec,emitter,bolt,nightLight,mist,seeds}=current;
      ctx.setTransform(sx,0,0,sy,-x*sx,-y*sy);
      ctx.lineCap='round';ctx.lineJoin='round';
      if(spec.sun) solar(ctx,phase,mode,spec.sun);
      if(spec.moon && nightLight) moon(ctx,phase,mode,nightLight);
      if(mist) air(ctx,phase,mist,spec.air.amount);
      if(spec.fall) fall(ctx,phase,mode,emitter,spec.fall,seeds);
      if(bolt) lightning(ctx,phase,bolt,mode);
      ctx.globalAlpha=1;
    },
  };
}
