import * as THREE from "three";
import { Build, PALETTE as P, TAU, roughen } from "./kit.js";

const up = new THREE.Vector3(0,1,0);
const radial = (a,y) => {
  const w = Math.sqrt(1-y*y);
  return new THREE.Vector3(w*Math.sin(a),y,w*Math.cos(a));
};

// 相鄰地層共用邊界，讓沙灘隨經度起伏。
function globe(b,r,phase) {
  const rings = [];
  for (let j=0;j<=24;j++) {
    const row=[];
    for (let i=0;i<48;i++) {
      const a=i*TAU/48;
      const wave=.038*Math.sin(5*a+phase)+.023*Math.cos(9*a);
      const lat=(j-12)*Math.PI/24+wave*Math.max(0,1-Math.abs(j-10)/5);
      const v=radial(a,Math.sin(lat)).multiplyScalar(r);
      row.push(v.toArray());
    }
    rings.push(row);
  }
  for (const [lo,hi,c,t] of [[0,8,P.rockDark,P.rock],[8,11,P.woodLight,P.sand],
    [11,12,P.leafDark,P.grass],[12,24,P.grass,P.leafLight]]) {
    const points=[];
    for (let j=lo;j<hi;j++) for (let i=0;i<48;i++) {
      const k=(i+1)%48, a=rings[j], d=rings[j+1];
      if (j>0) points.push(...a[i],...a[k],...d[i]);
      if (j<23) points.push(...d[i],...a[k],...d[k]);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
    b.add(g,c,{top:t,at:[0,.45*r,0]});
  }
}

// 葉脊比葉緣高，葉尖向下彎。
function frond(length,lift) {
  const vertices=[], faces=[];
  for (let j=0;j<=5;j++) {
    const u=j/5, w=[.04,.29,.37,.32,.19,.009][j];
    for (let i=-1;i<=1;i++) {
      vertices.push(i*w, lift*u-2.5*u*u-Math.abs(i)*w*.48,u*length);
    }
    if (!j) continue;
    for (let k=j*3-3;k<j*3-1;k++) faces.push(k,k+3,k+1,k+1,k+3,k+4);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  g.setIndex([...faces,...faces.slice().reverse()]);
  return g;
}

export function island(random) {
  const b=new Build(), range=(lo,hi)=>lo+(hi-lo)*random();
  const r=range(7,13), phase=random()*TAU;
  globe(b,r,phase);
  const occupied=[];
  function site(size,lo,hi) {
    for (let i=0;i<60;i++) {
      const n=radial(random()*TAU,range(lo,hi));
      if (occupied.some(o=>o.n.distanceTo(n)*r < size+o.size)) continue;
      occupied.push({n,size});
      const q=new THREE.Quaternion().setFromUnitVectors(up,n);
      q.multiply(new THREE.Quaternion().setFromAxisAngle(up,random()*TAU));
      const pos=n.clone().multiplyScalar(r-.085);
      pos.y+=.45*r;
      return new THREE.Matrix4().makeRotationFromQuaternion(q).setPosition(pos);
    }
  }
  function rock(matrix,x,y,z,w,h,d) {
    const g=roughen(new THREE.IcosahedronGeometry(1,h>2?2:1),.046,random()*100);
    b.add(g,P.rockDark,{matrix,at:[x,y,z],scale:[w,h,d],top:random()<.8?P.rock:P.sand});
  }
  const crags=4+Math.floor(random()*4);
  for (let i=0;i<crags;i++) {
    const w=range(1.87,2.71), h=range(3.4,5.68);
    const m=i<2?site(w,-.52,-.36):site(w,-.23,.98);
    if (!m) continue;
    rock(m,0,.12,0,w,h,w*.86);
    rock(m,w*.76,-.07,w*.28,w*.61,h*.56,w*.62);
    rock(m,-w*.66,-.14,-w*.47,w*.54,h*.39,w*.52);
  }
  // 取水面切過的三角形邊，並涵蓋晃動時的最高與最低水位。
  let collision=0;
  for (const g of b.solid) {
    const p=g.attributes.position;
    for (let i=0;i<p.count;i++) {
      const k=i%3===2?i-2:i+1, y=p.getY(i), end=p.getY(k);
      if (Math.abs(y)<=.22) collision=Math.max(collision,Math.hypot(p.getX(i),p.getZ(i)));
      for (const level of [-.22,.22]) {
        if ((y-level)*(end-level)>=0) continue;
        const t=(level-y)/(end-y);
        collision=Math.max(collision,Math.hypot(
          THREE.MathUtils.lerp(p.getX(i),p.getX(k),t),THREE.MathUtils.lerp(p.getZ(i),p.getZ(k),t)));
      }
    }
  }
  if (random()<.3) {
    const matrix=site(.85,.32,1);
    if (matrix) {
      b.add(new THREE.CylinderGeometry(.1,.16,3,8),P.woodDark,{matrix,at:[0,1.42,0],top:P.woodLight});
      b.add(new THREE.BoxGeometry(1.19,.13,.14),P.wood,{matrix,at:[.39,2.8,0]});
      b.add(new THREE.CylinderGeometry(.04,.04,.31,6),P.metal,{matrix,at:[.78,2.64,0]});
      b.add(new THREE.ConeGeometry(.43,.31,6),P.red,{matrix,at:[.78,2.39,0]});
      b.add(new THREE.CylinderGeometry(.24,.21,.49,6),P.lantern,{matrix,at:[.78,2,0],top:P.cloth,glow:true});
      b.add(new THREE.CylinderGeometry(.26,.14,.17,6),P.woodDark,{matrix,at:[.78,1.69,0]});
    }
  }
  const palms=4+Math.floor(random()*4);
  for (let i=0;i<palms;i++) {
    const matrix=site(1.64,-.17,.99);
    if (!matrix) continue;
    const h=range(3.4,5.5), bend=range(.32,.97);
    for (let j=0;j<7;j++) {
      const x=bend*(j/7)**2, dx=bend*(2*j+1)/49;
      const w=.295-j*.018;
      b.add(new THREE.CylinderGeometry(w-.04,w,Math.hypot(h/7,dx)+.09,8),P.woodDark,
        {matrix,at:[x+dx/2,(j+.5)*h/7,0],turn:[0,0,-Math.atan2(dx,h/7)],top:P.woodLight});
    }
    for (let j=0;j<10;j++) {
      b.add(frond(range(1.95,2.84),j%2?range(1.1,2.1):range(2.7,3.35)),P.leafDark,
        {matrix,at:[bend,h,0],turn:[0,j*TAU/10,0],top:j%2?P.leaf:P.leafLight});
    }
    for (let j=0;j<3;j++) b.add(new THREE.DodecahedronGeometry(.235),P.woodDark,
      {matrix,at:[bend+.21*Math.sin(j*TAU/3),h-.16,.21*Math.cos(j*TAU/3)],top:P.bamboo});
  }
  const groves=4+Math.floor(random()*4);
  for (let i=0;i<groves;i++) {
    const m=site(1.12,-.09,.94);
    if (!m) continue;
    for (let j=0;j<5;j++) {
      const h=range(2.25,5.3), a=j*TAU/5;
      const matrix=m.clone().multiply(new THREE.Matrix4().makeRotationY(a))
        .multiply(new THREE.Matrix4().makeTranslation(0,-.13,range(.2,.62)))
        .multiply(new THREE.Matrix4().makeRotationX(range(.02,.18)));
      b.add(new THREE.CylinderGeometry(.047,.092,h,6),P.leafDark,{matrix,at:[0,h/2,0],top:P.leafLight});
      for (let k=1;k<=4;k++) {
        const y=h*k/4;
        b.add(new THREE.CylinderGeometry(.101-.01*k,.106-.01*k,.068,6),P.bamboo,
          {matrix,at:[0,y-.046,0],top:P.leaf});
        if (k<2) continue;
        for (const s of [-1,1]) b.add(new THREE.OctahedronGeometry(),P.leafDark,
          {matrix,at:[s*.27,y+.15,0],turn:[0,0,-s*1.06],scale:[.097,.39,.092],top:P.leafLight});
      }
    }
  }
  for (let i=0;i<36;i++) {
    const matrix=site(.74,-.09,1);
    if (!matrix) continue;
    for (let j=0;j<3;j++) b.add(new THREE.IcosahedronGeometry(),P.leafDark,{
      matrix,at:[.39*Math.sin(j*2.1),.19,.39*Math.cos(j*2.1)],scale:[.56,range(.45,.92),.55],
      top:j===1?P.grass:P.leaf});
  }
  for (let i=0;i<114;i++) {
    const matrix=site(.25,-.08,1);
    if (!matrix) continue;
    for (let j=0;j<9;j++) {
      const a=j*TAU/9;
      const leaf=new THREE.OctahedronGeometry().scale(.114,range(.34,.64),.062).rotateX(.62);
      b.add(leaf,P.leafDark,{matrix,at:[.18*Math.sin(a),.16,.18*Math.cos(a)],turn:[0,a,0],top:j%2?P.leafLight:P.grass});
    }
    if (i%3) continue;
    const color=[P.coralPink,P.cloth,P.coralYellow][Math.floor(random()*3)];
    for (let j=0;j<5;j++) {
      const a=j*TAU/5;
      b.add(new THREE.OctahedronGeometry(),color,{matrix,at:[.128*Math.sin(a),.52,.128*Math.cos(a)],
        scale:[.107,.083,.16],turn:[0,a,0],top:P.cloth});
    }
    b.add(new THREE.CylinderGeometry(.037,.046,.58,5),P.leaf,{matrix,at:[0,.24,0]});
    b.add(new THREE.IcosahedronGeometry(.099),P.coralYellow,{matrix,at:[0,.55,0]});
  }
  const group=b.group();
  return {group,blocks:[{x:0,z:0,r:collision}],
    update(t) { group.position.y=.22*Math.sin(t*.73); }};
}
