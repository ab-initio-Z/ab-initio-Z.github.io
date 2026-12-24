const bar=(k,w,h,d,x,y,z,role="trim")=>k.box(w,h,d,role,{at:[x,y,z],bevel:0});
const brace=(k,a,b,c,d,z,t=.16)=>k.beam([a,b,z],[c,d,z],t,"wood",{bevel:0});
function panel(k,o) {
  k.wall(4,4,.5,"main",{openings:o?[o]:[]});
  for(const y of o?.y===0?[3.18,3.76]:[0,.69,3.18,3.76]) bar(k,4,.21,.23,0,y,.29);
  k.mirror(()=>{
    bar(k,.21,4,.24,1.89,0,.31);
    bar(k,.14,.48,.2,.83,3.3,.28);
    if(!o?.y) {
      bar(k,.15,3.23,.18,1.22,0,.28);
      brace(k,1.23,.85,1.87,2.93,.3,.14);
      brace(k,1.87,.85,1.23,2.01,.32,.14);
    }
  });
}
function lattice(k,w,h,z) {
  bar(k,.105,h,.14,0,0,z);
  for(const s of [-1,1]) bar(k,.041,h,.08,s*w*.25,0,z);
  for(const y of [h/3,2*h/3]) bar(k,w,.052,.11,0,y,z);
}
function barrel(k,x,y,z,s=1) {
  k.in({at:[x,y,z],scale:s},()=>{
    k.lathe([[.39,0],[.47,.51],[.39,1],[0,1]],"wood",{surf:"plank",n:10,shade:1.45});
    for(const a of [.1,.49,.89]) {
      const r=a===.49?.48:.43;
      k.tube(r,r,.063,"metal",{at:[0,a-.025,0],n:10});
    }
  });
}
function sign(k) {
  bar(k,1.92,.085,.09,.92,1.59,0,"metal");
  brace(k,0,1.1,.78,1.6,0,.08);
  for(const x of [.75,1.49]) bar(k,.055,.5,.06,x,1.11,0,"metal");
  k.box(1.41,.92,.17,"wood",{at:[1.12,.27,0]});
  for(const s of [-1,1]) {
    bar(k,1.25,.77,.04,1.12,.34,s*.089,"accent");
    k.ring(.28,.048,"main",{at:[1.12,.72,s*.12],n:12});
  }
}
function attic(k,w,d) {
  const h=.79*w+.4, a=w/2+.36;
  k.gable(2*a,h,d+.76,"roof");
  bar(k,2*a+.09,.16,d+.84,0,-.12,0);
  bar(k,.2,.2,d+1,0,h-.12,0);
  k.around(2,d/2+.39,()=>{
    k.gable(w+.42,h-.19,.14,"main");
    for(const r of [.31,.62]) bar(k,2*a*(1-r),.16,.18,0,h*r,.09);
    bar(k,.19,h,.22,0,0,.09);
    k.mirror(()=>{
      k.beam([a,0,.08],[0,h,.08],.21,"trim",{d:.31,bevel:0});
      for(const t of [.31,.63]) bar(k,.15,h*(1-t),.16,t*a,0,.08);
      brace(k,0,h*.31,.32*a,h*.61,.12);
      brace(k,.31*a,0,.63*a,h*.31,.12);
      brace(k,.63*a,0,.31*a,h*.31,.14);
    });
  });
  const n=Math.max(1,Math.floor(d/3.3));
  k.around(2,0,()=>{
    for(let i=0;i<n;i++) k.in({at:[(i-(n-1)/2)*d/n,.21*h,a*.79]},()=>{
      k.box(1.34,1.14,1.28,"main",{at:[0,0,-.64]});
      k.gable(1.7,.76,1.66,"roof",{at:[0,1.14,-.7]});
      for(const s of [-1,1]) brace(k,s*.85,1.13,0,1.9,.14,.11);
      bar(k,1.45,.1,.22,0,0,0);
      bar(k,1,.86,.12,0,.14,0); bar(k,.78,.66,.07,0,.24,.07,"dark");
      bar(k,.065,.7,.08,0,.22,.11,"main");
    });
  },Math.PI/2);
}
export default {
  names:{base:"毛石矮台",wall:"雙斜撐粉牆",window:"花箱雙扇窗",door:"雨棚圓木門",arcade:"彎撐木騎樓",column:"叉撐方木柱",roof:"露梁老虎窗頂",crown:"挑梁木鐘樓",ornament:"日扇八芒星",landmark:"三挑木街屋",prop1:"吊牌桶攤",prop2:"載桶木推車"},
  base(k,{w,d,h,plain}) {
    k.box(w+.39,h*.85,d+.39,"second",{surf:"rubble",shade:.67,top:1.1});
    k.box(w+.52,h*.15,d+.52,"second",{at:[0,h*.85,0]});
    k.around(4,0,i=>{
      const a=i%2?d:w,b=i%2?w:d,n=Math.ceil(a/2.6);
      for(let j=0;j<n;j++) k.box(.39,h*.84,.23,"second",{at:[a*((j+.5)/n-.5),0,b/2+.21],surf:"rubble",shade:.78});
    });
    if(!plain) k.steps(3,h,1.73,"second",{at:[0,0,d/2+.26]});
  },
  wall(k) {
    panel(k);
    k.mirror(()=>brace(k,.1,.15,1.21,.78,.29));
  },
  window(k) {
    const o={w:1.93,h:1.87,y:1.09}; panel(k,o);
    k.pane(o,.09,"dark",{at:[0,0,-.09]}); k.frame(o,.14,.26,"trim",{at:[0,0,.27]});
    k.in({at:[0,o.y,.01]},()=>lattice(k,o.w,o.h,0));
    k.mirror(()=>{
      k.box(.63,1.91,.16,"accent",{surf:"plank",at:[1.45,1.07,.34]});
      for(const y of [1.25,2.7]) bar(k,.6,.09,.1,1.45,y,.43);
      brace(k,1.71,1.31,1.21,2.72,.44,.09);
    });
    k.box(2.29,.31,.47,"wood",{at:[0,.79,.48]});
    for(let i=-3;i<=3;i++) {
      k.ball(.203,"plant",{at:[i*.29,1,.51],n:6});
      k.ball(.102,i%2?"roof":"main",{at:[i*.29,1.23,.6],n:6});
    }
  },
  door(k) {
    const o={w:1.92,h:2.91,y:0,shape:"round"}; panel(k,o);
    k.pane(o,.16,"wood",{surf:"plank",shade:1.45,at:[0,0,.1]});
    k.frame(o,.17,.24,"trim",{at:[0,0,.29]});
    for(const y of [.34,1.82]) bar(k,1.73,.12,.09,0,y,.22,"metal");
    k.ring(.12,.034,"metal",{at:[.59,1.09,.2]});
    k.ring(.29,.065,"trim",{at:[0,2.29,.21]});
    k.tube(.26,.26,.07,"accent",{at:[0,2.29,.18],turn:[Math.PI/2,0,0]});
    k.box(3,.17,.87,"roof",{at:[0,3.24,.61],turn:[.42,0,0],mid:true});
    k.mirror(()=>k.beam([1.24,2.45,.25],[1.24,3.05,.88],.15,"trim"));
  },
  arcade(k) {
    k.mirror(()=>{
      k.box(.6,.51,.85,"second",{at:[1.67,0,0]});
      k.box(.38,3.27,.54,"wood",{at:[1.67,.51,0]});
      k.slab([[.36,3.71],[.7,3.51],[1.06,3.18],[1.31,2.72],[1.51,2.06],[1.66,2.08],[1.56,2.89],[1.25,3.39],[.99,3.71]],.4,"wood");
      bar(k,.54,.17,.68,1.65,2.01,0);
    });
    k.box(4,.34,.73,"trim",{at:[0,3.66,0]});
  },
  column(k) {
    k.box(.85,.54,.85,"second"); k.box(.49,3.22,.49,"trim",{at:[0,.54,0]});
    k.around(4,0,()=>k.beam([0,2.71,.16],[0,3.8,.55],.18,"wood"));
    for(const y of [.54,2.59]) k.box(.61,.17,.61,"wood",{at:[0,y,0],shade:1.4});
    k.box(1.29,.27,1.29,"trim",{at:[0,3.73,0]});
  },
  roof(k,{w,d}) { attic(k,w,d); },
  crown(k) {
    k.box(4.15,.27,4.15,"trim");
    k.box(4.61,2.76,4.61,"main",{at:[0,.27,0]});
    for(const y of [.28,1.1,2.87]) k.box(4.83,.19,4.83,"trim",{at:[0,y,0]});
    k.around(4,2.32,()=>{
      for(let i=-2;i<=2;i++) {
        bar(k,.18,2.64,.19,i*1.05,.32,0);
        bar(k,.25,.23,.5,i*.89,.02,-.12);
        if(i<2) brace(k,i*1.05,.44,(i+1)*1.05,1.14,.04);
      }
      for(const x of [-1.57,-.52,.52,1.57]) {
        const o={x,y:1.44,h:1.24,w:.66,shape:"round"};
        k.pane(o,.08,"dark"); k.frame(o,.075,.2,"trim",{bevel:0});
        if(Math.abs(x)<1) {
          bar(k,.06,.35,.09,x,2.35,.07,"metal");
          k.lathe([[.25,1.81],[.17,1.96],[.13,2.28],[.04,2.4]],"second",{n:8,at:[x,0,.04],surf:"metal",shade:1.4});
          k.ball(.077,"second",{n:6,at:[x,1.7,.06]});
        }
      }
    });
    k.hip(5.16,1.31,5.16,"roof",{flat:.57,at:[0,3.06,0]});
    k.tube(.035,1.61,4.82,"roof",{n:8,at:[0,4.37,0]});
    k.ball(.21,"metal",{at:[0,9,0]});
  },
  ornament(k) {
    k.box(2,2,.14,"main",{at:[0,-1,.07]});
    for(let i=0;i<4;i++) k.in({turn:[0,0,i*Math.PI/2]},()=>{
      bar(k,2.14,.15,.26,0,.92,.14);
      for(let j=-2;j<=2;j++) k.box(.077,.46,.1,"accent",{at:[.87,.87,.16],turn:[0,0,2.35+j*.31]});
    });
    for(let i=0;i<8;i++) k.in({turn:[0,0,i*Math.PI/4]},()=>{
      k.slab([[0,.08],[.17,.39],[0,.87],[-.17,.39]],.17,"accent",{at:[0,0,.2]});
    });
    k.ring(.23,.05,"trim",{at:[0,0,.3]});
  },
  landmark(k) {
    for(let j=0;j<3;j++) {
      const a=2.93+j*.35,y=j*3.5;
      k.box(2*a,3.5,2*a,j?"main":"second",{at:[0,y,0]});
      k.box(2*a+.49,.23,2*a+.49,"trim",{at:[0,y+3.27,0]});
      k.around(4,a,f=>k.in({at:[0,y,0]},()=>{
        bar(k,a*2,.15,.24,0,.86,0);
        for(let i=-2;i<=2;i++) {
          const x=i*a*.46;
          bar(k,.17,3.32,.26,x,0,.01);
          bar(k,.24,.28,.64,x,3,.18);
          if(i===2) continue;
          const b=x+a*.46;
          brace(k,x,.13,b,.87,.04);
          if(i===-2||i===1) {
            brace(k,x,.98,b,3.27,.05); brace(k,b,.98,x,3.27,.08);
          } else {
            bar(k,1.09,1.77,.19,(x+b)/2,1.24,0);
            bar(k,.88,1.52,.1,(x+b)/2,1.36,.1,"dark");
            bar(k,.06,1.53,.1,(x+b)/2,1.36,.16,"main");
            bar(k,.88,.067,.09,(x+b)/2,2.19,.18,"main");
          }
        }
        if(!j&&!f) {
          bar(k,2.94,3.21,.37,0,0,.21,"main");
          k.in({at:[0,0,.41],scale:.78},()=>this.door(k));
          k.in({at:[2.37,1.31,.1],turn:[0,-.65,0]},()=>sign(k));
        }
        if(j&&!f) {
          bar(k,3.01,.25,.46,0,1.03,.18,"accent");
          for(let m=-4;m<=4;m++) k.ball(.18,m%2?"plant":"roof",{at:[m*.31,1.21,.26],n:6});
        }
      }));
    }
    k.in({at:[0,10.5,0]},()=>attic(k,7.26,7.26));
  },
  prop1(k) {
    k.box(2.89,.28,1.52,"wood"); bar(k,.18,3.02,.2,-1.24,0,-.56);
    k.in({at:[-1.23,1.23,-.56]},()=>sign(k));
    for(const x of [-.85,0,.85]) barrel(k,x,.28,.14,.88);
  },
  prop2(k) {
    k.box(1.61,.17,1.95,"wood",{at:[0,.61,-.39]});
    bar(k,2.34,.16,.16,0,.54,-.36);
    k.mirror(()=>{
      bar(k,.12,.52,1.96,.76,.78,-.39);
      k.beam([.57,.68,.38],[.57,.96,1.62],.12,"wood");
      k.in({at:[1,.65,-.36],turn:[0,Math.PI/2,0]},()=>{
        k.tube(.15,.15,.42,"metal",{at:[0,0,-.21],turn:[Math.PI/2,0,0]});
        k.ring(.58,.068,"metal",{square:true,d:.14,n:16});
        for(let i=0;i<5;i++) k.box(.074,1.12,.09,"wood",{mid:true,turn:[0,0,i*Math.PI/5]});
      });
    });
    for(const z of [-.83,.06]) barrel(k,0,.78,z,.91);
  }
};
