(() => {
  const F = globalThis.FORGE;
  const pi = Math.PI, signs = [-1, 1];
  const part = (slot, id, name, side, build) => F.part("staff", slot, id, {name, side, build});

  // Draft in millimetres. Kit applies scale before translation.
  const at = (x, y, z, opts) => ({s:.001, x:x/1000, y:y/1000, z:z/1000, ...opts});
  const turn = (k, mat, profile, seg=10, opts) =>
    k.lathe(mat, profile, {axis:"y", s:.001, seg, ...opts});
  const band = (k, mat, y, r, h, seg=10) => turn(k, mat, [[y-h/2,r],[y+h/2,r]], seg);
  const plate = (k, mat, outline, depth, bevel, z=0, dir=1) =>
    k.prism(mat, outline.map(([x,y]) => [dir*x,y]), depth, at(0,0,z,{bevel}));
  const path = (k, mat, pts, r, sides=5) => k.tube(mat, pts, r, {s:.001,sides});
  const disc = (k, mat, x,y,z,r,h,seg=10) => k.cyl(mat,r,r,h,at(x,y,z,{axis:"z",seg}));
  const jewel = (k, x,y,z,r,h,rz=0) => k.gem("crystal",r,h,at(x,y,z,{rz}));
  const script = (k, x,y,z,w,h,n,rz=pi/2) => k.both(() =>
    k.runes(w,h,at(x,y,z+0.8,{n,rz})));
  // Elliptical sections following a bent spine, [height, offset, width radius, depth radius].
  function carapace(k, mat, sections, seg=10, dir=1) {
    k.loft(mat, sections.map(([y,x,a,b]) => [y,Array.from({length:seg}, (_,i) => {
      const t = 2*pi*i/seg;
      return [-dir*(x+a*Math.cos(t)),b*Math.sin(t)];
    })]), {s:.001,rz:pi/2});
  }
  function orbit(k, y, radius, wire, opts={}) {
    k.ring("bronze",radius,wire,at(0,y,0,{axis:"z",seg:24,sides:4,...opts}));
  }

  part("head","flux","極光裂叉","tech", k => {
    turn(k,"dark",[[-26,32],[12,36],[55,70],[95,54]],12);
    band(k,"trim",5,40,13);
    band(k,"glow",16,44,6);
    plate(k,"dark",[[-151,157],[-73,46],[73,46],[151,157],[128,191],[65,116],[-65,116],[-128,191]],100,12);
    for (const d of signs) {
      plate(k,"trim",[[112,155],[143,117],[202,173],[201,364],[154,468],[121,414]],88,9,0,d);
      plate(k,"dark",[[101,200],[136,155],[146,416],[121,406],[101,365]],99,8,0,d);
      plate(k,"glow",[[114,198],[125,181],[131,389],[116,365]],102,2,0,d);
      plate(k,"shell",[[135,192],[179,144],[225,210],[214,346],[150,515],[135,514],[152,354]],122,12,0,d);
      plate(k,"shell",[[9,39],[69,38],[157,126],[120,175],[52,104],[9,99]],128,9,0,d);
      k.both(() => {
        plate(k,"dark",[[166,220],[199,205],[192,332],[168,384]],8,2,62,d);
        for(let i=0;i<5;i++)
          k.box("trim",21,8,6,at(d*(182-i),241+19*i,67,{rz:d*.32}));
        for(const [x,y] of [[70,72],[118,128],[180,188],[169,416]])
          disc(k,"trim",d*x,y,62,7,9,6);
        path(k,"glow",[[d*27,91,64],[d*54,91,64],[d*109,148,64]],3,4);
      });
      k.cyl("dark",33,33,38,at(d*104,288,0,{seg:12}));
      k.cyl("glow",23,23,10,at(d*86,288,0));
    }
    // Magnetic spindle through the spherical containment cage.
    k.cyl("glow",5,5,178,at(0,288,0,{seg:6}));
    band(k,"trim",288,8,142,8);
    k.ball("glow",59,at(0,288,0,{seg:14,rows:8}));
    for(const d of signs) {
      k.ring("trim",69,6,at(0,288,0,{ry:d*.64,seg:18,sides:4}));
      k.cyl("shell",24,24,15,at(d*58,288,0));
    }
    k.both(()=>k.box("dark",94,32,18,at(0,68,68,{bevel:4})));
    script(k,0,68,77,84,19,4,0);
  });

  part("head","iris","淵瞳","tech", k => {
    turn(k,"trim",[[-25,31],[14,40],[67,35]]);
    band(k,"glow",8,41,7);
    carapace(k,"dark",[[19,0,37,34],[65,-10,83,66],[146,-17,145,96],
      [234,0,158,109],[299,15,124,82],[350,22,68,40],[359,24,8,8]],12);
    for(const d of signs) {
      const high = d<0;
      carapace(k,"dark",[[53,20,38,39],[108,90,67,70],[192,151,70,84],
        [278,187,55,63],[345,192,42,49],[high?421:390,high?165:176,29,29],
        [high?486:420,high?108:144,15,14],[high?536:439,high?16:103,2,2]],10,d);
      carapace(k,"trim",[[111,121,26,34],[177,188,42,62],[263,220,34,49],
        [335,226,19,29],[381,207,2,3]],8,d);
      k.both(()=>{
        for(let i=0;i<4;i++){
          const y=134+i*39;
          path(k,i===2?"shell":"dark",[[d*(87+14*i),y-42,44],[d*(132+15*i),y,78-i*4],
            [d*(183+15*i),y+23,57-i*4],[d*(211+11*i),y+58,12]],[7,13,11,3]);
        }
        path(k,"glow",[[d*103,119,45],[d*151,196,83],[d*178,272,64],
          [d*183,341,48],[d*171,384,22]],[3,5,5,4,2]);
      });
    }
    k.both(()=>{
      disc(k,"dark",0,235,88,113,52,20);
      k.ring("trim",99,14,at(0,235,114,{axis:"z",seg:18,sides:5}));
      disc(k,"glow",0,235,116,87,9,20);
      k.lathe("dark",[[118,74],[132,68],[148,44],[150,26]],at(0,235,0,{axis:"z",seg:16}));
      disc(k,"glow",0,235,150,23,6,14);
      k.box("trim",79,24,40,at(0,99,82,{bevel:5}));
    });
    script(k,0,99,102,66,16,4,0);
  });

  part("head","relic","斷日神碑","rune", k => {
    turn(k,"bronze",[[-24,32],[14,40],[40,76],[57,76]],8);
    plate(k,"stone",[[-55,28],[55,28],[55,91],[85,91],[85,155],[64,171],
      [64,366],[43,387],[-43,387],[-64,366],[-64,171],[-85,155],[-85,91],[-55,91]],118,9);
    for(const [y,w,h] of [[62,148,18],[112,208,20],[159,155,13],[351,162,18],[389,194,28]])
      k.box("bronze",w,h,140,at(0,y,0,{bevel:5}));
    k.both(()=>{
      plate(k,"bronze",[[-31,176],[31,176],[31,314],[0,341],[-31,314]],14,4,63);
      for(const d of signs) path(k,"glow",[[d*45,180,59],[d*45,320,59],[d*31,335,59]],3);
    });
    script(k,0,251,70,135,36,4);
    script(k,0,389,70,149,18,7,0);
    for(const d of signs) {
      // Interrupted solar wheel with individually cut voussoirs.
      for(let i=0;i<5;i++){
        const a=-1.07+i*.51;
        const point=(r,t)=>[r*Math.cos(t),280+r*Math.sin(t)];
        const sector=(r,R,h)=>[point(r,a-h),point(R,a-h),point(R,a),point(R,a+h),point(r,a+h),point(r,a)];
        plate(k,"stone",sector(171, i===2?260:234,.222),90,6,0,d);
        plate(k,"bronze",sector(180,194,.225),99,3,0,d);
        plate(k,"glow",sector(196,203,.26),56,0,0,d);
        script(k,d*213*Math.cos(a),280+213*Math.sin(a),45,i===0?24:54,21,i===0?1:2,pi/2+d*a);
      }
      jewel(k,d*121,282,0,26,135,d*.12);
      plate(k,"stone",[[25,419],[78,418],[78,462],[50,462],[50,495],[25,506]],78,5,0,d);
    }
    jewel(k,0,473,0,34,144);
    band(k,"glow",410,33,17,8);
  });

  part("head","orrery","天球儀","rune", k => {
    turn(k,"bronze",[[-26,32],[20,35],[47,75],[60,73],[78,43],[132,18]],12);
    band(k,"glow",36,62,7);
    const y=269;
    orbit(k,y,216,16,{wide:2.5,seg:32});
    orbit(k,y,187,7,{seg:28});
    for(const d of signs) {
      orbit(k,y,158,9,{rx:d*.96,wide:1.8});
      k.cyl("bronze",13,13,92,at(d*205,y,0));
      jewel(k,d*242,y,0,25,70,pi/2);
      k.both(()=>{
        path(k,"bronze",[[0,63,21],[d*69,127,45],[d*116,229,53],
          [d*107,348,48],[d*66,421,33],[0,494,12]],[13,9,7,8,10,6],6);
        disc(k,"bronze",d*216,y,27,29,22);
        disc(k,"crystal",d*216,y,39,18,9);
      });
    }
    for(let i=0;i<16;i++){
      const a=i*pi/8;
      if(i%4===0 || i===11 || i===13) continue;
      script(k,214*Math.cos(a),y+214*Math.sin(a),16*2.5/Math.sqrt(2),54,14,3,pi/2+a);
    }
    jewel(k,0,270,0,83,334);
    turn(k,"bronze",[[415,11],[452,23],[484,27],[511,9]],8);
    jewel(k,0,510,0,21,76);
    k.ring("glow",81,5,at(0,246,0,{axis:"y",sides:4,seg:16}));
  });

  function spine(k, mat, seg=10) {
    turn(k,mat,[[-820,30],[-761,30],[-716,21],[-185,21],[-155,25],
      [155,25],[185,21],[716,21],[761,30],[820,30]],seg);
    for(const d of signs) {
      band(k,mat==="stone"?"bronze":"dark",d*158,32,23,seg);
      band(k,"glow",d*174,28,7,seg);
    }
  }
  function twist(k, mat, y0,y1,r,w,turns,steps,phase=0) {
    path(k,mat,Array.from({length:steps+1},(_,i)=>{
      const t=i/steps, a=phase+t*turns*2*pi;
      return [r*Math.cos(a),y0+(y1-y0)*t,r*Math.sin(a)];
    }),w,4);
  }

  part("shaft","relay","脈衝導軌","tech", k=>{
    spine(k,"dark");
    twist(k,"trim",-148,148,25,3,5,40);
    for(const d of signs){
      const p=pts=>pts.map(([x,y])=>[x,d*y]);
      plate(k,"shell",p([[-27,192],[15,192],[37,241],[37,458],[10,544],[-27,514]]),62,7);
      plate(k,"trim",p([[-46,527],[-18,496],[24,533],[24,745],[-16,767],[-46,711]]),56,6);
      plate(k,"shell",p([[-54,551],[-33,525],[-22,554],[-22,721],[-54,672]]),71,6);
      band(k,"dark",d*740,37,34,8);
      band(k,"glow",d*761,35,7);
      k.both(()=>{
        plate(k,"dark",p([[-13,224],[11,246],[11,476],[-13,499]]),8,2,33);
        path(k,"glow",[[21,d*254,31],[21,d*449,31],[12,d*477,31]],3,4);
        for(let i=0;i<4;i++) k.box("dark",23,9,6,at(1,d*(579+i*24),29,{rz:d*.38}));
        for(const y of [243,478]) disc(k,"trim",-4,d*y,37,6,5,6);
      });
    }
    script(k,0,355,37,117,16,6);
  });

  part("shaft","sinew","脊髓藤","tech", k=>{
    spine(k,"dark",8);
    for(const d of signs){
      const sections=[[179,0,23,23],[231,11,32,35],[287,15,44,42],[359,7,33,37],
        [480,-9,22,24],[598,-13,35,37],[665,-11,52,48],[706,-8,43,41],[776,0,30,29]];
      carapace(k,"dark",sections.map(([y,x,a,b])=>[d*y,x,a,b]),10,d);
      for(let i=0;i<3;i++) {
        const y=d*(610+i*38);
        turn(k,"trim",[[y-14,40],[y,54],[y+11,44]],7,{x:-d*.011});
      }
      k.both(()=>{
        disc(k,"trim",d*15,d*285,37,32,19,8);
        disc(k,"glow",d*15,d*285,47,24,5,8);
        disc(k,"dark",d*15,d*285,51,15,5,8);
        path(k,"glow",[[d*16,d*320,34],[d*9,d*380,33],[-d*8,d*465,23],
          [-d*14,d*581,35],[-d*12,d*619,41]],4);
      });
      twist(k,"trim",-146,146,25,4,1.5,11,d*pi/2);
    }
    k.both(()=>k.box("shell",27,86,16,at(0,683,48)));
    script(k,0,683,56,70,16,4);
  });

  part("shaft","cairn","封印石柱","rune", k=>{
    spine(k,"stone",8);
    twist(k,"bronze",-152,152,25,5,4,32);
    for(const d of signs){
      for(let i=0;i<3;i++){
        const y=d*(282+184*i), w=[72,56,84][i];
        k.box("stone",w,165,w,at(0,y,0,{bevel:9}));
        script(k,0,y,w/2,133,29,4);
        for(const s of signs){
          k.box("bronze",w+8,18,w+8,at(0,y+s*76,0));
          if(i!==1) jewel(k,s*(w/2+13),y,0,12,92);
        }
        band(k,"glow",y+d*92,26,16,6);
      }
      band(k,"bronze",d*761,36,24,8);
    }
  });

  part("shaft","vesper","暮星聖枝","rune", k=>{
    spine(k,"dark");
    twist(k,"bronze",-148,148,25,3,3,24);
    for(const d of signs){
      turn(k,"bronze",[[d*180,27],[d*207,48],[d*253,29],[d*285,22]],8);
      band(k,"glow",d*220,45,8,8);
      jewel(k,0,d*486,0,39,316);
      for(let i=0;i<4;i++) {
        const a=i*pi/2;
        path(k,"bronze",[[23,253],[49,345],[62,494],[48,609],[21,721]].map(
          ([r,y])=>[r*Math.cos(a),d*y,r*Math.sin(a)]),[9,6,7,6,10],4);
      }
      for(const y of [370,572]) k.ring("bronze",53,7,at(0,d*y,0,{axis:"y",seg:10,sides:4}));
      k.both(()=>k.box("bronze",31,143,14,at(0,d*480,62,{bevel:4})));
      script(k,0,d*480,69,124,21,5);
      band(k,"bronze",d*728,35,33,7);
    }
  });

  part("foot","brake","磁煞錐","tech", k=>{
    turn(k,"dark",[[-235,17],[-175,35],[-83,45],[-27,33],[17,32]]);
    band(k,"trim",-26,41,21);
    band(k,"glow",-43,40,9);
    for(const d of signs){
      plate(k,"shell",[[11,-57],[44,-57],[81,-101],[46,-238],[29,-252],[27,-145],[11,-120]],80,7,0,d);
      k.both(()=>{
        plate(k,"dark",[[39,-90],[67,-106],[43,-192]],6,1,41,d);
        path(k,"glow",[[d*52,-114,44],[d*44,-155,44]],3,4);
        disc(k,"trim",d*32,-78,40,7,6,6);
      });
    }
    turn(k,"trim",[[-272,5],[-221,24],[-192,23]],8);
    band(k,"glow",-224,24,7);
    k.both(()=>k.box("dark",34,80,20,at(0,-101,44,{bevel:5})));
    script(k,0,-101,54,67,19,3);
  });

  part("foot","pod","螢蛹","tech", k=>{
    carapace(k,"dark",[[-237,19,7,7],[-212,11,49,48],[-162,4,76,67],[-113,0,67,63],
      [-64,0,37,41],[-24,0,30,30],[18,0,31,31]],12);
    band(k,"trim",-32,37,19);
    band(k,"glow",-47,36,7);
    for(const d of signs) {
      carapace(k,"trim",[[-257,4,2,3],[-215,51,16,23],[-167,70,19,32],
        [-102,53,18,24],[-65,28,9,11]],8,d);
    }
    k.both(()=>{
      disc(k,"trim",4,-157,57,52,22,16);
      disc(k,"glow",4,-157,69,42,6,16);
      disc(k,"dark",4,-157,74,26,8,12);
      disc(k,"glow",4,-157,79,12,4);
      k.box("shell",57,23,22,at(0,-89,52,{bevel:4}));
    });
    script(k,0,-89,63,47,14,3,0);
  });

  part("foot","seal","山門印","rune", k=>{
    turn(k,"bronze",[[-85,57],[-35,35],[17,32]],8);
    band(k,"glow",-44,43,8,8);
    plate(k,"stone",[[-43,-56],[43,-56],[43,-88],[67,-88],[67,-164],[93,-164],
      [93,-214],[-93,-214],[-93,-164],[-67,-164],[-67,-88],[-43,-88]],110,8);
    for(const [y,w] of [[-78,113],[-163,155],[-210,189]])
      k.box("bronze",w,16,122,at(0,y,0,{bevel:5}));
    script(k,0,-124,55,110,33,3,0);
    script(k,0,-187,55,142,18,7,0);
    for(const d of signs){
      jewel(k,d*84,-124,0,14,61);
      k.box("glow",27,12,58,at(d*57,-222,0));
      k.box("stone",47,36,87,at(d*57,-244,0,{bevel:7}));
    }
    jewel(k,0,-242,0,25,72);
  });

  part("foot","drop","星淚墜","rune", k=>{
    turn(k,"bronze",[[-97,12],[-50,46],[-33,45],[-15,31],[16,31]],8);
    band(k,"glow",-28,43,7,8);
    jewel(k,0,-164,0,46,209);
    orbit(k,-141,85,9,{wide:2,seg:20});
    for(const d of signs) {
      k.both(()=>path(k,"bronze",[[0,-46,24],[d*38,-75,32],[d*57,-137,28],
        [d*43,-199,20],[0,-254,8]],[6,5,5,7,4]));
      jewel(k,d*84,-141,0,14,54);
    }
    k.both(()=>k.box("bronze",32,99,16,at(0,-144,49,{bevel:5})));
    script(k,0,-144,57,85,21,4);
    band(k,"bronze",-248,16,14,8);
  });
})();
