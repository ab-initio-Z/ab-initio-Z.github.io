import * as THREE from "three";
import { Build, PALETTE as P, TAU } from "./kit.js";

// 旅人會碰到的方塊：[x 起, x 迄, y 起, y 迄, z 起, z 迄, 會不會擋住鏡頭]。改木筏的形狀時要一起改
export const SOLIDS = [
  [-3.5, 3.5, -0.45, 0.45, -4, 4, true], // 甲板
  [-3.25, -0.49, 2.53, 2.67, -2.21, -0.73, true], // 二樓地板
  [-3.25, 0.53, 2.53, 2.67, -0.73, 2.51, true],
  [-3.7, -0.05, 4.5, 5.5, -2.1, 2.8, true], // 屋頂
  // 小屋的牆，前面留出門
  [-3.08, -2.92, 0.45, 2.53, -1.38, 2.23, true],
  [-0.82, -0.66, 0.45, 2.53, -1.38, 2.23, true],
  [-3, -0.74, 0.45, 2.53, 2.15, 2.31, true],
  [-3, -2.05, 0.45, 2.53, -1.46, -1.3, true],
  [-1.1, -0.74, 0.45, 2.53, -1.46, -1.3, true],
  // 二樓的柱子
  ...[-3, -0.74].flatMap((x) => [-1.38, 2.23].map((z) => [x - 0.1, x + 0.1, 2.67, 4.5, z - 0.1, z + 0.1])),
  // 欄杆：一樓左、右、後，二樓前、左、後、右、樓梯旁
  [-3.42, -3.3, 0.45, 1.39, -3.57, 3.39],
  [3.3, 3.42, 0.45, 1.39, -0.65, 3.43],
  [-3.1, 3.1, 0.45, 1.39, 3.74, 3.86],
  [-3.16, -0.58, 2.67, 3.61, -2.17, -2.05],
  [-3.23, -3.11, 2.67, 3.61, -1.94, 2.38],
  [-3.12, 0.42, 2.67, 3.61, 2.43, 2.55],
  [0.37, 0.49, 2.67, 3.61, -0.45, 2.33],
  [-0.61, -0.49, 2.67, 3.61, -1.99, -0.67],
  // 樓梯，右邊有扶手
  ...Array.from({ length: 10 }, (_, i) => {
    const top = 0.45 + ((i + 1) * 2.22) / 11, z = -3.44 + i * 0.29;
    return [[-0.48, 0.52, 0.45, top, z - 0.145, z + 0.145], [0.4, 0.46, top, top + 0.9, z - 0.145, z + 0.145]];
  }).flat(),
  // 木桶、木箱、桌子、盆栽、釣竿座
  ...[[-2.74, 2.99], [-1.86, 3.1], [-2.74, -2.77]].map(([x, z]) => [x - 0.38, x + 0.38, 0.45, 1.38, z - 0.38, z + 0.38]),
  ...[[-1.71, -3.15], [-0.84, 3.09]].map(([x, z]) => [x - 0.42, x + 0.42, 0.45, 1.22, z - 0.42, z + 0.42]),
  [2.24, 3.24, 0.45, 1.44, 1.26, 3.16],
  [-2.96, -2.56, 2.67, 3.1, -2.05, -1.65],
  [-1.08, -0.72, 0.45, 0.88, -1.98, -1.62],
  [2.95, 3.17, 0.45, 0.95, -1.37, -1.15],
];

