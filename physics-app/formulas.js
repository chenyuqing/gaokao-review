/* Authored TeX only: prose is escaped and never guessed to be a formula. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.PhysicsFormula=api;})(globalThis,root=>{
'use strict';
const catalog={};
const add=(id,rows,symbols,note='')=>catalog[id]={rows:rows.map(([label,tex])=>({label,tex})),symbols:symbols.map(([tex,meaning,unit])=>({tex,meaning,unit})),note};
add('kinematics',[
 ['速度与时间',String.raw`v=v_0+at`],['位移与时间',String.raw`x=v_0t+\frac12at^2`],['不含时间的关系',String.raw`v^2-v_0^2=2ax`]
],[[String.raw`v,\ v_0`,'末速度、初速度','m/s'],['a','加速度','m/s²'],['x','位移','m'],['t','时间','s']],'先选正方向，速度、加速度和位移都带符号；刹车须先判断是否已停下。');
add('graphs',[
 ['两点连线的斜率',String.raw`\bar v=\frac{\Delta x}{\Delta t}`],['速度图线的斜率',String.raw`\bar a=\frac{\Delta v}{\Delta t}`],['速度图的有向面积',String.raw`\Delta x=S_{v\text{–}t}`]
],[['x','位置','m'],['v','速度','m/s'],['a','加速度','m/s²'],['t','时间','s']],'两点割线给平均值；曲线上某点的切线斜率给瞬时值。负面积要计入位移的正负。');
add('freebody',[['水平方向平衡',String.raw`\sum F_x=0`],['竖直方向平衡',String.raw`\sum F_y=0`]],[[String.raw`F_x,\ F_y`,'各力沿坐标轴的分量','N']],'平衡条件是合力为零；所有力必须作用于同一研究对象。');
add('newton',[['合外力决定加速度',String.raw`\sum \vec F=m\vec a`]],[['F','外力','N'],['m','质量','kg'],['a','加速度','m/s²']],'先求合外力，再列各方向的分量方程；使用惯性参考系。');
add('friction',[['滑动摩擦大小',String.raw`f=\mu N`],['静摩擦的范围',String.raw`0\le f_{\mathrm s}\le f_{\mathrm{s,max}}`]],[['f','摩擦力','N'],[String.raw`\mu`,'动摩擦因数','无量纲'],['N','正压力大小','N']],'滑动时才能用 μN。静摩擦由运动状态决定，最大静摩擦不默认等于 μN。');
add('connected',[['整体：内力抵消',String.raw`F_{\text{外}}=(m_1+m_2)a`],['隔离：求相互作用力',String.raw`\sum F_1=m_1a`]],[[String.raw`m_1,\ m_2`,'两物体的质量','kg'],['F','同方向的力分量','N'],['a','共同加速度','m/s²']],'整体式适用于两物体沿所选方向具有共同加速度的情形。');
add('projectile',[['水平方向：匀速',String.raw`x=v_0t`],['竖直方向：自由落体',String.raw`y=\frac12gt^2`],['速度分量',String.raw`v_x=v_0,\qquad v_y=gt`],['下落时间',String.raw`t_{\text{落}}=\sqrt{\frac{2h}{g}}`]],[[String.raw`x,\ y`,'从抛出点起的水平、竖直位移','m'],['v_0','水平初速度','m/s'],['h','抛出点离地高度','m'],['g','重力加速度大小','m/s²'],['t','从抛出开始的时间','s']],'忽略空气阻力，竖直初速度为零；以抛出点为原点、向下为正。');
add('circular',[['向心加速度',String.raw`a_{\mathrm n}=\frac{v^2}{r}=\omega^2r`],['所需向心力',String.raw`F_{\mathrm n}=\frac{mv^2}{r}`]],[['v','速率','m/s'],['r','半径','m'],[String.raw`\omega`,'角速度','rad/s'],['m','质量','kg'],[String.raw`a_{\mathrm n}`,'向心加速度','m/s²'],[String.raw`F_{\mathrm n}`,'沿圆心方向的合力','N']],'向心力是合力沿径向的效果，不能在受力图上额外多画一个力。');
add('gravitation',[['引力提供向心力',String.raw`\frac{GMm}{r^2}=\frac{mv^2}{r}`],['圆轨道速率',String.raw`v=\sqrt{\frac{GM}{r}}`],['圆轨道周期',String.raw`T^2=\frac{4\pi^2r^3}{GM}`]],[['G','万有引力常量','N·m²/kg²'],[String.raw`M,\ m`,'中心天体、卫星质量','kg'],['r','到中心天体球心的距离','m'],['v','轨道速率','m/s'],['T','周期','s']],'圆轨道、中心天体质量远大于卫星；轨道半径不是离地高度。');
add('workenergy',[['动能定理',String.raw`W_{\text{合}}=\Delta E_{\mathrm k}`],['动能变化',String.raw`\Delta E_{\mathrm k}=\frac12mv_2^2-\frac12mv_1^2`],['恒力做功',String.raw`W=Fs\cos\theta`]],[[String.raw`W,\ E_{\mathrm k}`,'功、动能','J'],['m','质量','kg'],[String.raw`v_1,\ v_2`,'初末速率','m/s'],['F','恒力大小','N'],['s','位移大小','m'],[String.raw`\theta`,'力与位移夹角','°或rad']],'动能定理计入所有力的功；Fs cosθ 用于恒力。');
add('conservation',[['机械能守恒',String.raw`E_{\mathrm k1}+E_{\mathrm p1}=E_{\mathrm k2}+E_{\mathrm p2}`],['近地重力势能',String.raw`E_{\mathrm p}=mgh`]],[[String.raw`E_{\mathrm k},\ E_{\mathrm p}`,'动能、势能','J'],['m','质量','kg'],['g','重力加速度大小','m/s²'],['h','相对所选零势能面的高度','m']],'只有重力、系统内弹簧弹力做功时可用。各状态须使用同一零势能面。');
add('momentum',[['动量（有方向）',String.raw`\vec p=m\vec v`],['动量定理',String.raw`\vec I=\Delta\vec p`],['系统动量守恒',String.raw`\sum\vec p_{\text{前}}=\sum\vec p_{\text{后}}`]],[['p','动量','kg·m/s'],['I','合外力冲量','N·s'],['m','质量','kg'],['v','速度','m/s']],'合外力冲量为零时才守恒；沿某方向守恒需该方向外力合冲量为零。');
add('collisions',[['一维粘合碰撞',String.raw`m_1v_1+m_2v_2=(m_1+m_2)v`],['弹性碰撞额外满足',String.raw`E_{\mathrm k,\text{前}}=E_{\mathrm k,\text{后}}`]],[[String.raw`m_1,\ m_2`,'两物体质量','kg'],[String.raw`v_1,\ v_2`,'碰撞前的带符号速度','m/s'],['v','粘合后的共同速度','m/s'],[String.raw`E_{\mathrm k}`,'系统总动能','J']],'忽略碰撞过程外力冲量；粘合时动能一般不守恒。');
add('field',[['场强定义',String.raw`\vec E=\frac{\vec F}{q}`],['点电荷场强大小',String.raw`E=k\frac{|Q|}{r^2}`]],[['E','电场强度','N/C 或 V/m'],['F','电场力','N'],[String.raw`q,\ Q`,'试探电荷、场源电荷','C'],['r','到场源点电荷的距离','m'],['k','静电力常量','N·m²/C²']],'q 带正负号；点电荷式用于真空，E 在第二式中只表示大小。');
add('potential',[['电场力做功',String.raw`W_{AB}=q(\varphi_A-\varphi_B)=-\Delta E_{\mathrm p}`],['沿场方向的电势降',String.raw`U=Ed`]],[[String.raw`W_{AB},\ E_{\mathrm p}`,'电场力做功、电势能','J'],['q','带符号电荷量','C'],[String.raw`\varphi,\ U`,'电势、电势差','V'],['E','匀强电场大小','V/m'],['d','沿电场方向的距离','m']],'U=Ed 要求匀强电场；斜向位移须取沿场方向的投影。');
add('capacitor',[['电容定义',String.raw`C=\frac{Q}{U}`],['理想平行板电容',String.raw`C=\frac{\varepsilon S}{d}`],['板间场强',String.raw`E=\frac{U}{d}`]],[['C','电容','F'],['Q','一块极板电荷量的绝对值','C'],['U','两板电压大小','V'],[String.raw`\varepsilon`,'介质绝对介电常数','F/m'],['S','正对面积','m²'],['d','板间距离','m'],['E','板间场强','V/m']],'忽略边缘效应。接电源时 U 固定；断开且不漏电时 Q 固定。');
add('circuit',[['闭合电路欧姆定律',String.raw`I=\frac{\mathcal E}{R+r}`],['路端电压',String.raw`U=\mathcal E-Ir`],['外电路输出功率',String.raw`P=I^2R=\frac{\mathcal E^2R}{(R+r)^2}`]],[[String.raw`\mathcal E`,'电源电动势','V'],[String.raw`r,\ R`,'内阻、外电阻','Ω'],['I','电流','A'],['U','路端电压','V'],['P','外电路功率','W']],'直流纯电阻电路；固定电动势和内阻时，R=r 处输出功率最大。');
add('circuit-experiment',[['电流表外接：偏小',String.raw`R_{\text{测}}=\frac{R_xR_V}{R_x+R_V}<R_x`],['电流表内接：偏大',String.raw`R_{\text{测}}=R_x+R_A>R_x`]],[['R_x','待测电阻','Ω'],[String.raw`R_V,\ R_A`,'电压表、电流表内阻','Ω'],[String.raw`R_{\text{测}}`,'电压示数除以电流示数','Ω']],'先画清电流、电压实际测量的是哪一段，才能判断系统误差。');
add('magnetic',[['洛伦兹力大小',String.raw`F=|q|vB`],['圆轨道半径',String.raw`r=\frac{mv}{|q|B}`],['圆周运动周期',String.raw`T=\frac{2\pi m}{|q|B}`]],[['q','电荷量','C'],['m','质量','kg'],['v','速率','m/s'],['B','磁感应强度','T'],['F','磁场力大小','N'],['r','轨道半径','m'],['T','周期（注意与单位特斯拉区分）','s']],'速度与匀强磁场垂直，忽略其他力；磁场力不做功，只改变速度方向。');
add('induction',[['均匀磁场的磁通量',String.raw`\Phi=BS\cos\theta`],['平均感应电动势大小',String.raw`|\bar{\mathcal E}|=N\left|\frac{\Delta\Phi}{\Delta t}\right|`],['正交切割',String.raw`\mathcal E=BLv`]],[[String.raw`\Phi`,'每匝磁通量','Wb'],['B','磁感应强度','T'],['S','面积','m²'],[String.raw`\theta`,'B 与面积法线的夹角','°或rad'],['N','线圈匝数','无量纲'],['L','有效导体长度','m'],['v','切割速度','m/s'],[String.raw`\mathcal E`,'电动势','V'],['t','时间','s']],'BLv 要求 B、导体与速度两两垂直；磁通量变化率不是磁通量大小。');
add('lenz',[['感应效应阻碍磁通量变化',String.raw`\mathcal E=-\frac{\mathrm d(N\Phi)}{\mathrm dt}`]],[[String.raw`\mathcal E`,'按选定绕行方向计的电动势','V'],[String.raw`N\Phi`,'磁通链','Wb'],['t','时间','s']],'负号表示阻碍变化，须统一回路正向与法线。判断题按“原场方向→增减→感应场→电流”四步，不必做微分计算。');
add('ac',[['正弦交流的有效值',String.raw`U=\frac{U_{\mathrm m}}{\sqrt2}`],['理想变压器匝数比',String.raw`\frac{U_1}{U_2}=\frac{N_1}{N_2}`],['理想功率关系',String.raw`P_1=P_2`]],[[String.raw`U,\ U_{\mathrm m}`,'有效值、峰值','V'],[String.raw`U_1,\ U_2`,'原副线圈电压有效值','V'],[String.raw`N_1,\ N_2`,'原副线圈匝数','无量纲'],[String.raw`P_1,\ P_2`,'输入、输出功率','W']],'峰值除以 √2 仅用于正弦波；理想变压器忽略漏磁及能量损失，不能变直流电压。');
add('oscillation',[['简谐回复力',String.raw`F=-kx`],['理想弹簧振子周期',String.raw`T=2\pi\sqrt{\frac{m}{k}}`],['小角度单摆周期',String.raw`T\approx2\pi\sqrt{\frac{L}{g}}`]],[['F','回复力','N'],['x','相对平衡位置的位移','m'],['k','劲度系数','N/m'],['m','振子质量','kg'],['T','周期','s'],['L','摆长','m'],['g','重力加速度大小','m/s²']],'回复力与位移方向相反；单摆公式只在小角度、忽略阻力时使用。');
add('waves',[['波速、波长与周期',String.raw`v=\lambda f=\frac{\lambda}{T}`],['向右传播的正弦波',String.raw`\frac yA=\sin\!\left[2\pi\!\left(\frac x\lambda-ft\right)\right]`]],[['v','波的传播速度','m/s'],[String.raw`\lambda`,'波长','m'],['f','频率','Hz'],['T','周期','s'],['x','质点平衡位置','m'],[String.raw`y,\ A`,'振动位移、振幅','同一长度单位'],['t','时间','s']],'波速不是质点振动速度。实验纵轴 y/A 为归一化位移，没有长度单位。');
add('optics',[['折射定律',String.raw`n_1\sin i=n_2\sin r`],['全反射临界角',String.raw`\sin C=\frac{n_2}{n_1}`],['双缝干涉条纹间距',String.raw`\Delta x=\frac{\lambda L}{d}`]],[[String.raw`n_1,\ n_2`,'折射率','无量纲'],[String.raw`i,\ r,\ C`,'入射角、折射角、临界角','°或rad'],[String.raw`\lambda`,'光在相应介质中的波长','m'],['L','缝到屏距离','m'],['d','双缝间距','m'],[String.raw`\Delta x`,'相邻亮纹间距','m']],'角度从法线量起；全反射须 n₁>n₂ 且入射角大于临界角；条纹式采用远屏、小角近似。');
add('gas',[['一定质量的理想气体',String.raw`\frac{p_1V_1}{T_1}=\frac{p_2V_2}{T_2}`],['温标换算',String.raw`\frac{T}{\mathrm K}=\frac{t}{{}^\circ\mathrm C}+273.15`]],[['p','压强','Pa'],['V','体积','m³'],['T','热力学温度','K'],['t','摄氏温度','℃']],'气体质量不变、各状态可按理想气体处理；状态方程必须用开尔文。');
add('thermo',[['热力学第一定律',String.raw`\Delta U=Q+W`]],[[String.raw`\Delta U`,'内能变化','J'],['Q','吸热为正、放热为负','J'],['W','外界对系统做功为正','J']],'先写热和功的正负；系统对外做功时，本约定的 W 为负。');
add('quantum',[['单个光子能量',String.raw`E=hf`],['最大初动能',String.raw`E_{\mathrm{k,max}}=hf-W_0`],['截止频率',String.raw`f_0=\frac{W_0}{h}`]],[[String.raw`E,\ E_{\mathrm{k,max}},\ W_0`,'光子能量、最大初动能、逸出功','J'],['h','普朗克常量','J·s'],[String.raw`f,\ f_0`,'入射频率、截止频率','Hz']],'f<f₀ 时没有光电子逸出，不能把负值当成电子动能；若用 eV，能量单位需统一。');
add('nuclear',[['剩余未衰变核数',String.raw`N=N_0\left(\frac12\right)^{t/T_{1/2}}`],['质量亏损与释放能量',String.raw`\Delta E=\Delta m\,c^2`]],[[String.raw`N,\ N_0`,'剩余、初始原子核数','计数'],[String.raw`t,\ T_{1/2}`,'经过时间、半衰期','相同时间单位'],[String.raw`\Delta E`,'释放能量','J'],[String.raw`\Delta m`,'反应前后质量差','kg'],['c','真空光速','m/s']],'衰变规律用于大量原子核的统计结果，不能确定单个核何时衰变。');
add('measurement',[['力的单位',String.raw`1\,\mathrm N=1\,\mathrm{kg}\cdot\mathrm m/\mathrm s^2`],['功的单位',String.raw`1\,\mathrm J=1\,\mathrm N\cdot\mathrm m`],['电压的单位',String.raw`1\,\mathrm V=1\,\mathrm J/\mathrm C`]],[[String.raw`\mathrm N,\ \mathrm J`,'牛顿、焦耳','力、功的单位'],[String.raw`\mathrm V,\ \mathrm C`,'伏特、库仑','电压、电荷量的单位']],'这里正体字母表示单位，不能与变量 N（支持力或核数）、C（电容）混淆。量纲正确不等于物理规律一定正确。');
add('motion-experiment',[['中间时刻的瞬时速度',String.raw`v_i=\frac{x_{i+1}-x_{i-1}}{2\Delta t}`],['相邻等时位移之差',String.raw`s_{i+1}-s_i=a(\Delta t)^2`]],[['x_i','第 i 个计数点的位置','m'],['s_i','第 i 段位移','m'],[String.raw`\Delta t`,'相邻计数点时间间隔','s'],['v_i','速度','m/s'],['a','加速度','m/s²']],'两式用于匀变速运动；注意位置 x 与每段位移 s 的区别，并将厘米换为米。');
add('energy-experiment',[['减少的重力势能',String.raw`-\Delta E_{\mathrm p}=mg\Delta h`],['增加的动能',String.raw`\Delta E_{\mathrm k}=\frac12m(v_2^2-v_1^2)`],['比较测量结果',String.raw`mg\Delta h\approx\frac12m(v_2^2-v_1^2)`]],[['m','质量','kg'],['g','重力加速度大小','m/s²'],[String.raw`\Delta h`,'下降高度（正值）','m'],[String.raw`v_1,\ v_2`,'两位置的速率','m/s'],[String.raw`E_{\mathrm p},\ E_{\mathrm k}`,'重力势能、动能','J']],'用实际测得的速度比较，在误差范围内判断；有阻力时动能增量通常小于势能减少量。');
add('equilibrium',[['共点力平衡',String.raw`\sum F_x=0,\qquad \sum F_y=0`],['静摩擦范围',String.raw`0\le f_{\mathrm s}\le f_{\mathrm{s,max}}`]],[[String.raw`F_x,F_y`,'同一对象各外力的分量','N'],[String.raw`f_{\mathrm s}`,'实际静摩擦力大小','N']],'质点静止或匀速时合力为零。一般刚体平衡还需检查力矩；静摩擦不是恒等于最大值。');
add('spring',[['弹簧形变量',String.raw`\Delta x=L-L_0`],['弹力大小',String.raw`F=k|\Delta x|`]],[['L','实际长度','m'],['L_0','原长','m'],['k','劲度系数','N/m'],['F','弹力大小','N']],'在弹性限度内使用；长度先换成米，方向由恢复原长的趋势判断。');
add('em-oscillation',[['电容器的电场能',String.raw`E_{\mathrm e}=\frac{Q^2}{2C}`],['线圈的磁场能',String.raw`E_{\mathrm m}=\frac12LI^2`],['理想LC周期',String.raw`T=2\pi\sqrt{LC}`]],[['Q','电容器电荷量','C'],['C','电容','F'],['L','电感','H'],['I','电流','A'],['T','周期','s']],'理想LC忽略电阻和辐射损耗；电荷为零时磁场能最大，不是总能量为零。');
add('sensors',[['理想电源下串联分压',String.raw`U_1=\frac{ER_1}{R_1+R_2}`]],[['E','理想电源电动势','V'],['U_1','电阻R₁两端电压','V'],[String.raw`R_1,R_2`,'串联的两个电阻','Ω']],'先读传感元件特性再找输出端。改变测量位置可能改变输出电压的变化方向。');
add('emf-experiment',[['路端电压与电流',String.raw`U=E-Ir`],['交换坐标后的关系',String.raw`I=\frac Er-\frac Ur`]],[['U','路端电压','V'],['E','电动势','V'],['I','电源电流','A'],['r','内阻','Ω']],'U对I图线的斜率为−r；I对U图线的斜率为−1/r（r>0）。实际实验另需分析电表接法的影响。');
add('multimeter',[['欧姆挡读数',String.raw`R=R_{\text{刻度}}\times k`]],[['R','被测电阻','Ω'],[String.raw`R_{\text{刻度}}`,'表盘欧姆刻度对应值','Ω'],['k','所选倍率','无量纲']],'指针欧姆挡测量前断开外部电源，换倍率后重新短接调零。其他挡位不得沿用欧姆挡操作。');
add('atomic-spectrum',[['发射光子的能量',String.raw`h\nu=E_{\text{高}}-E_{\text{低}}`]],[['h','普朗克常量','J·s'],[String.raw`\nu`,'光子频率','Hz'],[String.raw`E_{\text{高}},E_{\text{低}}`,'跃迁前后的原子能级','J（或统一使用eV）']],'光子能量为正的能级差；同一公式两侧单位统一。单个原子一次跃迁与大量原子的谱线统计不同。');

add('binary-stars',[
 ['共同圆心两侧的半径',String.raw`m_1r_1=m_2r_2,\qquad r_1+r_2=d`],
 ['相互引力与各自向心力',String.raw`\frac{Gm_1m_2}{d^2}=m_1\omega^2r_1=m_2\omega^2r_2`],
 ['圆轨道双星的共同周期',String.raw`T^2=\frac{4\pi^2d^3}{G(m_1+m_2)}`]
 ],[[String.raw`m_1,m_2`,'两星质量','kg'],[String.raw`r_1,r_2`,'各自到共同圆心的距离','m'],['d','两星间距，不是各自轨道半径','m'],[String.raw`\omega`,'共同角速度','rad/s'],['T','共同周期','s'],['G','万有引力常量','N·m²/kg²']],'适用于孤立的理想圆轨道双星；引力式用两星间距d，向心力式用各自r。多星系统须重新分析受力。');
add('orbit-transfer',[
 ['只比较圆轨道的速率',String.raw`v_{\mathrm c}=\sqrt{\frac{GM}{r}}`],
 ['圆轨道周期',String.raw`T^2=\frac{4\pi^2r^3}{GM}`],
 ['任意位置的单位质量机械能',String.raw`\varepsilon=\frac{v^2}{2}-\frac{GM}{r}`],
 ['圆轨道的单位质量机械能',String.raw`\varepsilon_{\mathrm c}=-\frac{GM}{2r}`]
 ],[['G','万有引力常量','N·m²/kg²'],['M','中心天体质量','kg'],['r','到中心天体球心的距离','m'],[String.raw`v,v_{\mathrm c}`,'实际速率、当地圆轨道速率','m/s'],['T','圆轨道周期','s'],[String.raw`\varepsilon,\varepsilon_{\mathrm c}`,'单位质量机械能、圆轨道相应值','J/kg']],'引力势能在无穷远取零。关机后的理想滑行段机械能守恒；点火段有推力做功。r增大时圆轨道总能量升高（变得较不负），速率反而减小。');

const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cache=new Map();
function math(tex,display=false){
 const key=(display?'D':'I')+tex;if(cache.has(key))return cache.get(key);
 if(!root.katex)return `<span class="math-fallback">${escape(tex)}</span>`;
 try{const html=root.katex.renderToString(tex,{displayMode:display,throwOnError:true,trust:false,strict:'error',output:'htmlAndMathml',maxExpand:200});cache.set(key,html);return html;}
 catch{return `<span class="math-fallback" data-math-error>${escape(tex)}</span>`;}
}
function text(value){return String(value??'').split(/(\$[^$\n]+\$)/g).map(part=>part.startsWith('$')&&part.endsWith('$')?math(part.slice(1,-1)):escape(part)).join('');}
function card(id){const item=catalog[id];if(!item)return '';return `<section class="formula-card" aria-label="公式与符号"><p class="eyebrow">公式 · 读懂每一个量</p>${item.rows.map(row=>`<div class="formula-row"><span class="formula-label">${escape(row.label)}</span><div class="equation" tabindex="0" aria-label="${escape(row.label)}，可横向滚动查看">${math(row.tex,true)}</div></div>`).join('')}<p class="formula-note">${escape(item.note)}</p><details class="formula-symbols"><summary>符号与单位 <span>${item.symbols.length} 项</span></summary><dl>${item.symbols.map(s=>`<div><dt>${math(s.tex)}</dt><dd>${escape(s.meaning)}<small>${escape(s.unit)}</small></dd></div>`).join('')}</dl></details></section>`;}
return {catalog,math,text,card,escape};
});
