// 深藍石材中的金管，把光引向晶核與渾天儀。
const P=Math.PI, flat=[P/2,0,0];
function band(k,r,t,at,turn=flat,c="trim",d=t*2,n=24) {
  k.ring(r,t,c,{at,turn,square:true,d,n,bevel:0});
}
function meter(k,at,scale) {
  k.in({at,scale},()=>{
    k.tube(.92,.92,.42,"metal",{turn:flat,n:16});
    k.tube(.74,.74,.06,"main",{turn:flat,n:16,at:[0,0,.4]});
    k.ring(.56,.06,"accent",{arc:P,n:10,at:[0,0,.48]});
    k.beam([-.12,-.16,.51],[.42,.51,.51],.1,"glow");
    k.ball(.15,"trim",{at:[0,-.15,.5],n:6});
  });
}
function valve(k,at,r) {
  k.in({at,scale:r},()=>{
    k.tube(.24,.24,.9,"trim",{turn:flat,n:8});
    k.ring(.85,.13,"metal",{at:[0,0,.75],n:12});
    for(let i=0;i<3;i++) k.box(.12,1.7,.14,"trim",{at:[0,0,.75],turn:[0,0,i*P/3],mid:true});
  });
}
function panel(k,o) {
  k.wall(4,4,.5,"main",{openings:o?[o]:[]});
  k.box(4,.26,.26,"second",{at:[0,3.74,.3]});
  k.box(4,.065,.18,"metal",{at:[0,3.66,.29]});
  k.mirror(()=>{
    k.pipe([[1.77,0,.28],[1.77,.85,.32],[1.5,1.26,.33],[1.5,2.83,.33],[1.77,3.27,.32],[1.77,3.8,.29]],.095,"trim",{n:18});
    for(const y of [.18,3.4]) k.tube(.155,.155,.22,"metal",{at:[1.77,y,.3],n:8});
    k.tube(.135,.135,.52,"accent",{at:[1.5,1.74,.33],n:8});
  });
}
function armillary(k,at,scale,large=false) {
  k.in({at,scale},()=>{
    k.tube(.045,.07,4.9,"metal",{at:[0,-2.45,0]});
    k.tube(0,.15,.86,"trim",{at:[0,2.34,0]});
    k.ball(.78,"glow",{at:[0,-.78,0],n:20});
    const angles=[[0,0,0],[.56,1.16,0],[1.24,-.32,0],[.82,-.94,0],[1.68,.24,0]];
    angles.slice(0,large?5:3).forEach((turn,i)=>{
      const r=2.2-i*.25;
      // 每一圈各有一對穿過球心的軸銷
      if(i) k.in({turn},()=>k.tube(.033,.033,2*r,"metal",{mid:true,n:6,turn:[0,0,i*1.34]}));
      k.in({turn},()=>{
        band(k,r,.066,[0,0,0],[0,0,0],"trim",.17,32);
        for(let j=0;j<12;j++) k.in({turn:[0,0,j*P/6]},()=>{
          if(j%3===0) k.ball(.142,"accent",{at:[0,r-.142,0],n:6});
          else k.box(.055,.23,.2,"metal",{at:[0,r-.14,0],bevel:0});
        });
      });
    });
  });
}
export default {
  names:{base:"光脈石階",wall:"雙管測能牆",window:"六角晶窗",door:"光環傳送門",arcade:"垂晶金環廊",column:"光芯導柱",roof:"集能金肋頂",crown:"三環天儀",ornament:"八芒法陣",landmark:"五環聚能天儀",prop1:"調能閥表",prop2:"晶芯燈柱"},
  base(k,{w,d,h,plain}) {
    k.box(w,h,d,"main"); k.box(w+.5,h*.2,d+.5,"second",{at:[0,h*.72,0]});
    k.box(w+.26,h*.065,d+.26,"trim",{at:[0,h*.12,0]});
    k.around(4,0,i=>{
      const l=i%2?d:w,z=(i%2?w:d)/2,n=Math.ceil(l/3);
      k.box(l,.1,.085,"accent",{at:[0,.44*h,z]});
      for(let j=0;j<n;j++) k.in({at:[((j+.5)/n-.5)*l,.49*h,z],scale:[1,h,1]},()=>{
        k.box(.32,.32,.14,"trim",{mid:true,turn:[0,0,P/4],bevel:0});
        k.box(.19,.19,.12,"glow",{at:[0,0,.05],mid:true,turn:[0,0,P/4],bevel:0});
      });
    });
    if(!plain) k.steps(3.24,h,1.99,"second",{at:[0,0,d/2]});
  },
  wall(k) {
    panel(k);
    k.box(4,.38,.22,"second",{at:[0,0,.25]});
    for(const y of [.58,3.35]) {
      k.box(3.48,.075,.11,"metal",{at:[0,y,.3]});
      meter(k,[0,y+.03,.26],.28);
    }
  },
  window(k) {
    const o={shape:"circle",w:2.22,h:2.22,y:.89,points:Array.from({length:6},(_,i)=>[1.16*Math.cos(P/6+i*P/3),1.11+1.16*Math.sin(P/6+i*P/3)])};
    panel(k,o); k.pane(o,.1,"glow",{shade:.59,top:1.1});
    for(const [r,t,z,c] of [[1.15,.16,.27,"trim"],[.87,.04,.12,"accent"]])
      band(k,r,t,[0,2,z],[0,0,P/6],c,.22,6);
    k.box(.075,2.68,.11,"metal",{at:[0,.66,.1]});
    band(k,.32,.08,[0,2,.18],[0,0,P/6],"trim",.15,6);
  },
  door(k) {
    const o={w:1.88,h:2.93,shape:"round"};
    panel(k,o); k.pane(o,.1,"dark");
    k.tube(1.32,1.32,.19,"accent",{at:[0,1.54,.14],turn:flat,n:32});
    k.tube(1.08,1.08,.08,"glow",{at:[0,1.54,.31],turn:flat,n:32,shade:.46,top:1.1});
    for(let i=0;i<3;i++) k.ring(.9-i*.18,.035,"accent",{at:[0,1.54,.37],arc:4.6,turn:[0,0,i*2],n:20});
    k.box(1.85,.1,.46,"trim",{at:[0,.26,.48]});
    for(const r of [1.13,1.41]) band(k,r,.096,[0,1.54,.38],[0,0,0],"trim",.25);
    for(let i=0;i<8;i++) k.in({at:[0,1.54,.46],turn:[0,0,i*P/4]},()=>k.crystal(.49,.13,"glow",{at:[0,1.08,0]}));
    k.box(2.45,.26,.86,"second",{at:[0,0,.47]});
  },
  arcade(k) {
    k.box(4,.28,.8,"second",{at:[0,3.72,0]});
    k.mirror(()=>{
      k.tube(.24,.32,3.74,"main",{at:[1.61,0,0]});
      for(const y of [0,1.93,3.53]) k.tube(.38,.38,.2,"trim",{at:[1.61,y,0]});
      for(const z of [-.27,.27]) k.tube(.083,.083,3.6,"metal",{at:[1.61,.1,z],n:8});
    });
    for(const r of [1.34,1.58]) k.ring(r,.105,"trim",{arc:P,square:true,d:.52,at:[0,2.05,0],bevel:0,n:16});
    k.tube(.045,.045,.55,"metal",{at:[0,3.19,0]});
    k.crystal(.84,.28,"glow",{at:[0,3.46,0],turn:[P,0,0]});
    band(k,.34,.066,[0,3.19,0]);
  },
  column(k) {
    k.tube(.28,.28,3.4,"glow",{at:[0,.3,0],shade:.66,top:1});
    k.around(6,.32,()=>k.tube(.072,.072,3.26,"accent",{at:[0,.37,0],surf:"glass",n:6}));
    for(const y of [0,3.47]) k.tube(.57,.57,.53,"main",{at:[0,y,0],n:8});
    for(const y of [.45,.98,2.88,3.42]) k.tube(.47,.47,.14,"trim",{at:[0,y,0]});
    valve(k,[0,.73,.27],.33);
  },
  roof(k,{w,d}) {
    const h=Math.min(5,Math.min(w,d)*.6),x=w/2+.52,z=d/2+.52;
    k.hip(x*2,h,z*2,"roof",{flat:.3});
    k.box(x*2+.1,.17,z*2+.1,"trim");
    k.around(4,0,i=>{
      const a=i%2?z:x,b=i%2?x:z,n=Math.ceil(a/1.6);
      for(let j=0;j<n;j++) {
        const u=a*(2*j/n-1);
        k.beam([u,0,b],[u*.3,h,b*.3],.13,"trim");
      }
    });
    k.tube(.55,.87,.46,"second",{at:[0,h,0]});
    band(k,1.2,.09,[0,h+.65,0]);
    k.around(4,.46,()=>k.beam([0,h+.24,0],[0,h+.65,.74],.11,"trim"));
    k.crystal(1.28,.35,"glow",{at:[0,h+.38,0]});
  },
  crown(k) {
    k.box(4.42,.34,4.42,"second"); k.hip(4.2,1.3,4.2,"main",{flat:.5,at:[0,.34,0]});
    k.tube(.76,1.18,.7,"trim",{at:[0,1.64,0]});
    k.tube(.36,.66,.69,"second",{at:[0,2.34,0]});
    k.around(4,0,()=>{
      k.pipe([[0,.28,1.92],[0,.62,1.9],[0,1.63,1.13],[0,2.26,.69]],.09,"metal");
      k.tube(.21,.3,.56,"second",{at:[0,.34,1.93],n:8});
      k.crystal(.78,.18,"accent",{at:[0,.9,1.93]});
    });
    band(k,.83,.08,[0,2.37,0]);
    armillary(k,[0,5.27,0],1.05);
  },
  ornament(k) {
    k.tube(1.04,1.04,.12,"main",{n:32,turn:flat});
    band(k,1,.064,[0,0,.14],[0,0,0],"trim",.18,32);
    for(const r of [.89,.46,.21]) band(k,r,.034,[0,0,.16],[0,0,0],"accent",.12);
    for(const a of [0,P/4]) band(k,.8,.063,[0,0,.21+a*.06],[0,0,a],"accent",.12,4);
    k.crystal(.31,.16,"accent",{at:[0,0,.1],turn:flat});
  },
  landmark(k) {
    k.tube(4.85,5.45,.72,"second",{n:16});
    k.tube(2.4,4.45,1.6,"main",{at:[0,.72,0],n:16});
    k.lathe([[2.48,2.32],[1.26,3.4],[1.26,4.1],[2.14,4.68],[0,4.68]],"trim");
    k.around(8,4.5,()=>{
      k.tube(.44,.68,1.72,"main",{at:[0,.72,0],n:8});
      k.tube(.48,.48,.17,"trim",{at:[0,2.44,0],n:8});
      k.crystal(1.15,.32,"glow",{at:[0,2.61,0]});
      k.pipe([[0,2.18,0],[0,2.18,-1],[0,3.68,-2.14],[0,3.87,-3.37]],.15,"metal");
    });
    band(k,2.38,.13,[0,2.38,0]); band(k,1.36,.1,[0,3.57,0],flat,"accent");
    armillary(k,[0,9.91,0],2.36,true);
  },
  prop1(k) {
    k.tube(.61,.82,.28,"main"); k.tube(.23,.29,1.9,"metal",{at:[0,.28,0]});
    k.tube(.46,.46,.66,"second",{at:[0,.68,0]});
    meter(k,[0,2.34,-.16],.67); valve(k,[0,1,.38],.54);
    k.pipe([[0,1.83,0],[-.74,1.6,0],[-.74,.57,0],[0,.35,0]],.11,"accent");
  },
  prop2(k) {
    k.tube(.36,.65,.6,"main"); k.tube(.14,.25,1.53,"trim",{at:[0,.6,0]});
    k.tube(.46,.16,.34,"second",{at:[0,2.13,0]});
    k.crystal(1.27,.36,"glow",{at:[0,2.47,0]});
    k.around(3,.38,()=>k.beam([0,2.39,0],[0,3.2,.16],.09,"metal"));
    for(const y of [2.46,3.16]) band(k,y<3?.43:.54,.055,[0,y,0]);
  }
};
