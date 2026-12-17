// Original cut-paper illustrations for the eight activities. All coordinates are local to each stamp.
const ink='#243f40';
const path=(d,fill='none',stroke=ink,w=3)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
const dot=(x,y,r,color,stroke='none',w=2.5)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="${stroke}" stroke-width="${w}"/>`;
const box=(x,y,w,h,r,c,stroke=ink)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="${stroke}" stroke-width="3"/>`;
const group=(x,y,k,body,rotate=0)=>`<g transform="translate(${x} ${y}) scale(${k}) rotate(${rotate} 50 50)">${body}</g>`;
const svg=(body,v='0 0 100 100')=>`<svg class="stamp" viewBox="${v}" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const gold='#ffca4c',red='#ff6765',milk='#fff8df',teal='#58d3bb',green='#399875',rose='#ffafbb';
function face(y=57){return dot(28,y+5,5,'#ff9383')+dot(72,y+5,5,'#ff9383')+dot(35,y,3.6,ink)+dot(65,y,3.6,ink)+path(`M44 ${y+5}q6 8 12 0`);}
function buddy(n){
  const c=[gold,milk,'#8de3bc','#f8ad78','#bdb2f7',rose][n%6];
  const ears=[dot(24,32,14,c,ink)+dot(76,32,14,c,ink)+dot(24,32,7,'#df8149')+dot(76,32,7,'#df8149'),
    box(22,2,20,56,10,c)+box(58,2,20,56,10,c)+box(28,9,8,38,4,rose,'none')+box(64,9,8,38,4,rose,'none'),
    path('M49 32Q13 26 22 7Q46 6 49 32Q56 5 78 10Q73 34 49 32',green),
    path('M13 51L16 12L47 34H55L85 12L87 55Z',c),
    path('M32 31Q18 4 47 22Q50 1 61 21Q90 9 69 35',c),
    path('M46 35Q54 5 75 9Q70 29 46 35',green)][n%6];
  return ears+path('M12 61Q13 27 50 27Q87 27 88 61Q92 91 50 91Q8 91 12 61Z',c)+path('M23 51Q26 40 38 39','none','#fff9',5)+face()+dot(29,86,8,c,ink)+dot(71,86,8,c,ink);
}
const claw=path('M50 -6V40','none',ink,6)+path('M50 33L16 58L28 86L25 62L50 47L75 62L72 86L84 58Z','#f6fbf3')+box(33,17,34,27,9,red)+dot(50,31,7,gold,ink);
const berry=path('M50 92C33 92 0 49 20 31Q50 14 80 31C100 49 67 92 50 92Z',red)+path('M47 25Q24 28 27 10L46 15Q50 -1 56 14L74 9Q79 29 58 25L51 39Z',green)+[32,50,68,42,58,50].map((x,i)=>dot(x,[44,50,44,63,63,76][i],2.7,milk)).join('');
const melon=path('M5 34H95A45 45 0 0 1 5 34Z',teal)+path('M14 36H86A36 35 0 0 1 14 36Z',red,milk,4)+[30,48,69,58,39].map((x,i)=>dot(x,[47,46,47,59,60][i],2.5,ink)).join('');
const star=path('M50 6L64 32L94 37L73 58L78 89L50 75L22 89L27 58L6 37L36 32Z',gold)+face(47);
const donut=dot(50,55,39,'#eca353',ink)+path('M13 46C17 8 81 0 89 45Q86 54 72 53Q65 80 52 55Q28 69 26 50Q12 61 13 46Z',rose)+dot(50,48,12,milk,ink)+path('M23 38l7 -5M62 30l9 3M42 28l2 -5','none',milk,5);
const cherries=path('M24 63Q42 46 50 15L75 61M50 16Q68 -4 84 18Q70 31 50 16',green)+dot(26,69,20,red,ink)+dot(73,69,20,'#bd4057',ink)+dot(19,63,5,milk)+dot(66,63,5,milk);
const bread=path('M18 82L17 48C-2 30 18 10 33 21Q47 4 67 21C85 9 102 36 83 48L82 82Q49 96 18 82Z','#da9048')+box(25,32,50,47,10,milk,'none')+face(52);
const goose=path('M12 55Q30 65 53 51Q52 38 46 33C19 7 84 -5 74 30Q64 40 73 51C116 84 34 107 12 55Z',milk)+path('M43 24L24 31L44 36Z',gold)+dot(55,23,3.8,ink)+dot(65,30,4,rose)+path('M40 63Q53 53 66 64Q52 85 35 68','#f7dfaf')+path('M25 90H77M44 97H62','none','#338f9f');
const cake=box(4,85,92,8,4,teal)+box(11,45,78,39,7,'#f4b563')+box(22,22,56,26,6,'#ffd796')+path('M22 31Q16 18 31 18H69Q84 19 78 31Q74 39 65 30Q56 45 48 30Q40 40 34 30Q25 40 22 31Z',milk)+path('M10 55Q6 42 17 42H84Q96 44 90 55Q80 66 72 53Q62 69 51 55Q42 70 32 54Q18 70 10 55Z',rose)+path('M14 73H87','none',milk,6);
const wheels=[23,76].map(x=>dot(x,80,13,ink)+dot(x,80,6,milk)).join('');
function racer(n){return group(19,-7,.69,buddy(n))+path('M10 78Q-1 48 22 49H57L63 59H80Q98 59 94 78Z',n?red:teal)+dot(49,66,7,milk)+wheels;}
const engine=box(11,22,40,54,4,red)+box(3,16,55,10,5,gold)+box(20,33,22,20,4,milk)+box(65,28,15,27,4,ink)+box(60,22,25,10,4,red)+box(44,47,45,30,5,teal)+box(4,71,92,10,5,gold)+wheels+dot(71,12,5,milk)+dot(59,5,4,'white');
const pencil=path('M17 65L66 13L88 35L39 86L10 95Z',gold)+path('M17 65L10 95L39 86Z',milk)+path('M14 81L10 95L24 90Z',ink)+path('M66 13Q78 -1 89 11Q101 24 88 35Z',rose)+path('M27 75L76 24M59 20L81 42');
const wheel=dot(50,46,34,'none',green,4)+path('M34 93L50 44L66 93M26 93H74','none',ink,5)+[0,60,120,180,240,300].map((r,i)=>`<g transform="rotate(${r} 50 46)">${path('M50 46V12','none',green,2)}${dot(50,12,9,[red,gold,teal][i%3],ink)}</g>`).join('')+dot(50,46,9,milk,ink);
export const treats=['草莓','西瓜','星星','甜甜圈','樱桃','面包'];
const sweets=[berry,melon,star,donut,cherries,bread];
export const snack=i=>svg(sweets[i]);
export const toy=i=>svg(buddy(i));
export const art={claw:svg(claw),goose:svg(goose),cake:svg(cake),train:svg(engine),star:svg(star),car:[svg(racer(0)),svg(racer(1))],wheel:svg(wheel),melon:svg(melon)};
const supplies={
  橡皮:group(0,0,1,box(10,25,80,50,9,rose)+path('M42 25H79Q90 25 90 36V64Q90 75 79 75H42Z',teal)+path('M18 35H30M51 35H77','none',milk,5),-24),
  尺子:group(0,0,1,box(4,32,92,36,5,gold)+dot(14,57,4,milk,ink)+Array.from({length:9},(_,i)=>path('M'+(14+i*9)+' 33v'+(i%2?9:16))).join(''),-34),
  作业本:group(0,0,1,box(18,9,64,82,6,milk)+box(16,6,66,78,6,'#89c9f1')+path('M26 7V83')+box(34,20,39,24,4,milk)+path('M42 29H65M42 36H55','none',ink,2),9),
  笔袋:group(0,0,1,box(5,23,90,54,13,teal)+path('M6 39H94')+box(15,35,10,18,4,gold)+dot(75,58,10,milk,ink)+dot(75,58,4,rose),-10),
  铅笔:pencil,
  转笔刀:group(0,0,1,box(15,21,70,64,15,'#7e97df')+box(15,21,70,40,12,'#b9c8ff')+box(29,27,42,26,5,milk)+path('M40 35H61M40 44H61')+dot(50,73,10,ink)+dot(50,73,6,'#566499'),-13)
};
function token(q){
  if(supplies[q.text])return supplies[q.text];
  const color=[teal,gold,rose,red,'#94b3e9'][q.unit];
  return box(12,13,76,80,9,color)+box(12,7,76,80,9,milk)+path('M24 18H76','none',color,6)+text(q.text[0],50,71,50);
}
export const prize=q=>svg(token(q));
export function cover(i,q){
  const scene=[group(12,43,.9,buddy(0),-8)+group(131,39,.95,buddy(2),7)+group(72,15,.96,buddy(1))+group(72,-28,.94,claw),
    group(117,31,.99,buddy(3),10)+group(100,-39,1.23,claw)+group(30,20,.9,box(0,0,96,94,17,milk)+text(q.py,47,59,Math.min(41,140/q.py.length)),-9),
    box(29,22,182,97,8,'#df985b')+box(38,33,164,72,4,milk)+group(24,42,.60,token(q))+text(q.text,141,84,Math.min(32,112/q.text.length))+Array.from({length:8},(_,j)=>box(20+j*25,9,25,32,8,j%2?milk:red)).join(''),
    group(61,9,1.19,cake)+group(97,-4,.44,cherries)+group(140,45,.4,berry)+group(54,55,.45,star,-15),
    path('M0 97L240 65V134H0Z','#588688','none')+path('M0 116L240 83','none',milk,3)+group(23,35,.94,racer(1),-6)+group(114,-2,.99,racer(0),-9),
    group(49,15,1.02,box(0,0,96,96,9,milk)+path('M48 5V91M5 48H91','none','#ffa697',1.5)+text(q.text,48,74,70),-6)+group(110,16,.99,pencil,-8),
    group(25,32,.81,goose)+group(107,15,1.04,goose)+group(61,1,.42,star,9),
    path('M0 106H240M0 115H240','none',ink,4)+group(125,4,1.08,engine)+[0,1,2].map((j)=>group(8+40*j,62,.41,box(2,2,91,76,9,[milk,gold,rose][j])+text(q.parts?.[j]||'',48,57,q.parts?.[j].length>2?35:50)+wheels)).join('')][i];
  return svg(path('M0 98Q49 78 102 97T240 79V134H0','#ffffff51','none')+dot(35,27,11,'#fff9')+dot(209,49,5,'#fff9')+path('M197 20v14m-7 -7h14M16 57v10m-5 -5h10','none','#fffc',4)+scene,'0 0 240 134');
}
function text(s,x,y,size){return `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" font-weight="700" fill="${ink}">${s}</text>`;}