export function createRaft() {
  const b = new Build(), deck = 0.45;
  const seat = new THREE.Vector3(1.35, deck, 1.4);
  const box = (at, scale, color, top = color, turn) =>
    b.add(new THREE.BoxGeometry(), color, { at, scale, top, turn });
  const post = (x, y, z, h, r, color, top = color, rt = r) =>
    b.add(new THREE.CylinderGeometry(rt, r, h, 10), color, { at: [x,y,z], top });
  function rod(a, end, r, color, rt = r) {
    const v = new THREE.Vector3(...end).sub(new THREE.Vector3(...a));
    const g = new THREE.CylinderGeometry(rt, r, v.length(), 7);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), v.normalize()));
    b.add(g, color, { at: a.map((n,i) => (n + end[i])/2) });
  }
  const iron = P.rockDark;
  const timber = [P.woodLight,P.wood,P.bamboo,P.woodLight,P.wood];
  // 浮木的端面、束環與承重橫樑
  for (const x of [-2.95,-1.5,0,1.5,2.95]) {
    rod([x,-.13,-4.04],[x,-.13,4.04],.305,P.woodDark);
    for (const s of [-1,1]) {
      rod([x,-.13,4.03*s],[x,-.13,4.06*s],.23,P.woodLight);
      rod([x,-.13,3.58*s],[x,-.13,3.79*s],.327,iron);
    }
  }
  for (const z of [-3.83,-2,-.1,1.9,3.83]) box([0,.212,z],[7.03,.185,.23],P.woodDark,P.wood);
  let edge = -4;
  for (let i=0;i<20;i++) {
    const width = [.39,.44,.35,.42][i%4], z = edge+width/2;
    box([0,.375,z],[7+.065*Math.sin(i*9),.15,width-.012],P.wood,timber[i%5]);
    for (const x of [-3.31,3.31]) post(x,.45,z,.013,.027,iron);
    edge += width;
  }
  for (const x of [-3.39,3.39]) for (const z of [-3.87,3.87]) {
    box([x,.31,z],[.28,.31,.34],iron,P.metal);
    post(x,.48,z,.04,.065,iron);
  }
  function rail(x,z,dx,dz,n,y,rope=false) {
    for (let i=0;i<=n;i++) {
      const X=x+dx*i, Z=z+dz*i;
      post(X,y+.46,Z,.94,.074,P.woodDark,P.woodLight);
      post(X,y+.79,Z,.092,.082,P.rope);
      if (!i) continue;
      for (const h of [.4,.75]) {
        const middle=[X-dx/2,y+h-(rope ? .16 : 0),Z-dz/2];
        const r=rope ? .029 : .045, c=rope?P.rope:P.bamboo;
        rod([X-dx,y+h,Z-dz],middle,r,c);
        rod(middle,[X,y+h,Z],r,c);
      }
    }
  }
  rail(-3.36,-3.57,0,1.74,4,deck,true);
  rail(3.36,-.65,0,1.36,3,deck,true);
  rail(-3.1,3.8,1.55,0,4,deck,true);
  // 竹牆留出窗洞與前門
  const floor=2.67;
  for (const x of [-3,-.74]) for (const z of [-1.38,2.23]) {
    post(x,2.5,z,4.12,.113,P.woodDark,P.wood);
    for (const y of [.61,2.27,2.89,4.32]) post(x,y,z,.12,.126,P.rope);
  }
  function wall(x,z,opening) {
    const cane=(lo,hi)=>post(x,(lo+hi)/2,z,hi-lo,.083,P.woodLight,P.bamboo);
    if (!opening) cane(deck,2.5);
    else {
      if (opening==="window") cane(deck,1.26);
      cane(2.12,2.5);
    }
  }
  for (let i=1;i<23;i++) {
    const z=-1.38+i*3.61/23;
    for (const x of [-3,-.74]) wall(x,z,i>=9&&i<=16?"window":null);
  }
  for (let i=1;i<15;i++) {
    const x=-3+i*2.26/15;
    wall(x,-1.38,i>=7&&i<=12?"door":null);
    wall(x,2.23,i>=4&&i<=10?"window":null);
  }
  for (const x of [-3,-.74]) {
    for (const y of [1.26,2.12,2.47]) box([x,y,.425],[.205,.105,3.78],P.woodDark,P.wood);
    box([x,1.68,.58],[.095,.85,.07],P.wood);
  }
  for (const z of [-1.38,2.23]) box([-1.87,2.44,z],[2.58,.17,.25],P.woodDark);
  box([-1.57,2.12,-1.38],[1.14,.11,.22],P.woodDark);
  for (const z of [-2.04,-.52,1,2.43]) {
    const wide=z>-.6;
    box([wide?-1.36:-1.87,2.455,z],[wide?3.75:2.72,.17,.16],P.woodDark);
    if (wide && z!==1) rod([-.74,1.77,z],[.34,2.46,z],.073,P.wood);
  }
  for (let i=0;i<16;i++) {
    const wide=i>=5;
    box([wide?-1.36:-1.87,2.60,-2.07+i*.296],[wide?3.78:2.76,.14,.287],P.wood,timber[i%5]);
  }
  rail(-3.16,-2.11,1.29,0,2,floor);
  rail(-3.17,-1.94,0,1.44,3,floor);
  rail(-3.12,2.49,1.18,0,3,floor);
  rail(.43,-.45,0,1.39,2,floor);
  rail(-.55,-1.99,0,1.32,1,floor);
  // 樓梯上端接到平台缺口
  for (let i=0;i<10;i++) {
    box([.02,deck+(i+1)*(floor-deck)/11-.055,-3.44+i*.29],[1,.11,.283],P.wood,timber[i%5]);
  }
  for (const x of [-.39,.43]) rod([x,.45,-3.29],[x,2.56,-.49],.092,P.woodDark);
  for (let i=0;i<=3;i++) post(.43,1.015+i*.604,-3.44+i*.87,.96,.05,P.wood);
  rod([.43,1.45,-3.44],[.43,3.42,-.45],.052,P.bamboo);
  // 雙坡屋面：葉片中央折起，簷口長短交錯
  for (const z of [-1.38,2.23]) {
    box([-1.87,4.45,z],[2.82,.14,.17],P.woodDark);
    for (const s of [-1,1]) rod([-1.87,5.28,z],[-1.87+s*1.57,4.36,z],.084,P.wood);
  }
  for (const s of [-1,1]) {
    box([-1.87+s*.82,4.827,.36],[1.94,.085,4.91],P.leafDark,P.leaf,[0,0,-s*.53]);
    for (let j=0;j<3;j++) for (let i=0;i<16;i++) {
      const d=j*.535, z=-1.945+i*.307, l=.78+.08*Math.sin(17*i+j);
      const g=new THREE.OctahedronGeometry(1);
      const p=g.attributes.position;
      for (let k=0;k<p.count;k++) {
        const u=(p.getX(k)+1)*.5;
        p.setXYZ(k,s*(d+l*u),5.51-.59*(d+l*u)-.024*j+.105*p.getY(k)-.1*u*u,z+.238*p.getZ(k));
      }
      if (s<0) {
        for (let k=0;k<p.count;k+=3) {
          const a=new THREE.Vector3().fromBufferAttribute(p,k);
          p.setXYZ(k,p.getX(k+1),p.getY(k+1),p.getZ(k+1));
          p.setXYZ(k+1,a.x,a.y,a.z);
        }
      }
      b.add(g,P.leafDark,{at:[-1.87,0,0],top:(i+j)%3?P.leaf:P.leafLight});
    }
  }
  rod([-1.87,5.45,-2.2],[-1.87,5.45,2.91],.085,P.bamboo);
  post(.42,4.32,2.49,2.18,.048,P.woodDark);
  b.add(new THREE.ConeGeometry(.32,1.26,4).rotateZ(-Math.PI/2),P.red,{at:[1.05,5.02,2.49],top:P.coralPink,scale:[1,1,.19]});
  function lantern(x,y,z) {
    post(x,y-.16,z,.32,.023,iron);
    for (const h of [.32,.68]) post(x,y-h,z,.068,.176,iron,P.metal);
    b.add(new THREE.CylinderGeometry(.135,.13,.33,8),P.lantern,{at:[x,y-.5,z],top:P.cloth,glow:true});
  }
  lantern(-2.61,2.43,-2.04);
  lantern(-1.58,4.43,-1.38);
  function barrel(x,z) {
    for (const s of [-1,1]) post(x,.68+(s+1)*.225,z,.46,s<0 ? .35 : .415,P.woodDark,P.woodLight,s<0 ? .415 : .35);
    for (const h of [.59,.9,1.21]) post(x,h,z,.082,h===.9 ? .427 : .39,iron,P.metal);
    post(x,1.367,z,.025,.315,P.woodLight);
  }
  barrel(-2.74,2.99);
  barrel(-1.86,3.1);
  barrel(-2.74,-2.77);
  for (const [x,z] of [[-1.71,-3.15],[-.84,3.09]]) {
    box([x,.83,z],[.76,.76,.76],P.woodDark,P.wood);
    for (const s of [-1,1]) {
      for (const t of [-1,1]) box([x+s*.34,.83,z+t*.34],[.12,.83,.12],P.woodLight);
      box([x,.83,z+s*.39],[.91,.095,.055],P.bamboo,P.woodLight,[0,0,s*.77]);
      box([x,.83+s*.343,z],[.78,.094,.795],P.woodLight);
    }
  }
  for (const x of [2.4,3.08]) for (const z of [1.47,2.94]) box([x,.89,z],[.13,.91,.13],P.woodDark);
  for (let i=0;i<3;i++) box([2.41+i*.33,1.375,2.21],[.32,.13,1.89],P.wood,P.woodLight);
  box([2.59,1.455,2.66],[.63,.03,.58],P.cloth);
  for (const [x,y,z] of [[2.62,1.44,1.66],[-2.76,floor,-1.85],[-.9,deck,-1.8]]) {
    post(x,y+.185,z,.37,.18,P.rust,P.red,.264);
    post(x,y+.35,z,.072,.28,P.woodDark);
    for (let i=0;i<9;i++) {
      const a=i*TAU/9;
      b.add(new THREE.OctahedronGeometry().scale(.092,.33,.064).rotateX(.63),P.leafDark,{
        at:[x+.145*Math.sin(a),y+.56,z+.145*Math.cos(a)],
        turn:[0,a,0],top:i%3?P.leafLight:P.leaf});
    }
  }
  post(3.06,.68,-1.26,.47,.109,P.woodDark);
  rod([3.06,.78,-1.26],[3.71,2.13,-2.37],.054,P.bamboo,.036);
  rod([3.18,1.14,-1.56],[3.37,1.14,-1.56],.107,iron);
  rod([3.17,1.14,-1.56],[3.2,1.14,-1.56],.076,P.rope);
  rod([3.71,2.13,-2.37],[4.14,2.5,-3.21],.037,P.bamboo,.021);
  rod([4.14,2.5,-3.21],[4.14,-.13,-3.21],.011,P.rope);
  b.add(new THREE.SphereGeometry(.075,8,5),P.red,{at:[4.14,.06,-3.21],top:P.cloth});
  const group=b.group();
  let radius=0;
  for (const mesh of group.children) {
    const p=mesh.geometry.attributes.position;
    for (let i=0;i<p.count;i++) radius=Math.max(radius,Math.hypot(p.getX(i),p.getZ(i)));
  }
  return {group,deck,seat,radius,update() {}};
}
