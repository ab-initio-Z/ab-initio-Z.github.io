(() => {
  const F = globalThis.FORGE;
  const pi = Math.PI;
  // At each orbital station local y is radial and z follows the tangent.
  function station(a, r, x = 0, t = 0) {
    return { x, y:r*Math.cos(a)-t*Math.sin(a), z:r*Math.sin(a)+t*Math.cos(a), rx:a };
  }
  function outward(k,a,r,x,w,h) {
    k.runes(w,h,{...station(a,r,x),rx:a-pi/2});
  }

  F.part("aura","aura","relay",{ name:"光軌陣列", side:"tech", build(k) {
    k.ring("glow",.862,.017,{seg:48,sides:4,wide:2});
    for(let i=0;i<8;i++) {
      const a=i*pi/4;
      const arc={start:a-.31,arc:.62,seg:4,sides:4};
      k.ring("dark",.883,.045,{...arc,wide:3});
      k.ring("shell",.923,.048,{...arc,wide:2.8,x:-.018,arc:.46});
      k.ring("glow",.887,.016,{...arc,x:.098,wide:1.7,arc:.49});
      k.box("trim",.214,.072,.096,station(a,.948));
      k.box("dark",.15,.016,.07,station(a,.983));
      if(i===2 || i===6) outward(k,a,.994,0,.128,.05);
      else for(const x of [-.043,0,.043]) k.box("glow",.013,.009,.05,station(a,.99,x));
      k.cyl("trim",.037,.03,.045,{...station(a,.884,.104,.185),seg:6});
    }
  }});

  F.part("aura","aura","wisp",{ name:"巡弋幽眼", side:"tech", build(k) {
    for(const a of [0,2*pi/3,-2*pi/3]) {
      const at=station(a,.89);
      const rings=[[-.31,.024,.035],[-.19,.08,.107],[-.034,.118,.155],
        [.093,.104,.127],[.169,.078,.078]];
      k.loft("dark",rings.map(([x,h,w])=>[x,Array.from({length:10},(_,j)=>
        [h*Math.cos(j*pi/5),w*Math.sin(j*pi/5)])]),at);
      k.pipe("trim",.084,.063,.064,{...station(a,.89,.185),seg:10});
      k.lathe("glow",[[.16,.062],[.214,.062],[.235,.032]],{...at,seg:10});
      k.cyl("dark",.024,.02,.014,{...station(a,.89,.236),seg:8});
      for(const s of [-1,1]) {
        k.tube("trim",[[.11,0,s*.075],[.042,.012,s*.159],[-.12,.023,s*.23],[-.29,.03,s*.265]],
          [.037,.051,.028,.003],{...at,sides:6});
        k.tube("glow",[[.045,.055,s*.158],[-.119,.046,s*.23],[-.25,.036,s*.258]],
          [.011,.008,.002],{...at,sides:4});
      }
      k.prism("dark",[[-.156,.065],[.086,.072],[.047,.127],[-.126,.127]],.096,{...at,bevel:.009});
      outward(k,a,1.02,-.04,.14,.055);
      for(const x of [-.207,-.17]) k.pipe("trim",x < -.19 ? .099 : .119,.063,.021,{...station(a,.89,x),seg:8});
      k.cyl("shell",.043,.055,.043,{...station(a,.89,-.28),seg:8});
    }
  }});

  F.part("aura","aura","edict",{ name:"八方鎮令", side:"rune", build(k) {
    k.ring("glow",.879,.019,{seg:40,sides:4});
    for(const x of [-.092,.092]) k.ring("bronze",.883,.023,{x,seg:32,sides:4});
    for(let i=0;i<8;i++) {
      const a=i*pi/4;
      k.prism("stone",[[-.205,.83],[-.163,.785],[.148,.785],[.21,.837],
        [.21,.956],[.15,.998],[-.162,.998],[-.205,.945]],.19,{rx:a,bevel:.016});
      for(const x of [-.139,.139]) k.box("bronze",.029,.248,.21,station(a,.891,x));
      outward(k,a,1.002,0,.231,.096);
      for(const s of [-1,1]) k.runes(.077,.077,{...station(a,.891,s>0 ? .213 : -.208),rx:0,ry:s*pi/2});
      k.gem("crystal",.066,.282,{...station(a+pi/8,.89),axis:"x"});
      k.gem("stone",.033,.104,station(a+pi/8,.978,.035));
    }
  }});

  F.part("aura","aura","comet",{ name:"星雨晶冠", side:"rune", build(k) {
    for(let i=0;i<6;i++) {
      const a=i*pi/3, dir=i%2 ? -1 : 1;
      const at=station(a,.898);
      k.gem("crystal",.117,.73,{...at,axis:"x"});
      k.pipe("bronze",.132,.092,.058,{...at,seg:8});
      k.ring("bronze",.136,.011,{...at,x:.014,seg:12,sides:4});
      k.prism("dark",[[-.17,.045],[.17,.045],[.102,.146],[-.102,.146]],.086,{...at,bevel:.009});
      outward(k,a,1.047,0,.175,.062);
      for(const s of [-1,1]) {
        k.tube("bronze",[[s*.29,0,0],[s*.16,-.036,.132*dir],[0,-.049,.216*dir]],
          [.009,.017,.006],{...at,sides:5});
      }
      k.gem("glow",.058,.31,{...station(a,.846,0,.216*dir),axis:"x"});
      k.gem("crystal",.052,.316,{...station(a+pi/6,.896,dir*.086),axis:"z"});
      k.gem("glow",.029,.176,{...station(a+pi/6,.91,-dir*.089),axis:"z"});
    }
  }});
})();
